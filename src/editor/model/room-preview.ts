// What the preview column says about a room: the arrival summary, the timed-wave dots, the lit doors and the adaptive
// pacing explainer (written from the same constants the encounter code uses, so it stays true).
import {t} from '../../lang/lang-api.ts';
import {EDITOR_PACING} from './editor-tables.data.ts';
import {editorEnemyLabel, type EditorRoom} from './room-shape.ts';
import {editorWaveOccurrences} from './room-rules.ts';

export interface EditorWaveDot { t: number; row: number }
export interface EditorRoomSummary { lines: string[]; dots: EditorWaveDot[]; total: number; events: number }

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
  const lines = [t('editor.summary.total', {count: total, waves: t('editor.summary.waves', {count: events})}),
    t('editor.summary.cap', {cap: room.cap}), t('editor.summary.dots')];
  return {lines, dots, total, events};
}

function adaptiveLines(room: EditorRoom): string[] {
  const sum = room.mix.reduce((n, r) => n + (Number.isFinite(r.weight) ? r.weight : 0), 0);
  const lines = [t('editor.summary.target')];
  for (const r of room.mix) {
    const percent = sum > 0 ? Math.round(r.weight / sum * 100) : 0, enemy = editorEnemyLabel(r.type);
    lines.push(r.from > 0 ? t('editor.summary.mix_from', {enemy, percent, slot: r.from + 1}) :
      t('editor.summary.mix', {enemy, percent}));
  }
  if (room.overrides.length) lines.push(t('editor.summary.fixed', {count: room.overrides.length}));
  return lines;
}

export function editorRoomSummary(room: EditorRoom): EditorRoomSummary {
  const start = t('editor.summary.starting', {count: room.initialEnemies.length});
  if (room.mode === 'schedule') {
    const s = scheduleSummary(room);
    return {...s, lines: [start, ...s.lines]};
  }
  const lines = room.mode === 'layout' ? [t('editor.summary.layout')] : adaptiveLines(room);
  return {lines: [start, ...lines], dots: [], total: 0, events: 0};
}

// The doors that bring enemies in: the door order (adaptive), every wave's doors (timed), none (starting only).
export function editorLitDoors(room: EditorRoom): Set<number> {
  if (room.mode === 'layout') return new Set();
  return new Set(room.mode === 'schedule' ? room.waves.flatMap(w => w.doors) : room.doors);
}

const pct = (x: number) => Math.round(x * 100);
export function editorPacingExplainer(): string {
  const p = EDITOR_PACING;
  return t('editor.pacing', {quiet: pct(p.quiet), quiet_bonus: p.quietBonus, refill: p.refill, fast: pct(p.fast),
    slow: pct(p.slow), surge_from: p.surgeFrom, surge_cycle: p.surgeCycle, final_rush: p.finalRush,
    surge_target: p.surgeTarget, surge_group: p.surgeGroup});
}
