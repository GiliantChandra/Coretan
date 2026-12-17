// Link yang bisa disalin manual kalau tombol salin diblokir browser.
export function LinkBox({ url, label = 'Link' }: { url: string; label?: string }) {
  return (
    <label className="block max-w-xl text-sm text-ink-2">
      {label}
      <input
        readOnly
        value={url}
        onFocus={(e) => e.currentTarget.select()}
        className="mt-1 block w-full truncate rounded-lg border-2 border-ink/30 bg-card px-3 py-2 font-mono text-sm text-ink"
      />
    </label>
  );
}
