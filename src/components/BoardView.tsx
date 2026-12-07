import { useState } from 'react';
import { SIZE, samePos, type Player, type Pos } from '../game/board';

export interface Marker {
  pos: Pos;
  kind: 'best' | 'hint' | 'mistake' | 'alt';
  label?: string;
}

interface Props {
  moves: Pos[];
  /** Kolik tahů zobrazit (pro přehrávání partie); výchozí = všechny. */
  upTo?: number;
  onCell?: (p: Pos) => void;
  interactive?: boolean;
  confirm?: boolean;
  /** Symbol, který se ukáže jako náhled při výběru pole. */
  ghost?: Player | null;
  markers?: Marker[];
  winLine?: Pos[] | null;
  showNumbers?: boolean;
  /** Volné rozestavení kamenů (diagramy) místo posloupnosti tahů. */
  stones?: { pos: Pos; c: Player }[];
}

const CELL = 32;
const PAD = 22;
const W = PAD + SIZE * CELL + 6;
const COLS = 'ABCDEFGHIJKLMNO';

function Cross({ x, y, last }: { x: number; y: number; last: boolean }) {
  const cx = PAD + x * CELL + CELL / 2;
  const cy = PAD + y * CELL + CELL / 2;
  const r = CELL * 0.3;
  return (
    <g className={`stone x${last ? ' last' : ''}`}>
      <line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} />
      <line x1={cx + r} y1={cy - r} x2={cx - r} y2={cy + r} />
    </g>
  );
}

function Circle({ x, y, last }: { x: number; y: number; last: boolean }) {
  const cx = PAD + x * CELL + CELL / 2;
  const cy = PAD + y * CELL + CELL / 2;
  return <circle className={`stone o${last ? ' last' : ''}`} cx={cx} cy={cy} r={CELL * 0.31} />;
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
}: Props) {
  const [selected, setSelected] = useState<Pos | null>(null);
  const shown = moves.slice(0, upTo ?? moves.length);
  const occupied = new Map<string, number>();
  shown.forEach((m, i) => occupied.set(`${m.x},${m.y}`, i));
  const last = shown[shown.length - 1];

  // výběr zahodit, když se změní pozice
  const sel = selected && !occupied.has(`${selected.x},${selected.y}`) ? selected : null;

  function handle(e: React.PointerEvent<SVGSVGElement>) {
    if (!interactive || !onCell) return;
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const loc = pt.matrixTransform(ctm.inverse());
    const x = Math.floor((loc.x - PAD) / CELL);
    const y = Math.floor((loc.y - PAD) / CELL);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    if (occupied.has(`${x},${y}`)) return;
    const p = { x, y };
    if (confirm && !samePos(sel, p)) {
      setSelected(p);
      return;
    }
    setSelected(null);
    onCell(p);
  }

  return (
    <div className="board-wrap">
      <svg
        className={`board${interactive ? ' interactive' : ''}`}
        viewBox={`0 0 ${W} ${W}`}
        onPointerUp={handle}
        role="img"
        aria-label="Hrací plocha 15 × 15"
      >
        <rect className="paper" x={0} y={0} width={W} height={W} rx={6} />
        <rect className="field" x={PAD} y={PAD} width={SIZE * CELL} height={SIZE * CELL} />
        {Array.from({ length: SIZE + 1 }, (_, i) => (
          <g key={i}>
            <line className="grid" x1={PAD} x2={PAD + SIZE * CELL} y1={PAD + i * CELL} y2={PAD + i * CELL} />
            <line className="grid" y1={PAD} y2={PAD + SIZE * CELL} x1={PAD + i * CELL} x2={PAD + i * CELL} />
          </g>
        ))}
        <rect className="field-border" x={PAD} y={PAD} width={SIZE * CELL} height={SIZE * CELL} />
        {Array.from({ length: SIZE }, (_, i) => (
          <g key={`l${i}`} className="coord">
            <text x={PAD + i * CELL + CELL / 2} y={PAD - 7} textAnchor="middle">
              {COLS[i]}
            </text>
            <text x={PAD - 6} y={PAD + i * CELL + CELL / 2 + 4} textAnchor="end">
              {SIZE - i}
            </text>
          </g>
        ))}
        <circle className="center-dot" cx={PAD + 7.5 * CELL} cy={PAD + 7.5 * CELL} r={2.2} />

        {markers.map((m, i) => (
          <g key={`m${i}`} className={`marker ${m.kind}`}>
            <rect x={PAD + m.pos.x * CELL + 2} y={PAD + m.pos.y * CELL + 2} width={CELL - 4} height={CELL - 4} rx={5} />
            {m.label && (
              <text x={PAD + m.pos.x * CELL + CELL / 2} y={PAD + m.pos.y * CELL + CELL / 2 + 4} textAnchor="middle">
                {m.label}
              </text>
            )}
          </g>
        ))}

        {winLine && (
          <line
            className="win-line"
            x1={PAD + winLine[0].x * CELL + CELL / 2}
            y1={PAD + winLine[0].y * CELL + CELL / 2}
            x2={PAD + winLine[4].x * CELL + CELL / 2}
            y2={PAD + winLine[4].y * CELL + CELL / 2}
          />
        )}

        {stones?.map((st, i) =>
          st.c === 1 ? <Cross key={`s${i}`} x={st.pos.x} y={st.pos.y} last={false} /> : <Circle key={`s${i}`} x={st.pos.x} y={st.pos.y} last={false} />,
        )}
        {shown.map((m, i) =>
          i % 2 === 0 ? (
            <Cross key={i} x={m.x} y={m.y} last={m === last} />
          ) : (
            <Circle key={i} x={m.x} y={m.y} last={m === last} />
          ),
        )}

        {showNumbers &&
          shown.map((m, i) => (
            <text key={`n${i}`} className="move-no" x={PAD + m.x * CELL + CELL - 3} y={PAD + m.y * CELL + 10} textAnchor="end">
              {i + 1}
            </text>
          ))}

        {sel && ghost && (
          <g className="ghost">
            {ghost === 1 ? <Cross x={sel.x} y={sel.y} last={false} /> : <Circle x={sel.x} y={sel.y} last={false} />}
            <rect
              className="ghost-frame"
              x={PAD + sel.x * CELL + 1}
              y={PAD + sel.y * CELL + 1}
              width={CELL - 2}
              height={CELL - 2}
              rx={4}
            />
          </g>
        )}
      </svg>
      {confirm && sel && interactive && <div className="confirm-tip">Ťukni znovu na stejné pole pro potvrzení tahu</div>}
    </div>
  );
}
