import { useState } from 'react';
import { SIZE, other, posName, samePos, type Player, type Pos } from '../game/board';
import type { BoardThreats } from '../game/patterns';
import type { ThreatRadarMode } from '../game/settings';

export interface Marker {
  pos: Pos;
  kind: 'best' | 'hint' | 'mistake' | 'alt';
  label?: string;
}

export interface BoardCrop {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface PvPreview {
  moves: Pos[];
  startPlayer: Player;
}

interface Props {
  moves: Pos[];
  /** Kolik tahů zobrazit (pro přehrávání partie); výchozí = všechny. */
  upTo?: number;
  onCell?: (p: Pos) => void;
  interactive?: boolean;
  confirm?: boolean;
  /** Symbol, který se ukáže jako náhled při výběru pole / najetí myší. */
  ghost?: Player | null;
  markers?: Marker[];
  winLine?: Pos[] | null;
  showNumbers?: boolean;
  /** Volné rozestavení kamenů (diagramy) místo posloupnosti tahů. */
  stones?: { pos: Pos; c: Player }[];
  /** Ořez desky pro diagramy, mini-úlohy a náhledy zahájení. */
  crop?: BoardCrop;
  /** Taktický radar – aktivní hrozby a vidličky. */
  threats?: BoardThreats | null;
  threatMode?: ThreatRadarMode;
  /** Průsvitná ukázka doporučené varianty (PV) v rozboru. */
  pvPreview?: PvPreview | null;
}

const CELL = 32;
const PAD = 24;
const COLS = 'ABCDEFGHIJKLMNO';
const STAR_POINTS: readonly [number, number][] = [
  [3, 3],
  [11, 3],
  [7, 7],
  [3, 11],
  [11, 11],
];

function Cross({ cx, cy, last, faint }: { cx: number; cy: number; last?: boolean; faint?: boolean }) {
  const r = CELL * 0.3;
  return (
    <g className={`stone x${last ? ' last' : ''}${faint ? ' pv-stone' : ''}`}>
      <line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} />
      <line x1={cx + r} y1={cy - r} x2={cx - r} y2={cy + r} />
    </g>
  );
}

function Circle({ cx, cy, last, faint }: { cx: number; cy: number; last?: boolean; faint?: boolean }) {
  return <circle className={`stone o${last ? ' last' : ''}${faint ? ' pv-stone' : ''}`} cx={cx} cy={cy} r={CELL * 0.31} />;
}

export function BoardView({
  moves,
  upTo,
  onCell,
  interactive = false,
  confirm = false,
  ghost = null,
  markers = [],
  winLine = null,
  showNumbers = false,
  stones,
  crop,
  threats = null,
  threatMode = 'off',
  pvPreview = null,
}: Props) {
  const [selected, setSelected] = useState<Pos | null>(null);
  const [hovered, setHovered] = useState<Pos | null>(null);

  const minX = crop ? Math.max(0, crop.minX) : 0;
  const maxX = crop ? Math.min(SIZE - 1, crop.maxX) : SIZE - 1;
  const minY = crop ? Math.max(0, crop.minY) : 0;
  const maxY = crop ? Math.min(SIZE - 1, crop.maxY) : SIZE - 1;
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const W = PAD + cols * CELL + 6;
  const H = PAD + rows * CELL + 6;

  const inCrop = (p: Pos) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
  const cellX = (x: number) => PAD + (x - minX) * CELL;
  const cellY = (y: number) => PAD + (y - minY) * CELL;
  const centerX = (x: number) => cellX(x) + CELL / 2;
  const centerY = (y: number) => cellY(y) + CELL / 2;

  const shown = moves.slice(0, upTo ?? moves.length);
  const occupied = new Map<string, number>();
  shown.forEach((m, i) => occupied.set(`${m.x},${m.y}`, i));
  stones?.forEach((st, i) => occupied.set(`${st.pos.x},${st.pos.y}`, i));
  const last = shown[shown.length - 1] ?? null;

  const sel = selected && !occupied.has(`${selected.x},${selected.y}`) ? selected : null;
  const hov = hovered && interactive && !occupied.has(`${hovered.x},${hovered.y}`) ? hovered : null;

  function pointToCell(e: React.PointerEvent<SVGSVGElement>): Pos | null {
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const loc = pt.matrixTransform(ctm.inverse());
    const x = minX + Math.floor((loc.x - PAD) / CELL);
    const y = minY + Math.floor((loc.y - PAD) / CELL);
    if (x < minX || y < minY || x > maxX || y > maxY) return null;
    return { x, y };
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!interactive || e.pointerType === 'touch') return;
    const p = pointToCell(e);
    if (!p || occupied.has(`${p.x},${p.y}`)) {
      if (hovered) setHovered(null);
      return;
    }
    if (!samePos(hovered, p)) setHovered(p);
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!interactive || !onCell) return;
    const p = pointToCell(e);
    if (!p || occupied.has(`${p.x},${p.y}`)) return;
    if (confirm && !samePos(sel, p)) {
      setSelected(p);
      return;
    }
    setSelected(null);
    setHovered(null);
    onCell(p);
  }

  const activeCoord = sel ?? hov;

  return (
    <div className="board-wrap">
      <svg
        className={`board${interactive ? ' interactive' : ''}${crop ? ' cropped' : ''}`}
        viewBox={`0 0 ${W} ${H}`}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHovered(null)}
        onPointerUp={handlePointerUp}
        role="img"
        aria-label={crop ? `Výřez hrací plochy ${cols} × ${rows}` : 'Hrací plocha 15 × 15'}
      >
        <rect className="paper" x={0} y={0} width={W} height={H} rx={8} />
        <rect className="field" x={PAD} y={PAD} width={cols * CELL} height={rows * CELL} />

        {/* Podbarvení řádku/sloupce při hoveru na desktopu */}
        {activeCoord && (
          <g className="crosshair" aria-hidden>
            <rect x={cellX(activeCoord.x)} y={PAD} width={CELL} height={rows * CELL} />
            <rect x={PAD} y={cellY(activeCoord.y)} width={cols * CELL} height={CELL} />
          </g>
        )}

        {/* Zvýraznění políčka posledního tahu */}
        {last && inCrop(last) && (
          <rect
            className={`last-cell ${shown.length % 2 === 1 ? 'x' : 'o'}`}
            x={cellX(last.x) + 1}
            y={cellY(last.y) + 1}
            width={CELL - 2}
            height={CELL - 2}
            rx={3}
          />
        )}

        {/* Mřížka */}
        {Array.from({ length: rows + 1 }, (_, i) => (
          <line key={`h${i}`} className="grid" x1={PAD} x2={PAD + cols * CELL} y1={PAD + i * CELL} y2={PAD + i * CELL} />
        ))}
        {Array.from({ length: cols + 1 }, (_, i) => (
          <line key={`v${i}`} className="grid" y1={PAD} y2={PAD + rows * CELL} x1={PAD + i * CELL} x2={PAD + i * CELL} />
        ))}
        <rect className="field-border" x={PAD} y={PAD} width={cols * CELL} height={rows * CELL} />

        {/* Souřadnice */}
        {Array.from({ length: cols }, (_, i) => {
          const x = minX + i;
          const active = activeCoord?.x === x;
          return (
            <text
              key={`cx${x}`}
              className={`coord-text${active ? ' coord-active' : ''}`}
              x={PAD + i * CELL + CELL / 2}
              y={PAD - 7}
              textAnchor="middle"
            >
              {COLS[x]}
            </text>
          );
        })}
        {Array.from({ length: rows }, (_, i) => {
          const y = minY + i;
          const active = activeCoord?.y === y;
          return (
            <text
              key={`cy${y}`}
              className={`coord-text${active ? ' coord-active' : ''}`}
              x={PAD - 7}
              y={PAD + i * CELL + CELL / 2 + 4}
              textAnchor="end"
            >
              {SIZE - y}
            </text>
          );
        })}

        {/* Orientační body (střed H8 a rohy 4×4) */}
        {STAR_POINTS.map(([sx, sy]) =>
          inCrop({ x: sx, y: sy }) ? (
            <circle
              key={`st${sx}-${sy}`}
              className={sx === 7 && sy === 7 ? 'center-dot' : 'star-dot'}
              cx={centerX(sx)}
              cy={centerY(sy)}
              r={sx === 7 && sy === 7 ? 2.6 : 1.8}
            />
          ) : null,
        )}

        {/* Taktický radar: linie hrozeb (pod kameny) */}
        {threatMode !== 'off' &&
          threats?.lines.map((line, i) => {
            if (!inCrop(line.from) || !inCrop(line.to)) return null;
            const cls = `radar-line ${line.kind} p${line.player}`;
            return (
              <g key={`tl${i}`}>
                <line
                  className={cls}
                  x1={centerX(line.from.x)}
                  y1={centerY(line.from.y)}
                  x2={centerX(line.to.x)}
                  y2={centerY(line.to.y)}
                />
                {line.keyPoints.filter(inCrop).map((kp, j) =>
                  line.kind === 'four' ? (
                    <g key={`kp${i}-${j}`} className={`radar-kp four p${line.player}`}>
                      <rect x={cellX(kp.x) + 3} y={cellY(kp.y) + 3} width={CELL - 6} height={CELL - 6} rx={5} />
                      <text x={centerX(kp.x)} y={centerY(kp.y) + 4.5} textAnchor="middle">
                        !
                      </text>
                    </g>
                  ) : (
                    <circle
                      key={`kp${i}-${j}`}
                      className={`radar-kp openThree p${line.player}`}
                      cx={centerX(kp.x)}
                      cy={centerY(kp.y)}
                      r={5.5}
                    />
                  ),
                )}
              </g>
            );
          })}

        {/* Taktický radar: křižovatky vidliček (jen v režimu 'all') */}
        {threatMode === 'all' &&
          threats?.forks.filter((f) => inCrop(f.pos)).map((f, i) => {
            const cx = centerX(f.pos.x);
            const cy = centerY(f.pos.y);
            const r = 7;
            const pts = `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
            return (
              <g key={`fk${i}`} className={`radar-fork p${f.player}`}>
                <title>
                  {f.player === 1 ? '✕' : '○'} vidlička {f.kind === 'doubleFour' ? '4×4' : f.kind === 'fourThree' ? '4×3' : '3×3'} na {posName(f.pos)}
                </title>
                <polygon points={pts} />
              </g>
            );
          })}

        {/* Značky (nejlepší tah, rada, chyba, alternativa) */}
        {markers.filter((m) => inCrop(m.pos)).map((m, i) => (
          <g key={`m${i}`} className={`marker ${m.kind}`}>
            <rect x={cellX(m.pos.x) + 2} y={cellY(m.pos.y) + 2} width={CELL - 4} height={CELL - 4} rx={5} />
            {m.label && (
              <text x={centerX(m.pos.x)} y={centerY(m.pos.y) + 4.5} textAnchor="middle">
                {m.label}
              </text>
            )}
          </g>
        ))}

        {/* Vítězná pětice */}
        {winLine && inCrop(winLine[0]) && inCrop(winLine[4]) && (
          <line
            className="win-line"
            x1={centerX(winLine[0].x)}
            y1={centerY(winLine[0].y)}
            x2={centerX(winLine[4].x)}
            y2={centerY(winLine[4].y)}
          />
        )}

        {/* Volné kameny (diagramy) */}
        {stones
          ?.filter((st) => inCrop(st.pos))
          .map((st, i) =>
            st.c === 1 ? (
              <Cross key={`s${i}`} cx={centerX(st.pos.x)} cy={centerY(st.pos.y)} />
            ) : (
              <Circle key={`s${i}`} cx={centerX(st.pos.x)} cy={centerY(st.pos.y)} />
            ),
          )}

        {/* Zahrané tahy */}
        {shown.map((m, i) => {
          if (!inCrop(m)) return null;
          const isLast = m === last;
          return i % 2 === 0 ? (
            <Cross key={i} cx={centerX(m.x)} cy={centerY(m.y)} last={isLast} />
          ) : (
            <Circle key={i} cx={centerX(m.x)} cy={centerY(m.y)} last={isLast} />
          );
        })}

        {/* Čísla tahů */}
        {showNumbers &&
          shown.map((m, i) =>
            inCrop(m) ? (
              <text key={`n${i}`} className="move-no" x={cellX(m.x) + CELL - 3} y={cellY(m.y) + 10} textAnchor="end">
                {i + 1}
              </text>
            ) : null,
          )}

        {/* Průsvitná ukázka doporučené varianty (PV) */}
        {pvPreview &&
          pvPreview.moves.map((m, i) => {
            if (!inCrop(m)) return null;
            const pl: Player = i % 2 === 0 ? pvPreview.startPlayer : other(pvPreview.startPlayer);
            return (
              <g key={`pv${i}`} className="pv-step">
                {i === 0 && (
                  <rect className="pv-first-frame" x={cellX(m.x) + 2} y={cellY(m.y) + 2} width={CELL - 4} height={CELL - 4} rx={5} />
                )}
                {pl === 1 ? <Cross cx={centerX(m.x)} cy={centerY(m.y)} faint /> : <Circle cx={centerX(m.x)} cy={centerY(m.y)} faint />}
                <circle className={`pv-badge p${pl}`} cx={cellX(m.x) + CELL - 7} cy={cellY(m.y) + 7} r={6.5} />
                <text className="pv-badge-text" x={cellX(m.x) + CELL - 7} y={cellY(m.y) + 10} textAnchor="middle">
                  {i + 1}
                </text>
              </g>
            );
          })}

        {/* Hover náhled (desktop) */}
        {hov && ghost && !samePos(hov, sel) && (
          <g className="ghost hover-ghost" pointerEvents="none">
            {ghost === 1 ? <Cross cx={centerX(hov.x)} cy={centerY(hov.y)} /> : <Circle cx={centerX(hov.x)} cy={centerY(hov.y)} />}
          </g>
        )}

        {/* Vybrané pole při potvrzování (mobil) */}
        {sel && ghost && (
          <g className="ghost">
            {ghost === 1 ? <Cross cx={centerX(sel.x)} cy={centerY(sel.y)} /> : <Circle cx={centerX(sel.x)} cy={centerY(sel.y)} />}
            <rect className="ghost-frame" x={cellX(sel.x) + 1} y={cellY(sel.y) + 1} width={CELL - 2} height={CELL - 2} rx={4} />
          </g>
        )}
      </svg>
      {confirm && sel && interactive && <div className="confirm-tip">Ťukni znovu na {posName(sel)} pro potvrzení tahu</div>}
    </div>
  );
}
