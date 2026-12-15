import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
const reports = [];
const root = process.env.ONTRACK_RECORD_ROOT ?? '.verification/refinement';
for (const phase of ['before', 'after'])
  for (const name of ['slow', 'default', 'maximum', 'laptop']) {
    const path = root + '/' + phase + '/' + name + '-native.webm';
    const meta = JSON.parse(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-select_streams',
        'v:0',
        '-show_entries',
        'stream=width,height,r_frame_rate',
        '-of',
        'json',
        path,
      ]),
    );
    const stream = meta.streams[0],
      scale = stream.height / 600;
    const width = Math.round(580 * scale),
      rows = 16;
    const pixels = execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-i',
        path,
        '-vf',
        `crop=${width}:${Math.round(54 * scale)}:${Math.round(100 * scale)}:${Math.round(150 * scale)},scale=${width}:${rows}:flags=neighbor,format=gray`,
        '-f',
        'rawvideo',
        'pipe:1',
      ],
      { maxBuffer: 200000000 },
    );
    const count = Math.floor(pixels.length / (width * rows));
    const profiles = [];
    for (let f = 0; f < count; f++) {
      const profile = new Float32Array(width);
      for (let x = 0; x < width; x++) {
        let sum = 0;
        for (let y = 0; y < rows; y++) sum += pixels[f * width * rows + y * width + x];
        profile[x] = sum / rows;
      }
      profiles.push(profile);
    }
    const begin = Math.round(160 * scale),
      length = Math.round(120 * scale),
      template = profiles[0].slice(begin, begin + length);
    const positions = [],
      scores = [];
    for (const profile of profiles) {
      let best = Infinity,
        offset = 0;
      for (let start = 0; start < Math.min(width - length, begin + Math.ceil(6 * scale)); start++) {
        let score = 0;
        for (let i = 0; i < length; i++) {
          const d = profile[start + i] - template[i];
          score += d * d;
        }
        if (score < best) {
          best = score;
          offset = begin - start;
        }
      }
      positions.push(offset);
      scores.push(best / length);
    }
    const deltas = positions.slice(1).map((v, i) => v - positions[i]);
    const positive = deltas.filter((v) => v > 0).sort((a, b) => a - b);
    reports.push({
      phase,
      name,
      scale,
      frames: count,
      sourceFrameRate: stream.r_frame_rate,
      landmark: { logicalX: 260, logicalY: 150, width: 120, height: 54 },
      displacementBackingPixels: positions,
      maximumForwardStep: Math.max(...deltas),
      backwardFrames: deltas.filter((v) => v < 0).length,
      stationaryFrames: deltas.filter((v) => v === 0).length,
      medianForwardStep: positive[Math.floor(positive.length / 2)] ?? 0,
      meanFitError: scores.reduce((a, b) => a + b, 0) / scores.length,
    });
  }
await fs.writeFile(root + '/landmark-motion.json', JSON.stringify(reports, null, 2));
console.log(reports.map(({ displacementBackingPixels, ...r }) => r));
