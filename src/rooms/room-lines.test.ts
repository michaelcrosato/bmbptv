// Every plug-in room speaks in lines (AI Hub Languages v1): each line its data and HUD hand on exists in English, every
// blank gets a value, and every {key:…} tag names a control the game can name on each device. The HUD's prompts are
// read with a fake control label, so a tag left unfilled or a key written into a sentence would show.
import {afterEach, describe, expect, it} from 'vitest';
import {NEUTRAL_INPUT, type LineRef} from '../core/core-api.ts';
import {hasLine, lineText, setControlLabel, sourceBlock, t} from '../lang/lang-api.ts';
import {buildTuningTable} from '../tuning/tuning-api.ts';
import {makeRoomRegistry, makeSim, newRunWorld, practiceConfig, SIM_TUNING, step, type AnyRoomSim, type Command,
  type RoomHud} from '../sim/sim-api.ts';
import {ROOM_SIMS} from './room-sims.ts';

const DEVICES = ['keyboard', 'pad', 'pad_playstation', 'pad_xbox', 'touch'] as const;
const fake = (action: string): string => `<${action}>`;
afterEach(() => setControlLabel(action => t(`control.${action}.keyboard`)));

// Every LineRef inside a value (nested values included).
function refs(v: unknown, out: LineRef[] = []): LineRef[] {
  if (!v || typeof v !== 'object') return out;
  if (Array.isArray(v)) { for (const x of v) refs(x, out); return out; }
  const o = v as Record<string, unknown>;
  const ref = typeof o.id === 'string' && Object.keys(o).every(k => k === 'id' || k === 'values');
  if (ref) out.push(o as unknown as LineRef);
  for (const x of Object.values(o)) refs(x, out);
  return out;
}

// What a player reads: every blank filled, every tag named (with the fake label, so it shows).
function read(ref: LineRef): string {
  setControlLabel(fake);
  return lineText(ref);
}

// The room's static words: guide, practice starts, rule card, keys, enemy names.
const staticRefs = (r: AnyRoomSim): LineRef[] => refs([r.guide, r.practice, r.ruleCard, r.keys, r.enemyNames]);

// A practice run of the room for `steps` steps (past the rule card and any choice), with every HUD it showed.
function huds(r: AnyRoomSim, steps: number): RoomHud[] {
  const w = newRunWorld(practiceConfig(r.id, 'P1'), 3);
  const tuning = buildTuningTable([...SIM_TUNING, ...ROOM_SIMS.flatMap(x => x.tuning)], {});
  const rooms = makeRoomRegistry(ROOM_SIMS), out: RoomHud[] = [];
  for (let i = 0; i < steps; i++) {
    const s = makeSim(w, tuning, rooms), p = w.players[0];
    if (!p) break;
    p.invuln = 99;
    const cmds: Command[] = [];
    if (w.broadcast.entrance || w.broadcast.briefing) cmds.push({c: 'ready', pid: 0});
    const choice = s.room?.choice?.(s, p), option = choice?.options[0];
    if (choice) out.push({objective: choice.title, action: choice.eyebrow, bossHint: choice.timer, boss: null,
      markers: [], fields: choice.options.flatMap(o => [[o.name, o.detail], [o.text, o.text]] as [LineRef, LineRef][]),
      prompt: choice.status});
    if (choice && !choice.chosen && option) cmds.push({c: 'choice', pid: 0, id: option.id});
    const hud = s.room?.hud?.(s, p);
    if (hud) out.push(hud);
    step(w, [NEUTRAL_INPUT], cmds, {tuning, rooms});
  }
  return out;
}

describe('the rooms speak in lines', () => {
  it('every line a room\'s data hands on exists in English, with every blank filled', () => {
    for (const r of ROOM_SIMS) {
      for (const ref of staticRefs(r)) {
        expect(hasLine(ref.id), `${r.id}: ${ref.id}`).toBe(true);
        expect(read(ref), `${r.id}: ${ref.id}`).not.toMatch(/[{}]/);
      }
    }
  });

  it('every room line names its controls by tags the game can name on every device', () => {
    const lines = sourceBlock().lines as Record<string, unknown>;
    const roomIds = Object.keys(lines).filter(id => /^(room|rooms)\./.test(id));
    const actions = new Set<string>();
    for (const id of roomIds) {
      for (const m of JSON.stringify(lines[id]).matchAll(/\{key:(\w+)\}/g)) actions.add(m[1] ?? '');
      // No key named in words: a single capital T, Y or E before a colon is a key written into the sentence.
      expect(JSON.stringify(lines[id]), id).not.toMatch(/\b(T \/ Y|[TYE]):|SPACE|GAMEPAD|gamepad/);
    }
    expect([...actions].sort()).toEqual(['camera', 'grenade_type', 'melee', 'reload', 'room', 'swap', 'take']);
    // Every device has a name for each (a pad of a known make falls back to the pad's), and Ringfall's own keys are
    // named for each make too.
    for (const action of actions) {
      for (const device of ['keyboard', 'pad', 'touch']) {
        expect(hasLine(`control.${action}.${device}`), action).toBe(true);
      }
    }
    for (const action of ['reload', 'swap', 'grenade_type', 'melee', 'take']) {
      for (const device of DEVICES) expect(hasLine(`control.${action}.${device}`), `${action}.${device}`).toBe(true);
    }
  });

  // A simulation-heavy test (eleven rooms played for 15 seconds each): a guard sized for a busy machine.
  it('each room\'s HUD hands lines that exist, and its prompts fill their key tags', {timeout: 60000}, () => {
    const tagged = new Set<string>(); // the rooms whose prompts named a key
    for (const r of ROOM_SIMS) {
      const seen = huds(r, 900), prompts = new Set<string>();
      expect(seen.length, r.id).toBeGreaterThan(0);
      for (const hud of seen) {
        for (const ref of refs(hud)) {
          expect(hasLine(ref.id), `${r.id}: ${ref.id}`).toBe(true);
          expect(read(ref), `${r.id}: ${ref.id}`).not.toMatch(/[{}]/);
        }
        if (hud.prompt) prompts.add(hud.prompt.id);
      }
      for (const id of prompts) {
        const raw = JSON.stringify(sourceBlock().lines[id]);
        const keys = [...raw.matchAll(/\{key:(\w+)\}/g)].map(m => m[1] ?? '');
        const shown = read({id});
        for (const key of keys) expect(shown, `${r.id}: ${id}`).toContain(`<${key}>`);
        if (keys.length) tagged.add(r.id);
      }
    }
    expect([...tagged].sort()).toEqual(['drift', 'gauntlet', 'haunted', 'paint', 'powder', 'ringfall', 'robotron',
      'tilt', 'train']);
  });

  it('a room\'s prompt names the room action\'s key the way each device does', () => {
    const prompt = {id: 'room.powder.prompt'};
    const on = (device: string) => { setControlLabel(a => t(`control.${a}.${device}`)); return lineText(prompt); };
    expect(on('keyboard')).toBe('T: bomb · shoot the fuse · escape the cross blast');
    expect(on('pad_playstation')).toBe('△: bomb · shoot the fuse · escape the cross blast');
    expect(on('pad_xbox')).toBe('Y: bomb · shoot the fuse · escape the cross blast');
    expect(on('touch')).toBe('the room button: bomb · shoot the fuse · escape the cross blast');
  });
});
