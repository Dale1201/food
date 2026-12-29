import { Capacitor, registerPlugin } from '@capacitor/core';

/** FileSaver.java in the Android app, where the WebView ignores downloads. */
const FileSaver = registerPlugin<{ save(file: { name: string; text: string }): Promise<{ saved: boolean }> }>('FileSaver');

/** A browser never says whether a download finished, so `downloading` is all it can report. Rejects when saving fails. */
export async function saveJsonFile(name: string, text: string): Promise<'saved' | 'cancelled' | 'downloading'> {
  if (Capacitor.isNativePlatform()) return (await FileSaver.save({ name, text })).saved ? 'saved' : 'cancelled';
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloading';
}
