import { useEffect, useState } from 'react';
import { engine, type EngineStatus } from './engine/rapfi';
import { GameView } from './components/GameView';
import { SwapTrainer } from './components/SwapTrainer';
import { Guide } from './components/Guide';
import { About } from './components/About';
import { HistoryView } from './components/HistoryView';

type Tab = 'play' | 'swap' | 'guide' | 'history' | 'about';

const TABS: { id: Tab; label: string }[] = [
  { id: 'play', label: 'Hrát' },
  { id: 'swap', label: 'Trenažér SWAP' },
  { id: 'guide', label: 'Jak na to' },
  { id: 'history', label: 'Moje partie' },
  { id: 'about', label: 'O aplikaci' },
];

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
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'play');
  const [status, setStatus] = useState<EngineStatus>(engine.status);
  const simd = hasWasmSimd();

  useEffect(() => engine.onStatus(setStatus), []);
  useEffect(() => {
    if (simd) engine.start().catch(() => undefined);
  }, [simd]);
  useEffect(() => {
    history.replaceState(null, '', `#${tab}`);
  }, [tab]);

  return (
    <div className="app">
      <header className="top">
        <h1>
          <span className="logo" aria-hidden>
            ✕○
          </span>{' '}
          Piškvorkový trenér
        </h1>
        <nav className="tabs" aria-label="Sekce">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      {!simd ? (
        <div className="banner error">
          Tento prohlížeč nepodporuje WebAssembly SIMD, které engine potřebuje. Aktualizuj prohlížeč (Chrome, Firefox,
          Edge nebo Safari 16.4 a novější).
        </div>
      ) : (
        <EngineBanner status={status} />
      )}
      <main>
        {/* hru necháváme připojenou, aby se při přepnutí záložky neztratila */}
        <div hidden={tab !== 'play'}>
          <GameView />
        </div>
        {tab === 'swap' && <SwapTrainer />}
        {tab === 'guide' && <Guide />}
        {tab === 'history' && <HistoryView />}
        {tab === 'about' && <About />}
      </main>
    </div>
  );
}
