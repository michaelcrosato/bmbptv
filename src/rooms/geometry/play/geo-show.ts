// Wars of Geometry on the show: the HUD (objective, counts, black-hole markers, a context prompt) and the Dev Mode
// room actions (neon bursts, clearing effects, a black hole on demand, ending arrivals, completing the room). The ids
// burst, bigBurst, clearEffects, endArrivals and finishRoom replace the shared actions of the same name here.
import {clockText, lineRef} from '../../../core/core-api.ts';
import type {RoomDevAction, RoomHud, RoomMarker, Sim} from '../../../sim/sim-api.ts';
import {clearWave, hostileCount, notice, randRange, rebuildGrid} from '../../../sim/sim-api.ts';
import {GEO_COLORS, GEO_DEV_LABELS, GEO_TEXT} from '../geometry.data.ts';
import {geoPart, geoRoom, isGeoType, type GeoRoom} from '../geometry-state.ts';
import {geoFx} from './geo-combat.ts';
import {closeArrivals, placeGeoArrival, spawnGeoAt} from './geo-waves.ts';

const HOLE_NAME = 'BLACK HOLE';

export function geoHud(s: Sim): RoomHud {
  const r = geoRoom(s), live = hostileCount(s) + (r?.marks.length ?? 0);
  const hud: RoomHud = {objective: '', action: '', bossHint: '', boss: null, markers: holeMarkers(s), fields: [],
    prompt: ''};
  if (!r || r.done || s.w.phase !== 'combat') { hud.objective = GEO_TEXT.exit; return hud; }
  if (!r.closed) {
    hud.objective = `${GEO_TEXT.survive} · ${clockText(Math.ceil(r.seconds - r.t))}`;
    hud.fields = [['ON THE GRID', String(live)]];
    if (r.surge) hud.fields.push(['SURGE', 'ON']);
  } else {
    hud.objective = `${GEO_TEXT.clear} · ${live} LEFT`;
    hud.fields = [['LEFT', String(live)]];
  }
  hud.prompt = prompt(s);
  return hud;
}

function holeMarkers(s: Sim): RoomMarker[] {
  const out: RoomMarker[] = [];
  for (const e of s.w.enemies) {
    if (e.dead || e.type !== 'geoBlackhole') continue;
    out.push({x: e.x, y: e.y, label: HOLE_NAME, color: GEO_COLORS.geoBlackhole});
  }
  return out;
}

// The most useful tip for what is on the grid right now.
function prompt(s: Sim): string {
  let shield = false, snake = false;
  for (const e of s.w.enemies) {
    if (e.dead || e.spawn > 0) continue;
    if (e.type === 'geoBlackhole' && !geoPart(e)?.active) return GEO_TEXT.promptHole;
    if (e.type === 'geoRepulsor') shield = true;
    if (e.type === 'geoSnake') snake = true;
  }
  if (shield && snake) return GEO_TEXT.promptDefault;
  return shield ? GEO_TEXT.promptShield : snake ? GEO_TEXT.promptSnake : '';
}

const act = (id: keyof typeof GEO_DEV_LABELS, run: (s: Sim, arg?: string) => void): RoomDevAction =>
  ({id, label: GEO_DEV_LABELS[id], run});
const withRoom = (run: (s: Sim, r: GeoRoom) => void) => (s: Sim) => { const r = geoRoom(s); if (r) run(s, r); };

// Dev Mode "complete room": arrivals end, the floor empties and the room clears (gifts and exits).
function finishGeo(s: Sim, r: GeoRoom): void {
  if (s.w.phase !== 'combat' || r.done) { notice(s, lineRef('dev.text', {text: GEO_TEXT.nothing})); return; }
  r.t = r.seconds; r.closed = true; r.marks = [];
  s.w.enemies.length = 0;
  rebuildGrid(s);
  r.done = true;
  clearWave(s);
}

export const GEO_DEV_ACTIONS: readonly RoomDevAction[] = [
  // The selected enemy's shape and colour, or a cyan diamond.
  act('burst', (s, arg = '') => geoFx(s, `burst:${isGeoType(arg) ? arg : 'geoDiamond'}`, 480, 280, 0, 0, 24,
    isGeoType(arg) ? GEO_COLORS[arg] : '#58dfff')),
  act('bigBurst', s => geoFx(s, 'burst:geoBlackhole', 480, 280, 0, 0, 80, GEO_COLORS.geoBlackhole)),
  act('clearEffects', s => geoFx(s, 'clear', 480, 280, 0)),
  act('hole', s => {
    const side = Math.floor(randRange(s, 'geometry-place', 0, 4)), at = placeGeoArrival(s, side, 'geoBlackhole');
    spawnGeoAt(s, 'geoBlackhole', at.x, at.y, side, 0.85);
  }),
  act('endArrivals', withRoom((s, r) => { if (!r.closed) closeArrivals(s, r); })),
  act('finishRoom', withRoom(finishGeo)),
];
