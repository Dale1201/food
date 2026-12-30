import * as ort from 'onnxruntime-web/wasm';
import { CHARACTERS } from './characters';
import type { TextLine } from './panel';
import { textBoxes, turnBox, type TextBox } from './text-boxes';

export type OcrReply = { ok: true; lines: TextLine[] } | { ok: false };

const DETECT_SIDE = 1600;
const LINE_HEIGHT = 48;
const MAX_LINE_WIDTH = 1600;
const MIN_SCORE = 0.5;
const SAMPLE = 8;

ort.env.wasm.numThreads = 1;

const context = (canvas: OffscreenCanvas) => canvas.getContext('2d', { willReadFrequently: true })!;

async function load() {
  const [detect, recognise] = await Promise.all([
    ort.InferenceSession.create('/ocr/detect.ort'),
    ort.InferenceSession.create('/ocr/recognise.ort'),
  ]);
  return { detect, recognise };
}

/** The models were trained on images in blue, green, red order. */
function toTensor({ data, width, height }: ImageData, mean: number[], deviation: number[]) {
  const size = width * height;
  const out = new Float32Array(size * 3);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < size; i++) out[c * size + i] = (data[i * 4 + 2 - c] / 255 - mean[c]) / deviation[c];
  }
  return new ort.Tensor('float32', out, [1, 3, height, width]);
}

async function run(session: ort.InferenceSession, input: ort.Tensor) {
  const output = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
  return { data: output.data as Float32Array, dims: output.dims };
}

async function findText(session: ort.InferenceSession, image: ImageBitmap): Promise<TextBox[]> {
  const scale = Math.min(1, DETECT_SIDE / Math.max(image.width, image.height));
  const multipleOf32 = (n: number) => Math.max(32, Math.round((n * scale) / 32) * 32);
  const [width, height] = [multipleOf32(image.width), multipleOf32(image.height)];
  const ctx = context(new OffscreenCanvas(width, height));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  const { data } = await run(session, toTensor(ctx.getImageData(0, 0, width, height), [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]));
  const [sx, sy] = [image.width / width, image.height / height];
  return textBoxes(data, width, height).map((b) => ({ ...b, x: b.x * sx, y: b.y * sy, width: b.width * sx, height: b.height * sy }));
}

/** Cut from the full image, not the smaller copy used to find the text, so fine print stays sharp. */
async function readBox(recognise: ort.InferenceSession, image: ImageBitmap, box: TextBox, turn: number): Promise<{ text: string; score: number }> {
  const scale = LINE_HEIGHT / box.height;
  const width = Math.min(MAX_LINE_WIDTH, Math.max(LINE_HEIGHT, Math.ceil(box.width * scale)));
  const ctx = context(new OffscreenCanvas(width, LINE_HEIGHT));
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(width / 2, LINE_HEIGHT / 2);
  ctx.scale(Math.min(scale, width / box.width), scale);
  ctx.rotate(turn - box.angle);
  ctx.drawImage(image, -box.x, -box.y);
  const { data, dims } = await run(recognise, toTensor(ctx.getImageData(0, 0, width, LINE_HEIGHT), [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]));
  const [, steps, classes] = dims;
  let [text, total, count, previous] = ['', 0, 0, 0];
  for (let t = 0; t < steps; t++) {
    let best = 0;
    for (let c = 1; c < classes; c++) if (data[t * classes + c] > data[t * classes + best]) best = c;
    if (best && best !== previous) {
      text += CHARACTERS[best];
      total += data[t * classes + best];
      count++;
    }
    previous = best;
  }
  return { text: text.trim(), score: count ? total / count : 0 };
}

async function readText(image: ImageBitmap): Promise<TextLine[]> {
  const loaded = await load();
  const boxes = await findText(loaded.detect, image);
  const longest = [...boxes].sort((a, b) => b.width / b.height - a.width / a.height).slice(0, SAMPLE);
  const sideways = longest.filter((b) => Math.abs(b.angle) > Math.PI / 4).length > longest.length / 2;
  let best = { turn: 0, score: -1 };
  for (const turn of [0, Math.PI]) {
    let score = 0;
    for (const box of longest) score += (await readBox(loaded.recognise, image, box, turn)).score;
    if (score > best.score) best = { turn, score };
  }
  const upright = best.turn - (sideways ? Math.PI / 2 : 0);
  const lines: TextLine[] = [];
  for (const box of boxes) {
    const { text, score } = await readBox(loaded.recognise, image, box, best.turn);
    if (text && score >= MIN_SCORE) lines.push({ ...turnBox(box, upright), text, score });
  }
  return lines;
}

self.onmessage = async ({ data }: MessageEvent<ImageBitmap>) => {
  let reply: OcrReply;
  try {
    reply = { ok: true, lines: await readText(data) };
  } catch {
    reply = { ok: false };
  }
  self.postMessage(reply);
};
