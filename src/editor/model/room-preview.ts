// What the preview column says about a room: the arrival summary, the timed-wave dots, the lit doors and the adaptive
// pacing explainer (written from the same constants the encounter code uses, so it stays true).
import {EDITOR_PACING} from './editor-tables.data.ts';
import {editorEnemyLabel, type EditorRoom} from './room-shape.ts';
import {editorWaveOccurrences} from './room-rules.ts';

export interface EditorWaveDot { t: number; row: number }
export interface EditorRoomSummary { lines: string[]; dots: EditorWaveDot[]; total: number; events: number }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const MAX_DOTS = 300;

function scheduleSummary(room: EditorRoom): EditorRoomSummary {
  const dots: EditorWaveDot[] = [];
  let total = 0, events = 0;
  room.waves.forEach((w, row) => {
    const n = Number.isFinite(w.at) && Number.isFinite(w.until) && Number.isFinite(w.every)
      ? editorWaveOccurrences(w) : 0;
    for (let k = 0; k < Math.min(n, 10000); k++) {
      if (dots.length < MAX_DOTS) dots.push({t: w.at + k * w.every, row});
      total += Number.isFinite(w.count) ? w.count : 0;
      events++;
    }
  });
  const lines = [`${plural(total, 'enemy', 'enemies')} in ${plural(events, 'wave', 'waves')}.`,
    `${room.cap} active at once; excess enemies queue.`, 'Each dot marks a scheduled wave.'];
  return {lines, dots, total, events};
}

function adaptiveLines(room: EditorRoom): string[] {
  const sum = room.mix.reduce((n, r) => n + (Number.isFinite(r.weight) ? r.weight : 0), 0);
  const lines = ['Target enemies on screen, before surges.'];
  for (const r of room.mix) {
    const pct = sum > 0 ? Math.round(r.weight / sum * 100) : 0;
    lines.push(`${editorEnemyLabel(r.type)}: ${pct}%${r.from > 0 ? ` from slot ${r.from + 1}` : ''}`);
  }
  if (room.overrides.length) lines.push(`${plural(room.overrides.length, 'fixed spawn rule', 'fixed spawn rules')}.`);
  return lines;
}

export function editorRoomSummary(room: EditorRoom): EditorRoomSummary {
  const start = `${plural(room.initialEnemies.length, 'starting enemy', 'starting enemies')}.`;
  if (room.mode === 'schedule') {
    const s = scheduleSummary(room);
    return {...s, lines: [start, ...s.lines]};
  }
  const lines = room.mode === 'layout' ? ['Defeat the starting enemies to finish. No arrival timer.']
    : adaptiveLines(room);
  return {lines: [start, ...lines], dots: [], total: 0, events: 0};
}

// The doors that bring enemies in: the door order (adaptive), every wave's doors (timed), none (starting only).
export function editorLitDoors(room: EditorRoom): Set<number> {
  if (room.mode === 'layout') return new Set();
  return new Set(room.mode === 'schedule' ? room.waves.flatMap(w => w.doors) : room.doors);
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
export function editorPacingExplainer(): string {
  const p = EDITOR_PACING;
  return `The target ramps from early to late. Below ${pct(p.quiet)} of target, groups gain ${p.quietBonus} ` +
    `enemies and the refill timer shortens to ${p.refill} seconds. Group intervals run at ${pct(p.fast)} below ` +
    `target and ${pct(p.slow)} above ${pct(p.slow)} of target. Surges run at seconds ${p.surgeFrom}–${p.surgeCycle} ` +
    `of each ${p.surgeCycle}-second cycle and during the final ${p.finalRush} seconds, adding ${p.surgeTarget} to ` +
    `the target and ${p.surgeGroup} to each group. Door warnings add to the time between groups. The active cap ` +
    'is always respected: when it is full, the rest of a warned group does not arrive (timed waves queue theirs ' +
    'instead). Pending arrivals stop at the room deadline.';
}
