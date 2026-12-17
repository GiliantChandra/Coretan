import type { PointerEvent, MouseEvent } from 'react';

const LABEL: Record<string, string> = { back: '⌫', neg: '±', enter: 'Kirim' };

export function Keypad({
  onKey,
  neg = false,
  enter = true,
  enterLabel = 'Kirim',
  disabled = false,
  compact = false,
  back = true,
}: {
  onKey: (k: string) => void;
  neg?: boolean;
  enter?: boolean;
  enterLabel?: string;
  disabled?: boolean;
  compact?: boolean;
  back?: boolean;
}) {
  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', neg ? 'neg' : '', '0', back ? 'back' : ''];
  // pointerdown terasa lebih cepat di HP; click dengan detail=0 = aktivasi lewat keyboard.
  const down = (k: string) => (e: PointerEvent) => {
    e.preventDefault();
    if (!disabled) onKey(k);
  };
  const click = (k: string) => (e: MouseEvent) => {
    if (e.detail === 0 && !disabled) onKey(k);
  };
  return (
    <div className={`mx-auto grid w-full grid-cols-3 gap-2 ${compact ? 'max-w-[300px]' : 'max-w-[360px]'}`} aria-label="Keypad angka">
      {keys.map((k, i) =>
        k === '' ? (
          <span key={`blank-${i}`} />
        ) : (
          <button
            key={k}
            type="button"
            className={`key ${compact ? 'h-12 text-xl' : ''} ${k === 'back' ? 'text-ink-2' : ''}`}
            onPointerDown={down(k)}
            onClick={click(k)}
            aria-label={k === 'back' ? 'Hapus' : k === 'neg' ? 'Ganti tanda minus' : k}
          >
            {LABEL[k] ?? k}
          </button>
        ),
      )}
      {enter && (
        <button type="button" className="key col-span-3 bg-hl-yellow text-lg" onPointerDown={down('enter')} onClick={click('enter')}>
          {enterLabel}
        </button>
      )}
    </div>
  );
}
