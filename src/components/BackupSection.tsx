import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useAppStore, pickPersisted } from '../store/appStore';
import { mergePersisted, type PersistedState } from '../store/persisted';
import { buildBackup, parseBackup, describeBackup } from '../lib/backup';

/** Download everything as a file, or restore from one. No account, no server. */
export function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: PersistedState; summary: string; exportedAt: string | null } | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const download = () => {
    const { filename, json } = buildBackup(pickPersisted(useAppStore.getState()));
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ kind: 'ok', text: `Saved ${filename}` });
  };

  const onFile = async (file: File | undefined) => {
    setMessage(null);
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) { setMessage({ kind: 'error', text: parsed.error }); return; }
    setPending({ data: parsed.data, summary: describeBackup(parsed.data), exportedAt: parsed.exportedAt });
  };

  const apply = (mode: 'merge' | 'replace') => {
    if (!pending) return;
    const state = useAppStore.getState();
    const local = pickPersisted(state);
    const next = mode === 'merge' ? mergePersisted(pending.data, local) : pending.data;
    // Keep this device's sync code so restoring doesn't switch sync off (it syncs the result instead).
    state.importState({ ...next, syncCode: local.syncCode });
    setPending(null);
    setMessage({ kind: 'ok', text: mode === 'merge' ? 'Backup merged into this device.' : 'This device now matches the backup.' });
  };

  return (
    <section aria-labelledby="backup-heading" className="mt-8 pt-6 border-t border-[var(--border-default)]">
      <h3 id="backup-heading" className="font-display font-semibold text-[var(--text-primary)] text-[20px] mb-1">Backup</h3>
      <p className="text-[13px] text-[var(--text-secondary)] mb-4">
        Your data is yours. Download everything as a file you keep, and restore it any time — on this or another device.
      </p>

      {pending ? (
        <div className="bg-white rounded-2xl p-4">
          <p className="text-[14px] font-semibold mb-1">Restore this backup?</p>
          <p className="text-[13px] text-[var(--text-secondary)] mb-4">
            It has {pending.summary}
            {pending.exportedAt ? `, saved ${new Date(pending.exportedAt).toLocaleDateString()}` : ''}.
          </p>
          <div className="flex flex-col gap-2">
            <button onClick={() => apply('merge')} className="w-full py-3 rounded-2xl bg-[var(--surface-dark)] text-white text-[14px] font-semibold active:scale-95 transition-transform">
              Merge with this device
            </button>
            <button onClick={() => apply('replace')} className="w-full py-3 rounded-2xl bg-white border-2 border-[var(--border-default)] text-[14px] font-semibold active:scale-95 transition-transform">
              Replace this device's data
            </button>
            <button onClick={() => setPending(null)} className="w-full py-2 text-[13px] font-semibold text-[var(--text-secondary)]">Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button onClick={download} className="flex-1 py-3 rounded-2xl bg-white border-2 border-[var(--border-default)] text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform">
            <Download size={15} strokeWidth={2.5} aria-hidden="true" /> Download
          </button>
          <button onClick={() => fileRef.current?.click()} className="flex-1 py-3 rounded-2xl bg-white border-2 border-[var(--border-default)] text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform">
            <Upload size={15} strokeWidth={2.5} aria-hidden="true" /> Restore
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Choose a backup file"
            onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }}
          />
        </div>
      )}
      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'} className="text-[13px] mt-3" style={{ color: message.kind === 'error' ? '#DC2626' : 'var(--success-700)' }}>
          {message.text}
        </p>
      )}
    </section>
  );
}
