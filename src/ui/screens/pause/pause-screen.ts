// The pause menu: where you are and what the room asks, the run so far (score, HP, perks, bonuses), the other
// menus, Restart and Main menu (both confirmed), and RESUME. After a crash it offers a restart instead of resume.
import {formatMoney, lineText, t, upper} from '../../../lang/lang-api.ts';
import {incomingSeconds, makeSim, roomChallenge, roomClue, roomEntry, roomName, type Sim,
  type World} from '../../../sim/sim-api.ts';
import {dialogFrame, menuDetails} from '../../kit/dialog-frame.ts';
import {h, setAttr, setText, uiButton} from '../../kit/ui-dom.ts';
import {replaySaver} from '../../kit/replay-save.ts';
import type {ScreenCtx, ScreenInstance} from '../../ui-api.ts';
import {boostsPanel} from './pause-boosts.ts';
import './pause-screen.css';

const MODES = ['route', 'practice', 'dev', 'editor', 'demo'];
const modeLabel = (kind: string): string => (MODES.includes(kind) ? upper(t(`pause.mode.${kind}`)) : '');

function roomNote(s: Sim): string {
  const w = s.w, entry = roomEntry(s, w.circuit.current), incoming = Math.ceil(incomingSeconds(w));
  const wave = w.phase === 'combat' && w.encounter ? (incoming > 0 ? t('pause.arrivals_left', {count: incoming}) :
    t('pause.clear_rest')) : '';
  const clue = roomClue(entry), goal = clue ? t('pause.secret_clue', {clue: lineText(clue)}) :
    lineText(roomChallenge(entry));
  return [lineText(roomName(entry)), wave, goal].filter(Boolean)
    .reduce((first, second) => t('pause.note_join', {first, second}));
}

function headings(ctx: ScreenCtx, crashed: boolean, s: Sim | null): {title: string; note: string} {
  const role = ctx.view.coopRole?.() ?? 'solo';
  if (crashed) return {title: upper(t('pause.crashed.title')), note: t('pause.crashed.note')};
  if (role === 'host') return {title: upper(t('pause.host.title')), note: t('pause.host.note')};
  if (role === 'guest') return {title: upper(t('pause.guest.title')), note: t('pause.guest.note')};
  const by = ctx.view.pausedBy?.() ?? -1;   // same-screen co-op: whose controller runs this menu
  const note = by >= 0 ? t('together.pause.by', {n: by + 1}) : s ? roomNote(s) : t('pause.solo.note');
  return {title: upper(t('pause.solo.title')), note};
}

// A co-op host's restart takes the whole team back to the lobby, and the question says so.
const RESTART = {
  solo: {title: 'pause.restart.title', accept: 'pause.restart.accept', copy: 'pause.restart.copy'},
  host: {title: 'pause.lobby.title', accept: 'pause.lobby.accept', copy: 'pause.lobby.copy'},
};

function leaveCopy(role: string): string {
  if (role === 'host') return t('pause.leave.host');
  if (role === 'guest') return t('pause.leave.guest');
  return t('pause.leave.solo');
}

function actionList(ctx: ScreenCtx, w: World | null): HTMLElement {
  const {doc, actions, view} = ctx;
  const b = (label: string, run: () => void, id: string) => uiButton(doc, label, run, {class: 'secondary', id});
  const room = w ? view.rooms.get(w.circuit.current) : undefined;
  return h(doc, 'section', {class: 'dlg-list', 'aria-label': t('pause.actions')},
    b(t('menu.circuit_map'), () => ctx.ui.open('map', {from: 'pause'}), 'pauseMap'),
    room?.guide ? b(t('pause.guide', {room: lineText(room.guide.title)}),
      () => ctx.ui.open('guide', {room: room.id, from: 'pause'}), 'pauseGuide') : null,
    b(t('menu.how_to_play'), () => ctx.ui.open('help'), 'pauseHowBtn'),
    b(t('menu.settings'), () => ctx.ui.open('settings'), 'pauseSettings'),
    b(t('menu.player_records'), () => ctx.ui.open('records', {from: 'pause'}), 'pauseRecords'),
    // The editor is refused during online co-op, so co-op players are not offered it.
    (view.coopRole?.() ?? 'solo') === 'solo' ? b(t('menu.room_editor'), () => actions.openEditor(), 'pauseEditor') :
      null);
}

// Quick tools: sound, the arena view (Z), full screen and saving the replay, without going into Settings.
function pauseTools(ctx: ScreenCtx): {el: HTMLElement; sync(): void} {
  const {doc, actions, view} = ctx;
  const sound = uiButton(doc, upper(t('menu.sound_on')), () => { actions.unlockAudio(); actions.toggleSound(); },
    {class: 'secondary', id: 'pauseSound'});
  const touch = view.touch(); // a touch screen has no Z or F key
  const replay = replaySaver(ctx, 'pauseReplay');
  const row = h(doc, 'div', {class: 'dlg-actions pause-tools', role: 'group', 'aria-label': t('pause.tools')}, sound,
    uiButton(doc, t(touch ? 'pause.change_view' : 'pause.change_view_key'), () => actions.toggleCamera(),
      {class: 'secondary', id: 'pauseView'}),
    uiButton(doc, t(touch ? 'pause.full_screen' : 'pause.full_screen_key'), () => actions.toggleFullscreen(),
      {class: 'secondary', id: 'pauseFullscreen'}), replay.button);
  const el = h(doc, 'div', {}, row, replay.note);
  const sync = () => {
    const muted = view.settings().muted;
    setText(sound, upper(t(muted ? 'menu.sound_off' : 'menu.sound_on')));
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
  const f = dialogFrame(doc, {id: 'pause', eyebrow: upper(t('menu.current_run')), title: head.title, note: head.note,
    width: 760});
  const score = h(doc, 'p', {class: 'pause-score', id: 'pauseScore'});
  const meta = h(doc, 'p', {class: 'pause-meta', id: 'pauseMeta'});
  const aside = h(doc, 'aside', {class: 'pause-aside'}, h(doc, 'h3', {class: 'dlg-panel-title',
    text: upper(t('pause.this_run'))}),
    score, meta, s && p ? boostsPanel(doc, s, p) : null);
  const tools = pauseTools(ctx);
  f.body.append(h(doc, 'div', {class: 'pause-layout'}, actionList(ctx, w), aside), tools.el,
    menuDetails(doc, t('menu.dev_tools'), uiButton(doc, t('pause.open_dev'), () => actions.openDev(),
      {class: 'secondary', id: 'pauseDev'})),
    h(doc, 'p', {class: 'dlg-small pause-keys', text: upper(t('pause.keys'))}));
  const confirm = (title: string, copy: string, accept: string, run: () => void) =>
    ctx.ui.open('confirm', {title, copy, accept, run});
  const again = RESTART[role === 'host' ? 'host' : 'solo'];
  const restart = uiButton(doc, t('pause.restart.accept'), () => confirm(upper(t(again.title)), t(again.copy),
    t(again.accept), () => actions.restart()), {class: 'secondary', id: 'restartBtn', hidden: role === 'guest'});
  const home = uiButton(doc, t(role === 'solo' ? 'menu.main_menu' : 'menu.leave_game'),
    () => confirm(upper(t('pause.leave.title')), leaveCopy(role), t('pause.leave.accept'), () => actions.toTitle()),
    {class: 'secondary', id: 'pauseHome'});
  // A co-op guest's pause menu is local (the game never stopped): resuming just closes it.
  const resumeGame = () => (view.canPause?.() === false ? ctx.pop() : actions.resume());
  const resume = uiButton(doc, upper(t(crashed ? 'pause.restart_show' : 'pause.resume')),
    () => (crashed ? actions.restart() : resumeGame()), {class: 'primary', id: 'resumeBtn'});
  f.footer.append(h(doc, 'div', {class: 'dlg-actions'}, restart, home), resume);
  const refresh = () => {
    tools.sync();
    const world = view.world(), me = world?.players[view.localPid()];
    if (!world || !me) return;
    setText(score, formatMoney(world.team.score));
    setText(meta, t('pause.meta', {mode: modeLabel(world.config.kind), hp: me.hp, max: me.maxHp}));
  };
  refresh();
  return {root: f.root, label: f.label, focus: () => resume, back: () => (crashed ? undefined : resumeGame()),
    primary: () => resume.click(), tick: refresh};
}
