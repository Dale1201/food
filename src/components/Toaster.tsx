'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const EVENT = 'food-toast';

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

export function Toaster() {
  const [message, setMessage] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onToast = (e: Event) => {
      clearTimeout(timer);
      setMessage((m) => ({ text: (e as CustomEvent<string>).detail, n: (m?.n ?? 0) + 1 }));
      timer = setTimeout(() => setMessage(null), 2500);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, onToast);
    };
  }, []);
  if (!message) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-[calc(var(--safe-bottom)+var(--tab-bar)+1rem)] z-50 mx-auto flex w-fit items-center gap-4 rounded-3xl border border-line bg-surface px-5 py-2.5 text-sm shadow-lg">
      <span>{message.text}</span>
      <Link href="/day" className="shrink-0 text-accent hover:underline">
        View My day
      </Link>
    </div>
  );
}
