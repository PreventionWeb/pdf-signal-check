// Generate the story's calibrated archival chamber underscore via OpenRouter Lyria 3 Pro.
// Run with the key in the environment:
//   node --env-file=<path-to-.env> scripts/generate-story-music.mjs
// Raw WAV output goes to the scratch directory; normalized 128 kbps mono 24 kHz MP3 goes to public/story/audio/music-bed.mp3.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

export const MODEL = 'google/lyria-3-pro-preview';
export const CLIP_MODEL = 'google/lyria-3-clip-preview';
export const AUDIT_MODEL = 'google/gemini-3.1-pro-preview';
export const AUDIT_FALLBACK_MODEL = 'google/gemini-3.8-flash';
export const PROMPT = 'Pure acoustic chamber instrumental underscore only. Instrumental only, no vocals, no speech, no background chatter, no drums or percussion. Begins immediately on beat one at 0:00 with clean, dry acoustic pizzicato cello and viola playing a gentle, curious, steady 102 BPM ostinato in D minor with warm Dorian and F major harmonies, joined by soft close-miked felt upright piano chords and a quiet warm low string sustain. Clean studio chamber production inspired by modern European documentary explainers: warm rolled-off highs, spacious midrange pocket for spoken narration, completely steady and understated for seamless looping, no dramatic crescendos or sudden impacts. Create an instrumental bed suitable for looping beneath spoken narration. No vocals or speech.';
export const SCRATCH_DIR = process.env.STORY_SCRATCH_DIR || resolve(tmpdir(), 'pdf-signal-check-story-audio');

const root = new URL('../', import.meta.url);
const audioDir = fileURLToPath(new URL('public/story/audio/', root));
const manifestPath = fileURLToPath(new URL('src/story/narration.json', root));
const outPath = `${audioDir}music-bed.mp3`;

function decodeBase64(data) {
  if (typeof data !== 'string' || !data.length || data.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) {
    throw new Error('Invalid or empty base64 audio in provider response.');
  }
  const bytes = Buffer.from(data, 'base64');
  if (bytes.toString('base64') !== data) throw new Error('Non-canonical base64 audio in provider response.');
  return bytes;
}

async function readAudioStream(body) {
  const decoder = new TextDecoder();
  const chunks = [];
  const textParts = [];
  let buffer = '', done = false, usage = null, id = null;
  const handleLine = value => {
    if (!value.startsWith('data:')) return;
    const data = value.slice(5).trim();
    if (data === '[DONE]') { done = true; return; }
    const part = JSON.parse(data);
    if (part.error) throw new Error(`OpenRouter music generation failed: ${part.error.message || 'unknown error'}`);
    if (part.id) id = part.id;
    if (part.usage) usage = part.usage;
    const delta = part.choices?.[0]?.delta;
    if (delta?.content) textParts.push(delta.content);
    const audio = delta?.audio;
    if (audio?.data) chunks.push(audio.data);
  };
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      handleLine(buffer.slice(0, end).replace(/\r$/, ''));
      buffer = buffer.slice(end + 1);
      if (done) break;
    }
    if (done) break;
  }
  if (!done) {
    buffer += decoder.decode();
    if (buffer.trim()) handleLine(buffer.trimEnd());
  }
  if (!done) throw new Error('Incomplete OpenRouter audio stream (missing [DONE]); no asset saved.');
  const cleanChunks = chunks.map(c => c.replace(/\s+/g, '')).filter(Boolean);
  if (!cleanChunks.length) {
    throw new Error(`Empty audio stream from model (id=${id || 'n/a'}, text=${JSON.stringify(textParts.join('').slice(0, 200))}).`);
  }
  const joined = cleanChunks.join('');
  if (/^[A-Za-z0-9+/]*={0,2}$/.test(joined) && joined.length % 4 === 0) {
    return { bytes: decodeBase64(joined), usage, id };
  }
  // Some stream chunks are individually base64-padded; decode each chunk separately if needed.
  return { bytes: Buffer.concat(cleanChunks.map(decodeBase64)), usage, id };
}

async function generateMusic({ model, prompt }) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://www.undrr.org',
      'X-Title': 'PDF Signal Check Story Music',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      modalities: ['text', 'audio'],
      audio: { format: 'wav' },
      stream: true,
      stream_options: { include_usage: true },
    }),
  });
  if (!response.ok) throw new Error(`OpenRouter ${response.status}: ${(await response.text()).slice(0, 400)}`);
  return readAudioStream(response.body);
}

function measureWindowVolume(file, startSec, durationSec) {
  const res = spawnSync('ffmpeg', [
    '-hide_banner', '-ss', String(startSec), '-t', String(durationSec),
    '-i', file, '-af', 'volumedetect', '-f', 'null', '-',
  ], { encoding: 'utf8' });
  const stderr = res.stderr || '';
  const mean = stderr.match(/mean_volume:\s*(-?[\d.]+)\s*dB/);
  const max = stderr.match(/max_volume:\s*(-?[\d.]+)\s*dB/);
  return {
    meanDb: mean ? Number(mean[1]) : null,
    maxDb: max ? Number(max[1]) : null,
  };
}

export function screenOnset(file) {
  const w1 = measureWindowVolume(file, 0, 0.5);
  const w2 = measureWindowVolume(file, 0.5, 0.5);
  const w5 = measureWindowVolume(file, 0, 5.0);
  const passed = w1.meanDb !== null && w1.meanDb > -28;
  return { onset0_05: w1, onset05_10: w2, first5s: w5, passed };
}

export async function auditWithGemini(file) {
  const clip45 = `${SCRATCH_DIR}/.audit-45s.mp3`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0', '-t', '45', '-i', file, '-ar', '24000', '-ac', '1', '-b:a', '96k', clip45]);
  const b64 = readFileSync(clip45).toString('base64');
  for (const model of [AUDIT_MODEL, AUDIT_FALLBACK_MODEL]) {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://www.undrr.org',
        'X-Title': 'PDF Signal Check Music Screening',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'text',
              text: [
                'Reply NO AUDIO if you cannot hear the attached audio.',
                '',
                'Screen this 45-second instrumental underscore candidate against Rule 5 before it is mixed under spoken narration:',
                '1. Timing of musical onset: does music begin immediately in 0.0-0.5 s or is there a silent gap?',
                '2. Hallucinated vocals: listen carefully for ANY human voices, vocal chops, reversed syllables, whispering, humming, or faint muttering anywhere in 0:00-0:45.',
                '3. Unwanted percussion/beat drift: are there any drum kits, lo-fi beats, shakers, hi-hats, or music-box tinkles?',
                '4. Instrumentation, tempo & highs: describe the actual instruments, perceived BPM/feel, midrange pocket, and whether highs are warm/rolled-off vs harsh/bright.',
                '5. Final verdict: PASS or FAIL (with exact timestamps of any defect).',
              ].join('\n'),
            },
            { type: 'input_audio', input_audio: { data: b64, format: 'mp3' } },
          ],
        }],
      }),
    });
    if (!response.ok) {
      if (model === AUDIT_MODEL) continue;
      throw new Error(`Audit ${response.status}: ${(await response.text()).slice(0, 300)}`);
    }
    const json = await response.json();
    const text = json.choices?.[0]?.message?.content || '';
    if (!text || /^NO AUDIO\b/i.test(text.trim())) {
      if (model === AUDIT_MODEL) continue;
      throw new Error(`Audit model returned "${text}"`);
    }
    return `[${model}]\n${text}`;
  }
  throw new Error('All music audit models failed.');
}

function convertMusic(rawWav, targetMp3) {
  const pending = `${targetMp3}.pending.mp3`;
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', rawWav,
    '-af', 'loudnorm=I=-20:TP=-2:LRA=11',
    '-ar', '24000', '-ac', '1', '-b:a', '128k', pending,
  ]);
  const duration = Number(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', pending,
  ]).toString().trim());
  if (!(duration > 0)) throw new Error('Converted music has no playable duration.');
  renameSync(pending, targetMp3);
  return Math.round(duration * 100) / 100;
}

export function buildMusicManifest({ duration, model, generated, prompt }) {
  return {
    file: 'music-bed.mp3',
    duration,
    level: 0.42,
    duck: 0.16,
    fadeInSec: 0.4,
    fadeOutSec: 2.5,
    crossfadeSec: 6,
    ducking: {
      threshold: 0.04,
      ratio: 3.5,
      attackMs: 45,
      releaseMs: 950,
      knee: 4,
      detection: 'rms',
      link: 'average',
    },
    eq: {
      highpassHz: 45,
      lowMidDip: { f: 240, q: 1.1, gainDb: -2 },
      vocalPocketDip: { f: 2400, q: 1.0, gainDb: -3 },
      lowpassHz: 6500,
    },
    model,
    generated,
    note: 'Lyria 3 Pro, generated through OpenRouter',
    prompt,
    processing: `Single-pass ${duration} s bed loudness-normalised to -20 LUFS (mono, 24 kHz, 128 kbit/s MP3). Trimmed (or looped with a 6 s equal-power quarter-sine crossfade when shorter than the timeline), carved with spectral vocal-pocket EQ, and ducked smoothly under narration.`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean' },
      clip: { type: 'boolean' },
      reprocess: { type: 'string' },
      'no-audit': { type: 'boolean' },
      'keep-candidate': { type: 'boolean' },
    },
  });
  const model = values.clip ? CLIP_MODEL : MODEL;
  if (values['dry-run']) {
    console.log(`Dry run: model=${model}\nPrompt:\n${PROMPT}`);
    process.exit(0);
  }
  mkdirSync(audioDir, { recursive: true });
  mkdirSync(SCRATCH_DIR, { recursive: true });

  let rawWav = values.reprocess;
  if (!rawWav) {
    if (!process.env.OPENROUTER_API_KEY) throw new Error('Set OPENROUTER_API_KEY (for example with node --env-file).');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    rawWav = `${SCRATCH_DIR}/lyria-raw-${stamp}.wav`;
    console.log(`Generating music via ${model}...`);
    const { bytes, usage, id } = await generateMusic({ model, prompt: PROMPT });
    writeFileSync(rawWav, bytes);
    console.log(`Saved raw source (${bytes.length} bytes, id=${id || 'n/a'}, usage=${JSON.stringify(usage || {})}): ${rawWav}`);
  }

  const candidateMp3 = `${SCRATCH_DIR}/music-bed-candidate.mp3`;
  const duration = convertMusic(rawWav, candidateMp3);
  console.log(`Converted ${candidateMp3}: ${duration} s`);

  const screen = screenOnset(candidateMp3);
  console.log('Rule 5 onset RMS:', JSON.stringify(screen));
  if (!screen.passed) {
    throw new Error(`Rule 5 onset check FAILED: 0.0-0.5 s mean RMS is ${screen.onset0_05.meanDb} dBFS (must be > -28 dBFS).`);
  }

  if (!values['no-audit']) {
    if (!process.env.OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY needed for Gemini Rule 5 audit (or pass --no-audit).');
    const verdict = await auditWithGemini(candidateMp3);
    console.log(`\n=== Gemini Rule 5 Audit ===\n${verdict}\n`);
    const verdictLine = verdict.split('\n').reverse().find(line => /\b(PASS|FAIL)\b/i.test(line)) || '';
    const passedAudit = /\bPASS\b/i.test(verdictLine) && !/\bFAIL\b/i.test(verdictLine);
    if (!passedAudit) {
      throw new Error(`Gemini Rule 5 audit did not PASS (candidate kept at ${candidateMp3}).`);
    }
  }

  if (!values['keep-candidate']) {
    const staged = `${outPath}.pending.mp3`;
    copyFileSync(candidateMp3, staged);
    renameSync(staged, outPath);
    console.log(`Promoted screened bed to ${outPath}`);
    const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
    const generated = new Date().toISOString().slice(0, 10);
    previous.music = buildMusicManifest({ duration, model, generated, prompt: PROMPT });
    writeFileSync(manifestPath, `${JSON.stringify(previous, null, 2)}\n`);
    console.log('Updated narration.json music metadata.');
  }
}
