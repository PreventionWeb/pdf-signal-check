// Local assembly only. No API, key, or network. Run after changing clips, music, or scene cues.
import { createServer } from 'vite';
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildTimeline, timelineDuration } from '../src/story/timeline.js';

const root = new URL('../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const audioPath = file => fileURLToPath(new URL(`public/story/audio/${file}`, root));
const sha256File = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const probeDuration = file => Number(execFileSync('ffprobe', [
  '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file,
]).toString().trim());
const roundSec = value => Number(Number(value).toFixed(4));

const DEFAULT_LEVEL = 0.42;
const DEFAULT_MUSIC_MIX_LEVEL = 0.75;
const DEFAULT_DUCKING = {
  threshold: 0.04,
  ratio: 3.5,
  attackMs: 45,
  releaseMs: 950,
  knee: 4,
  detection: 'rms',
  link: 'average',
};
const DEFAULT_EQ = {
  highpassHz: 45,
  lowMidDip: { f: 240, q: 1.1, gainDb: -2 },
  vocalPocketDip: { f: 2400, q: 1.0, gainDb: -3 },
  lowpassHz: 6500,
};

function buildMusicStages({ musicInputIndex, musicDurationSec, totalDurationSec, music }) {
  const stages = [];
  let sourceLabel = `${musicInputIndex}:a`;

  if (musicDurationSec > 0 && musicDurationSec < totalDurationSec) {
    const requestedXfade = music.crossfadeSec ?? 6;
    if (requestedXfade > 0) {
      const xfade = roundSec(Math.min(requestedXfade, Math.min(musicDurationSec * 0.45, Math.max(0.5, musicDurationSec * 0.2))));
      const step = Math.max(0.1, musicDurationSec - xfade);
      const copies = Math.max(2, Math.ceil((totalDurationSec - xfade) / step));
      const splitLabels = Array.from({ length: copies }, (_, i) => `[m${i}]`).join('');
      stages.push(`[${musicInputIndex}:a]asplit=${copies}${splitLabels}`);
      let prev = 'm0';
      for (let i = 1; i < copies; i++) {
        const out = i === copies - 1 ? 'mloop' : `mx${i}`;
        stages.push(`[${prev}][m${i}]acrossfade=d=${xfade}:c1=qsin:c2=qsin[${out}]`);
        prev = out;
      }
      sourceLabel = prev;
    } else {
      const copies = Math.max(2, Math.ceil(totalDurationSec / musicDurationSec));
      const splitLabels = Array.from({ length: copies }, (_, i) => `[m${i}]`).join('');
      stages.push(`[${musicInputIndex}:a]asplit=${copies}${splitLabels}`);
      stages.push(`${splitLabels}concat=n=${copies}:v=0:a=1[mloop]`);
      sourceLabel = 'mloop';
    }
  }

  const eq = music.eq ?? DEFAULT_EQ;
  const fadeInSec = music.fadeInSec ?? 0.4;
  const fadeOutSec = music.fadeOutSec ?? 2.5;
  const musicLevel = music.level ?? DEFAULT_LEVEL;
  const filters = [
    'aresample=24000',
    'aformat=channel_layouts=mono',
    `atrim=duration=${roundSec(totalDurationSec)}`,
    'asetpts=PTS-STARTPTS',
  ];

  if (eq && typeof eq === 'object') {
    const nyquist = 12000;
    if (eq.highpassHz > 0 && eq.highpassHz < nyquist) {
      filters.push(`highpass=f=${eq.highpassHz}:p=2`);
    }
    for (const band of [eq.lowMidDip, eq.vocalPocketDip]) {
      if (band && typeof band === 'object' && band.f > 0 && band.f < nyquist && band.q > 0 && Number.isFinite(band.gainDb) && band.gainDb !== 0) {
        filters.push(`equalizer=f=${band.f}:t=q:w=${band.q}:g=${band.gainDb}`);
      }
    }
    if (eq.lowpassHz > 0 && eq.lowpassHz < nyquist) {
      filters.push(`lowpass=f=${eq.lowpassHz}:p=2`);
    }
  }

  if (fadeInSec > 0 && totalDurationSec > 0) {
    filters.push(`afade=t=in:st=0:d=${roundSec(Math.min(fadeInSec, totalDurationSec))}`);
  }
  if (fadeOutSec > 0 && totalDurationSec > 0) {
    const d = roundSec(Math.min(fadeOutSec, totalDurationSec));
    const st = roundSec(Math.max(0, totalDurationSec - d));
    filters.push(`afade=t=out:st=${st}:d=${d}`);
  }
  filters.push(`volume=${musicLevel}`);
  stages.push(`[${sourceLabel}]${filters.join(',')}[bed]`);
  return stages;
}

function buildSidechain(ducking) {
  const d = { ...DEFAULT_DUCKING, ...(ducking && typeof ducking === 'object' ? ducking : {}) };
  const parts = [
    `threshold=${d.threshold}`,
    `ratio=${d.ratio}`,
    `attack=${d.attackMs}`,
    `release=${d.releaseMs}`,
  ];
  if (d.knee != null) parts.push(`knee=${d.knee}`);
  if (d.detection != null) parts.push(`detection=${d.detection}`);
  if (d.link != null) parts.push(`link=${d.link}`);
  return `sidechaincompress=${parts.join(':')}`;
}

const narration = read('src/story/narration.json');
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
let scenes;
try {
  scenes = (await server.ssrLoadModule('/src/story/scenes.jsx')).scenes(read('src/story/snapshot.json'));
} finally {
  await server.close();
}

const timeline = buildTimeline(scenes, narration.clips, renderToStaticMarkup);
const duration = timelineDuration(timeline);
const music = narration.music || null;
const musicFilePath = music ? audioPath(music.file) : null;
const hasMusic = Boolean(music && musicFilePath && existsSync(musicFilePath));
const musicDurationSec = hasMusic ? probeDuration(musicFilePath) : 0;

const args = ['-y', '-loglevel', 'error'];
for (const scene of scenes) {
  const clip = narration.clips.find(item => item.id === scene.id);
  if (!clip) throw new Error(`Missing clip for scene ${scene.id}`);
  args.push('-i', audioPath(clip.file));
}
if (hasMusic) args.push('-i', musicFilePath);

const graph = timeline.map((scene, i) => {
  const leadIn = scenes[i].narrationLeadInMs;
  const delay = leadIn ? `adelay=${leadIn}:all=1,` : '';
  return `[${i}:a]aresample=24000,${delay}apad,atrim=duration=${scene.duration},asetpts=PTS-STARTPTS[c${i}]`;
});
const joined = `${timeline.map((_, i) => `[c${i}]`).join('')}concat=n=${timeline.length}:v=0:a=1`;
const defaultLevel = DEFAULT_MUSIC_MIX_LEVEL;

if (hasMusic) {
  const musicStages = buildMusicStages({
    musicInputIndex: timeline.length,
    musicDurationSec,
    totalDurationSec: duration,
    music,
  });
  graph.push(
    `${joined},aformat=channel_layouts=mono[voice]`,
    ...musicStages,
    '[voice]asplit=3[spoken][sidechain][speechChannel]',
    `[bed][sidechain]${buildSidechain(music.ducking)}[ducked]`,
    '[ducked]asplit=2[mixedBed][musicChannel]',
    '[spoken][mixedBed]amix=inputs=2:normalize=0,alimiter=limit=0.89:level=0[mix]',
    '[speechChannel]aformat=channel_layouts=mono[speechMono]',
    `[musicChannel]aformat=channel_layouts=mono,volume=${roundSec(1 / defaultLevel)}[musicMono]`,
    '[speechMono][musicMono]join=inputs=2:channel_layout=stereo:map=0.0-FL|1.0-FR[separated]',
  );
} else {
  graph.push(`${joined},aformat=channel_layouts=mono[mix]`);
}

const file = 'soundtrack.mp3';
const separateFile = 'soundtrack-channels.mp3';
const bitrateKbps = 64;
const separateBitrateKbps = 128;

const audioDir = fileURLToPath(new URL('public/story/audio/', root));
const temporary = mkdtempSync(`${audioDir}.soundtrack-`);
const tempOut = `${temporary}/${file}`;
const tempSep = `${temporary}/${separateFile}`;
let sha256, musicMix;

try {
  const outputs = ['-map', '[mix]', '-t', String(duration), '-ac', '1', '-ar', '24000', '-b:a', `${bitrateKbps}k`, tempOut];
  if (hasMusic) {
    // Independent stereo coding keeps L (narration) and R (pre-ducked music) strictly isolated.
    outputs.push('-map', '[separated]', '-t', String(duration), '-ac', '2', '-ar', '24000', '-c:a', 'libmp3lame', '-joint_stereo', '0', '-b:a', `${separateBitrateKbps}k`, tempSep);
  }
  execFileSync('ffmpeg', [...args, '-filter_complex', graph.join(';'), ...outputs]);

  const measured = probeDuration(tempOut);
  if (measured < duration - 0.2) {
    throw new Error(`Soundtrack is ${measured.toFixed(2)} s but the timeline is ${duration.toFixed(2)} s.`);
  }
  sha256 = sha256File(tempOut);

  if (hasMusic) {
    const sepMeasured = probeDuration(tempSep);
    if (sepMeasured < duration - 0.2) {
      throw new Error(`Separated channels soundtrack is ${sepMeasured.toFixed(2)} s but timeline is ${duration.toFixed(2)} s.`);
    }
    musicMix = {
      file: separateFile,
      defaultLevel,
      bitrateKbps: separateBitrateKbps,
      sha256: sha256File(tempSep),
    };
    renameSync(tempSep, audioPath(separateFile));
  }
  renameSync(tempOut, audioPath(file));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}

const inputs = [
  ...narration.clips.map(clip => clip.file),
  ...(hasMusic ? [music.file] : []),
].map(name => ({ file: name, sha256: sha256File(audioPath(name)) }));

writeFileSync(
  new URL('src/story/playback.json', root),
  `${JSON.stringify({
    file,
    duration,
    bitrateKbps,
    timeline,
    inputs,
    sha256,
    ...(musicMix ? { musicMix } : {}),
  }, null, 2)}\n`,
);

const outBytes = statSync(audioPath(file)).size;
console.log(`Built ${file}: ${duration.toFixed(2)} s, ${bitrateKbps} kbit/s (mono, 24000 Hz), ${(outBytes / 1024).toFixed(0)} KB.`);
if (musicMix) {
  const sepBytes = statSync(audioPath(separateFile)).size;
  console.log(`Built ${separateFile}: ${separateBitrateKbps} kbit/s (dual-mono stereo, 24000 Hz), ${(sepBytes / 1024).toFixed(0)} KB.`);
}
