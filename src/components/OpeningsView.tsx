import { useMemo, useState } from 'react';
import { posName, type Pos } from '../game/board';
import {
  CATEGORY_LABEL,
  DIFFICULTY_LABEL,
  OPENINGS,
  SWAP_USE_LABEL,
  type Opening,
  type OpeningCategory,
} from '../game/openings';
import { engine, type Analysis } from '../engine/rapfi';
import { BoardView, type BoardCrop, type Marker } from './BoardView';
import { WinBar } from './Coach';

type Filter = 'all' | OpeningCategory;

interface Props {
  onPractice: (opening: Opening, role: 'x' | 'o' | 'swap2') => void;
}

function cropFor(moves: Pos[]): BoardCrop {
  let minX = 14;
  let maxX = 0;
  let minY = 14;
  let maxY = 0;
  for (const m of moves) {
    if (m.x < minX) minX = m.x;
    if (m.x > maxX) maxX = m.x;
    if (m.y < minY) minY = m.y;
    if (m.y > maxY) maxY = m.y;
  }
  const pad = 2;
  minX = Math.max(0, minX - pad);
  maxX = Math.min(14, maxX + pad);
  minY = Math.max(0, minY - pad);
  maxY = Math.min(14, maxY + pad);
  // Udržet alespoň 9×9 pro pohodlné čtení souřadnic
  while (maxX - minX < 8 && (minX > 0 || maxX < 14)) {
    if (minX > 0) minX--;
    if (maxX - minX < 8 && maxX < 14) maxX++;
  }
  while (maxY - minY < 8 && (minY > 0 || maxY < 14)) {
    if (minY > 0) minY--;
    if (maxY - minY < 8 && maxY < 14) maxY++;
  }
  return { minX, maxX, minY, maxY };
}

export function OpeningsView({ onPractice }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string>(OPENINGS[0].id);
  const [step, setStep] = useState<number>(3);
  const [busy, setBusy] = useState(false);
  const [liveCache, setLiveCache] = useState<Record<string, Analysis>>({});
  const [err, setErr] = useState<string | null>(null);

  const filtered = useMemo(
    () => (filter === 'all' ? OPENINGS : OPENINGS.filter((o) => o.category === filter)),
    [filter],
  );

  const opening = useMemo(
    () => filtered.find((o) => o.id === selectedId) ?? filtered[0] ?? OPENINGS[0],
    [filtered, selectedId],
  );

  const fullMoves = useMemo(() => [...opening.stones, ...opening.mainLine], [opening]);
  const clampedStep = Math.max(3, Math.min(step, fullMoves.length));
  const currentMoves = fullMoves.slice(0, clampedStep);
  const crop = useMemo(() => cropFor(fullMoves), [fullMoves]);

  const cacheKey = `${opening.id}:${clampedStep}`;
  const liveAn = liveCache[cacheKey] ?? null;

  function selectOpening(op: Opening) {
    setSelectedId(op.id);
    setStep(3);
    setErr(null);
  }

  async function verifyWithEngine() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const an = await engine.analyze(currentMoves, { timeMs: 1200, multipv: 2 });
      setLiveCache((prev) => ({ ...prev, [cacheKey]: an }));
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  const markers: Marker[] = [];
  if (clampedStep < fullMoves.length) {
    markers.push({ pos: fullMoves[clampedStep], kind: 'best', label: String(clampedStep + 1) });
  }
  if (liveAn?.best && (!markers.length || liveAn.best.x !== markers[0].pos.x || liveAn.best.y !== markers[0].pos.y)) {
    markers.push({ pos: liveAn.best, kind: 'hint', label: '★' });
  }

  // Rapfi vrací winrate z pohledu hráče na tahu
  const liveXWr = liveAn?.candidates[0]
    ? clampedStep % 2 === 0
      ? liveAn.candidates[0].winrate
      : 1 - liveAn.candidates[0].winrate
    : null;

  return (
    <div className="openings-page">
      <div className="openings-head">
        <div>
          <h2>Knihovna zahájení</h2>
          <p className="muted">
            Ověřená zahájení pro pravidla pIšQworek (15×15, přesně 5, SWAP 1 &amp; SWAP 2). Všechny varianty jsou
            přepočítané enginem Rapfi — u vyvážených tvarů má každá strana 45–55 %.
          </p>
        </div>
        <div className="filter-pills" role="tablist" aria-label="Filtr kategorie zahájení">
          {(
            [
              ['all', `Vše (${OPENINGS.length})`],
              ['balanced', CATEGORY_LABEL.balanced],
              ['sharp-x', CATEGORY_LABEL['sharp-x']],
              ['positional-o', CATEGORY_LABEL['positional-o']],
              ['trap', CATEGORY_LABEL.trap],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={filter === id}
              className={`pill${filter === id ? ' active' : ''}`}
              onClick={() => {
                setFilter(id);
                setStep(3);
                setErr(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="openings-grid">
        <aside className="opening-list" aria-label="Seznam zahájení">
          {filtered.map((op) => {
            const pctX = Math.round(op.xWinrate * 100);
            const active = op.id === opening.id;
            return (
              <button
                key={op.id}
                className={`opening-item${active ? ' active' : ''}`}
                onClick={() => selectOpening(op)}
              >
                <div className="opening-item-top">
                  <strong>{op.name}</strong>
                  <span className={`cat-badge cat-${op.category}`}>✕ {pctX} %</span>
                </div>
                <span className="muted opening-item-sub">{op.subtitle}</span>
                <div className="opening-item-meta">
                  <span>{SWAP_USE_LABEL[op.swapUse]}</span>
                  <span>·</span>
                  <span>{DIFFICULTY_LABEL[op.difficulty]}</span>
                </div>
              </button>
            );
          })}
        </aside>

        <div className="opening-detail-container">
          <section className="opening-detail">
            <div className="opening-detail-board">
              <BoardView moves={currentMoves} crop={crop} markers={markers} showNumbers />
              <div className="stepper">
                <button
                  disabled={clampedStep <= 3}
                  onClick={() => setStep(3)}
                  aria-label="Zpět na 3 základní kameny zahájení"
                >
                  |◀ 3
                </button>
                <button
                  disabled={clampedStep <= 3}
                  onClick={() => setStep(clampedStep - 1)}
                  aria-label="Předchozí tah varianty"
                >
                  ◀
                </button>
                <span className="stepper-label">
                  {clampedStep === 3 ? 'Základní 3 kameny' : `Po ${clampedStep}. tahu (${posName(currentMoves[clampedStep - 1])})`}
                </span>
                <button
                  disabled={clampedStep >= fullMoves.length}
                  onClick={() => setStep(clampedStep + 1)}
                  aria-label="Další tah varianty"
                >
                  ▶
                </button>
                <button
                  disabled={clampedStep >= fullMoves.length}
                  onClick={() => setStep(fullMoves.length)}
                  aria-label={`Zobrazit celou variantu (${fullMoves.length} tahů)`}
                >
                  {fullMoves.length} ▶|
                </button>
              </div>
              <div className="line-chips">
                {fullMoves.map((m, i) => (
                  <button
                    key={i}
                    className={`line-chip${i < 3 ? ' base' : ''}${i + 1 === clampedStep ? ' active' : ''}`}
                    onClick={() => setStep(Math.max(3, i + 1))}
                  >
                    <span className={i % 2 === 0 ? 'sym-x' : 'sym-o'}>{i % 2 === 0 ? '✕' : '○'}</span> {i + 1}. {posName(m)}
                  </button>
                ))}
              </div>
            </div>

            <div className="opening-detail-info">
            <div className="opening-title-row">
              <div>
                <h3>{opening.name}</h3>
                <p className="muted" style={{ margin: 0 }}>
                  {opening.subtitle} · {DIFFICULTY_LABEL[opening.difficulty]}
                </p>
              </div>
              <span className={`cat-badge cat-${opening.category}`}>{CATEGORY_LABEL[opening.category]}</span>
            </div>

            <p>{opening.summary}</p>

            <WinBar
              value={opening.xWinrate}
              label={`Po 3 kamenech: ✕ ${Math.round(opening.xWinrate * 100)} % · ○ ${Math.round((1 - opening.xWinrate) * 100)} %`}
            />

            <div className="plan-cards">
              <div className="plan-card plan-x">
                <strong>✕ Plán za křížek</strong>
                <p>{opening.planX}</p>
              </div>
              <div className="plan-card plan-o">
                <strong>○ Plán za kolečko</strong>
                <p>{opening.planO}</p>
              </div>
              <div className="plan-card plan-warn">
                <strong>⚠ Častá chyba / past</strong>
                <p>{opening.pitfall}</p>
              </div>
              <div className="plan-card plan-swap">
                <strong>⇄ Doporučení pro SWAP</strong>
                <p>{opening.swapTip}</p>
              </div>
            </div>

            <div className="opening-actions">
              <button className="primary" onClick={() => onPractice(opening, 'x')}>
                Hrát za ✕
              </button>
              <button className="primary" onClick={() => onPractice(opening, 'o')}>
                Hrát za ○
              </button>
              <button onClick={() => onPractice(opening, 'swap2')}>Trénovat SWAP 2</button>
              <button onClick={verifyWithEngine} disabled={busy}>
                {busy ? 'Rapfi počítá…' : 'Ověřit enginem Rapfi'}
              </button>
            </div>

            {err && <div className="error">{err}</div>}

            {liveAn && liveXWr !== null && (
              <div className="live-verify">
                <strong>Živý rozbor Rapfi po {clampedStep}. tahu:</strong>{' '}
                <span>
                  ✕ {Math.round(liveXWr * 100)} % · ○ {Math.round((1 - liveXWr) * 100)} %
                </span>
                {liveAn.best && (
                  <p className="muted" style={{ margin: '4px 0 0' }}>
                    Nejlepší tah pro {clampedStep % 2 === 0 ? '✕' : '○'}: <strong>{posName(liveAn.best)}</strong>
                    {liveAn.candidates[0]?.pv.length > 1 &&
                      ` (${liveAn.candidates[0].pv.slice(0, 5).map(posName).join(' → ')})`}
                  </p>
                )}
              </div>
            )}
            </div>
          </section>
        </div>
      </div>

      <section className="repertoire-tip">
        <h3>Jak si postavit vlastní turnajový repertoár (3 kroky)</h3>
        <ol>
          <li>
            <strong>Vyber si 2–3 vyvážená zahájení</strong> (např. <em>Přímý skok koněm</em> a <em>Slávu</em>) a nauč
            se jejich 3 kameny kolem H8.
          </li>
          <li>
            <strong>Nadriluj 4. tah za kolečko ○</strong> — v každém z nich si krok po kroku projdi hlavní variantu a
            pak si ho 3× zahraj proti počítači za ✕ i za ○.
          </li>
          <li>
            <strong>Nauč se rozpoznat pasti</strong> (<em>Květina 4D</em>, <em>Hora 12D</em>, <em>Velení 13I</em>):
            když je postaví soupeř, okamžitě víš, kterou stranu ukrást ve SWAPu!
          </li>
        </ol>
      </section>
    </div>
  );
}
