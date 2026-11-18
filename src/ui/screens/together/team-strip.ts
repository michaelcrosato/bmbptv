// Same-screen co-op's team strip (plan 6.2), in the HUD's coopTeam slot: a chip per player in their seat colour
// (P1..P4, their name, HP, or DOWN with the revive so far: a teammate stands over them) and a line over it: a player
// whose controller is gone, or how many of the living team stand in an open exit (the doors wait for all of them).
// Only changed values touch the page; every text goes in through textContent.
import {SEAT_COLORS} from '../../../core/core-api.ts';
import {t} from '../../../lang/lang-api.ts';
import {makeSim, portalAt, reviveInfo, type Sim, type StepContext, type World} from '../../../sim/sim-api.ts';
import {h, setHidden, setText} from '../../kit/ui-dom.ts';
import '../coop/coop-hud.css';

export interface StripMate { pid: number; name: string; life: string; out: boolean }

function mates(s: Sim): StripMate[] {
  return s.w.players.filter(p => p.connected).map(p => {
    const r = reviveInfo(s, p), percent = Math.floor(r.progress * 100);
    const life = !r.down ? t('together.hud.hp', {hp: Math.max(0, p.hp)}) :
      percent > 0 ? t('together.hud.revive', {percent}) : t('together.hud.down');
    return {pid: p.pid, name: p.name, life, out: r.down};
  });
}

// The busiest open exit and how many of the living team stand in it.
function doorLine(s: Sim): string {
  if (!s.w.circuit.portals.length || s.w.phase === 'transition') return '';
  const team = s.w.players.filter(p => p.connected && p.hp > 0), at = new Map<number, number>();
  for (const p of team) {
    const door = portalAt(s, p);
    if (door) at.set(door.side, (at.get(door.side) ?? 0) + 1);
  }
  const [side, n] = [...at].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [0, 0];
  return n ? t('together.hud.door', {count: n, team: team.length, side: t(`together.side.${side}`)}) : '';
}

// lost: the seats whose controller is gone; pad: the name of a controller's confirm button.
export function teamStripModel(s: Sim, lost: readonly number[], pad: string): {mates: StripMate[]; line: string} {
  const gone = lost[0];
  return {mates: mates(s), line: gone !== undefined ? t('together.hud.lost', {n: gone + 1, pad}) : doorLine(s)};
}

function chip(doc: Document, m: StripMate): HTMLElement {
  return h(doc, 'li', {class: `coop-mate${m.out ? ' out' : ''}`, 'data-pid': m.pid,
    style: `--seat:${SEAT_COLORS[m.pid] ?? '#fff'}`}, h(doc, 'b', {text: t('together.seat.tag', {n: m.pid + 1})}), ' ',
  h(doc, 'span', {text: m.name}), ' ', h(doc, 'small', {text: m.life}));
}

export class TeamStrip {
  private readonly doc: Document;
  private readonly root: HTMLElement;
  private readonly line: HTMLElement;
  private readonly list: HTMLElement;
  private sig = '';

  constructor(doc: Document, slot: HTMLElement) {
    this.doc = doc;
    this.line = h(doc, 'p', {class: 'coop-team-line', id: 'teamStripLine'});
    this.list = h(doc, 'ol', {class: 'coop-mates', id: 'teamStrip', 'aria-label': t('together.hud.label')});
    this.root = h(doc, 'div', {class: 'coop-team', hidden: true}, this.line, this.list);
    slot.append(this.root);
  }

  // About 12 times a second; world null (or not a same-screen show) hides it.
  update(world: World | null, ctx: StepContext, lost: readonly number[], pad: string): void {
    setHidden(this.root, !world);
    if (!world) return;
    const m = teamStripModel(makeSim(world, ctx.tuning, ctx.rooms), lost, pad);
    setText(this.line, m.line);
    setHidden(this.line, !m.line);
    const sig = JSON.stringify(m.mates);
    if (sig === this.sig) return;
    this.sig = sig;
    this.list.replaceChildren(...m.mates.map(x => chip(this.doc, x)));
  }
}
