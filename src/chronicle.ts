import { getCardDef } from '../shared/cards';
import { isFalsion, opponentOf } from '../shared/engine';
import { ALL_SLOTS, type GameState, type PlayerId } from '../shared/types';

/**
 * บันทึกชะตา: remembers how a match went by watching each state follow the last one.
 * It only reads the public parts of the game, so it works the same online, against the bot and in practice.
 */

export interface CardDeeds {
  owner: PlayerId;
  defId: string;
  damage: number;
  kills: number;
  blocks: number;
}

export type MomentKind = 'first' | 'excard' | 'falsion' | 'hit' | 'swing' | 'end';

export interface Moment {
  kind: MomentKind;
  turn: number;
  /** Whose moment it is: who struck, who transformed, who entered Falsion. */
  pid: PlayerId;
  defId?: string;
  amount?: number;
}

export interface SideTotals {
  dealt: number;
  kills: number;
  spells: number;
  excards: number;
}

export interface Chronicle {
  /** Cards in each damage zone at the end of each turn seen so far. */
  points: Array<{ turn: number; damage: [number, number] }>;
  moments: Moment[];
  totals: [SideTotals, SideTotals];
  deeds: Record<string, CardDeeds>;
  /** Whose blow the damage checks belong to; checks can pause for a choice after the combat is over. */
  striker: { uid: string; owner: PlayerId; defId: string; dealt: number } | null;
}

const emptyTotals = (): SideTotals => ({ dealt: 0, kills: 0, spells: 0, excards: 0 });

export function newChronicle(): Chronicle {
  return { points: [], moments: [], totals: [emptyTotals(), emptyTotals()], deeds: {}, striker: null };
}

function deedsOf(c: Chronicle, uid: string, owner: PlayerId, defId: string): CardDeeds {
  return (c.deeds[uid] ??= { owner, defId, damage: 0, kills: 0, blocks: 0 });
}

function endStrike(c: Chronicle, turn: number): void {
  const s = c.striker;
  if (s && s.dealt >= 2) c.moments.push({ kind: 'hit', turn, pid: s.owner, defId: s.defId, amount: s.dealt });
  c.striker = null;
}

/** Call once for every change of the game state. */
export function observe(c: Chronicle, prev: GameState, next: GameState): void {
  const fight = prev.combat;
  if (fight) {
    const p = prev.players[fight.attackerOwner];
    const card = fight.attackerSlot === 'leader' ? null : p.board[fight.attackerSlot];
    const uid = card?.uid ?? `leader-${fight.attackerOwner}`;
    if (c.striker?.uid !== uid) {
      endStrike(c, prev.turn);
      c.striker = { uid, owner: fight.attackerOwner, defId: card?.defId ?? p.leader.defId, dealt: 0 };
    }
  }

  for (const pid of [0, 1] as PlayerId[]) {
    const foe = opponentOf(pid);
    const before = prev.players[pid];
    const after = next.players[pid];

    const known = new Set(before.damage.map((d) => d.uid));
    const taken = after.damage.filter((d) => !known.has(d.uid)).length;
    if (taken > 0) {
      if (c.totals[0].dealt + c.totals[1].dealt === 0) {
        c.moments.push({ kind: 'first', turn: prev.turn, pid: foe, defId: c.striker?.owner === foe ? c.striker.defId : undefined });
      }
      c.totals[foe].dealt += taken;
      if (c.striker?.owner === foe) {
        c.striker.dealt += taken;
        deedsOf(c, c.striker.uid, foe, c.striker.defId).damage += taken;
      }
    }

    const cast = after.spellsCastThisTurn - before.spellsCastThisTurn;
    if (cast > 0) c.totals[pid].spells += cast;

    if (!before.leader.excarded && after.leader.excarded) {
      c.totals[pid].excards += 1;
      if (c.totals[pid].excards === 1) c.moments.push({ kind: 'excard', turn: next.turn, pid, defId: after.leader.defId });
    }
    if (!isFalsion(before) && isFalsion(after) && !c.moments.some((m) => m.kind === 'falsion' && m.pid === pid)) {
      c.moments.push({ kind: 'falsion', turn: prev.turn, pid });
    }

    const foeCast = next.players[foe].spellsCastThisTurn > prev.players[foe].spellsCastThisTurn;
    const stillHere = new Set(ALL_SLOTS.flatMap((s) => after.board[s]?.uid ?? []));
    for (const slot of ALL_SLOTS) {
      const unit = before.board[slot];
      if (!unit) continue;
      const fell = !stillHere.has(unit.uid);
      const struckDown = fell && fight !== null && fight.targetOwner === pid;
      if (struckDown || (fell && foeCast)) c.totals[foe].kills += 1;
      if (struckDown && c.striker) deedsOf(c, c.striker.uid, foe, c.striker.defId).kills += 1;
      const now = after.board[slot];
      const guarded =
        (now?.uid === unit.uid && now.interceptsUsedThisTurn > unit.interceptsUsedThisTurn) ||
        (struckDown && fight.targetSlot === 'leader');
      if (guarded) deedsOf(c, unit.uid, pid, unit.defId).blocks += 1;
    }
  }

  const waiting = next.pendingChoice && 'continueDamageChecks' in next.pendingChoice && next.pendingChoice.continueDamageChecks;
  if (!next.combat && !waiting) endStrike(c, prev.turn);

  // Damage dealt while a turn is passing belongs to the turn that is ending
  const turn = prev.turn;
  const damage: [number, number] = [next.players[0].damage.length, next.players[1].damage.length];
  const last = c.points[c.points.length - 1];
  if (last?.turn === turn) last.damage = damage;
  else c.points.push({ turn, damage });
}

export type VerdictKey = 'deckout' | 'comeback' | 'crush' | 'edge' | 'swift' | 'long' | 'even';

export interface Verdict {
  key: VerdictKey;
  title: string;
  line: string;
}

export interface ChronicleSummary {
  verdict: Verdict;
  mvp: CardDeeds | null;
  moments: Moment[];
}

/** The turn from which the winner stayed ahead, if they had been behind before it. */
export function findSwing(points: Chronicle['points'], winner: PlayerId): { turn: number; worst: number } | null {
  const foe = opponentOf(winner);
  let worst = 0;
  let turn: number | null = null;
  let behind = false;
  for (const p of points) {
    const lead = p.damage[foe] - p.damage[winner];
    worst = Math.max(worst, -lead);
    if (lead < 0) {
      behind = true;
      turn = null;
    } else if (lead > 0 && behind && turn === null) {
      turn = p.turn;
    }
  }
  return turn === null ? null : { turn, worst };
}

function judge(c: Chronicle, state: GameState, winner: PlayerId, swing: ReturnType<typeof findSwing>): Verdict {
  const scars = state.players[winner].damage.length;
  const turns = state.turn;
  if (state.players[opponentOf(winner)].damage.length < 10) {
    return { key: 'deckout', title: 'ผู้ยืนหยัดจนไพ่ใบสุดท้าย', line: 'ชนะโดยไม่ต้องปิดเกม เพราะกองการ์ดของอีกฝ่ายหมดก่อน' };
  }
  if (swing && swing.worst >= 3) {
    return { key: 'comeback', title: 'ผู้พลิกชะตา', line: `เคยตามหลังถึง ${swing.worst} ดาเมจ แล้วแซงกลับมาชนะ` };
  }
  if (scars >= 8) {
    return { key: 'edge', title: 'ผู้รอดจากปลายเส้นด้าย', line: `ชนะทั้งที่เหลืออีกแค่ ${10 - scars} ดาเมจก็จะแพ้` };
  }
  if (scars <= 3) {
    return { key: 'crush', title: 'ผู้ไร้ใครต้าน', line: scars === 0 ? 'ชนะโดยไม่โดนดาเมจเลย' : `ชนะโดยโดนไปแค่ ${scars} ดาเมจ` };
  }
  if (turns <= 6) return { key: 'swift', title: 'ผู้ตัดสินฉับพลัน', line: `ปิดเกมได้ตั้งแต่เทิร์นที่ ${turns}` };
  if (turns >= 14) return { key: 'long', title: 'ผู้อดทนแห่งศึกยาว', line: `สู้กันยาวถึงเทิร์นที่ ${turns} กว่าจะรู้ผล` };
  return { key: 'even', title: 'ผู้กำหนดชะตา', line: `ชนะในเทิร์นที่ ${turns} โดยโดนไป ${scars} ดาเมจ` };
}

const MAX_MOMENTS = 6;
/** What goes first when there are too many moments to show. */
const WEIGHT: Record<MomentKind, number> = { end: 9, swing: 8, excard: 6, falsion: 4, hit: 3, first: 2 };

export function summarize(c: Chronicle, state: GameState): ChronicleSummary | null {
  const winner = state.winner;
  if (winner === null || c.points.length < 2) return null;
  const swing = findSwing(c.points, winner);

  const score = (d: CardDeeds) => d.damage * 3 + d.kills * 2 + d.blocks * 1.5;
  const mvp =
    Object.values(c.deeds)
      .filter((d) => d.owner === winner)
      .sort((a, b) => score(b) - score(a))[0] ?? null;

  const all: Moment[] = [...c.moments];
  if (swing) all.push({ kind: 'swing', turn: swing.turn, pid: winner });
  all.push({ kind: 'end', turn: state.turn, pid: winner });
  const value = (m: Moment) => WEIGHT[m.kind] + (m.kind === 'hit' ? (m.amount ?? 0) : 0);
  const kept = new Set([...all].sort((a, b) => value(b) - value(a)).slice(0, MAX_MOMENTS));
  const moments = all
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => kept.has(m))
    .sort((a, b) => a.m.turn - b.m.turn || Number(a.m.kind === 'end') - Number(b.m.kind === 'end') || a.i - b.i)
    .map(({ m }) => m);
  return { verdict: judge(c, state, winner, swing), mvp, moments };
}

// ---------- Drawing ----------

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

export interface ChronicleView {
  /** Drawn in gold: the person at this screen, or side 1 in practice. */
  self: PlayerId;
  labels: [string, string];
  /** Only the first drawing moves; later redraws of the page must not start it over. */
  animate: boolean;
}

const W = 560;
const H = 190;
const PAD = { l: 34, r: 78, t: 14, b: 26 };

function chartSvg(c: Chronicle, view: ChronicleView): string {
  const pts = [{ turn: 0, damage: [0, 0] as [number, number] }, ...c.points];
  // After a reconnect the early turns are unknown: begin where the record begins
  if (c.points[0].turn > 1) pts.shift();
  const first = pts[0].turn;
  const span = Math.max(1, pts[pts.length - 1].turn - first);
  const x = (turn: number) => PAD.l + ((turn - first) / span) * (W - PAD.l - PAD.r);
  const y = (dmg: number) => H - PAD.b - (Math.min(10, dmg) / 10) * (H - PAD.t - PAD.b);
  const at = (turn: number, pid: PlayerId) => pts.find((p) => p.turn === turn)?.damage[pid] ?? 0;

  const foe = opponentOf(view.self);
  const line = (pid: PlayerId, cls: string) =>
    `<polyline class="chron-line ${cls}" pathLength="1" points="${pts.map((p) => `${x(p.turn).toFixed(1)},${y(p.damage[pid]).toFixed(1)}`).join(' ')}"/>`;
  const marks = c.moments
    .filter((m) => m.kind === 'excard')
    .map((m) => {
      const cx = x(m.turn);
      const cy = y(at(m.turn, m.pid));
      return `<path class="chron-mark ${m.pid === view.self ? 'self' : 'foe'}" d="M${cx} ${cy - 7}l7 7l-7 7l-7 -7z"/>`;
    })
    .join('');

  const end = pts[pts.length - 1].damage;
  const labelY: [number, number] = [y(end[0]), y(end[1])];
  const gap = labelY[foe] - labelY[view.self];
  if (Math.abs(gap) < 15) {
    const push = (15 - Math.abs(gap)) / 2;
    const down: PlayerId = gap >= 0 ? foe : view.self;
    labelY[down] += push;
    labelY[opponentOf(down)] -= push;
  }
  const endLabel = (pid: PlayerId, cls: string) =>
    `<text class="chron-end ${cls}" x="${W - PAD.r + 9}" y="${labelY[pid] + 4}">${esc(view.labels[pid])} ${end[pid]}</text>`;

  const step = Math.max(1, Math.ceil(span / 8));
  let ticks = '';
  for (let t = Math.max(1, first); t <= first + span; t += step) {
    ticks += `<text class="chron-tick" x="${x(t)}" y="${H - 8}" text-anchor="middle">${t}</text>`;
  }
  const rule = (dmg: number, cls: string) =>
    `<line class="chron-rule ${cls}" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(dmg)}" y2="${y(dmg)}"/><text class="chron-tick" x="${PAD.l - 8}" y="${y(dmg) + 4}" text-anchor="end">${dmg}</text>`;
  return `<svg class="chron-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="ดาเมจที่แต่ละฝ่ายโดนในแต่ละเทิร์น">
    ${rule(0, '')}${rule(5, 'falsion')}${rule(10, 'lose')}${ticks}
    ${line(foe, 'foe')}${line(view.self, 'self')}${marks}
    ${endLabel(foe, 'foe')}${endLabel(view.self, 'self')}
  </svg>`;
}

function momentText(m: Moment, view: ChronicleView, state: GameState): [string, string] {
  const who = view.labels[m.pid];
  const card = m.defId ? getCardDef(m.defId) : null;
  switch (m.kind) {
    case 'first':
      return ['ดาเมจแรก', card ? `${card.name} ของ${who}` : `${who}เป็นฝ่ายทำได้ก่อน`];
    case 'excard':
      return ['Excard', `${who}แปลงร่างเป็น ${card?.exName ?? card?.name ?? ''}`];
    case 'falsion':
      return ['Falsion', `${who}โดนครบ 5 ดาเมจ`];
    case 'hit':
      return [`โจมตี ${m.amount} ดาเมจ`, `${card?.name ?? ''} ของ${who}`];
    case 'swing':
      return ['จุดพลิกเกม', `${who}แซงขึ้นนำตั้งแต่เทิร์นนี้จนจบ`];
    case 'end':
      return ['ชะตาถูกตัดสิน', state.winReason ?? ''];
  }
}

function deedsText(d: CardDeeds): string {
  return [
    d.damage > 0 ? `ทำดาเมจ ${d.damage}` : '',
    d.kills > 0 ? `ทำลายยูนิต ${d.kills}` : '',
    d.blocks > 0 ? `รับแทน ${d.blocks} ครั้ง` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The inside of the result window. Null when too little of the match was seen to tell a story. */
export function renderChronicle(c: Chronicle, state: GameState, view: ChronicleView): string | null {
  const sum = summarize(c, state);
  if (!sum || state.winner === null) return null;
  const winner = state.players[state.winner];
  const lDef = getCardDef(winner.leader.defId);
  const star = sum.mvp ? getCardDef(sum.mvp.defId) : lDef;
  const art = star.art ?? lDef.exArt ?? lDef.art ?? '';
  const foe = opponentOf(view.self);

  const row = (label: string, key: keyof SideTotals) => {
    const a = c.totals[view.self][key];
    const b = c.totals[foe][key];
    const top = Math.max(1, a, b);
    return `<div class="chron-stat"><b class="self">${a}</b><i class="self"><u style="width:${(a / top) * 100}%"></u></i><span>${label}</span><i class="foe"><u style="width:${(b / top) * 100}%"></u></i><b class="foe">${b}</b></div>`;
  };

  return `
    <div class="chron ${view.animate ? 'chron-play' : ''}">
      <figure class="chron-star">
        ${art ? `<img src="${esc(art)}" alt="">` : ''}
        <figcaption>
          <small>${sum.mvp ? 'การ์ดตัวเอกของผู้ชนะ' : 'Leader ผู้ชนะ'}</small>
          <strong>${esc(star.name)}</strong>
          ${sum.mvp ? `<span>${deedsText(sum.mvp)}</span>` : ''}
        </figcaption>
      </figure>
      <div class="chron-body">
        <header>
          <p>${esc(winner.name)} ชนะ</p>
          <h2>${sum.verdict.title}</h2>
          <p>${esc(sum.verdict.line)}</p>
        </header>
        <section>
          <h3>ดาเมจที่โดนในแต่ละเทิร์น <span>◆ ตอนแปลงร่าง Excard</span></h3>
          ${chartSvg(c, view)}
        </section>
        <div class="chron-cols">
          <ol class="chron-moments">
            ${sum.moments
              .map((m, i) => {
                const [head, detail] = momentText(m, view, state);
                return `<li class="${m.kind}" style="--i:${i}"><em>เทิร์น ${m.turn}</em><div><b>${esc(head)}</b><span>${esc(detail)}</span></div></li>`;
              })
              .join('')}
          </ol>
          <section class="chron-stats">
            <h3><span class="self">${esc(view.labels[view.self])}</span><span class="foe">${esc(view.labels[foe])}</span></h3>
            ${row('ทำดาเมจ', 'dealt')}${row('ทำลายยูนิต', 'kills')}${row('ร่ายเวท', 'spells')}${row('แปลงร่าง', 'excards')}
          </section>
        </div>
      </div>
    </div>`;
}
