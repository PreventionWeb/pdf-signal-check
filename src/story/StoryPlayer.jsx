import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { scenes as buildScenes } from './scenes.jsx';
import { StoryDefs } from './art.jsx';
import { parseCaption, plainCaption, subtitleAt, subtitleCues } from './caption.js';
import { computeCameraPose, computeTransition, DEFAULT_TRANSITION_MS, formatCameraTransform, playScene } from './motion.js';
import { createMusicMixer } from './music-mixer.js';
import { createPlayback } from './playback.js';
import { sceneAt, formatTime } from './timeline.js';
import playback from './playback.json';
import narration from './narration.json';

export { parseCaption, plainCaption };

const prefersReducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const initialScene = count => {
  const value = Number(new URLSearchParams(globalThis.location?.search).get('scene'));
  return Number.isInteger(value) && value >= 1 && value <= count ? value - 1 : 0;
};
const BASE = import.meta.env.BASE_URL || './';
const LOGO = 'https://assets.undrr.org/logos/undrr/undrr-logo-blue.svg';
const PW_LOGO = 'https://assets.undrr.org/logos/pw/pw-logo.svg';
const CC_STORAGE_KEY = 'psc-story-cc';
const MUSIC_STORAGE_KEY = 'psc-story-music';

function readCcPreference() {
  try { return globalThis.localStorage?.getItem(CC_STORAGE_KEY) === 'on'; }
  catch { return false; }
}
function writeCcPreference(enabled) {
  try { globalThis.localStorage?.setItem(CC_STORAGE_KEY, enabled ? 'on' : 'off'); } catch {}
}
function readMusicPreference(defaultLevel) {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(MUSIC_STORAGE_KEY) || 'null');
    const level = saved?.level;
    return {
      enabled: saved?.enabled !== false,
      level: Number.isFinite(level) && level >= 0 && level <= 1 ? level : defaultLevel,
    };
  } catch {
    return { enabled: true, level: defaultLevel };
  }
}
function writeMusicPreference(music) {
  try { globalThis.localStorage?.setItem(MUSIC_STORAGE_KEY, JSON.stringify(music)); } catch {}
}

// Continuous subtle camera drift across the four chapters (bounded overscan prevents exposed edges).
const CHAPTER_CAMERAS = [
  { still: false, ease: 'smooth', from: { x: 0, y: 0, scale: 1.0 }, to: { x: -0.5, y: -0.25, scale: 1.022 } },
  { still: false, ease: 'smooth', from: { x: -0.5, y: -0.25, scale: 1.022 }, to: { x: 0.5, y: 0.25, scale: 1.018 } },
  { still: false, ease: 'smooth', from: { x: 0.5, y: 0.25, scale: 1.018 }, to: { x: -0.55, y: 0.15, scale: 1.022 } },
  { still: false, ease: 'smooth', from: { x: -0.55, y: 0.15, scale: 1.022 }, to: { x: 0, y: 0, scale: 1.0 } },
];

const Caption = ({ caption }) => parseCaption(caption).map((part, i) =>
  part.tone ? <strong key={i} className={`story-kw story-kw--${part.tone}`}>{part.text}</strong> : <React.Fragment key={i}>{part.text}</React.Fragment>);

/** Local SVG control icons; accessible names belong to the native controls. */
function ControlIcon({ name }) {
  const paths = {
    play: <path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none" />,
    pause: <path d="M8 5v14M16 5v14" strokeWidth="4" />,
    replay: <><path d="M5 8a8 8 0 1 1-1 7M5 3v5h5" /><path d="m10 8 6 4-6 4Z" fill="currentColor" stroke="none" /></>,
    previous: <><path d="M6 5v14" /><path d="m18 5-10 7 10 7Z" fill="currentColor" stroke="none" /></>,
    next: <><path d="M18 5v14" /><path d="m6 5 10 7-10 7Z" fill="currentColor" stroke="none" /></>,
    volume: <><path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14" /></>,
    muted: <><path d="M3 9h4l5-4v14l-5-4H3ZM17 9l5 6m0-6-5 6" /></>,
    cc: <><rect x="2" y="4" width="20" height="16" rx="2.5" /><path d="M10 10a2 2 0 1 0 0 4M17 10a2 2 0 1 0 0 4" /></>,
    settings: <><path d="m10 3-1 3-3 1-3 3 2 2-1 4 4 1 2 4 3-2 4 1 1-4 3-2-2-3 1-4-4-1-2-3Z" /><circle cx="12" cy="12" r="3" /></>,
    fullscreen: <path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6" />,
    exit: <path d="M3 9h6V3m6 0v6h6M9 21v-6H3m12 6v-6h6" />,
  };
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}
function ControlButton({ label, icon, className = 'story-control', ...props }) {
  return <button type="button" className={className} aria-label={label} title={label} {...props}><ControlIcon name={icon} /><span className="story-tooltip" aria-hidden="true">{label}</span></button>;
}

/** The soundtrack is the clock: buffering, seeks, mute and speed cannot move the visuals independently. */
export function StoryPlayer({ data, onCheck, onAbout }) {
  const scenes = useMemo(() => buildScenes(data), [data]);
  const chapters = useMemo(() => scenes.flatMap((item, i) => item.chapter
    ? [{ ...item.chapter, sceneIndex: i, start: playback.timeline[i].start }] : []), [scenes]);
  const initialTime = useRef(playback.timeline[initialScene(scenes.length)].start);
  const defaultMusicLevel = playback.musicMix?.defaultLevel ?? 0.75;
  const [state, setState] = useState({ time: initialTime.current, playing: false, buffering: false, muted: false, volume: 1, rate: 1, error: '', wipeFrom: -1 });
  const [isFullscreen, setFullscreen] = useState(false);
  const [started, setStarted] = useState(false);
  const [reduced, setReduced] = useState(prefersReducedMotion);
  const [ccEnabled, setCcEnabled] = useState(readCcPreference);
  const [music, setMusic] = useState(() => readMusicPreference(defaultMusicLevel));
  const [hasMixer, setHasMixer] = useState(false);

  const stage = useRef(null), audio = useRef(null), controller = useRef(null), mixerRef = useRef(null);
  const player = useRef(null), settings = useRef(null);
  const backdropImg = useRef(null), washLayer = useRef(null), backdropEdges = useRef(null);
  const sceneWrap = useRef(null), scenePrev = useRef(null), ccBox = useRef(null), ccText = useRef(null);
  const sceneAnimations = useRef([]), backdropAnimations = useRef([]);
  const clockAnchor = useRef({ media: -1, perf: 0 });
  const explicitSeekRef = useRef(false);
  const initialMusicRef = useRef(music);
  const mountedRef = useRef({ index: 0, cues: [], ccEnabled: false, started: false, reduced: false, showStill: true, wipeFrom: -1, music, state });

  const index = sceneAt(playback.timeline, state.time), scene = scenes[index];
  const last = index === scenes.length - 1, ended = state.time >= playback.duration - 0.05;
  const chapterIndex = Math.max(0, chapters.findLastIndex(item => state.time >= item.start));
  const chapter = chapters[chapterIndex];
  const sceneTime = state.time - playback.timeline[index].start;
  const showStill = reduced || !started || ((!state.playing || state.buffering) && sceneTime < 0.01);
  const prevIndex = !showStill && state.wipeFrom >= 0 && state.wipeFrom === index - 1 && sceneTime * 1000 < DEFAULT_TRANSITION_MS
    ? state.wipeFrom
    : -1;

  const cues = useMemo(() => subtitleCues(scene.narration || plainCaption(scene.caption), {
    leadInMs: scene.narrationLeadInMs ?? 0,
    durationMs: playback.timeline[index].duration * 1000,
    holdMs: last ? 2000 : 300,
  }), [scene, index, last]);

  mountedRef.current = { index, cues, ccEnabled, started, reduced, showStill, wipeFrom: state.wipeFrom, music, state };

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === player.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  useEffect(() => {
    const dismiss = event => {
      if (settings.current?.open && !settings.current.contains(event.target)) settings.current.open = false;
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  useEffect(() => {
    const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    // Imperative <audio> per effect avoids React 19 StrictMode / Activity rebinding a closed AudioContext source.
    const media = document.createElement('audio');
    media.preload = 'none';
    audio.current = media;
    const separateFile = playback.musicMix?.file;
    const initialMusic = initialMusicRef.current;
    const mixer = separateFile
      ? createMusicMixer(media, initialMusic.enabled ? initialMusic.level : 0)
      : null;
    mixerRef.current = mixer;
    setHasMixer(Boolean(mixer));
    const onMediaPlay = () => mixer?.resume();
    media.addEventListener('play', onMediaPlay);
    const audioFile = mixer ? separateFile : playback.file;
    const owner = createPlayback(media, {
      url: new URL(`${BASE}story/audio/${audioFile}`, document.baseURI).href,
      duration: playback.duration,
      initialTime: initialTime.current,
      setOutputLevel: mixer?.setOutputLevel,
    });
    controller.current = owner;
    let lastIndex = sceneAt(playback.timeline, initialTime.current);
    let wipeFrom = -1;
    const unsubscribe = owner.subscribe(() => {
      const next = owner.getSnapshot();
      const nextIndex = sceneAt(playback.timeline, next.time);
      const localMs = (next.time - playback.timeline[nextIndex].start) * 1000;
      if (explicitSeekRef.current) {
        wipeFrom = -1;
      } else if (next.playing && nextIndex === lastIndex + 1 && localMs >= 0 && localMs < DEFAULT_TRANSITION_MS) {
        wipeFrom = lastIndex;
      } else if (nextIndex !== lastIndex || localMs < 0 || localMs >= DEFAULT_TRANSITION_MS) {
        wipeFrom = -1;
      }
      lastIndex = nextIndex;
      setState({ ...next, wipeFrom });
    });
    return () => {
      unsubscribe();
      media.removeEventListener('play', onMediaPlay);
      owner.dispose();
      controller.current = null;
      media.removeAttribute('src');
      media.load();
      audio.current = null;
      mixer?.dispose();
      mixerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden && mountedRef.current.state.playing) mixerRef.current?.resume();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const applyVisuals = globalTime => {
    const { index: curIndex, cues: curCues, ccEnabled: curCc, started: curStarted, showStill: curStill, wipeFrom: curWipeFrom } = mountedRef.current;
    const allowMotion = !curStill;
    const activeIndex = sceneAt(playback.timeline, globalTime);
    const localMs = Math.max(0, (globalTime - playback.timeline[curIndex].start) * 1000);

    if (activeIndex === curIndex) {
      for (const animation of sceneAnimations.current) animation.currentTime = localMs;
    } else {
      const clampedMs = activeIndex > curIndex ? playback.timeline[curIndex].duration * 1000 : 0;
      for (const animation of sceneAnimations.current) animation.currentTime = clampedMs;
    }
    for (const animation of backdropAnimations.current) animation.currentTime = globalTime * 1000;

    // Continuous chapter camera drift on GPU-composited ground + wash layers only.
    const cIdx = Math.max(0, chapters.findLastIndex(item => globalTime >= item.start));
    const chStart = chapters[cIdx]?.start ?? 0;
    const chEnd = chapters[cIdx + 1]?.start ?? playback.duration;
    const chDurMs = Math.max(1, (chEnd - chStart) * 1000);
    const chLocalMs = Math.max(0, (globalTime - chStart) * 1000);
    const pose = allowMotion
      ? computeCameraPose(CHAPTER_CAMERAS[cIdx] || CHAPTER_CAMERAS[0], chLocalMs, chDurMs)
      : { x: 0, y: 0, scale: 1 };
    const camTransform = allowMotion ? formatCameraTransform(pose) : 'none';
    if (backdropImg.current && backdropImg.current.style.transform !== camTransform) {
      backdropImg.current.style.transform = camTransform;
    }
    if (washLayer.current && washLayer.current.style.transform !== camTransform) {
      washLayer.current.style.transform = camTransform;
    }

    // Clock-sampled paper-wipe transition only across natural scene boundaries while playing.
    const tr = (curWipeFrom >= 0 && curWipeFrom === curIndex - 1 && activeIndex === curIndex && allowMotion)
      ? computeTransition('paper-wipe', localMs, DEFAULT_TRANSITION_MS, { sharedBackdrop: true })
      : { active: false };
    if (tr.active && scenePrev.current && sceneWrap.current) {
      if (scenePrev.current.hidden) scenePrev.current.hidden = false;
      scenePrev.current.style.clipPath = tr.outgoing.clipPath;
      scenePrev.current.style.opacity = tr.outgoing.opacity;
      sceneWrap.current.style.clipPath = tr.incoming.clipPath;
      sceneWrap.current.style.filter = tr.incoming.filter;
    } else {
      if (scenePrev.current && !scenePrev.current.hidden) {
        scenePrev.current.hidden = true;
        scenePrev.current.style.clipPath = '';
        scenePrev.current.style.opacity = '';
      }
      if (sceneWrap.current) {
        if (sceneWrap.current.style.clipPath) sceneWrap.current.style.clipPath = '';
        if (sceneWrap.current.style.filter) sceneWrap.current.style.filter = '';
      }
    }

    const cueText = curCc && curStarted ? subtitleAt(curCues, localMs) : '';
    if (ccText.current && ccText.current.textContent !== cueText) ccText.current.textContent = cueText;
    if (ccBox.current) ccBox.current.hidden = !cueText;
  };

  const sampleClockTime = () => {
    const { state: curState } = mountedRef.current;
    if (!curState.playing || curState.buffering) return curState.time;
    const media = audio.current;
    if (media && !media.seeking && media.readyState > 0) {
      const raw = media.currentTime;
      const now = performance.now();
      const rate = media.playbackRate || curState.rate || 1;
      if (clockAnchor.current.media < 0 || raw !== clockAnchor.current.media) {
        clockAnchor.current = { media: raw, perf: now };
      }
      const elapsed = Math.max(0, (now - clockAnchor.current.perf) / 1000) * rate;
      return Math.min(playback.duration, Math.min(clockAnchor.current.media + 0.08 * rate, clockAnchor.current.media + elapsed));
    }
    return curState.time;
  };

  useLayoutEffect(() => {
    const edges = backdropEdges.current, bounds = stage.current;
    if (!edges || !bounds) return;
    for (const animation of backdropAnimations.current) animation.cancel();
    playScene(edges, { motion: !showStill, bounds });
    const animations = edges.getAnimations({ subtree: true });
    backdropAnimations.current = animations;
    for (const animation of animations) animation.pause();
    return () => {
      for (const animation of animations) animation.cancel();
      if (backdropAnimations.current === animations) backdropAnimations.current = [];
    };
  }, [reduced, started, showStill]);

  useLayoutEffect(() => {
    const element = sceneWrap.current, bounds = stage.current;
    if (!element || !bounds) return;
    element.style.clipPath = '';
    element.style.transform = '';
    element.style.opacity = '';
    element.style.filter = '';
    for (const animation of sceneAnimations.current) animation.cancel();
    playScene(element, { motion: !showStill, bounds });
    // Keep ownership after an entry ends: getAnimations() omits non-filling finished effects,
    // but a backward seek still needs to sample those same animations before their cue.
    const animations = element.getAnimations({ subtree: true });
    sceneAnimations.current = animations;
    for (const animation of animations) animation.pause();
    return () => {
      for (const animation of animations) animation.cancel();
      if (sceneAnimations.current === animations) sceneAnimations.current = [];
    };
  }, [index, reduced, started, showStill]);

  useEffect(() => {
    if (started || initialTime.current > 0) {
      const url = new URL(location.href); url.searchParams.set('scene', index + 1); history.replaceState(null, '', url);
    }
  }, [index, started]);

  useLayoutEffect(() => {
    applyVisuals(sampleClockTime());
  }, [index, reduced, started, showStill, ccEnabled, state.wipeFrom]);

  useLayoutEffect(() => {
    if (!state.playing || state.buffering) applyVisuals(state.time);
  }, [state.time, state.playing, state.buffering]);

  useEffect(() => {
    if (!state.playing || state.buffering) {
      clockAnchor.current.media = -1;
      return;
    }
    let raf = 0;
    const step = () => {
      applyVisuals(sampleClockTime());
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state.playing, state.buffering, chapters]);

  const seek = time => {
    clockAnchor.current.media = -1;
    setStarted(true);
    explicitSeekRef.current = true;
    try { controller.current?.seek(time); }
    finally { explicitSeekRef.current = false; }
  };
  const go = next => seek(playback.timeline[Math.max(0, Math.min(scenes.length - 1, next))].start);
  const togglePlay = () => {
    setStarted(true);
    if (state.playing) controller.current?.pause();
    else { mixerRef.current?.resume(); controller.current?.play(); }
  };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else player.current.requestFullscreen?.().catch(() => {});
  };
  const leaveFullscreenThen = callback => async () => {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    callback?.();
  };
  const toggleMute = () => {
    if (state.volume === 0) controller.current?.setVolume(1); else controller.current?.mute();
  };
  const toggleCc = () => {
    const next = !mountedRef.current.ccEnabled;
    mountedRef.current.ccEnabled = next;
    setCcEnabled(next);
    writeCcPreference(next);
  };
  const updateMusic = patch => {
    const next = { ...mountedRef.current.music, ...patch };
    mountedRef.current.music = next;
    setMusic(next);
    mixerRef.current?.setMusicLevel(next.enabled ? next.level : 0);
    writeMusicPreference(next);
  };
  const onKeyDown = event => {
    if (event.key === 'Escape' && settings.current?.open) {
      settings.current.open = false; settings.current.querySelector('summary').focus(); event.preventDefault(); return;
    }
    if (event.target.closest('.story-settings-panel, .story-transcript, .story-cta')) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, select, textarea')) return;
    if (event.key.toLowerCase() === 'j') { event.preventDefault(); seek(state.time - 10); }
    if (event.key.toLowerCase() === 'l') { event.preventDefault(); seek(state.time + 10); }
    if (event.key === 'Home') { event.preventDefault(); seek(0); }
    if (event.key === 'End') { event.preventDefault(); seek(playback.duration); }
    if (event.key === 'ArrowRight') { event.preventDefault(); seek(state.time + 5); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); seek(state.time - 5); }
    if ((event.key === ' ' && !event.target.closest('button, a, summary')) || event.key.toLowerCase() === 'k') { event.preventDefault(); togglePlay(); }
    if (event.key.toLowerCase() === 'm') { event.preventDefault(); toggleMute(); }
    if (event.key.toLowerCase() === 'c') { event.preventDefault(); toggleCc(); }
    if (event.key.toLowerCase() === 'f') { event.preventDefault(); fullscreen(); }
  };

  return <section ref={player} tabIndex="0" className="story-player" aria-label="Story" aria-roledescription="story player" aria-describedby="story-keyboard-help" onKeyDown={onKeyDown}>
    <StoryDefs />
    <div className="story-frame">
      <div className="story-video">
      <div className="story-brand"><img className="story-logo" src={LOGO} alt="UNDRR" width="425" height="64" /><img className="story-logo story-pw-logo" src={PW_LOGO} alt="PreventionWeb" width="277" height="38" /></div>
      <div className="story-stage" ref={stage} onClick={togglePlay} role="group" aria-roledescription="scene" aria-label={`Scene ${index + 1} of ${scenes.length}: ${scene.label}`}>
        <div className="story-backdrop" aria-hidden="true">
          <img ref={backdropImg} className="story-backdrop-img" src={`${BASE}story/images/paper-ground.jpg`} alt="" />
          <div ref={washLayer} className="story-wash-layer" data-chapter={chapter.number} aria-hidden="true" />
          <div ref={backdropEdges} className="story-backdrop-edges" aria-hidden="true">
            <img className="story-backdrop-edge story-backdrop-edge--left" src={`${BASE}story/images/paper-edge-left.webp`} data-anim="edge-left" data-delay="80" data-dur="700" alt="" />
            <img className="story-backdrop-edge story-backdrop-edge--right" src={`${BASE}story/images/paper-edge-right.webp`} data-anim="edge-right" data-delay="270" data-dur="780" alt="" />
            <img className="story-backdrop-edge story-backdrop-edge--bottom" src={`${BASE}story/images/paper-edge-bottom.webp`} data-anim="edge-bottom" data-delay="490" data-dur="760" alt="" />
          </div>
          <div className="story-grain-layer" aria-hidden="true" />
        </div>
        <div ref={scenePrev} className="story-scene-prev" hidden={prevIndex < 0} aria-hidden="true">{prevIndex >= 0 ? scenes[prevIndex].stage : null}</div>
        <div ref={sceneWrap} key={scene.id} className="story-scene">{scene.stage}</div>
        <div ref={ccBox} className="story-cc" aria-live="off" hidden>
          <span ref={ccText} className="story-cc-text" />
        </div>
        <p className="mg-u-sr-only">{scene.describe}</p>
        {!started && <button type="button" className="story-start" aria-label="Play video" onClick={event => { event.stopPropagation(); togglePlay(); }}><ControlIcon name="play" /></button>}
      </div>
      <div className="story-controls" role="group" aria-label="Playback controls">
        <label className="story-scrubber">
          <span className="mg-u-sr-only">Playback position</span>
          <input type="range" min="0" max={playback.duration} step="0.1" value={state.time}
            style={{ '--progress': `${state.time / playback.duration * 100}%` }}
            onChange={event => seek(Number(event.target.value))}
            aria-valuetext={`${formatTime(state.time)} of ${formatTime(playback.duration)}: ${chapter.title}, ${scene.label}`} />
          <span className="story-chapter-marks" aria-hidden="true">{chapters.slice(1).map(item => <span key={item.number} style={{ left: `${item.start / playback.duration * 100}%` }} />)}</span>
        </label>
        <div className="story-control-row">
          <ControlButton label={state.playing ? 'Pause' : ended ? 'Replay' : 'Play'} icon={state.playing ? 'pause' : ended ? 'replay' : 'play'} aria-keyshortcuts="Space K" onClick={togglePlay} />
          <ControlButton label="Previous chapter" icon="previous" onClick={() => go(chapters[chapterIndex - 1].sceneIndex)} disabled={chapterIndex === 0} />
          <ControlButton label="Next chapter" icon="next" onClick={() => go(chapters[chapterIndex + 1].sceneIndex)} disabled={chapterIndex === chapters.length - 1} />
          <div className="story-sound">
            <ControlButton label={state.muted || state.volume === 0 ? 'Unmute' : 'Mute'} icon={state.muted || state.volume === 0 ? 'muted' : 'volume'} aria-keyshortcuts="M" onClick={toggleMute} />
            <label className="story-volume"><span className="mg-u-sr-only">Volume</span>
              <input aria-label="Volume" type="range" min="0" max="1" step="0.05" value={state.muted ? 0 : state.volume}
                aria-valuetext={`${Math.round((state.muted ? 0 : state.volume) * 100)} per cent`}
                onChange={event => controller.current?.setVolume(Number(event.target.value))} />
            </label>
          </div>
          <span className="story-progress" aria-hidden="true">{formatTime(state.time)} / {formatTime(playback.duration)}</span>
          <div className="story-control-spacer" />
          <ControlButton className="story-control story-cc-toggle" label={ccEnabled ? 'Hide closed captions' : 'Show closed captions'} icon="cc" aria-pressed={ccEnabled} aria-keyshortcuts="C" onClick={toggleCc} />
          <details className="story-settings" ref={settings}>
            <summary className="story-control" aria-label="Playback settings" title="Playback settings"><ControlIcon name="settings" /><span className="story-tooltip" aria-hidden="true">Settings</span></summary>
            <div className="story-settings-panel">
              <label className="story-speed">Playback speed
                <select aria-label="Playback speed" value={state.rate} onChange={event => controller.current?.setRate(Number(event.target.value))}>
                  {[0.75, 1, 1.25, 1.5, 2].map(rate => <option key={rate} value={rate}>{rate === 1 ? 'Normal' : `${rate}×`}</option>)}
                </select>
              </label>
              <label className="story-settings-volume">Volume
                <input aria-label="Volume in settings" type="range" min="0" max="1" step="0.05" value={state.muted ? 0 : state.volume}
                  aria-valuetext={`${Math.round((state.muted ? 0 : state.volume) * 100)} per cent`}
                  onChange={event => controller.current?.setVolume(Number(event.target.value))} />
              </label>
              {hasMixer && <div className="story-music">
                <label className="story-music-toggle">
                  <input type="checkbox" checked={music.enabled} onChange={event => updateMusic({ enabled: event.target.checked })} />
                  Background music
                </label>
                <label>Music volume
                  <input className="story-music-level" aria-label="Music volume" type="range" min="0" max="1" step="0.05"
                    value={music.level} disabled={!music.enabled}
                    aria-valuetext={`${Math.round(music.level * 100)} per cent`}
                    onChange={event => updateMusic({ level: Number(event.target.value) })} />
                </label>
              </div>}
              <label>Chapter
                <select aria-label="Chapter" value={chapterIndex} onChange={event => go(chapters[Number(event.target.value)].sceneIndex)}>
                  {chapters.map((item, i) => <option key={item.number} value={i}>{item.number}. {item.title}</option>)}
                </select>
              </label>
              <label>Scene
                <select aria-label="Scene" value={index} onChange={event => go(Number(event.target.value))}>
                  {scenes.map((item, i) => <option key={item.id} value={i}>{i + 1}. {item.label}</option>)}
                </select>
              </label>
              <p id="story-keyboard-help">Keyboard: Space or K to play/pause; ←/→ seek 5 seconds; J/L seek 10 seconds; M mutes; C toggles captions; F opens fullscreen; Home/End seek to start/end. Escape closes settings.</p>
            </div>
          </details>
          <ControlButton label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'} icon={isFullscreen ? 'exit' : 'fullscreen'} aria-keyshortcuts="F" onClick={fullscreen} />
        </div>
      </div>
      </div>
      <div className="story-caption-row">
        <p id="story-caption" className="story-caption" aria-live="polite"><Caption key={scene.id} caption={scene.caption} /></p>
        {last && <div className="story-cta">
          <button type="button" className="mg-button mg-button-primary" onClick={leaveFullscreenThen(onCheck)}>Check your own PDF</button>
          <button type="button" className="mg-button mg-button-secondary mg-button-outline" onClick={leaveFullscreenThen(onAbout)}>Why this matters</button>
        </div>}
        {last && <p className="story-launch-url">PreventionWeb.net/signal-check</p>}
      </div>
    </div>
    <p className="story-playback-status" role="status">{state.error || (state.buffering ? 'Loading playback…' : `Chapter ${chapter.number} of ${chapters.length}: ${chapter.title}, Scene ${index + 1} of ${scenes.length}: ${scene.label}`)}</p>
    {reduced && <p className="story-note">Your device is set to reduce motion, so each scene is shown as a still. Playback and audio follow the same timeline.</p>}
    <details className="mg-details story-transcript">
      <summary>Read the transcript</summary>
      {chapters.map((item, c) => <div key={item.number} className="story-transcript-chapter">
        <h3>Chapter {item.number}: {item.title}</h3>
        <ol>{scenes.slice(item.sceneIndex, chapters[c + 1]?.sceneIndex ?? scenes.length).map((entry, offset) => <li key={entry.id}>
          <h4>{item.sceneIndex + offset + 1}. {entry.label}</h4>
          <p><strong>Caption:</strong> {plainCaption(entry.caption)}</p>
          <p><strong>Narration:</strong> {entry.narration}</p>
          <p className="story-describe"><strong>On screen:</strong> {entry.describe}</p>
        </li>)}</ol>
      </div>)}
      <p className="story-describe">The archival paper backdrop, props, figure, and icon illustrations are AI-generated cut-paper images (Nano Banana Pro, <code>google/gemini-3-pro-image</code>, and Nano Banana 2).{` The narration is a synthetic voice (${narration.voiceNote}).${narration.music?.note ? ` The background music is AI-generated (${narration.music.note}).` : ''}`}</p>
    </details>
  </section>;
}
