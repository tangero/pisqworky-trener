// Trenér: z rozboru enginu a rozpoznaných vzorů skládá srozumitelné vysvětlení tahu.

import { Board, makesFive, other, posName, samePos, type Player, type Pos } from './board';
import {
  isDecisive,
  KIND_ACC,
  KIND_LABEL,
  kindOf,
  kindStrength,
  pointsWithKind,
  threatAt,
  winningPoints,
  type ThreatKind,
} from './patterns';
import { MATE_THRESHOLD, type Analysis } from '../engine/rapfi';

export type Grade = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'forced' | 'unknown';

export const GRADE_LABEL: Record<Grade, string> = {
  best: 'Nejlepší tah',
  excellent: 'Výborný',
  good: 'Dobrý',
  inaccuracy: 'Nepřesnost',
  mistake: 'Chyba',
  blunder: 'Hrubá chyba',
  forced: 'Jediný tah',
  unknown: 'Bez hodnocení',
};

export const GRADE_ICON: Record<Grade, string> = {
  best: '★',
  excellent: '!!',
  good: '✓',
  inaccuracy: '?!',
  mistake: '?',
  blunder: '??',
  forced: '□',
  unknown: '·',
};

export interface MoveReview {
  ply: number; // index tahu v partii (0 = první kámen)
  player: Player;
  move: Pos;
  grade: Grade;
  /** Nejlepší dosažitelná šance na výhru před tahem (0..1, z pohledu hráče). */
  winBefore: number;
  /** Šance na výhru po tahu (0..1, z pohledu hráče). */
  winAfter: number | null;
  best: Pos | null;
  bestPv: Pos[];
  headline: string;
  details: string[];
  moveKind: ThreatKind;
  bestKind: ThreatKind | null;
}

const pct = (w: number) => `${Math.round(w * 100)} %`;
const names = (ps: Pos[]) => ps.map(posName).join(', ');

/** Popis toho, co tah na p dělá pro hráče c (útok) a proti soupeři (obrana). */
export function describePoint(b: Board, p: Pos, c: Player): { attack: ThreatKind; defense: ThreatKind; text: string } {
  const attack = kindOf(threatAt(b, p, c));
  const defense = kindOf(threatAt(b, p, other(c)));
  const parts: string[] = [];
  if (attack !== 'none') parts.push(`tvoří ${KIND_ACC[attack]}`);
  if (kindStrength(defense) >= kindStrength('three'))
    parts.push(`${parts.length ? 'a zároveň ' : ''}bere soupeři ${KIND_ACC[defense]}`);
  if (!parts.length) parts.push('připravuje pozici (staví kameny k sobě a omezuje soupeře)');
  return { attack, defense, text: parts.join(' ') };
}

function gradeFromLoss(loss: number): Grade {
  if (loss < 0.03) return 'excellent';
  if (loss < 0.08) return 'good';
  if (loss < 0.18) return 'inaccuracy';
  if (loss < 0.35) return 'mistake';
  return 'blunder';
}

/**
 * Zhodnotí tah `move` hráče na tahu v pozici `before`.
 * `anBefore` = rozbor pozice před tahem (z pohledu hráče na tahu),
 * `anAfter` = rozbor po tahu (z pohledu soupeře), může chybět (např. tah vyhrál).
 */
export function reviewMove(before: Board, move: Pos, anBefore: Analysis | null, anAfter: Analysis | null): MoveReview {
  const me = before.toMove;
  const opp = other(me);
  const ply = before.moves.length;
  const details: string[] = [];

  const top = anBefore?.candidates[0] ?? null;
  const best = top?.move ?? anBefore?.best ?? null;
  const bestPv = top?.pv ?? [];
  const winBefore = top ? top.winrate : 0.5;
  const won = makesFive(before, move, me);
  // Hodnotu tahu bereme přednostně ze STEJNÉHO výpočtu jako nejlepší tah (méně šumu);
  // jinak z rozboru pozice po tahu.
  const same = anBefore?.candidates.find((c) => samePos(c.move, move));
  let winAfter: number | null;
  if (won) winAfter = 1;
  else if (same) winAfter = same.winrate;
  else if (anAfter?.candidates[0]) winAfter = 1 - anAfter.candidates[0].winrate;
  else winAfter = null;
  const rated = !!top && winAfter !== null;
  const loss = rated ? Math.max(0, winBefore - (winAfter as number)) : 0;
  let grade: Grade = !rated ? 'unknown' : samePos(move, best) ? 'best' : gradeFromLoss(loss);

  const myWins = winningPoints(before, me);
  const oppWins = winningPoints(before, opp);
  const moveDesc = describePoint(before, move, me);
  const bestDesc = best && !samePos(best, move) ? describePoint(before, best, me) : null;
  let headline = '';

  if (ply === 0) {
    const dist = Math.max(Math.abs(move.x - 7), Math.abs(move.y - 7));
    grade = dist <= 1 ? 'best' : dist <= 3 ? 'good' : 'inaccuracy';
    headline = dist <= 1 ? 'Dobrý začátek uprostřed plochy.' : 'První kámen patří spíš doprostřed.';
    details.push('U okraje má soupeř víc místa na útok a tvoje řady narazí na kraj plochy.');
  } else if (won) {
    headline = 'Pětka – vyhráváš!';
    grade = 'best';
  } else if (myWins.length) {
    headline = `Měl jsi pětku na ${names(myWins)}!`;
    details.push('Vždycky nejdřív zkontroluj, jestli nemůžeš sám vyhrát – teprve potom se bráníš.');
    grade = 'blunder';
  } else if (oppWins.length >= 2) {
    headline = `Partie už byla ztracená: soupeř měl dvě vítězná pole (${names(oppWins)}).`;
    details.push('Dvě vítězná pole nejde zablokovat najednou. Chyba přišla dřív – najdi v rozboru tahy označené ?? nebo ?.');
    grade = 'unknown';
  } else if (oppWins.length && !oppWins.some((p) => samePos(p, move))) {
    headline = `Soupeř měl čtyřku – musel jsi zablokovat ${names(oppWins)}.`;
    details.push('Když má soupeř čtyři v řadě s volným koncem, jediný tah, který nevede k prohře, je zablokovat ho.');
    grade = 'blunder';
  } else if (oppWins.length) {
    headline = 'Správně jsi zablokoval čtyřku.';
    if (grade !== 'best' && loss < 0.18) grade = 'forced';
  } else {
    // žádné okamžité hrozby – hodnotíme podle enginu a vzorů
    const myDecisive = pointsWithKind(before, me, 'fourThree').filter((x) => isDecisive(x.kind));
    const oppOpenThreeKillers = pointsWithKind(before, opp, 'openFour').filter((x) => x.kind === 'openFour');
    const after = before.clone();
    after.play(move);
    const oppOpenFourAfter = pointsWithKind(after, opp, 'openFour').filter((x) => x.kind === 'openFour');

    if (isDecisive(moveDesc.attack)) {
      headline = `Silný útok: ${KIND_LABEL[moveDesc.attack]}!`;
      if (moveDesc.attack === 'openFour') details.push('Otevřená čtyřka má dvě vítězná pole – soupeř zablokuje jen jedno.');
      if (moveDesc.attack === 'fourThree') details.push('Soupeř musí blokovat čtyřku a mezitím ti z trojky vznikne otevřená čtyřka.');
      if (moveDesc.attack === 'doubleFour') details.push('Dvě čtyřky naráz – soupeř nemůže zablokovat obě.');
    } else if (myDecisive.length && !samePos(move, myDecisive[0].pos) && grade !== 'best') {
      const d = myDecisive[0];
      headline = `Mohl jsi rozhodnout: ${KIND_LABEL[d.kind]} na ${posName(d.pos)}.`;
      details.push('Než zahraješ, hledej tah, který vytvoří dvě hrozby naráz (4×3 nebo 4×4).');
      if (grade === 'excellent' || grade === 'good') grade = 'inaccuracy';
    } else if (oppOpenThreeKillers.length && oppOpenFourAfter.length && kindStrength(moveDesc.attack) < kindStrength('four')) {
      headline = `Soupeř má otevřenou trojku a ty jsi ji nezablokoval – na ${posName(oppOpenFourAfter[0].pos)} si udělá otevřenou čtyřku.`;
      details.push('Otevřenou trojku blokuj hned u jejího konce. Výjimka: když sám můžeš hrát čtyřky (útok s tempem).');
      if (grade === 'excellent' || grade === 'good') grade = 'mistake';
    } else {
      headline = `Tvůj tah ${posName(move)} ${moveDesc.text}.`;
    }
  }

  // Doporučení enginu, když tah nebyl nejlepší
  if (!won && ply > 0 && rated && best && !samePos(best, move) && grade !== 'forced' && grade !== 'unknown') {
    const lossTxt = rated && loss >= 0.02 ? ` (šance na výhru by byla ${pct(winBefore)} místo ${pct(winAfter as number)})` : '';
    if (grade === 'excellent' || grade === 'good') {
      details.push(`Engine by zahrál ${posName(best)}, ale tvůj tah je skoro stejně dobrý.`);
    } else {
      details.push(`Lepší byl tah ${posName(best)}: ${bestDesc?.text ?? ''}${lossTxt}.`);
      if (bestPv.length > 1) details.push(`Možné pokračování: ${bestPv.slice(0, 5).map(posName).join(' → ')}.`);
    }
  }
  if (top && top.eval >= MATE_THRESHOLD && !won && grade !== 'best' && grade !== 'unknown') {
    details.push('Pozor: z pozice před tahem existovala vynucená výhra.');
  }

  return {
    ply,
    player: me,
    move,
    grade,
    winBefore,
    winAfter,
    best,
    bestPv,
    headline,
    details,
    moveKind: moveDesc.attack,
    bestKind: bestDesc?.attack ?? (best ? moveDesc.attack : null),
  };
}

/** Rada během hry: co je teď nejdůležitější. */
export function hintFor(b: Board, an: Analysis | null): { pos: Pos | null; text: string } {
  const me = b.toMove;
  const opp = other(me);
  const myWins = winningPoints(b, me);
  if (myWins.length) return { pos: myWins[0], text: `Máš pětku na ${posName(myWins[0])}!` };
  const oppWins = winningPoints(b, opp);
  if (oppWins.length) return { pos: oppWins[0], text: `Soupeř hrozí pětkou – blokuj ${names(oppWins)}.` };
  const best = an?.candidates[0];
  // Vzor bez výpočtu nevidí protiútok (soupeřův blok může udělat čtyřku): když engine počítal, rozhoduje jeho tah.
  const myDecisive = pointsWithKind(b, me, 'fourThree').filter(
    (x) => isDecisive(x.kind) && (!best || samePos(x.pos, best.move)),
  );
  if (myDecisive.length)
    return { pos: myDecisive[0].pos, text: `Na ${posName(myDecisive[0].pos)} můžeš udělat ${KIND_ACC[myDecisive[0].kind]}.` };
  const oppOpenFour = pointsWithKind(b, opp, 'openFour').filter((x) => x.kind === 'openFour');
  if (oppOpenFour.length) {
    const t = `Soupeř má otevřenou trojku (hrozí otevřená čtyřka na ${names(oppOpenFour.map((x) => x.pos))}).`;
    return { pos: best?.move ?? oppOpenFour[0].pos, text: best ? `${t} Engine doporučuje ${posName(best.move)}.` : t };
  }
  if (best) {
    const d = describePoint(b, best.move, me);
    return { pos: best.move, text: `Doporučený tah ${posName(best.move)} – ${d.text}.` };
  }
  return { pos: null, text: 'Hraj blízko svých kamenů a snaž se stavět řady, které jdou prodloužit na obě strany.' };
}

/** Zhodnocení zahájení SWAP: `wrToMove` = šance hráče na tahu po zahájení. */
export function openingVerdict(wrToMove: number): { balance: number; text: string } {
  // Po 3 kamenech (X O X) je na tahu kolečko, po 5 kamenech také kolečko.
  const wrO = wrToMove;
  const wrX = 1 - wrO;
  const diff = Math.abs(wrX - 0.5);
  const fav = wrX > wrO ? 'křížek' : 'kolečko';
  let text: string;
  if (diff < 0.08) text = `Vyvážené zahájení (křížek ${pct(wrX)}, kolečko ${pct(wrO)}). Takhle se má SWAP stavět – soupeř nemá jasnou volbu.`;
  else if (diff < 0.2) text = `Mírně lepší je ${fav} (křížek ${pct(wrX)}, kolečko ${pct(wrO)}). Soupeř si nejspíš vezme ${fav}.`;
  else text = `Nevyvážené – výrazně lepší je ${fav} (křížek ${pct(wrX)}, kolečko ${pct(wrO)}). Zkušený soupeř si ${fav} vezme a budeš v nevýhodě.`;
  return { balance: 1 - diff * 2, text };
}
