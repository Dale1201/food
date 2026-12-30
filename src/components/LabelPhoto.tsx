'use client';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import type { PanelReading } from '@/lib/ocr/panel';
import type { LabelProblem } from '@/lib/ocr/read-label';

type State = { kind: 'idle' } | { kind: 'reading' | 'read'; url: string } | { kind: 'failed'; url: string; problem: LabelProblem };

const PROBLEM: Record<LabelProblem, string> = {
  not_image: 'This file could not be opened as a photo. Try a JPEG or PNG.',
  no_panel: 'No nutrition panel could be read. Move closer so the panel fills the photo, hold the phone straight, and avoid glare.',
  failed: 'The photo could not be read on this device.',
};

const button = 'rounded-md border border-line bg-surface px-3 py-1.5 text-sm hover:border-accent aria-disabled:opacity-60 max-sm:min-h-11';

/** `summary` says what the last photo filled in. */
export function LabelPhoto({ onRead, summary }: { onRead: (reading: PanelReading) => void; summary: ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [large, setLarge] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const url = state.kind === 'idle' ? null : state.url;
  const reading = state.kind === 'reading';
  const leaving = useRef<AbortController>(null);

  useEffect(() => {
    const controller = new AbortController();
    leaving.current = controller;
    return () => controller.abort();
  }, []);

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const read = async (photo: File) => {
    const url = URL.createObjectURL(photo);
    setLarge(false);
    setState({ kind: 'reading', url });
    let result: PanelReading | LabelProblem;
    try {
      const { readLabel } = await import('@/lib/ocr/read-label');
      result = await readLabel(photo, leaving.current?.signal);
    } catch {
      result = 'failed';
    }
    if (typeof result === 'string') return setState({ kind: 'failed', url, problem: result });
    setState({ kind: 'read', url });
    onRead(result);
  };

  const paste = useEffectEvent((e: ClipboardEvent) => {
    const photo = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
    // Spreadsheets copy a picture of the cells along with their text.
    if (!photo || reading || e.clipboardData?.types.includes('text/plain')) return;
    e.preventDefault();
    void read(photo);
  });
  useEffect(() => {
    const listen = (e: ClipboardEvent) => paste(e);
    document.addEventListener('paste', listen);
    return () => document.removeEventListener('paste', listen);
  }, []);

  const input = {
    type: 'file',
    accept: 'image/*',
    hidden: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const photo = e.target.files?.[0];
      e.target.value = '';
      if (photo) void read(photo);
    },
  };

  return (
    <section className="space-y-3" aria-label="Read a label from a photo" data-testid="label-photo">
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-disabled={reading} onClick={() => reading || camera.current?.click()} className={`${button} hidden pointer-coarse:block`}>
          Take a photo
        </button>
        <button type="button" aria-disabled={reading} onClick={() => reading || files.current?.click()} className={button}>
          Choose a photo
        </button>
        <input ref={camera} aria-label="Label photo from the camera" capture="environment" {...input} />
        <input ref={files} aria-label="Label photo" {...input} />
      </div>
      <p className="text-xs leading-relaxed text-muted">
        Fill the photo with the nutrition panel. A screenshot of the panel on a shop&apos;s website works too<span className="pointer-coarse:hidden">, and you can paste it here</span>. The photo is read
        on this device and is not saved with the food.
      </p>
      {url && !(state.kind === 'failed' && state.problem === 'not_image') && (
        <button
          type="button"
          onClick={() => setLarge(!large)}
          aria-label={large ? 'Make the photo smaller' : 'Make the photo larger'}
          className={`block w-full overflow-auto rounded-lg border border-line bg-surface ${large ? 'max-h-[70vh] cursor-zoom-out' : 'cursor-zoom-in'}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- the photo exists only on this device */}
          <img src={url} alt="The label you are copying" className={large ? 'w-[200%] max-w-none' : 'mx-auto max-h-72 object-contain'} />
        </button>
      )}
      <div className="text-sm">
        <div role="status">
          {reading && 'Reading the label…'}
          {state.kind === 'read' && summary}
        </div>
        <p role="alert" className="text-danger">
          {state.kind === 'failed' && `${PROBLEM[state.problem]} The values below have not changed.`}
        </p>
      </div>
    </section>
  );
}
