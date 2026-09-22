function checkSecret() {
  if (!ROOMS[circuit.current] || !roomDef().secret) return;
  const r = roomRecord();
  if (!r.cleared || r.secretChecked) return;
  r.secretChecked = true;
  if (!r.secretUnlocked && conditionMet(circuit.current)) {
    r.secretUnlocked = true;
    state.caption = 'Secret found: ' + SECRETS[roomDef().secret].name + '. Use the purple door.';
    state.captionT = 5;
    floatText('SECRET FOUND', p.x, p.y - 48, '#d2a2ef', 1);
    audio.play('power');
  }
}
function portalList() {
  if (!circuit || !['exit', 'bonusEnd', 'secretExit', 'victoryExit'].includes(state.phase)) return [];
  if (roomEditor.test) return [{ side: 0, to: 'finish', label: 'FINISH ROOM TEST', kind: 'route' }];
  const id = circuit.current,
    cfg = roomDef(),
    rec = roomRecord();
  if (dev.active && dev.tour?.active) {
    const next = devTourNextId();
    return [
      {
        side: 0,
        to: next,
        label: next === 'finish' ? 'FINISH MAP TOUR' : 'NEXT TEST: ' + roomDef(next).short,
        kind: 'route',
      },
    ];
  }
  if (SECRETS[id]) return [{ side: 2, to: cfg.parent, label: 'RETURN: ' + ROOMS[cfg.parent].short, kind: 'return' }];
  const next = circuitNext(id) || 'finish',
    result = [
      {
        side: 0,
        to: next,
        label: !CIRCUIT_ROUTE.includes(id)
          ? 'END ROOM TEST'
          : next === 'finish'
            ? 'CASH OUT'
            : 'NEXT: ' + roomDef(next).short,
        kind: 'route',
      },
    ];
  if (cfg.secret && rec.secretUnlocked && !rec.secretVisited)
    result.push({ side: 3, to: cfg.secret, label: roomDef(cfg.secret).short, kind: 'secret' });
  return result;
}
function hasOpenDoor(side) {
  return portalList().some((port) => port.side === side);
}
function doorReached(side) {
  const d = doors[side];
  return side === 0
    ? p.y <= BOUNDS.t + 4 && Math.abs(p.x - d.x) < 36
    : side === 1
      ? p.x >= BOUNDS.r - 4 && Math.abs(p.y - d.y) < 36
      : side === 2
        ? p.y >= BOUNDS.b - 4 && Math.abs(p.x - d.x) < 36
        : p.x <= BOUNDS.l + 4 && Math.abs(p.y - d.y) < 36;
}
function clampPlayerToRoom() {
  p.x = clamp(p.x, BOUNDS.l, BOUNDS.r);
  p.y = clamp(p.y, BOUNDS.t, BOUNDS.b);
}

function checkDoorsLocal(dt) {
  circuit.doorLock = Math.max(0, circuit.doorLock - dt);
  if (circuit.doorLock > 0 || p.deadT > 0 || state.lives <= 0) return;
  const port = portalList().find((q) => doorReached(q.side));
  if (port) transition(port.to, port.side);
}
function placeAtEntryLocal(side) {
  circuit.entry = side;
  circuit.doorLock = 1;
  const pos = adaptive.kind
    ? [
        { x: W / 2, y: BOUNDS.t + 35 },
        { x: BOUNDS.r - 35, y: H / 2 },
        { x: W / 2, y: BOUNDS.b - 35 },
        { x: BOUNDS.l + 35, y: H / 2 },
      ][side]
    : [
        { x: 480, y: 113 },
        { x: 851, y: 280 },
        { x: 480, y: 445 },
        { x: 109, y: 280 },
      ][side];
  p.x = pos.x;
  p.y = pos.y;
  if (p.vehicle) {
    p.vehicle.x = p.x;
    p.vehicle.y = p.y;
    p.vehicle.vx = 0;
    p.vehicle.vy = 0;
  }
  p.invuln = Math.max(p.invuln, 2.5);
}
