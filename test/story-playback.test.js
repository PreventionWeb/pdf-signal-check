import { expect, it } from 'vitest';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { renderToStaticMarkup } from 'react-dom/server';
import { scenes } from '../src/story/scenes.jsx';
import { buildTimeline, sceneAt, timelineDuration } from '../src/story/timeline.js';
import { createPlayback } from '../src/story/playback.js';
import { createMusicMixer } from '../src/story/music-mixer.js';
import { computeCameraPose, computeTransition, formatCameraTransform } from '../src/story/motion.js';
import { parseCaption, plainCaption, subtitleAt, subtitleCues } from '../src/story/caption.js';

class Media extends EventTarget {
  currentTime = 0; readyState = 0; muted = false; volume = 1; playbackRate = 1; defaultPlaybackRate = 1; paused = true; src = ''; error = null;
  getAttribute() { return this.src; }
  removeAttribute(name) { if (name === 'src') this.src = ''; }
  load() {
    this.loads = (this.loads || 0) + 1;
    if (this.playbackRate !== this.defaultPlaybackRate) {
      this.playbackRate = this.defaultPlaybackRate;
      this.emit('ratechange');
    }
  }
  play() { this.paused = false; this.dispatchEvent(new Event('play')); return this.pendingPlay || Promise.resolve(); }
  pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  emit(name) { this.dispatchEvent(new Event(name)); }
}
function setup(initialTime = 0) {
  const media = new Media(); let frame = null, schedules = 0, cancels = 0;
  const player = createPlayback(media, { url: '/soundtrack.mp3', duration: 109, initialTime,
    requestFrame: callback => { schedules += 1; frame = callback; return schedules; },
    cancelFrame: () => { cancels += 1; frame = null; } });
  return { media, player, tick: now => frame?.(now), counts: () => ({ schedules, cancels, active: Boolean(frame) }) };
}

it('holds at media time during buffering and keeps paused seeks exact', async () => {
  const { media, player, tick } = setup(20);
  expect(media.loads).toBeUndefined(); // No startup request or autoplay.
  await player.play();
  expect(player.getSnapshot()).toMatchObject({ time: 20, playing: true, buffering: true });
  media.readyState = 4; media.emit('loadedmetadata');
  expect(media.currentTime).toBe(20);
  media.emit('playing'); media.currentTime = 21.5; tick(100);
  media.emit('waiting'); tick(5000);
  expect(player.getSnapshot()).toMatchObject({ time: 21.5, buffering: true });
  player.pause(); player.seek(65.25); tick(6000);
  expect(player.getSnapshot()).toMatchObject({ time: 65.25, playing: false });
  expect(media.currentTime).toBe(65.25);
  player.dispose();
});

it('mute and rate change never reset position; seeks and replay use the same media', async () => {
  const { media, player, tick } = setup();
  media.readyState = 4;
  player.seek(50); await player.play();
  player.mute(); player.setRate(2); tick(100);
  expect(player.getSnapshot()).toMatchObject({ time: 50, muted: true, rate: 2, playing: true });
  player.setVolume(0.4); expect(player.getSnapshot()).toMatchObject({ time: 50, volume: 0.4, muted: false });
  player.seek(200); expect(media.currentTime).toBe(109);
  media.emit('ended'); expect(player.getSnapshot()).toMatchObject({ time: 109, playing: false });
  await player.play(); expect(media.currentTime).toBe(0);
  player.seek(-10); expect(media.currentTime).toBe(0);
  player.dispose();
});

it('pause and disposal reject late play completions and remove event ownership', async () => {
  const { media, player, tick } = setup();
  let resolve; media.pendingPlay = new Promise(done => { resolve = done; });
  const pending = player.play(); player.pause(); resolve(); await pending;
  expect(media.paused).toBe(true);
  player.dispose(); const snapshot = player.getSnapshot();
  media.currentTime = 99; media.emit('playing'); tick(1000);
  expect(player.getSnapshot()).toBe(snapshot);
});

it('a failed play is visible and never advances a silent animation clock', async () => {
  const { media, player, tick } = setup();
  media.pendingPlay = Promise.reject(new Error('blocked'));
  await player.play(); tick(1000);
  expect(player.getSnapshot()).toMatchObject({ time: 0, playing: false, buffering: false });
  expect(player.getSnapshot().error).toContain('Try Play again');
  player.dispose();
});

it('preserves playback speed chosen before Play or across a load retry', async () => {
  const { media, player } = setup();
  player.setRate(1.5);
  expect(player.getSnapshot().rate).toBe(1.5);
  expect(media.defaultPlaybackRate).toBe(1.5);
  await player.play();
  media.readyState = 4; media.emit('loadedmetadata');
  expect(media.playbackRate).toBe(1.5);
  expect(player.getSnapshot().rate).toBe(1.5);
  media.error = { code: 4 }; media.emit('error');
  media.error = null;
  await player.play();
  media.emit('loadedmetadata');
  expect(media.playbackRate).toBe(1.5);
  expect(player.getSnapshot().rate).toBe(1.5);
  player.dispose();
});

it('runs the sampling loop only while playing', async () => {
  const { media, player, counts } = setup();
  expect(counts()).toEqual({ schedules: 0, cancels: 0, active: false });
  await player.play();
  expect(counts()).toEqual({ schedules: 1, cancels: 0, active: true });
  player.pause();
  expect(counts()).toEqual({ schedules: 1, cancels: 1, active: false });
  await player.play();
  expect(counts()).toEqual({ schedules: 2, cancels: 1, active: true });
  media.readyState = 4; media.emit('ended');
  expect(counts()).toEqual({ schedules: 2, cancels: 2, active: false });
  player.dispose();
});

it('keeps the assembled soundtrack, scene cues and source audio in step', async () => {
  const read = async name => JSON.parse(await readFile(new URL(`../src/story/${name}`, import.meta.url)));
  const [snapshot, narration, playback] = await Promise.all(['snapshot.json', 'narration.json', 'playback.json'].map(read));
  const timeline = buildTimeline(scenes(snapshot), narration.clips, renderToStaticMarkup);
  expect(playback.timeline).toEqual(timeline);
  expect(playback.duration).toBeCloseTo(timelineDuration(timeline), 3);
  for (const input of [...playback.inputs, playback, ...(playback.musicMix ? [playback.musicMix] : [])]) {
    const bytes = await readFile(new URL(`../public/story/audio/${input.file}`, import.meta.url));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(input.sha256);
  }
  expect((await stat(new URL(`../public/story/audio/${playback.file}`, import.meta.url))).size).toBeLessThan(2_097_152);
  if (playback.musicMix) {
    expect((await stat(new URL(`../public/story/audio/${playback.musicMix.file}`, import.meta.url))).size).toBeLessThan(3_145_728);
  }
  for (const [index, scene] of timeline.entries()) {
    expect(sceneAt(timeline, scene.start)).toBe(index);
    expect(sceneAt(timeline, scene.start + scene.duration - 0.001)).toBe(index);
  }
});

it('gives chapter cards reading time while letting longer narration finish', () => {
  const card = { id: 'chapter', isChapterCard: true, minDuration: 3.5, stage: null };
  const after = { id: 'after', stage: null };
  expect(buildTimeline([card, after], [{ id: 'chapter', duration: 2 }, { id: 'after', duration: 1 }], () => '').at(0).duration).toBe(3.5);
  expect(buildTimeline([card, after], [{ id: 'chapter', duration: 5 }, { id: 'after', duration: 1 }], () => '').at(0).duration).toBe(5.3);
});

it('accounts for narrationLeadInMs and closingHoldSec in timeline durations', () => {
  const timeline = buildTimeline(
    [
      { id: 'intro', narrationLeadInMs: 1100, stage: null },
      { id: 'outro', final: true, stage: null },
    ],
    [
      { id: 'intro', duration: 3.67 },
      { id: 'outro', duration: 4.0 },
    ],
    () => '',
  );
  expect(timeline[0].duration).toBe(5.07);
  expect(timeline[1].duration).toBe(6.0);
  expect(timeline[1].start).toBe(5.07);
  const lastOnly = buildTimeline([{ id: 'x', narrationLeadInMs: 500, stage: null }], [{ id: 'x', duration: 3.0 }], () => '', { closingHoldSec: 2.0 });
  expect(lastOnly[0].duration).toBe(5.5);
});

it('computes clock-sampled paper-wipe transitions and GPU camera poses', () => {
  const at0 = computeTransition('paper-wipe', 0, 450);
  expect(at0.active).toBe(true);
  expect(at0.incoming.clipPath).toBe('inset(0 100.000% 0 0)');
  expect(at0.incoming.filter).toContain('drop-shadow(');
  expect(at0.outgoing.clipPath).toBe('');

  const midShared = computeTransition('paper-wipe', 225, 450, { sharedBackdrop: true });
  expect(midShared.active).toBe(true);
  expect(midShared.incoming.clipPath).toBe('inset(0 12.500% 0 0)');
  expect(midShared.outgoing.clipPath).toBe('inset(0 0 0 87.500%)');

  expect(computeTransition('paper-wipe', 450, 450)).toEqual({ active: false });
  expect(computeTransition('paper-wipe', -1, 450)).toEqual({ active: false });

  const cam = { still: false, ease: 'smooth', from: { x: 0, y: 0, scale: 1 }, to: { x: -0.5, y: 0.25, scale: 1.022 } };
  expect(formatCameraTransform(computeCameraPose(cam, 0, 1000))).toBe('none');
  expect(formatCameraTransform(computeCameraPose(cam, 1000, 1000))).toBe('translate3d(-0.500%, 0.250%, 0) scale(1.02200)');
});

it('wires dual-channel Web Audio mixing and degrades gracefully when unavailable', () => {
  const connections = [], targets = [], values = [], cancellations = [];
  const node = name => ({
    name,
    connect: (target, channel) => connections.push([name, target.name, channel]),
    gain: {
      value: 1,
      setTargetAtTime: value => targets.push([name, value]),
      setValueAtTime: value => values.push([name, value]),
      cancelScheduledValues: time => cancellations.push([name, time]),
    },
  });
  const media = {}, music = node('music'), master = node('master');
  let closed = false, contextState = 'suspended';
  class FakeAudioContext {
    destination = node('speakers');
    gains = [music, master];
    currentTime = 2;
    get state() { return contextState; }
    createMediaElementSource(input) { expect(input).toBe(media); return node('media'); }
    createChannelSplitter(count) { expect(count).toBe(2); return node('channels'); }
    createGain() { return this.gains.shift(); }
    close() { closed = true; return Promise.resolve(); }
    resume() { contextState = 'running'; return Promise.resolve(); }
  }
  const mixer = createMusicMixer(media, 0.75, { AudioContext: FakeAudioContext });
  expect(music.gain.value).toBe(0.75);
  expect(connections).toEqual([
    ['channels', 'master', 0],
    ['channels', 'music', 1],
    ['music', 'master', undefined],
    ['master', 'speakers', undefined],
    ['media', 'channels', undefined],
  ]);
  // While suspended, updates apply immediately without a ramp from 1.0 -> 0 on resume.
  mixer.setMusicLevel(0);
  mixer.setOutputLevel(0);
  expect(targets).toEqual([]);
  expect(values).toEqual([['music', 0], ['master', 0]]);
  expect(music.gain.value).toBe(0);
  expect(master.gain.value).toBe(0);
  expect(cancellations).toEqual([['music', 2], ['master', 2]]);

  // Once running, gain changes ramp smoothly via setTargetAtTime.
  mixer.resume();
  mixer.setMusicLevel(0.25);
  mixer.setOutputLevel(0.5);
  expect(targets).toEqual([['music', 0.25], ['master', 0.5]]);
  mixer.dispose();
  expect(closed).toBe(true);

  expect(createMusicMixer(media, 0.75, { AudioContext: null })).toBeNull();
  expect(createMusicMixer(media, 0.75, { AudioContext: class { constructor() { throw new Error('blocked'); } } })).toBeNull();
});

it('routes volume and mute through setOutputLevel without altering media element state', () => {
  const media = new Media();
  const levels = [];
  const player = createPlayback(media, {
    url: '/soundtrack-channels.mp3',
    duration: 100,
    setOutputLevel: value => levels.push(value),
    requestFrame: () => 1,
    cancelFrame: () => {},
  });
  player.mute();
  expect(media.muted).toBe(false);
  expect(player.getSnapshot().muted).toBe(true);
  player.setVolume(0.4);
  expect(media.volume).toBe(1);
  expect(media.muted).toBe(false);
  media.muted = true;
  media.volume = 0.2;
  media.emit('volumechange');
  expect(player.getSnapshot()).toMatchObject({ muted: false, volume: 0.4 });
  expect(levels).toEqual([0, 0.4]);
  player.dispose();
});

it('builds timed closed-caption cues across lead-in and sentence boundaries', () => {
  expect(parseCaption('Can [everyone|purple] see [this]?')).toEqual([
    { text: 'Can ' }, { text: 'everyone', tone: 'purple' }, { text: ' see ' }, { text: 'this', tone: 'purple' }, { text: '?' },
  ]);
  expect(plainCaption('A [bar chart|teal] shows it.')).toBe('A bar chart shows it.');

  const cues = subtitleCues('Your report says it. But can everyone understand it?', {
    leadInMs: 1100,
    durationMs: 5070,
    holdMs: 300,
  });
  expect(cues).toHaveLength(2);
  expect(cues[0]).toMatchObject({ text: 'Your report says it.', start: 0 });
  expect(cues[1].text).toBe('But can everyone understand it?');
  expect(cues[1].start).toBeGreaterThan(2200);
  expect(cues[1].start).toBeLessThan(3000);
  expect(cues[1].end).toBe(Infinity);
  expect(subtitleAt(cues, 0)).toBe('Your report says it.');
  expect(subtitleAt(cues, 1500)).toBe('Your report says it.');
  expect(subtitleAt(cues, 3200)).toBe('But can everyone understand it?');
  expect(subtitleAt([], 100)).toBe('');

  const longClause = subtitleCues(
    'Important research findings vanish quickly and leave busy readers with broken tables on their screens.',
    { durationMs: 6000 },
  );
  expect(longClause).toHaveLength(2);
  expect(longClause[0].text).not.toMatch(/\band$/i);
  expect(longClause[1].text).toMatch(/^and /i);
});
