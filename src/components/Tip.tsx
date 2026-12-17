import { useState } from 'react';
import { useProfile } from '../lib/store.ts';

// Catatan trik kecil di bawah soal. Tertutup sampai diklik, jadi tidak mengganggu.
export function Tip({ text }: { text?: string | null }) {
  const { settings } = useProfile();
  const [open, setOpen] = useState(false);
  if (!text || !settings.tips) return <div className="h-8" />;
  return (
    <div className="flex min-h-8 items-start justify-center px-2 text-center">
      {open ? (
        <p className="hand pop max-w-[46ch] text-[15px] leading-snug text-ink-2">{text}</p>
      ) : (
        <button
          type="button"
          tabIndex={-1}
          onPointerDown={(e) => {
            e.preventDefault();
            setOpen(true);
          }}
          className="hand text-sm text-pencil underline decoration-dotted underline-offset-4 hover:text-ink"
        >
          psst, ada trik buat soal ini
        </button>
      )}
    </div>
  );
}
