// What the music plays follows the screen (plan 2.3): the title theme on the title and menus, the show in the route's
// rooms, a tinted groove in each themed room, the prize song in prize rooms and The Vault, The House's own song, and
// the results. Intensity rises with the room: calm while it is empty, full while enemies pour in, hot when the wave
// peaks or the player is on their last HP. The gold star gets its sting here (the simulation only plays a sound).
import type {MusicScene} from '../../audio/audio-api.ts';
import type {RoomKind} from '../../content/content-api.ts';
import {makeSim, roomEntry, type World} from '../../sim/sim-api.ts';
import type {AppMode} from '../../ui/ui-api.ts';
import type {GameApp} from '../game-app.ts';

const HOT_CROWD = 24;   // enemies on the floor at once that make the music hot

export function musicIntensity(w: World, pid: number): 0 | 1 | 2 {
  const me = w.players[pid], alive = w.enemies.length;
  if (me && me.hp > 0 && me.hp <= 1) return 2;
  if (alive >= HOT_CROWD) return 2;
  return alive > 0 ? 1 : 0;
}

export function musicScene(mode: AppMode, w: World | null, kind: RoomKind | null, pid: number): MusicScene {
  if (mode === 'ended') return {track: w?.team.win ? 'results-win' : 'results-lose'};
  if (!w || w.config.kind === 'demo' || mode === 'title' || mode === 'menu') return {track: 'title'};
  const room = w.circuit.current, intensity = musicIntensity(w, pid);
  if (kind === 'themed') return {track: 'themed', room, intensity};
  if (kind === 'boss') return {track: 'house', intensity};
  if (kind === 'bonus' || kind === 'secretBonus' || kind === 'lounge') {
    return room === 'vault' ? {track: 'prize', room} : {track: 'prize'};
  }
  return {track: 'show', intensity};
}

export class MusicLink {
  private readonly app: GameApp;
  private star = 0;     // the local player's invulnerability last frame

  constructor(app: GameApp) { this.app = app; }

  frame(): void {
    const app = this.app, w = app.world;
    const kind = w ? roomEntry(makeSim(w, app.ctx.tuning, app.rooms), w.circuit.current).kind : null;
    app.audio.scene(musicScene(app.mode, w, kind, app.localPid));
    const me = w?.players[app.localPid], star = me?.invulnerabilityT ?? 0;
    if (app.mode === 'play' && star > this.star + 1) app.audio.sting('star');
    this.star = star;
  }
}
