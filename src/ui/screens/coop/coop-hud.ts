// The co-op HUD, in the two slots the game's HUD keeps for it: the team strip at the bottom (each player's colour,
// P1..P4, HP or DOWN, a guest's round trip) with the exit line over it, and the revive panel (you are down: who is
// reviving you and how far along). Only changed values touch the page, and every text goes in through textContent.
import {SEAT_COLORS} from '../../../core/core-api.ts';
import {t, upper} from '../../../lang/lang-api.ts';
import {makeSim, type StepContext, type World} from '../../../sim/sim-api.ts';
import {h, setHidden, setText} from '../../kit/ui-dom.ts';
import {coopHudModel, type CoopMate, type CoopRevive} from './coop-hud-model.ts';
import './coop-hud.css';

function mateChip(doc: Document, m: CoopMate, colors: readonly string[]): HTMLElement {
  const life = m.out ? [h(doc, 'span', {text: upper(t('coop.down'))})] : [h(doc, 'span', {text: String(m.hp)}),
    h(doc, 'i', {'aria-hidden': 'true', text: '♥'}),
    h(doc, 'span', {class: 'sr-only', text: ` ${t('coop.hp_spoken')}`})];
  return h(doc, 'li', {class: `coop-mate${m.out ? ' out' : ''}${m.you ? ' you' : ''}`, 'data-pid': m.pid,
    style: `--seat:${colors[m.pid] ?? '#fff'}`}, h(doc, 'b', {text: m.tag}), ' ', ...life,
  m.you ? h(doc, 'span', {class: 'sr-only', text: ` ${t('coop.you_spoken')}`}) : null,
  m.ping ? ' ' : null, m.ping ? h(doc, 'small', {text: m.ping}) : null);
}

export class CoopHud {
  private readonly doc: Document;
  private readonly team: HTMLElement;
  private readonly line: HTMLElement;
  private readonly mates: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly title: HTMLElement;
  private readonly info: HTMLElement;
  private readonly timer: HTMLElement;
  private matesSig = '';
  private colors: readonly string[] = SEAT_COLORS;

  // teamSlot, reviveSlot: the HUD's coopTeam and coopRevive slots.
  constructor(doc: Document, teamSlot: HTMLElement, reviveSlot: HTMLElement) {
    this.doc = doc;
    this.line = h(doc, 'p', {class: 'coop-team-line', id: 'coopTeamLine'});
    this.mates = h(doc, 'ol', {class: 'coop-mates', id: 'coopMates', 'aria-label': t('coop.team_health')});
    this.team = h(doc, 'div', {class: 'coop-team', hidden: true}, this.line, this.mates);
    this.title = h(doc, 'strong', {class: 'coop-revive-title', id: 'coopReviveTitle'});
    this.info = h(doc, 'p', {class: 'coop-revive-info'});
    this.timer = h(doc, 'p', {class: 'coop-revive-timer', id: 'coopReviveTimer'});
    this.panel = h(doc, 'section', {class: 'coop-revive', id: 'coopRevivePanel', 'aria-labelledby': 'coopReviveTitle',
      hidden: true}, this.title, this.info, this.timer);
    teamSlot.append(this.team);
    reviveSlot.append(this.panel);
  }

  // Each seat's colour (a 52in1 round's come from the hub, checked as #rrggbb); null: the game's own.
  useColors(colors: readonly string[] | null): void {
    this.colors = colors ?? SEAT_COLORS;
    this.matesSig = '';
  }

  // About 12 times a second. me: the local player's slot; pings: round trips by slot.
  update(world: World | null, ctx: StepContext, me: number, pings: ReadonlyMap<number, number>): void {
    const m = world ? coopHudModel(makeSim(world, ctx.tuning, ctx.rooms), me, pings) : null;
    setHidden(this.team, !m);
    this.showRevive(m?.revive ?? null);
    if (!m) return;
    setText(this.line, m.line);
    setHidden(this.line, !m.line);
    const sig = JSON.stringify(m.mates);
    if (sig === this.matesSig) return;
    this.matesSig = sig;
    this.mates.replaceChildren(...m.mates.map(x => mateChip(this.doc, x, this.colors)));
  }

  private showRevive(r: CoopRevive | null): void {
    setHidden(this.panel, !r);
    if (!r) return;
    setText(this.title, r.title);
    setText(this.info, r.info);
    setText(this.timer, r.timer);
    setHidden(this.timer, !r.timer);
  }
}
