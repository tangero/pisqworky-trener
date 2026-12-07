import { useEffect, useMemo, useState } from 'react';
import { Board, posName, type Player, type Pos } from '../game/board';
import { GRADE_ICON, GRADE_LABEL, type MoveReview } from '../game/coach';
import { analyzeBoardThreats } from '../game/patterns';
import type { ThreatRadarMode } from '../game/settings';
import { BoardView, type Marker, type PvPreview } from './BoardView';
import { ReviewCard } from './Coach';

interface Props {
  moves: Pos[];
  reviews: Record<number, MoveReview>;
  userColor: Player;
  initialPly?: number;
  active?: boolean;
  onClose: () => void;
}

/** Graf šance na výhru po každém vlastním tahu. */
function WinGraph({ list, current, onPick }: { list: MoveReview[]; current: number | null; onPick: (r: MoveReview) => void }) {
  const pts = list.filter((r) => r.winAfter !== null);
  if (pts.length < 2) return null;
  const W = 300;
  const H = 84;
  const x = (i: number) => 8 + (i * (W - 16)) / Math.max(1, pts.length - 1);
  const y = (v: number) => 8 + (1 - v) * (H - 16);
  const d = pts.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.winAfter as number).toFixed(1)}`).join(' ');
  const area = `${d} L${x(pts.length - 1).toFixed(1)},${H - 8} L${x(0).toFixed(1)},${H - 8} Z`;
  return (
    <svg className="wingraph" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Vývoj šance na výhru">
      <line x1={0} x2={W} y1={y(0.5)} y2={y(0.5)} className="mid" />
      <path d={area} className="area" />
      <path d={d} className="line" />
      {pts.map((r, i) => (
        <circle
          key={r.ply}
          cx={x(i)}
          cy={y(r.winAfter as number)}
          r={r.ply === current ? 5.5 : 3.3}
          className={`pt grade-${r.grade}${r.ply === current ? ' current' : ''}`}
          onClick={() => onPick(r)}
        />
      ))}
    </svg>
  );
}

export function ReviewView({ moves, reviews, userColor, initialPly, active = true, onClose }: Props) {
  const list = useMemo(() => Object.values(reviews).sort((a, b) => a.ply - b.ply), [reviews]);
  const badMoves = useMemo(
    () => list.filter((r) => r.grade === 'blunder' || r.grade === 'mistake' || r.grade === 'inaccuracy'),
    [list],
  );
  const firstBad = badMoves.find((r) => r.grade === 'blunder' || r.grade === 'mistake') ?? badMoves[0];
  const [ply, setPly] = useState<number>(initialPly ?? firstBad?.ply ?? list[0]?.ply ?? moves.length);
  const [pvStep, setPvStep] = useState<number>(0);
  const [radar, setRadar] = useState<ThreatRadarMode>('threats');

  const review = reviews[ply] ?? null;
  const userMoves = useMemo(() => list.map((r) => r.ply), [list]);
  const idx = userMoves.indexOf(ply);

  const pickPly = (nextPly: number) => {
    setPly(nextPly);
    setPvStep(0);
  };

  // Klávesové zkratky ← / → pro krokování tahů (jen když je záložka aktivní)
  useEffect(() => {
    if (!active) return;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
        return;
      if (e.key === 'ArrowLeft' && idx > 0) {
        e.preventDefault();
        pickPly(userMoves[idx - 1]);
      } else if (e.key === 'ArrowRight' && idx >= 0 && idx < userMoves.length - 1) {
        e.preventDefault();
        pickPly(userMoves[idx + 1]);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, idx, userMoves]);

  const canShowPv =
    !!review &&
    review.bestPv.length > 0 &&
    review.grade !== 'best' &&
    review.grade !== 'forced' &&
    review.grade !== 'unknown';
  const maxPv = canShowPv ? Math.min(review.bestPv.length, 6) : 0;
  const activePvStep = canShowPv ? Math.min(pvStep, maxPv) : 0;

  // Pokud krokujeme doporučenou variantu, vrátíme desku na pozici PŘED hráčovým tahem (upTo = ply)
  const boardUpTo = review ? (activePvStep > 0 ? ply : ply + 1) : ply;
  const threats = useMemo(() => {
    if (radar === 'off') return null;
    return analyzeBoardThreats(new Board(moves.slice(0, boardUpTo)));
  }, [moves, boardUpTo, radar]);

  const markers: Marker[] = [];
  if (review && activePvStep === 0) {
    const good = review.grade === 'best' || review.grade === 'excellent' || review.grade === 'forced';
    markers.push({ pos: review.move, kind: good ? 'best' : 'mistake', label: '' });
    if (review.best && !good) markers.push({ pos: review.best, kind: 'best', label: '★' });
  }

  const pvPreview: PvPreview | null =
    review && activePvStep > 0
      ? {
          moves: review.bestPv.slice(0, activePvStep),
          startPlayer: review.player,
        }
      : null;

  const counts: Record<string, number> = {};
  list.forEach((r) => (counts[r.grade] = (counts[r.grade] ?? 0) + 1));

  function jumpToNextBad() {
    if (!badMoves.length) return;
    const after = badMoves.find((r) => r.ply > ply);
    pickPly((after ?? badMoves[0]).ply);
  }

  return (
    <div className="review-view">
      <div className="review-board">
        <BoardView
          moves={moves}
          upTo={boardUpTo}
          markers={markers}
          pvPreview={pvPreview}
          threats={threats}
          threatMode={radar}
          showNumbers
        />

        <div className="stepper">
          <button disabled={idx <= 0} onClick={() => pickPly(userMoves[idx - 1])}>
            ◀ Předchozí
          </button>
          <span>
            Tah {idx + 1} / {userMoves.length}
          </span>
          <button disabled={idx < 0 || idx >= userMoves.length - 1} onClick={() => pickPly(userMoves[idx + 1])}>
            Další ▶
          </button>
        </div>

        <div className="review-toolbar">
          {badMoves.length > 0 && (
            <button className="btn-warn" onClick={jumpToNextBad}>
              ⚡ Další chyba ({badMoves.length})
            </button>
          )}
          <div className="radar-toggle" role="group" aria-label="Taktický radar">
            <span className="muted">Radar:</span>
            {(['off', 'threats', 'all'] as const).map((m) => (
              <button key={m} className={radar === m ? 'active' : ''} onClick={() => setRadar(m)}>
                {m === 'off' ? 'Vyp' : m === 'threats' ? 'Hrozby' : '+ Vidličky'}
              </button>
            ))}
          </div>
        </div>

        {canShowPv && (
          <div className="pv-bar">
            <span className="pv-bar-label">
              {activePvStep === 0 ? 'Doporučená varianta enginu:' : `Ukázka varianty (${activePvStep}/${maxPv}):`}
            </span>
            <div className="pv-bar-controls">
              <button className={activePvStep === 0 ? 'active' : ''} onClick={() => setPvStep(0)}>
                Můj tah
              </button>
              <button disabled={activePvStep <= 0} onClick={() => setPvStep(activePvStep - 1)}>
                ◀
              </button>
              <button disabled={activePvStep >= maxPv} onClick={() => setPvStep(activePvStep + 1)}>
                ▶ Krok
              </button>
              <button className={activePvStep === maxPv ? 'active' : ''} onClick={() => setPvStep(maxPv)}>
                Celá ({maxPv})
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="review-side">
        <div className="review-title">
          <h2>Rozbor partie</h2>
          <button className="link" onClick={onClose}>
            Zavřít
          </button>
        </div>
        <p className="muted">
          Hrál jsi za {userColor === 1 ? 'křížek ✕' : 'kolečko ○'}. Zelený rámeček ★ = doporučený tah. Tahy můžeš
          krokovat i šipkami ← / → na klávesnici.
        </p>
        <div className="grade-summary">
          {Object.entries(counts).map(([g, n]) => (
            <span key={g} className={`chip grade-${g}`}>
              {GRADE_ICON[g as keyof typeof GRADE_ICON]} {GRADE_LABEL[g as keyof typeof GRADE_LABEL]}: {n}
            </span>
          ))}
        </div>
        <WinGraph list={list} current={ply} onPick={(r) => pickPly(r.ply)} />
        {review ? <ReviewCard review={review} /> : <p>Vyber tah ze seznamu.</p>}
        <div className="move-list">
          {list.map((r) => (
            <button
              key={r.ply}
              className={`chip grade-${r.grade}${r.ply === ply ? ' active' : ''}`}
              onClick={() => pickPly(r.ply)}
            >
              {r.ply + 1}. {posName(r.move)} {GRADE_ICON[r.grade]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
