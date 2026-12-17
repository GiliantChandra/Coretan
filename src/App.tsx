import { useEffect, type ReactNode } from 'react';
import { useRoute } from './lib/router.ts';
import { levelOf, useProfile } from './lib/store.ts';
import { Avatar, Scribble } from './components/ui.tsx';
import { applyTheme } from './lib/themes.ts';
import Pengaturan from './pages/Pengaturan.tsx';
import Home from './pages/Home.tsx';
import Rapor from './pages/Rapor.tsx';
import Battle from './pages/Battle.tsx';
import Sprint from './modes/Sprint.tsx';
import Survival from './modes/Survival.tsx';
import Flash from './modes/Flash.tsx';
import Estimasi from './modes/Estimasi.tsx';
import Banding from './modes/Banding.tsx';
import Operator from './modes/Operator.tsx';
import Target from './modes/Target.tsx';
import Arena from './modes/Arena.tsx';
import Grid from './modes/Grid.tsx';
import Kraepelin from './modes/Kraepelin.tsx';
import Kuantitatif from './modes/Kuantitatif.tsx';
import Duel from './modes/Duel.tsx';
import PR from './modes/PR.tsx';

const ROUTES: Record<string, (params: URLSearchParams) => ReactNode> = {
  '/': () => <Home />,
  '/rapor': () => <Rapor />,
  '/pengaturan': () => <Pengaturan />,
  '/battle': (p) => <Battle params={p} />,
  '/sprint': (p) => <Sprint params={p} />,
  '/survival': () => <Survival />,
  '/flash': () => <Flash />,
  '/estimasi': () => <Estimasi />,
  '/banding': () => <Banding />,
  '/operator': () => <Operator />,
  '/target': () => <Target />,
  '/arena': () => <Arena />,
  '/grid': () => <Grid />,
  '/kraepelin': () => <Kraepelin />,
  '/kuantitatif': () => <Kuantitatif />,
  '/duel': () => <Duel />,
  '/pr': () => <PR />,
};

function GearIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

function Header({ path }: { path: string }) {
  const p = useProfile();
  const { level } = levelOf(p.xp);
  const nav = [
    { href: '#/battle', label: 'Battle', on: path === '/battle' },
    { href: '#/pr', label: 'PR harian', on: path === '/pr' },
    { href: '#/rapor', label: 'Rapor', on: path === '/rapor' },
  ];
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-4">
      <a href="#/" className="group inline-block" aria-label="Coretan, ke beranda">
        <span className="display text-3xl">Coretan</span>
        <Scribble className="-mt-1 w-full" />
      </a>
      <nav className="flex flex-wrap items-center gap-x-5 gap-y-2" aria-label="Menu utama">
        {nav.map((n) => (
          <a key={n.href} href={n.href} className={`font-semibold ${n.on ? 'hl' : 'hover:underline hover:decoration-2 hover:underline-offset-4'}`} aria-current={n.on ? 'page' : undefined}>
            {n.label}
          </a>
        ))}
        <a
          href="#/pengaturan"
          className={`inline-flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${path === '/pengaturan' ? 'border-edge bg-card-2' : 'border-line bg-card hover:border-edge'}`}
          aria-label="Pengaturan"
          title="Pengaturan"
          aria-current={path === '/pengaturan' ? 'page' : undefined}
        >
          <GearIcon />
        </a>
        <a href="#/rapor" className="hidden items-center gap-2 rounded-full border-2 border-line bg-card py-1 pr-3 pl-1 transition-colors hover:border-edge sm:inline-flex" title="Lihat rapor">
          <Avatar name={p.name} color={p.color} size={30} />
          <span className="max-w-[10ch] truncate font-semibold">{p.name}</span>
          <span className="numeral rounded-md bg-hl-green px-1.5 text-sm">Lv {level}</span>
        </a>
      </nav>
    </header>
  );
}

export default function App() {
  const { path, params } = useRoute();
  const theme = useProfile().settings.theme;
  useEffect(() => applyTheme(theme), [theme]);
  const render = ROUTES[path] ?? ROUTES['/'];
  return (
    <div className="page">
      <Header path={path} />
      <main key={`${path}?${params.toString()}`}>{render(params)}</main>
    </div>
  );
}
