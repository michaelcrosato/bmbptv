// The pause menu: where you are and what the room asks, the run so far (score, HP, perks, bonuses), the other
// menus, Restart and Main menu (both confirmed), and RESUME. After a crash it offers a restart instead of resume.
import {lineText} from '../../../lang/lang-api.ts';
import {incomingSeconds, makeSim, roomChallenge, roomClue, roomEntry, roomName, type Sim,
  type World} from '../../../sim/sim-api.ts';
import {money} from '../../../core/core-api.ts';
import {t} from '../../../lang/lang-api.ts';
import {dialogFrame, menuDetails} from '../../kit/dialog-frame.ts';
import {h, setAttr, setText, uiButton} from '../../kit/ui-dom.ts';
import {replaySaver} from '../../kit/replay-save.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {boostsPanel} from './pause-boosts.ts';
import './pause-screen.css';

const MODE_LABEL: Record<string, string> = {route: 'PLAYTEST CIRCUIT', practice: 'SOLO PRACTICE', dev: 'DEVELOPER TEST',
  editor: 'ROOM TEST', demo: 'DEMO'};

function roomNote(s: Sim): string {
  const w = s.w, entry = roomEntry(s, w.circuit.current), incoming = Math.ceil(incomingSeconds(w));
  const wave = w.phase === 'combat' && w.encounter ? (incoming > 0 ? `${incoming} seconds of arrivals left.` :
    'Clear the remaining enemies.') : '';
  const clue = roomClue(entry), goal = clue ? `Secret: ${lineText(clue)}` : lineText(roomChallenge(entry));
  return [lineText(roomName(entry)), wave, goal].filter(Boolean).join(' · ');
}

function headings(ctx: ScreenCtx, crashed: boolean, s: Sim | null): {title: string; note: string} {
  const role = ctx.view.coopRole?.() ?? 'solo';
  if (crashed) {
    return {title: 'BROADCAST INTERRUPTED', note: 'Something went wrong on our end. Restart the show to try again.'};
  }
  if (role === 'host') return {title: 'TEAM PAUSED', note: 'The whole team is paused. Keep this tab open.'};
  if (role === 'guest') {
    return {title: 'SETTINGS', note: 'The game is still live. Your player can be hit while this menu is open.'};
  }
  const by = ctx.view.pausedBy?.() ?? -1;   // same-screen co-op: whose controller runs this menu
  const note = by >= 0 ? t('together.pause.by', {n: by + 1}) : s ? roomNote(s) : 'The doors can wait.';
  return {title: 'BROADCAST PAUSED', note};
}

// A co-op host's restart takes the whole team back to the lobby, and the question says so.
const RESTART = {
  solo: {title: 'RESTART THIS RUN?', accept: 'Restart run', copy: 'Start again from the beginning? This resets the ' +
    'current run and sponsor boosts. Player records will not be deleted.'},
  host: {title: 'RETURN TEAM TO LOBBY?', accept: 'Return to lobby', copy: 'End this run for every player and take ' +
    'the team back to the lobby? Player records will not be deleted.'},
};

function leaveCopy(role: string): string {
  if (role === 'host') return 'Leave the online game? This ends the session for all players.';
  if (role === 'guest') return 'Leave the online game and return to the main menu?';
  return 'End this run and return to the main menu? You cannot resume this run.';
}

function actionList(ctx: ScreenCtx, w: World | null): HTMLElement {
  const {doc, actions, view} = ctx;
  const b = (label: string, run: () => void, id: string) => uiButton(doc, label, run, {class: 'secondary', id});
  const room = w ? view.rooms.get(w.circuit.current) : undefined;
  return h(doc, 'section', {class: 'dlg-list', 'aria-label': 'Pause actions'},
    b('Circuit map', () => ctx.ui.open('map', {from: 'pause'}), 'pauseMap'),
    room?.guide ? b(`${lineText(room.guide.title)} guide`, () => ctx.ui.open('guide', {room: room.id, from: 'pause'}),
      'pauseGuide') : null,
    b('How to play', () => ctx.ui.open('help'), 'pauseHowBtn'),
    b('Settings', () => ctx.ui.open('settings'), 'pauseSettings'),
    b('Player records', () => ctx.ui.open('records', {from: 'pause'}), 'pauseRecords'),
    // The editor is refused during online co-op, so co-op players are not offered it.
    (view.coopRole?.() ?? 'solo') === 'solo' ? b('Room editor', () => actions.openEditor(), 'pauseEditor') : null);
}

// Quick tools: sound, the arena view (Z), full screen and saving the replay, without going into Settings.
function pauseTools(ctx: ScreenCtx): {el: HTMLElement; sync(): void} {
  const {doc, actions, view} = ctx;
  const sound = uiButton(doc, 'SOUND ON', () => { actions.unlockAudio(); actions.toggleSound(); },
    {class: 'secondary', id: 'pauseSound'});
  const key = (k: string) => (view.touch() ? '' : ` (${k})`); // a touch screen has no Z or F key
  const replay = replaySaver(ctx, 'pauseReplay');
  const row = h(doc, 'div', {class: 'dlg-actions pause-tools', role: 'group', 'aria-label': 'Quick tools'}, sound,
    uiButton(doc, `Change view${key('Z')}`, () => actions.toggleCamera(), {class: 'secondary', id: 'pauseView'}),
    uiButton(doc, `Full screen${key('F')}`, () => actions.toggleFullscreen(),
      {class: 'secondary', id: 'pauseFullscreen'}), replay.button);
  const el = h(doc, 'div', {}, row, replay.note);
  const sync = () => {
    const muted = view.settings().muted;
    setText(sound, muted ? 'SOUND OFF' : 'SOUND ON');
    setAttr(sound, 'aria-pressed', String(!muted));
  };
  sync();
  return {el, sync};
}

export function pauseScreen(ctx: ScreenCtx, arg?: unknown): ScreenInstance {
  const {doc, actions, view} = ctx;
  const crashed = !!(arg as {crashed?: boolean} | undefined)?.crashed;
  const w = view.world(), p = w?.players[view.localPid()];
  const s = w ? makeSim(w, view.tuning(), view.rooms) : null;
  const role = view.coopRole?.() ?? 'solo', head = headings(ctx, crashed, s);
  const f = dialogFrame(doc, {id: 'pause', eyebrow: 'CURRENT RUN', title: head.title, note: head.note, width: 760});
  const score = h(doc, 'p', {class: 'pause-score', id: 'pauseScore'});
  const meta = h(doc, 'p', {class: 'pause-meta', id: 'pauseMeta'});
  const aside = h(doc, 'aside', {class: 'pause-aside'}, h(doc, 'h3', {class: 'dlg-panel-title', text: 'THIS RUN'}),
    score, meta, s && p ? boostsPanel(doc, s, p) : null);
  const tools = pauseTools(ctx);
  f.body.append(h(doc, 'div', {class: 'pause-layout'}, actionList(ctx, w), aside), tools.el,
    menuDetails(doc, 'Developer tools', uiButton(doc, 'Open playtest tools', () => actions.openDev(),
      {class: 'secondary', id: 'pauseDev'})),
    h(doc, 'p', {class: 'dlg-small pause-keys', text: 'ESC OR P RESUMES · M MUTES · Q OPENS THE MAP'}));
  const confirm = (title: string, copy: string, accept: string, run: () => void) =>
    ctx.ui.open('confirm', {title, copy, accept, run});
  const again = RESTART[role === 'host' ? 'host' : 'solo'];
  const restart = uiButton(doc, 'Restart run', () => confirm(again.title, again.copy, again.accept,
    () => actions.restart()), {class: 'secondary', id: 'restartBtn', hidden: role === 'guest'});
  const home = uiButton(doc, role === 'solo' ? 'Main menu' : 'Leave game', () => confirm('RETURN TO MAIN MENU?',
    leaveCopy(role), 'Leave run', () => actions.toTitle()), {class: 'secondary', id: 'pauseHome'});
  // A co-op guest's pause menu is local (the game never stopped): resuming just closes it.
  const resumeGame = () => (view.canPause?.() === false ? ctx.pop() : actions.resume());
  const resume = uiButton(doc, crashed ? 'RESTART SHOW →' : 'RESUME GAME →',
    () => (crashed ? actions.restart() : resumeGame()), {class: 'primary', id: 'resumeBtn'});
  f.footer.append(h(doc, 'div', {class: 'dlg-actions'}, restart, home), resume);
  const refresh = () => {
    tools.sync();
    const world = view.world(), me = world?.players[view.localPid()];
    if (!world || !me) return;
    setText(score, money(world.team.score));
    setText(meta, `${MODE_LABEL[world.config.kind] ?? ''} · ${me.hp}/${me.maxHp} HP`);
  };
  refresh();
  return {root: f.root, label: f.label, focus: () => resume, back: () => (crashed ? undefined : resumeGame()),
    primary: () => resume.click(), tick: refresh};
}
