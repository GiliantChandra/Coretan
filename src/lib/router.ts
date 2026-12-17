import { useEffect, useState } from 'react';

// Router sederhana berbasis hash (#/sprint?x=1) supaya bisa di-hosting di mana saja.
export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const raw = hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { path: path || '/', params: new URLSearchParams(qs ?? '') };
}

export const go = (to: string) => {
  window.location.hash = to;
};

export function shareUrl(route: string) {
  return `${window.location.origin}${window.location.pathname}#${route}`;
}
