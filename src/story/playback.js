// One media element owns time, rate, buffering and audio. Visuals only sample its position.
export function createPlayback(media, { url, duration, initialTime = 0, setOutputLevel, requestFrame = requestAnimationFrame, cancelFrame = cancelAnimationFrame }) {
  let snapshot = { time: initialTime, playing: false, buffering: false, muted: false, volume: 1, rate: 1, error: '' };
  let pendingTime = initialTime, disposed = false, epoch = 0, frame = null, lastSample = -Infinity;
  const listeners = new Set();
  const publish = patch => {
    if (disposed) return;
    const next = { ...snapshot, ...patch };
    if (Object.keys(next).every(key => next[key] === snapshot[key])) return;
    snapshot = next;
    for (const listener of listeners) listener();
  };
  const position = () => pendingTime ?? Math.min(duration, media.currentTime || 0);
  const sample = () => publish({ time: position() });
  const updateVolume = (volume, muted) => {
    if (setOutputLevel) setOutputLevel(muted ? 0 : volume);
    else { media.volume = volume; media.muted = muted; }
    publish({ volume, muted });
  };
  const load = () => {
    if (!media.getAttribute('src') || media.error) {
      if (media.error) pendingTime = snapshot.time;
      media.src = url; media.load();
    }
  };
  const applySeek = () => {
    if (pendingTime === null || media.readyState === 0) return;
    media.currentTime = pendingTime;
    pendingTime = null;
  };
  const tick = now => {
    frame = null;
    if (disposed || !snapshot.playing) return;
    if (now - lastSample >= 80) { sample(); lastSample = now; }
    if (!disposed && snapshot.playing && !frame) frame = requestFrame(tick);
  };
  const startLoop = () => {
    if (disposed || frame) return;
    lastSample = -Infinity;
    frame = requestFrame(tick);
  };
  const stopLoop = () => {
    if (!frame) return;
    cancelFrame(frame);
    frame = null;
    lastSample = -Infinity;
  };
  const events = {
    loadedmetadata: () => {
      if (media.playbackRate !== snapshot.rate) media.playbackRate = snapshot.rate;
      applySeek();
      sample();
    },
    timeupdate: sample,
    seeking: () => publish({ buffering: snapshot.playing }),
    seeked: () => { sample(); publish({ buffering: false }); },
    play: () => { publish({ playing: true }); startLoop(); },
    playing: () => { publish({ playing: true, buffering: false, error: '' }); startLoop(); },
    waiting: () => publish({ buffering: snapshot.playing }),
    pause: () => { stopLoop(); sample(); publish({ playing: false, buffering: false }); },
    ended: () => { stopLoop(); publish({ time: duration, playing: false, buffering: false }); },
    error: () => { stopLoop(); media.pause(); publish({ playing: false, buffering: false, error: 'Playback could not load. Try Play again.' }); },
    ratechange: () => publish({ rate: media.playbackRate }),
    volumechange: () => { if (!setOutputLevel) publish({ muted: media.muted, volume: media.volume }); },
  };
  for (const [name, handler] of Object.entries(events)) media.addEventListener(name, handler);
  return {
    getSnapshot: () => snapshot,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    async play() {
      const attempt = ++epoch;
      if (snapshot.time >= duration - 0.05) this.seek(0);
      load(); applySeek(); publish({ playing: true, buffering: true, error: '' }); startLoop();
      try {
        await media.play();
        if (disposed || (attempt !== epoch && !snapshot.playing)) media.pause();
      } catch {
        if (!disposed && attempt === epoch) { stopLoop(); publish({ playing: false, buffering: false, error: 'Playback could not start. Try Play again.' }); }
      }
    },
    pause() { ++epoch; stopLoop(); media.pause(); publish({ playing: false, buffering: false }); sample(); },
    seek(time) {
      pendingTime = Math.max(0, Math.min(duration, time));
      publish({ time: pendingTime }); load(); applySeek();
    },
    mute() { updateVolume(snapshot.volume, !snapshot.muted); },
    setVolume(volume) {
      const level = Math.max(0, Math.min(1, volume));
      updateVolume(level, level === 0);
    },
    setRate(rate) { media.defaultPlaybackRate = rate; media.playbackRate = rate; publish({ rate }); },
    dispose() {
      ++epoch; disposed = true; stopLoop();
      for (const [name, handler] of Object.entries(events)) media.removeEventListener(name, handler);
      media.pause(); listeners.clear();
    },
  };
}
