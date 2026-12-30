/** A line of text in image pixels. It reads along `angle`, in radians clockwise from the x axis. */
export interface TextBox {
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
}

const PIXEL_THRESHOLD = 0.3;
const BOX_THRESHOLD = 0.5;
const MIN_PIXELS = 12;
/** The model marks the core of each line, so the box has to grow back to the full letters. */
const GROW = 1.6;
/** A line at least this many times longer than it is high shows its own angle. A shorter one follows the page. */
const LONG = 8;
/** Shorter than this, it says nothing about the angle. */
const USABLE = 3;

interface Blob {
  pixels: number[];
  x: number;
  y: number;
  angle: number;
  ratio: number;
}

function findBlobs(map: Float32Array, width: number, height: number): Blob[] {
  const seen = new Uint8Array(map.length);
  const blobs: Blob[] = [];
  for (let start = 0; start < map.length; start++) {
    if (seen[start] || map[start] < PIXEL_THRESHOLD) continue;
    seen[start] = 1;
    const pixels = [start];
    let score = 0;
    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      score += map[p];
      const px = p % width;
      const py = (p - px) / width;
      for (let y = Math.max(0, py - 1); y <= Math.min(height - 1, py + 1); y++) {
        for (let x = Math.max(0, px - 1); x <= Math.min(width - 1, px + 1); x++) {
          const q = y * width + x;
          if (seen[q] || map[q] < PIXEL_THRESHOLD) continue;
          seen[q] = 1;
          pixels.push(q);
        }
      }
    }
    if (pixels.length >= MIN_PIXELS && score / pixels.length >= BOX_THRESHOLD) blobs.push(measure(pixels, width));
  }
  return blobs;
}

/** The long axis comes from the second moments of the pixels. */
function measure(pixels: number[], width: number): Blob {
  const n = pixels.length;
  let [sx, sy, sxx, syy, sxy] = [0, 0, 0, 0, 0];
  for (const p of pixels) {
    const x = p % width;
    const y = (p - x) / width;
    sx += x;
    sy += y;
    sxx += x * x;
    syy += y * y;
    sxy += x * y;
  }
  const [x, y] = [sx / n, sy / n];
  const [vx, vy, vxy] = [sxx / n - x * x, syy / n - y * y, sxy / n - x * y];
  const spread = Math.hypot(vx - vy, 2 * vxy);
  const angle = Math.atan2(2 * vxy, vx - vy) / 2;
  // An axis has no direction, so upright lines could come out as either 90 or -90 degrees.
  return { pixels, x, y, angle: angle < -Math.PI / 4 ? angle + Math.PI : angle, ratio: Math.sqrt((vx + vy + spread) / Math.max(vx + vy - spread, 0.1)) };
}

/** Turns the detection model's probability map into boxes, in the order they were found. */
export function textBoxes(map: Float32Array, width: number, height: number): TextBox[] {
  const blobs = findBlobs(map, width, height);
  const pageAngle = fitAngles(blobs.filter((b) => b.ratio >= USABLE));
  return blobs.map((blob) => {
    const angle = blob.ratio >= LONG ? blob.angle : pageAngle(blob.x, blob.y);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of blob.pixels) {
      const px = p % width;
      const dx = px - blob.x;
      const dy = (p - px) / width - blob.y;
      const along = dx * cos + dy * sin;
      const across = dy * cos - dx * sin;
      left = Math.min(left, along);
      right = Math.max(right, along);
      top = Math.min(top, across);
      bottom = Math.max(bottom, across);
    }
    const [w, h] = [right - left + 1, bottom - top + 1];
    const grow = (GROW * w * h) / (w + h);
    const [along, across] = [(left + right) / 2, (top + bottom) / 2];
    return { x: blob.x + along * cos - across * sin, y: blob.y + along * sin + across * cos, width: w + grow, height: h + grow, angle };
  });
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;

/**
 * Text around a jar turns steadily from one side of the photo to the other, so the angle is fitted as a + bx + cy.
 * Repeating the fit with less weight on the words that miss it leaves out text that runs another way.
 */
function fitAngles(words: Blob[]): (x: number, y: number) => number {
  const middle = median(words.map((w) => w.angle));
  let fit = [middle, 0, 0];
  if (words.length < 8) return () => middle;
  const [cx, cy] = [median(words.map((w) => w.x)), median(words.map((w) => w.y))];
  const size = Math.max(...words.map((w) => Math.hypot(w.x - cx, w.y - cy)));
  const at = (x: number, y: number) => [1, (x - cx) / size, (y - cy) / size];
  const angle = (x: number, y: number) => at(x, y).reduce((sum, v, i) => sum + v * fit[i], 0);
  for (let round = 0; round < 10; round++) {
    // The small diagonal keeps the page flat when the words are too few or too close to show a bend.
    const m = [[0.01, 0, 0, 0.01 * middle], [0, 0.01, 0, 0], [0, 0, 0.01, 0]];
    for (const w of words) {
      const miss = (w.angle - angle(w.x, w.y)) / 0.03;
      const weight = Math.min(w.ratio, 15) / 15 / (1 + miss * miss) ** 2;
      const row = at(w.x, w.y);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) m[i][j] += weight * row[i] * row[j];
        m[i][3] += weight * row[i] * w.angle;
      }
    }
    fit = solve(m);
  }
  return angle;
}

/** Gauss-Jordan elimination. The matrix is symmetric with a positive diagonal, so no pivoting is needed. */
function solve(m: number[][]): number[] {
  for (let i = 0; i < m.length; i++) {
    for (let j = 0; j < m.length; j++) {
      if (j === i) continue;
      const factor = m[j][i] / m[i][i];
      for (let k = i; k <= m.length; k++) m[j][k] -= factor * m[i][k];
    }
  }
  return m.map((row, i) => row[m.length] / row[i]);
}

/** Turns a box about the centre of the image, for a photo taken sideways or upside down. */
export function turnBox(box: TextBox, turn: number): TextBox {
  const [cos, sin] = [Math.round(Math.cos(turn)), Math.round(Math.sin(turn))];
  const angle = box.angle + turn;
  return { ...box, x: box.x * cos - box.y * sin, y: box.x * sin + box.y * cos, angle: Math.atan2(Math.sin(angle), Math.cos(angle)) };
}
