// Same-screen co-op joins the app here (plan 6): PLAY TOGETHER seats two to four players (ui's together screen), then
// the route runs with one player per seat, each driven by their own device (a controller by its index; the keyboard,
// mouse and touch as one), the whole arena in view and the team strip under it. Any player pauses, and the controller
// that paused runs the menu until play goes on; a controller with no seat does nothing in play, except that its Cross
// takes over a seat whose controller was unplugged. Records count a show of two or more players as a team show. Each
// seated saved contestant banks the team's winnings and opens its own Prize Boxes on a win, as every player does in
// online co-op; a standard contestant banks nothing.
import {NEUTRAL_INPUT, quantizeAim, type InputFrame} from '../../core/core-api.ts';
import {t} from '../../lang/lang-api.ts';
import type {ContestantRoster} from '../../persistence/persistence-api.ts';
import {checkCards, routeConfig, runPlayer, type CardId, type RunPlayer, type World} from '../../sim/sim-api.ts';
import {showRun, TeamStrip, type TeamResult, type TogetherSeat, type UiAction} from '../../ui/ui-api.ts';
import type {GameApp} from '../game-app.ts';
import {SeatPads, type SeatDevice} from './seat-pads.ts';

const MAX_CARDS = 4;   // the team's Challenge Cards: every player's, each once, as in online co-op

export class TogetherLink {
  private readonly app: GameApp;
  private readonly strip: TeamStrip;
  private stripAt = 0;
  private joining = false;                   // the PLAY TOGETHER screen is open
  private run: World | null = null;          // the same-screen show in progress
  private slots: (number | null)[] = [];     // its seats' contestants, by player
  private pads = new SeatPads([]);
  private menu: SeatDevice | null = null;    // the device that opened the menu holding play

  constructor(app: GameApp) {
    this.app = app;
    this.strip = new TeamStrip(app.deps.doc, app.ui.slot('coopTeam'));
  }

  // A same-screen show is the World in play.
  active(): boolean { return !!this.run && this.run === this.app.world; }
  // The players on this screen: every seat in a same-screen show, else the local player.
  localPids(): number[] { return this.active() ? this.slots.map((_, pid) => pid) : [this.app.localPid]; }

  // PLAY TOGETHER: every controller is read on its own while the screen is open. seats: the team coming back for
  // another show (results' Play again, pause's Restart).
  open(seats: readonly TogetherSeat[] = []): void {
    this.joining = true;
    this.app.input.setTogether(true);
    this.app.ui.open('together', {seats});
  }

  // The screen's Back: one player again (the screen itself goes back to the title).
  close(): void {
    this.joining = false;
    if (!this.active()) this.app.input.setTogether(false);
  }

  // The route with one player per seat, in seat order (P1..P4), and the team's Challenge Cards.
  start(seats: readonly TogetherSeat[]): void {
    const r = this.app.contestants.roster(), runs = seats.map((s, pid) => this.contestant(s, r, pid));
    const cards = checkCards(runs.flatMap(x => x.cards), MAX_CARDS);
    this.joining = false;
    this.slots = seats.map(s => s.slot);
    this.pads = new SeatPads(seats.map(s => s.device));
    this.menu = null;
    this.app.input.setTogether(true);
    this.app.startRun(routeConfig(runs.map(x => x.player), false, cards));
    this.run = this.app.world;
    this.app.localPid = Math.max(0, this.pads.keys()); // the keyboard player's own HUD, touch buttons and records
  }

  // A saved contestant as they are now, or a standard new one named for the seat.
  private contestant(s: TogetherSeat, r: ContestantRoster, pid: number): {player: RunPlayer; cards: CardId[]} {
    const saved = s.slot === null ? null : showRun({...r, selected: s.slot});
    return saved ?? {player: runPlayer(t('together.standard_name', {n: pid + 1})), cards: []};
  }

  // Back to the title, or another kind of run: one player again.
  end(): void {
    this.joining = false;
    this.run = null;
    this.slots = [];
    this.menu = null;
    this.app.input.setTogether(false);
  }

  // Play again or Restart in a same-screen show: the team goes back to PLAY TOGETHER, still seated.
  again(): boolean {
    if (!this.active()) return false;
    const seats = this.slots.map((slot, pid) => ({device: this.pads.deviceOf(pid) ?? 'keys', slot}));
    this.app.toTitle();
    this.open(seats);
    return true;
  }

  // The router asks first. In a same-screen show a controller with no seat does nothing (its Cross takes over a seat
  // whose controller is gone), and a menu that holds play answers only the device that opened it (or any seated one,
  // when the keyboard, a touch or the page opened it).
  allow(action: UiAction, pad: number | undefined): boolean {
    if (!this.active()) return true;
    const mode = this.app.mode, opening = mode === 'play' && (action === 'pause' || action === 'map');
    if (pad === undefined) {
      if (opening) this.menu = 'keys';
      return true;
    }
    if (this.pads.pidOf(pad) < 0) {
      if (action === 'confirm') this.pads.claim(pad, this.app.input.padIndices());
      return false;
    }
    if (opening) this.menu = pad;
    const held = (mode === 'paused' || mode === 'menu') && typeof this.menu === 'number';
    return !held || this.menu === pad;
  }

  // A player's own device in a same-screen show (undefined otherwise: the pad in use).
  padOf(pid: number): SeatDevice | undefined { return this.active() ? this.pads.deviceOf(pid) : undefined; }

  // The seat whose controller runs the pause menu, or -1.
  pausedBy(): number {
    const mode = this.app.mode;
    if (!this.active() || (mode !== 'paused' && mode !== 'menu') || typeof this.menu !== 'number') return -1;
    return this.pads.pidOf(this.menu);
  }

  // Each controller's player for this step (the keyboard player's frame is the app's own local frame). A player whose
  // controller is gone stands still, keeping their aim.
  frames(w: World): Record<number, InputFrame> {
    const out: Record<number, InputFrame> = {};
    if (!this.active()) return out;
    this.slots.forEach((_, pid) => {
      const p = w.players[pid], device = this.pads.deviceOf(pid);
      if (!p || device === undefined || device === 'keys') return;
      const raw = this.app.mode === 'play' ? this.app.input.readPad(device) : null;
      const frame = raw ? this.app.frameFromInput(raw, p) : {...NEUTRAL_INPUT, aim: quantizeAim(p.aim)};
      const swaps = this.swaps.get(pid) ?? 0;
      out[pid] = raw && swaps ? {...frame, exit: Math.min(8, frame.exit + swaps)} : frame;
    });
    this.swaps.clear();
    return out;
  }

  // A gun switch for a seat from outside its pad's buttons: a swipe on the DualSense's touchpad (links/pad-link.ts).
  swapGun(pid: number): void { this.swaps.set(pid, (this.swaps.get(pid) ?? 0) + 1); }
  private readonly swaps = new Map<number, number>();

  // The show is over: each seated saved contestant banks it. What the results list for the team, or null.
  team(w: World): TeamResult[] | null {
    if (!this.active()) return null;
    const bank = (slot: number | null) => (slot === null ? null : this.app.contestants.runEnded(w, Math.random, slot));
    return this.slots.map((slot, pid) => ({pid, name: w.players[pid]?.name ?? '',
      kills: w.players[pid]?.stats.kills ?? 0, bank: bank(slot)}));
  }

  // Once a frame: the menu's owner lets go when play goes on, a show left behind (Dev Mode took over, another run
  // began) ends it, and the team strip about 12 times a second.
  frame(now: number): void {
    if (this.app.mode === 'play') this.menu = null;
    if (this.run && !this.active()) {
      this.run = null;
      this.app.localPid = 0;                    // the run now in play has its own one player
      if (!this.joining) this.app.input.setTogether(false);
    }
    if (now - this.stripAt < 80) return;
    this.stripAt = now;
    const lost = this.active() ? this.pads.lost(this.app.input.padIndices()) : [];
    this.strip.update(this.active() ? this.app.world : null, this.app.ctx, lost, t('control.confirm.pad'));
  }
}
