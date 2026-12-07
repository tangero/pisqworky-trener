import { useEffect, useState } from 'react';
import { engine, type EngineStatus } from './engine/rapfi';
import type { Player, Pos } from './game/board';
import type { Opening } from './game/openings';
import { GameView, type GameLaunchRequest } from './components/GameView';
import { OpeningsView } from './components/OpeningsView';
import { SwapTrainer } from './components/SwapTrainer';
import { Guide } from './components/Guide';
import { About } from './components/About';
import { HistoryView } from './components/HistoryView';
import { IconBook, IconBulb, IconInfo, IconList, IconPlay, IconSwap } from './components/Icons';
import type { ReactNode } from 'react';

type Tab = 'play' | 'openings' | 'swap' | 'guide' | 'history' | 'about';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'play', label: 'Hrát', icon: <IconPlay /> },
  { id: 'openings', label: 'Zahájení', icon: <IconBook /> },
  { id: 'swap', label: 'SWAP', icon: <IconSwap /> },
  { id: 'guide', label: 'Jak na to', icon: <IconBulb /> },
  { id: 'history', label: 'Partie', icon: <IconList /> },
  { id: 'about', label: 'O webu', icon: <IconInfo /> },
];

const VALID_TABS = new Set<string>(TABS.map((t) => t.id));

function initialTab(): Tab {
  const h = location.hash.slice(1);
  return VALID_TABS.has(h) ? (h as Tab) : 'play';
}

/** Engine potřebuje WebAssembly SIMD (všechny současné prohlížeče, Safari od verze 16.4). */
function hasWasmSimd(): boolean {
  try {
    return WebAssembly.validate(
      new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]),
    );
  } catch {
    return false;
  }
}

function EngineBanner({ status }: { status: EngineStatus }) {
  if (status.state === 'ready' || status.state === 'idle') return null;
  if (status.state === 'error')
    return (
      <div className="banner error">
        Engine se nepodařilo spustit: {status.error}. Zkus obnovit stránku nebo aktualizovat prohlížeč.
      </div>
    );
  return (
    <div className="banner">
      {status.text}
      {status.progress !== null && (
        <div className="progress">
          <div style={{ width: `${Math.round(status.progress * 100)}%` }} />
        </div>
      )}
      <span className="muted"> Poprvé se stahuje asi 11 MB, pak už je engine v mezipaměti prohlížeče.</span>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [status, setStatus] = useState<EngineStatus>(engine.status);
  const [launchRequest, setLaunchRequest] = useState<GameLaunchRequest | null>(null);
  const simd = hasWasmSimd();

  useEffect(() => engine.onStatus(setStatus), []);
  useEffect(() => {
    if (simd) engine.start().catch(() => undefined);
  }, [simd]);
  useEffect(() => {
    history.replaceState(null, '', `#${tab}`);
    // nová sekce začíná nahoře (na mobilu se přepíná ze spodní lišty, často z konce dlouhé stránky)
    window.scrollTo(0, 0);
    const current = TABS.find((t) => t.id === tab);
    document.title = current ? `${current.label} | Piškvorkový trenér` : 'Piškvorkový trenér';
  }, [tab]);

  function handlePracticeOpening(opening: Opening, role: 'x' | 'o' | 'swap2') {
    setLaunchRequest({ id: Date.now(), kind: 'opening', opening, role });
    setTab('play');
  }

  function handleResumeGame(moves: Pos[], userColor: Player) {
    setLaunchRequest({ id: Date.now(), kind: 'resume', moves, userColor });
    setTab('play');
  }

  return (
    <div className="app">
      <a href="#main-content" className="skip-link visually-hidden">
        Přeskočit na obsah
      </a>
      <header className="top">
        <h1>
          <span className="logo" aria-hidden="true">
            <svg viewBox="0 0 40 20" width="40" height="20">
              <path className="logo-x" d="M3 3l14 14M17 3L3 17" />
              <circle className="logo-o" cx="30" cy="10" r="7.5" />
            </svg>
          </span>
          <span className="brand">
            Piškvorkový <em>trenér</em>
          </span>
        </h1>
        <nav className="tabs main-nav" aria-label="Hlavní sekce">
          {TABS.map((t) => (
            <button
              key={t.id}
              aria-current={tab === t.id ? 'page' : undefined}
              className={tab === t.id ? 'active' : ''}
              onClick={() => setTab(t.id)}
            >
              {t.icon}
              <span className="tab-label">{t.label}</span>
            </button>
          ))}
        </nav>
      </header>
      {!simd ? (
        <div className="banner error" role="alert">
          Tento prohlížeč nepodporuje WebAssembly SIMD, které engine potřebuje. Aktualizuj prohlížeč (Chrome, Firefox,
          Edge nebo Safari 16.4 a novější).
        </div>
      ) : (
        <EngineBanner status={status} />
      )}
      <main id="main-content" tabIndex={-1}>
        {/* hru necháváme připojenou, aby se při přepnutí záložky neztratila */}
        <div hidden={tab !== 'play'}>
          <GameView launchRequest={launchRequest} active={tab === 'play'} />
        </div>
        {tab === 'openings' && <OpeningsView onPractice={handlePracticeOpening} />}
        {tab === 'swap' && <SwapTrainer />}
        {tab === 'guide' && <Guide onOpenOpenings={() => setTab('openings')} />}
        {tab === 'history' && <HistoryView onResume={handleResumeGame} />}
        {tab === 'about' && <About />}
      </main>
    </div>
  );
}
