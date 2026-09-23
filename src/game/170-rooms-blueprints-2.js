function checkSecret() {
  if (!ROOMS[world.circuit.current] || !roomDef().secret) return;
  const r = roomRecord();
  if (!r.cleared || r.secretChecked) return;
  r.secretChecked = true;
  if (!r.secretUnlocked && conditionMet(world.circuit.current)) {
    r.secretUnlocked = true;
    world.state.caption = 'Secret found: ' + SECRETS[roomDef().secret].name + '. Use the purple door.';
    world.state.captionT = 5;
    floatText('SECRET FOUND', world.p.x, world.p.y - 48, '#d2a2ef', 1);
    audio.play('power');
  }
}
function portalList() {
  if (!world.circuit || !EXIT_PHASES.includes(world.state.phase)) return [];
  if (roomEditor.test) return [{ side: 0, to: 'finish', label: 'FINISH ROOM TEST', kind: 'route' }];
  const id = world.circuit.current,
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
    ? world.p.y <= BOUNDS.t + 4 && Math.abs(world.p.x - d.x) < 36
    : side === 1
      ? world.p.x >= BOUNDS.r - 4 && Math.abs(world.p.y - d.y) < 36
      : side === 2
        ? world.p.y >= BOUNDS.b - 4 && Math.abs(world.p.x - d.x) < 36
        : world.p.x <= BOUNDS.l + 4 && Math.abs(world.p.y - d.y) < 36;
}
function clampPlayerToRoom() {
  world.p.x = clamp(world.p.x, BOUNDS.l, BOUNDS.r);
  world.p.y = clamp(world.p.y, BOUNDS.t, BOUNDS.b);
}

function checkDoorsLocal(dt) {
  world.circuit.doorLock = Math.max(0, world.circuit.doorLock - dt);
  if (world.circuit.doorLock > 0 || world.p.deadT > 0 || world.state.lives <= 0) return;
  const port = portalList().find((q) => doorReached(q.side));
  if (port) transition(port.to, port.side);
}
function placeAtEntryLocal(side) {
  world.circuit.entry = side;
  world.circuit.doorLock = 1;
  const pos = adaptive.kind
    ? [
        { x: ARENA_W / 2, y: BOUNDS.t + 35 },
        { x: BOUNDS.r - 35, y: ARENA_H / 2 },
        { x: ARENA_W / 2, y: BOUNDS.b - 35 },
        { x: BOUNDS.l + 35, y: ARENA_H / 2 },
      ][side]
    : [
        { x: 480, y: 113 },
        { x: 851, y: 280 },
        { x: 480, y: 445 },
        { x: 109, y: 280 },
      ][side];
  world.p.x = pos.x;
  world.p.y = pos.y;
  if (world.p.vehicle) {
    world.p.vehicle.x = world.p.x;
    world.p.vehicle.y = world.p.y;
    world.p.vehicle.vx = 0;
    world.p.vehicle.vy = 0;
  }
  world.p.invuln = Math.max(world.p.invuln, 2.5);
}
