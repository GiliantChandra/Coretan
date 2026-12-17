import { useEffect, useRef, useState } from 'react';
import { useProfile } from './store.ts';

// Pasang handler keyboard global; handler terbaru selalu dipakai.
export function useKeys(handler: (e: KeyboardEvent) => void, active = true) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    const f = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      ref.current(e);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [active]);
}

export function useNow(intervalMs = 100, active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, active]);
  return now;
}

function isCoarse() {
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
}

// Keypad di layar tampil otomatis di HP/tablet, bisa dipaksa lewat pengaturan.
export function useShowKeypad() {
  const { settings } = useProfile();
  const [coarse, setCoarse] = useState(isCoarse);
  useEffect(() => {
    const f = () => setCoarse(isCoarse());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return settings.keypad === 'always' ? true : settings.keypad === 'never' ? false : coarse;
}

export function useTimeoutRef() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  };
}

// Pengaturan mode yang diingat di browser.
export function useSaved<T extends object>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem('coretan:set:' + key);
      return raw ? { ...initial, ...JSON.parse(raw) } : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('coretan:set:' + key, JSON.stringify(v));
    } catch {
      /* abaikan */
    }
  }, [key, v]);
  return [v, setV] as const;
}

// Bagikan lewat menu share HP, atau salin ke clipboard.
export async function shareOrCopy(text: string, url?: string): Promise<'shared' | 'copied' | 'failed'> {
  const full = url ? `${text}\n${url}` : text;
  try {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text, url });
      return 'shared';
    }
  } catch {
    /* dibatalkan, lanjut salin */
  }
  try {
    await navigator.clipboard.writeText(full);
    return 'copied';
  } catch {
    // cadangan untuk browser yang memblokir clipboard API
    try {
      const ta = document.createElement('textarea');
      ta.value = full;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }
}
