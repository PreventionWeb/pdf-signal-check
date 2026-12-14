// Generate the story's optional narration as static MP3 files. Run with the key in the environment, e.g.
//   node --env-file=<path-to-.env> scripts/generate-story-narration.mjs
// The key is only sent to OpenRouter and never written anywhere. Clips whose text, model, voice, settings, and bitrate
// are unchanged are kept, so a re-run only pays for edited lines (or pass --scene <id> --force for a retake).
// Needs ffmpeg/ffprobe on PATH (mono 24 kHz, 64 kbit/s MP3, loudness-normalised to -16 LUFS).
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { storyScript } from '../src/story/script.js';

export const MODEL = 'microsoft/mai-voice-2.1';
export const VOICE = 'en-GB-Emily:MAI-Voice-2.1';
export const VOICE_SETTINGS = { style: 'narrator', styledegree: 1.0 };
export const BITRATE = '64k';
export const SAMPLE_RATE = 24000;
export const LOUDNESS_LUFS = -16;

const root = new URL('../', import.meta.url);
const audioDir = fileURLToPath(new URL('public/story/audio/', root));
const manifestPath = fileURLToPath(new URL('src/story/narration.json', root));
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const isAudioContainer = file => {
  const head = readFileSync(file).subarray(0, 4);
  return /^(ID3|RIFF|OggS|fLaC)/.test(head.toString('latin1')) || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
};

export function buildSpeechRequest({ input, model = MODEL, voice = VOICE, voiceSettings = VOICE_SETTINGS }) {
  const defaultFormat = /^google\/gemini-.*tts/i.test(model) ? 'pcm' : 'mp3';
  const body = { model, voice, input, response_format: defaultFormat };
  const { instructions, speed, providerOptions, ...rest } = voiceSettings && typeof voiceSettings === 'object' ? voiceSettings : {};
  if (instructions !== undefined) body.instructions = instructions;
  if (speed !== undefined) body.speed = speed;
  if (providerOptions) {
    body.provider = { options: providerOptions };
  } else if (Object.keys(rest).length) {
    if (model.startsWith('microsoft/')) {
      body.provider = { options: { azure: rest } };
    } else if (model.startsWith('fish-audio/')) {
      body.provider = { options: { 'fish-audio': rest } };
    } else {
      const { previous_text, next_text, language_code, seed, ...elevenVoice } = rest;
      body.provider = {
        options: {
          elevenlabs: {
            ...(Object.keys(elevenVoice).length ? { voice_settings: elevenVoice } : {}),
            ...(previous_text ? { previous_text } : {}),
            ...(next_text ? { next_text } : {}),
            ...(language_code ? { language_code } : {}),
            ...(seed !== undefined ? { seed } : {}),
          },
        },
      };
    }
  }
  return body;
}

async function speak(text, attempt = 1) {
  let response;
  try {
    response = await fetch('https://openrouter.ai/api/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://www.undrr.org',
        'X-Title': 'PDF Signal Check Story Narration',
      },
      body: JSON.stringify(buildSpeechRequest({ input: text })),
    });
  } catch (error) {
    // Connection failures cost nothing; retry a few times before giving up.
    if (attempt >= 4) throw error;
    await new Promise(resolve => setTimeout(resolve, 3000 * attempt));
    return speak(text, attempt + 1);
  }
  if (!response.ok) throw new Error(`OpenRouter ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return Buffer.from(await response.arrayBuffer());
}

function convertClip(rawPath, outPath) {
  const inputArgs = isAudioContainer(rawPath)
    ? ['-i', rawPath]
    : ['-f', 's16le', '-ar', String(SAMPLE_RATE), '-ac', '1', '-i', rawPath];
  const pending = `${outPath}.pending.mp3`;
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', ...inputArgs,
    '-af', `loudnorm=I=${LOUDNESS_LUFS}:TP=-1.5:LRA=11`,
    '-ac', '1', '-ar', String(SAMPLE_RATE), '-b:a', BITRATE, pending,
  ]);
  renameSync(pending, outPath);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      force: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      scene: { type: 'string', multiple: true },
    },
  });
  const onlyScenes = values.scene?.length ? new Set(values.scene) : null;
  if (!values['dry-run'] && !process.env.OPENROUTER_API_KEY) {
    throw new Error('Set OPENROUTER_API_KEY (for example with node --env-file).');
  }
  const data = JSON.parse(readFileSync(new URL('src/story/snapshot.json', root), 'utf8'));
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  mkdirSync(audioDir, { recursive: true });

  const script = storyScript(data);
  const clips = [];
  let characters = 0;

  for (const [index, scene] of script.entries()) {
    const text = scene.speak || scene.narration;
    const file = `${String(index + 1).padStart(2, '0')}-${scene.id}.mp3`;
    const old = previous.clips?.find(clip => clip.id === scene.id);
    const matches = Boolean(
      old
      && old.text === text
      && old.model === MODEL
      && old.voice === VOICE
      && same(old.settings, VOICE_SETTINGS)
      && (old.bitrate || '32k') === BITRATE
      && existsSync(audioDir + old.file),
    );
    const forceThis = values.force && (!onlyScenes || onlyScenes.has(scene.id));
    if (matches && !forceThis) {
      if (old.file !== file) copyFileSync(audioDir + old.file, audioDir + file);
      clips.push({ ...old, file });
      continue;
    }
    if (values['dry-run']) {
      console.log(`Would generate ${file} (${text.length} chars)`);
      continue;
    }
    const raw = `${audioDir}.${file}.raw`;
    try {
      writeFileSync(raw, await speak(text));
      characters += text.length;
      convertClip(raw, audioDir + file);
    } finally {
      if (existsSync(raw)) rmSync(raw);
    }
    const duration = Number(execFileSync('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audioDir + file,
    ]).toString().trim());
    clips.push({
      id: scene.id,
      file,
      text,
      model: MODEL,
      voice: VOICE,
      settings: VOICE_SETTINGS,
      bitrate: BITRATE,
      duration: Math.round(duration * 100) / 100,
    });
    console.log(`${file}: ${duration.toFixed(2)} s`);
  }

  if (values['dry-run']) process.exit(0);

  const generated = new Date().toISOString().slice(0, 10);
  const styleLabel = VOICE_SETTINGS?.style ? ` (${VOICE_SETTINGS.style} style)` : '';
  writeFileSync(manifestPath, `${JSON.stringify({
    source: 'Generated by scripts/generate-story-narration.mjs. Synthetic narration; see public/story/audio/README.md.',
    model: MODEL,
    voice: VOICE,
    generated: previous.generated && characters === 0 ? previous.generated : generated,
    voiceNote: `synthetic speech: ${MODEL.split('/')[1]}, voice “${VOICE.split(':')[0]}”${styleLabel}, generated through OpenRouter`,
    clips,
    ...(previous.music ? { music: previous.music } : {}),
  }, null, 2)}\n`);
  console.log(`Characters sent this run: ${characters}`);
}
