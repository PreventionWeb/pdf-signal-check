// The media stream carries narration on the left and ducked music on the right.
// Mix both to mono before output so they share the centre on headphones and speakers.
export function createMusicMixer(media, musicVolume, { AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext } = {}) {
  if (!AudioContext) return null;
  let context;
  try {
    context = new AudioContext();
    const channels = context.createChannelSplitter(2);
    const music = context.createGain();
    const output = context.createGain();
    music.gain.value = musicVolume;
    channels.connect(output, 0);
    channels.connect(music, 1);
    music.connect(output);
    output.connect(context.destination);
    context.createMediaElementSource(media).connect(channels);
    const setGain = (node, value) => {
      const now = context.currentTime;
      node.gain.cancelScheduledValues?.(now);
      if (context.state === 'running') {
        node.gain.setTargetAtTime(value, now, 0.015);
      } else {
        node.gain.setValueAtTime?.(value, now);
        node.gain.value = value;
      }
    };
    return {
      resume: () => context.resume().catch(() => {}),
      setMusicLevel: value => setGain(music, value),
      setOutputLevel: value => setGain(output, value),
      dispose: () => context.close().catch(() => {}),
    };
  } catch {
    context?.close().catch(() => {});
    return null;
  }
}
