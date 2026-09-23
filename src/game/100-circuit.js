// Branching broadcast circuit. Travel requires a physical door crossing.
const ENCOUNTERS = {
  geometry: { seconds: 75, target: [14, 36], cap: 88, burst: 4, interval: 0.91 },
  money: { seconds: 45, target: [16, 30], cap: 58, burst: 4, interval: 0.8 },
  motor: { seconds: 60, target: [22, 38], cap: 68, burst: 4, interval: 0.82 },
  dead: { seconds: 60, target: [32, 52], cap: 92, burst: 6, interval: 0.76 },
  rotor: { seconds: 75, target: [24, 42], cap: 74, burst: 4, interval: 0.84 },
  cross: { seconds: 75, target: [24, 42], cap: 74, burst: 4, interval: 0.85 },
  furnace: { seconds: 80, target: [32, 54], cap: 94, burst: 6, interval: 0.78 },
  last: { seconds: 90, target: [34, 58], cap: 100, burst: 6, interval: 0.76 },
  fanclub: { seconds: 45, target: [16, 28], cap: 54, burst: 4, interval: 0.85 },
  garage: { seconds: 50, target: [18, 32], cap: 60, burst: 4, interval: 0.85 },
  coldstore: { seconds: 50, target: [24, 42], cap: 78, burst: 5, interval: 0.84 },
  hangar: { seconds: 60, target: [20, 36], cap: 64, burst: 4, interval: 0.86 },
  offcamera: { seconds: 60, target: [18, 34], cap: 60, burst: 4, interval: 0.9 },
  coldfeed: { seconds: 65, target: [26, 44], cap: 80, burst: 5, interval: 0.78 },
  sponsors: { seconds: 75, target: [28, 48], cap: 86, burst: 5, interval: 0.78 },
};
function startEncounter(id) {
  const profile = devProfile(id),
    plan = roomSpawnPlan(id);
  world.state.encounter = {
    id,
    elapsed: 0,
    duration: profile.seconds,
    pending: [],
    warningT: 0,
    closed: false,
    surge: false,
    target: profile.target[0],
  };
  if (plan?.mode === 'layout') {
    world.state.encounter.duration = 0;
    world.state.encounter.closed = true;
  }
  if (plan?.mode === 'schedule') {
    world.state.encounter.next = plan.waves.map((w) => w.at);
    world.state.encounter.queue = [];
  }
  world.state.spawnT = plan?.startDelay ?? 0.12;
}
function incomingSeconds() {
  const wave = world.state.encounter;
  return wave ? Math.max(0, Math.ceil(wave.duration - wave.elapsed)) : 0;
}
function hostileCount() {
  return world.enemies.reduce((n, e) => n + (!e.dead && !e.claimable ? 1 : 0), 0);
}
function encounterDoor(index) {
  const pattern = roomDef().pattern || [0, 1, 2, 3],
    plan = roomSpawnPlan();
  let side =
    pattern[
      plan?.doorMode === 'random'
        ? irnd(0, pattern.length - 1)
        : Math.floor(index / (plan?.doorBatch || 1)) % pattern.length
    ];
  // Keep the room's door pattern. Use another allowed door when any living player camps this one.
  const players = coopLiving();
  if (plan?.avoidPlayer !== false && pattern.length > 1 && players.some((q) => dist(q, doors[side]) < 92)) {
    const other = pattern.filter((s) => players.every((q) => dist(q, doors[s]) >= 150));
    if (other.length) side = other[index % other.length];
  }
  return side;
}
function updateEncounter(dt) {
  const wave = world.state.encounter;
  if (!wave || wave.closed) return;
  if (dv('spawn.stop')) return;
  const profile = devProfile(wave.id),
    plan = roomSpawnPlan(wave.id);
  if (!dv('spawn.freezeClock')) wave.elapsed = Math.min(wave.duration, wave.elapsed + dt);
  if (plan?.mode === 'schedule') {
    roomScheduleStep(wave, plan);
    return;
  }
  // Do not carry a delayed spawn past the deadline. Surviving enemies still must be killed.
  if (wave.elapsed >= wave.duration - 1e-7) {
    wave.elapsed = wave.duration;
    wave.closed = true;
    wave.pending = [];
    world.state.caption = 'No more arrivals. Clear the remaining enemies, then use a door.';
    world.state.captionT = 4;
    floatText('LAST ENEMIES', 480, 210, C.gold, 1);
    return;
  }
  const progress = wave.elapsed / wave.duration;
  wave.surge = dv('spawn.surge', plan?.surge ?? true) && (wave.elapsed % 12 >= 8 || wave.duration - wave.elapsed <= 10);
  wave.target =
    Math.round(profile.target[0] + (profile.target[1] - profile.target[0]) * progress) + (wave.surge ? 6 : 0);
  let live = hostileCount();
  if (wave.pending.length) {
    wave.warningT -= dt;
    if (wave.warningT > 0) return;
    const batch = wave.pending;
    wave.pending = [];
    for (const item of batch) {
      if (live >= profile.cap) break;
      spawnEnemy(chooseRoomEnemy(wave.id, world.state.spawned - (wave.initialCount || 0)), item.side);
      world.state.spawned++;
      live++;
    }
    return;
  }
  world.state.spawnT -= dt;
  // Refill a depleted room promptly. Never exceed the room's active-enemy cap.
  if (plan?.adaptivePace !== false && live < wave.target * 0.55)
    world.state.spawnT = Math.min(world.state.spawnT, 0.14 / dv('spawn.rate'));
  if (world.state.spawnT > 0) return;
  if (live >= profile.cap) {
    world.state.spawnT = 0.2;
    return;
  }
  const amount = Math.min(
    profile.cap - live,
    profile.burst + (wave.surge ? 2 : 0) + (plan?.adaptivePace !== false && live < wave.target * 0.55 ? 2 : 0),
  );
  for (let i = 0; i < amount; i++) {
    const side = encounterDoor(world.state.spawned - (wave.initialCount || 0) + i);
    wave.pending.push({ side });
    // Door warning comes before every group, not after the enemies appear.
    doors[side].warn = Math.max(doors[side].warn, dv('spawn.warning', plan?.warning ?? 0.5) + 0.1);
    doors[side].timer = Math.max(doors[side].timer, dv('spawn.warning', plan?.warning ?? 0.5) + 0.4);
  }
  wave.warningT = dv('spawn.warning', plan?.warning ?? 0.5);
  const pace = plan?.adaptivePace === false ? 1 : live < wave.target ? 0.6 : live > wave.target * 1.3 ? 1.3 : 1;
  world.state.spawnT = profile.interval * pace;
}
