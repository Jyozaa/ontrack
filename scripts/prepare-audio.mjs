/** Rebuild the two CC0 runtime loops. Requires ffmpeg on PATH. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(resolve(root, 'public/audio'), { recursive: true });
const sources = [
  {
    name: 'train',
    file: '509145__mixigodo__train-ride-inside-the-car.wav',
    start: 12,
    length: 64,
    filters: 'highpass=f=55,lowpass=f=4200,loudnorm=I=-24:TP=-6:LRA=5',
  },
  {
    name: 'nature',
    file: '850507__gammagool__birds-in-the-slovenian-forest-processed-w-generated-noise.wav',
    start: 3,
    length: 56,
    filters: 'highpass=f=170,lowpass=f=11000,loudnorm=I=-26:TP=-7:LRA=7',
  },
];
for (const { name, file, start, length, filters } of sources) {
  // Body followed by a two-second equal-power join of tail into head. At the
  // wrap point the output reaches the next original sample, avoiding silence.
  const fade = 2;
  const graph =
    `[0:a]${filters},aresample=44100,asplit=3[body][tail][head];` +
    `[body]atrim=start=${fade}:end=${length - fade},asetpts=PTS-STARTPTS[b];` +
    `[tail]atrim=start=${length - fade}:end=${length},asetpts=PTS-STARTPTS[t];` +
    `[head]atrim=start=0:end=${fade},asetpts=PTS-STARTPTS[h];` +
    `[t][h]acrossfade=d=${fade}:c1=qsin:c2=qsin[j];[b][j]concat=n=2:v=0:a=1[out]`;
  const dest = resolve(root, `public/audio/${name}.mp3`);
  const result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-ss',
      String(start),
      '-t',
      String(length),
      '-i',
      resolve(root, file),
      '-filter_complex',
      graph,
      '-map',
      '[out]',
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '128k',
      '-ar',
      '44100',
      '-map_metadata',
      '-1',
      dest,
    ],
    { stdio: 'inherit' },
  );
  if (result.error || result.status !== 0)
    throw result.error ?? new Error(`ffmpeg failed for ${name}`);
  console.log(`${name}: ${(statSync(dest).size / 1024).toFixed(0)} KiB, ${length - fade} seconds`);
}
