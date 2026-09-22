// RESPONSIVE ROOM GEOMETRY
// Anchors can move. World distances, speeds, collision radii and timers do not change.
// Only Ringfall, Robotron and TILT use this coordinate space. Older rooms keep their rules.
const adaptive = { kind: null, frame: null, key: '', busy: false };
function AP(q) {
  return { ...q };
}
const ADAPTIVE_DOORS = doors.map((d) => ({ x: d.x, y: d.y, sx: d.sx, sy: d.sy, a: d.a }));
const ADAPTIVE_BUMPERS = T_BUMPERS.map((q) => ({ ...q })),
  ADAPTIVE_TARGETS = T_TARGETS.map((q) => ({ ...q }));
function adaptiveTheme(theme = room) {
  return ['halo', 'robotron', 'tilt'].includes(theme);
}
function AX(x) {
  return x;
}
function AY(y) {
  return y;
}
function adaptiveReset() {
  adaptive.kind = null;
  adaptive.key = '';
  adaptive.frame = null;
  W = 960;
  H = 560;
  Object.assign(BOUNDS, { l: 12, r: 948, t: 22, b: 538 });
  doors.forEach((d, i) => Object.assign(d, ADAPTIVE_DOORS[i]));
  T_BUMPERS.forEach((q, i) => Object.assign(q, ADAPTIVE_BUMPERS[i]));
  T_TARGETS.forEach((q, i) => Object.assign(q, ADAPTIVE_TARGETS[i]));
  tLocal.canvas = null;
  document.body.classList.remove('adaptive-room');
  delete document.body.dataset.arenaLayout;
  delete document.body.dataset.arenaTight;
  if (typeof view !== 'undefined') view.portrait = view.h > view.w;
}
function adaptiveExitPoint(side) {
  const d = doors[side];
  return { x: d.x - [0, 1, 0, -1][side] * 40, y: d.y - [-1, 0, 1, 0][side] * 40 };
}
function adaptiveFrame() {
  return { x: 0, y: 0, w: view.w, h: view.h, mode: view.h > view.w ? 'portrait' : 'wide', portrait: view.h > view.w };
}
function adaptivePrepare(theme) {
  if (adaptive.busy) return;
  adaptive.busy = true;
  try {
    // All themes use identical world dimensions, zoom rules, and screen controls.
    const key = theme + ':' + view.w + ':' + view.h;
    if (adaptive.key !== key) {
      adaptive.key = key;
      W = 960;
      H = 560;
      adaptive.kind = adaptiveTheme(theme) ? theme : null;
      Object.assign(BOUNDS, { l: 12, r: 948, t: 22, b: 538 });
      doors.forEach((d, i) => Object.assign(d, ADAPTIVE_DOORS[i]));
      const f = adaptiveFrame();
      adaptive.frame = f;
      view.portrait = f.portrait;
      document.body.classList.toggle('portrait-room', view.portrait);
      document.body.classList.toggle('adaptive-room', !!adaptive.kind);
      document.body.dataset.arenaLayout = f.mode;
      delete document.body.dataset.arenaTight;
    }
    cameraLayout();
    cameraButtonSync();
    if (
      state &&
      !(coop.running && coop.role === 'client') &&
      (state.arenaSize?.kind !== 'shared' || state.arenaSize.w !== 960 || state.arenaSize.h !== 560)
    )
      state.arenaSize = { kind: 'shared', w: 960, h: 560 };
  } finally {
    adaptive.busy = false;
  }
}
function adaptiveLayout() {
  adaptivePrepare(room);
}
function adaptiveSetupStyles() {
  const style = document.createElement('style');
  style.id = 'adaptiveRoomStyles';
  style.textContent = `

























































 /* All three arenas use the whole free rectangle, with no aspect-ratio gutters. */



 body.adaptive-room #compactProtection{left:calc(12px + var(--safe-left))!important;top:calc(35px + var(--safe-top))!important;bottom:auto!important;max-width:calc(100% - 140px)!important;font-size:8px}
 body.adaptive-room #touchHint{display:none!important}

 body.adaptive-room #devBadge{font-size:6px;bottom:2px;left:10px;right:auto;padding:2px 4px;pointer-events:none}
 body.adaptive-room #coopTeam{top:calc(8px + var(--safe-top));bottom:auto;left:auto;right:calc(65px + var(--safe-right));transform:none}






 body.adaptive-room:not([data-arena-layout=side]).tilt-room .exit-vehicle,body.adaptive-room:not([data-arena-layout=side]).robotron-room .exit-vehicle{left:calc(12px + var(--safe-left));bottom:calc(15px + var(--safe-bottom));transform:none}











 body.adaptive-room #compactProtection{transform:none!important}
 `;
  document.head.append(style);
}
