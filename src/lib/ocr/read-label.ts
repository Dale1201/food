import { readPanel, type PanelReading } from './panel';
import type { OcrReply } from './worker';

export type LabelProblem = 'not_image' | 'no_panel' | 'failed';

/** Reads a photo on this device. The worker ends with each photo, which gives its memory back to the phone. */
export async function readLabel(photo: Blob, signal?: AbortSignal): Promise<PanelReading | LabelProblem> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(photo);
  } catch {
    return 'not_image';
  }
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  try {
    const reply = await new Promise<OcrReply>((resolve) => {
      worker.onmessage = ({ data }: MessageEvent<OcrReply>) => resolve(data);
      worker.onerror = () => resolve({ ok: false });
      signal?.addEventListener('abort', () => resolve({ ok: false }));
      worker.postMessage(image, [image]);
    });
    return reply.ok ? (readPanel(reply.lines) ?? 'no_panel') : 'failed';
  } finally {
    worker.terminate();
  }
}
