'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  allLabels,
  backupFileName,
  describeData,
  labelsMissingFrom,
  MAX_BACKUP_BYTES,
  parseBackup,
  readSavedData,
  serialiseBackup,
  type Backup,
  type BackupProblem,
} from '@/lib/backup';
import { saveJsonFile } from '@/lib/save-file';
import { replaceStores } from '@/lib/store';

type State =
  | { kind: 'idle' | 'busy' }
  | { kind: 'message' | 'error'; text: string }
  | { kind: 'confirm'; fileName: string; backup: Backup; current: string[] };

const PROBLEM: Record<BackupProblem | 'unreadable', string> = {
  not_backup: 'This file is not a Nutri backup.',
  newer: 'This backup is from a newer version of Nutri. Update the app, then try again.',
  damaged: 'This backup is damaged and cannot be restored.',
  empty: 'There is nothing in this backup to restore.',
  unreadable: 'This file could not be opened.',
};

const list = (items: string[]) => new Intl.ListFormat('en-AU').format(items);
const sentence = (items: string[]) => {
  const text = list(items);
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

const button = 'rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent disabled:opacity-60';

async function openBackup(file: File): Promise<Backup | keyof typeof PROBLEM> {
  if (file.size > MAX_BACKUP_BYTES) return 'not_backup';
  try {
    return parseBackup(await file.text());
  } catch {
    return 'unreadable';
  }
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{term}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function ConfirmRestore({ fileName, backup, current, onCancel, onReplace }: {
  fileName: string;
  backup: Backup;
  current: string[];
  onCancel: () => void;
  onReplace: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView();
  }, []);
  const kept = labelsMissingFrom(backup.data);
  return (
    <div
      ref={panel}
      role="group"
      aria-labelledby="restore-heading"
      className="scroll-mt-[calc(var(--safe-top)+5rem)] space-y-4 rounded-md border border-line bg-surface p-4 text-sm"
      data-testid="restore-confirm"
    >
      <div>
        <h3 id="restore-heading" ref={heading} tabIndex={-1} className="font-medium outline-none">
          Replace the data on this device?
        </h3>
        <p className="mt-0.5 text-xs text-muted wrap-anywhere">
          {fileName}
          {backup.savedAt && `, made ${backup.savedAt.toLocaleString('en-AU', { dateStyle: 'long', timeStyle: 'short' })}`}
        </p>
      </div>
      <dl className="space-y-3">
        <Fact term="In this backup">{sentence(describeData(backup.data))}</Fact>
        <Fact term="On this device now">{current.length ? sentence(current) : 'Nothing saved.'}</Fact>
        {kept.length > 0 && <Fact term="Not in this backup, so left as it is">{sentence(kept)}</Fact>}
      </dl>
      {!backup.complete && <p className="text-warn">Some of this file could not be read and will be left out.</p>}
      <p>Current data on this device will be replaced. This cannot be undone.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onReplace} className="rounded-md bg-danger px-3 py-1.5 font-medium text-bg">
          Replace my data
        </button>
        <button type="button" onClick={onCancel} className={button}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export function BackupSection() {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const picker = useRef<HTMLInputElement>(null);
  const restoreButton = useRef<HTMLButtonElement>(null);
  const busy = state.kind === 'busy';

  const save = async () => {
    const data = readSavedData();
    if (!describeData(data).length) return setState({ kind: 'message', text: 'Nothing is saved on this device yet.' });
    setState({ kind: 'busy' });
    const now = new Date();
    const name = backupFileName(now);
    try {
      const result = await saveJsonFile(name, serialiseBackup(data, now));
      if (result === 'cancelled') setState({ kind: 'idle' });
      else setState({ kind: 'message', text: result === 'saved' ? 'Backup saved.' : `Downloading ${name}. Check that it is in your downloads.` });
    } catch {
      setState({ kind: 'error', text: 'The backup could not be saved. If a file was created, do not rely on it.' });
    }
  };

  const open = async (file: File) => {
    const backup = await openBackup(file);
    if (typeof backup === 'string') setState({ kind: 'error', text: PROBLEM[backup] });
    else setState({ kind: 'confirm', fileName: file.name, backup, current: describeData(readSavedData(backup.data.keys())) });
  };

  const replace = ({ data }: Backup) => {
    const result = replaceStores(data);
    if (result === 'replaced') setState({ kind: 'message', text: `Restored: ${list(describeData(data))}.` });
    else if (result === 'unchanged') setState({ kind: 'error', text: 'The backup could not be restored. Your data has not changed.' });
    else setState({ kind: 'error', text: 'The restore stopped part way, so your data may have changed. Free up some space, then restore the backup again.' });
    restoreButton.current?.focus();
  };

  return (
    <section className="max-w-prose space-y-3" data-testid="backup">
      <div>
        <h2 className="text-sm font-medium text-muted">Backup</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Uninstalling the app or clearing your browser deletes your data. A backup file holds your {list(allLabels())}. You keep the file, and Nutri never uploads it.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={save} disabled={busy} className={button}>
          Save a backup
        </button>
        <button ref={restoreButton} type="button" onClick={() => picker.current?.click()} disabled={busy} className={button}>
          Restore a backup
        </button>
        {/* No `accept`: Android greys out a backup whose file type it does not recognise. */}
        <input
          ref={picker}
          type="file"
          hidden
          aria-label="Backup file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void open(file);
          }}
        />
      </div>
      {state.kind === 'confirm' && (
        <ConfirmRestore
          key={state.backup.savedAt?.getTime()}
          {...state}
          onCancel={() => {
            setState({ kind: 'idle' });
            restoreButton.current?.focus();
          }}
          onReplace={() => replace(state.backup)}
        />
      )}
      <div className="text-sm wrap-anywhere">
        <p role="status">{state.kind === 'message' && state.text}</p>
        <p role="alert" className="text-danger">
          {state.kind === 'error' && state.text}
        </p>
      </div>
    </section>
  );
}
