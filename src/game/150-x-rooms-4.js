function xSnapshotValid(msg) {
  if (!X_IDS.includes(msg.circuit?.current)) return true;
  const x = msg.world?.experiment;
  if (
    !x ||
    x.id !== msg.circuit.current ||
    !Number.isFinite(x.time) ||
    x.time < 0 ||
    !Number.isFinite(x.ready) ||
    !['intro', 'objective', 'boss', 'clear'].includes(x.stage) ||
    !x.stats
  )
    return false;
  for (const [key, max] of Object.entries({
    grid: 153,
    bombs: 24,
    blasts: 16,
    traps: 3,
    paint: 420,
    pads: 3,
    rocks: 24,
    salvage: 40,
    satellites: 3,
    cars: 6,
    bags: 9,
  }))
    if (!Array.isArray(x[key]) || x[key].length > max) return false;
  const nums = (q, keys) => q && keys.split(' ').every((k) => Number.isFinite(q[k]));
  if (
    !nums(
      x.stats,
      'chain caches captures trapMask swingBest paintBest murals delivered rockKills brakes bags bonds vaults',
    ) ||
    Object.values(x.stats).some((v) => v < 0)
  )
    return false;
  if (
    x.id === 'powder' &&
    (x.cols !== 17 ||
      x.rows !== 9 ||
      x.cell !== 48 ||
      x.left !== 72 ||
      x.top !== 64 ||
      !Number.isInteger(x.gridVersion) ||
      x.grid.length !== 153 ||
      x.grid.some((v) => !Number.isInteger(v) || v < 0 || v > 3))
  )
    return false;
  if (
    x.id === 'paint' &&
    (x.cols !== 28 ||
      x.rows !== 15 ||
      x.cell !== 32 ||
      x.left !== 32 ||
      x.top !== 40 ||
      x.paint.length !== 420 ||
      x.paint.some((v) => !Number.isInteger(v) || v < 0 || v > 2) ||
      !Array.isArray(x.stencils) ||
      x.stencils.length !== 5 ||
      x.stencils.some((q) => !nums(q, 'x y')) ||
      x.pads.length !== 3)
  )
    return false;
  if (
    (x.id === 'haunted' && x.traps.length !== 3) ||
    (x.id === 'train' && (x.cars.length !== 6 || x.bags.length !== 9))
  )
    return false;
  for (const [key, fields] of Object.entries({
    bombs: 'id cell x y fuse owner',
    traps: 'x y t used',
    pads: 'x y progress',
    rocks: 'id x y r hp vx vy level owner hitT',
    salvage: 'id x y vx vy',
    satellites: 'id x y r hp angle',
    cars: 'id x y w h dx',
  }))
    if (x[key].some((q) => !nums(q, fields))) return false;
  if (
    x.bombs.some((b) => !Number.isInteger(b.cell) || b.cell < 0 || b.cell >= 153) ||
    x.blasts.some(
      (b) =>
        !nums(b, 't owner') ||
        !Array.isArray(b.cells) ||
        b.cells.length > 153 ||
        b.cells.some((i) => !Number.isInteger(i) || i < 0 || i >= 153),
    )
  )
    return false;
  if (
    x.bags.some(
      (b) => !nums(b, 'id car offset') || !['bag', 'bond'].includes(b.kind) || !x.cars.some((c) => c.id === b.car),
    )
  )
    return false;
  return msg.players.every(
    (q) =>
      nums(q, 'xCD xVX xVY xTether xCargo xDashT') &&
      Number.isInteger(q.xCargo) &&
      q.xCargo >= 0 &&
      q.xCargo <= 3 &&
      Array.isArray(q.xSwingIds) &&
      q.xSwingIds.length <= 150 &&
      q.xSwingIds.every(Number.isInteger) &&
      (!q.xDashT || Number.isFinite(q.xDashAim)) &&
      (!q.xLeap ||
        (nums(q.xLeap, 'x y tx ty t car ox oy') &&
          q.xLeap.t >= 0 &&
          q.xLeap.t <= 1 &&
          x.cars.some((c) => c.id === q.xLeap.car))),
  );
}
const X_MENU_THEMES = [
  {
    id: 'powder',
    name: 'Powder Keg',
    title: 'POWDER KEG',
    kind: 'Bomb chains + breakable arenas',
    color: '#ecad75',
    intro:
      'Turn an industrial playground into one enormous chain reaction. Open three powder magazines, then demolish the Foreman.',
    rules: [
      [
        'LIGHT THE FUSE',
        'Place up to three bombs. Shoot a fuse to detonate early. Blasts travel in four directions, stop at solid pillars, and break the first brick they reach.',
      ],
      [
        'REBUILD THE ARENA',
        'Chain bombs and TNT barrels together. Open all three marked magazines to summon the Foreman. Keep an escape route clear.',
      ],
      [
        'BREAK THE FOREMAN',
        'Your bombs tear through his armor. His planted bombs can join your chains. Survive all three phases.',
      ],
    ],
    controls:
      'T, gamepad Y, or BOMB places a bomb. The fuse lasts 2.2 seconds. Bomb blasts can hurt you and teammates. Starting perks are disabled in themed rooms; earned sponsor stats stay active.',
  },
  {
    id: 'haunted',
    name: 'Haunted Hotel',
    title: 'HAUNTED HOTEL',
    kind: 'Spirit capture + living weapons',
    color: '#b1d9bd',
    intro:
      'Check into the Aster Hotel. Weaken its residents, drag them into traps, and send the Night Porter to his final checkout.',
    rules: [
      [
        'WEAKEN A SPIRIT',
        'Your guns make ghosts vulnerable. When TETHER appears, use the room action to grab a nearby spirit.',
      ],
      [
        'SWING AND CAPTURE',
        'Aim to swing the spirit through other enemies. Lead it onto a glowing floor trap and hold it there. Use the action again to release it.',
      ],
      [
        'FINAL CHECKOUT',
        'Capture nine spirits to wake the Night Porter. Break all three phases, weaken him, then drag him into a trap.',
      ],
    ],
    controls:
      'T, gamepad Y, or TETHER grabs a weakened spirit within 200 units. Move and aim to guide it. Traps recharge after a capture. Starting perks are disabled in themed rooms; earned sponsor stats stay active.',
  },
  {
    id: 'paint',
    name: 'Paint the Town',
    title: 'PAINT THE TOWN',
    kind: 'Cel-shaded ink battles + territory',
    color: '#f184b1',
    intro:
      'Make a mess with Splattershot, Splat Dualies, Slosher, Splat Charger, Splat Roller, Inkbrush and Splat Brella. Claim the presses and stop the Colour Director.',
    rules: [
      [
        'SHOOT TO PAINT',
        'Splatoon ink weapons paint the floor teal. You move 35% faster on your ink. The pink team paints back with ink weapons of its own.',
      ],
      [
        'CLAIM THE PRESSES',
        'Paint beneath each of the three circular presses and stand there for four seconds to claim it. Use Squid Roll from your ink to cross danger. A Splat Roller lays a wide lane; the charger inks a long line.',
      ],
      [
        'COLOUR THE DIRECTOR',
        'Claim all three presses to summon the Director. Paint beneath it to expose its armor, then defeat its three phases.',
      ],
    ],
    controls:
      'T, gamepad Y, or SQUID ROLL launches from your teal ink toward your aim. Recharges in 3.5 seconds. Hold fire to charge the Splat Charger; release to shoot. Ink weapons replace your usual guns here; your usual loadout returns in ordinary rooms unless you die. Starting perks are disabled in themed rooms; earned sponsor stats stay active.',
  },
  {
    id: 'drift',
    name: 'Star Drift',
    title: 'STAR DRIFT',
    kind: 'Zero-gravity salvage + weapon recoil',
    color: '#91bedc',
    intro:
      'You are the smallest thing in a graveyard of spacecraft. Coast, brake, and turn drifting wreckage into cover or a weapon.',
    rules: [
      [
        'THRUST AND COAST',
        'Movement adds thrust. You keep drifting after releasing the controls. Firing nudges you backwards. Bounce off wreckage and the arena field.',
      ],
      [
        'BRING IT HOME',
        'Shoot wreckage to break out salvage. Carry up to three pieces and deliver them to the central receiver. Brake to stop and pull nearby salvage toward you.',
      ],
      [
        'FACE THE COLLECTOR',
        'Deliver twelve pieces to wake the Collector. Shoot its three orbiting shields, then break the core through three phases. Beware its final gravity pull.',
      ],
    ],
    controls:
      'T, gamepad Y, or BRAKE stops your momentum and pulls nearby salvage. It recharges in 3.5 seconds. Aim and fire normally. Starting perks are disabled in themed rooms; earned sponsor stats stay active.',
  },
  {
    id: 'train',
    name: 'High Noon',
    title: 'HIGH NOON',
    kind: 'Moving train roofs + daring vaults',
    color: '#deb679',
    intro:
      'The million-dollar mail run is under attack. Fight across moving roofs, steal the mail back, and crack the Golden Engine.',
    rules: [
      [
        'RIDE THE ROOFS',
        'Blue mail carriages move alongside your train. Cover, enemies, and loot move with them. Wooden walkways join your three main cars.',
      ],
      [
        'MAKE THE JUMP',
        'Aim at another carriage and vault onto its roof. Recover all three mail bags. Gold bonds reward a more thorough search. Walking off a roof costs a hit.',
      ],
      [
        'CRACK THE ENGINE',
        'Recover the mail to summon the Golden Engine. Dodge its volley, then shoot the boiler while it glows. Break all three phases.',
      ],
    ],
    controls:
      'T, gamepad Y, or VAULT jumps toward another roof in your aim direction. It recharges in 1.1 seconds. Keep moving and shooting during the heist. Starting perks are disabled in themed rooms; earned sponsor stats stay active.',
  },
].map((t) => ({
  ...t,
  button: t.id + 'Try',
  overlay: t.id + 'Guide',
  heading: t.id + 'Heading',
  close: t.id + 'GuideClose',
  start: t.id + 'GuideStart',
  icon: t.id,
}));

const X_SECRET_RULES = {
  powder: {
    maxHits: 0,
    seconds: 180,
    clue: 'Clear in 180s, chain 8 bombs in one blast, and open all 3 magazines. No hits, lives lost or wipes.',
    met: (r) => r.xSummary?.bossDead && r.xSummary.chain >= 8 && r.xSummary.caches === 3,
    progress: (r) => 'CHAIN ' + (xData()?.id === 'powder' ? xData().stats.chain : r.xSummary?.chain || 0) + '/8',
  },
  haunted: {
    maxHits: 0,
    seconds: 210,
    clue: 'Clear in 210s, use all 3 traps, and swing one tethered spirit through 4 enemies. No hits, lives lost or wipes.',
    met: (r) =>
      r.xSummary?.bossDead && r.xSummary.captures >= 10 && r.xSummary.trapMask === 7 && r.xSummary.swingBest >= 4,
    progress: (r) =>
      'SWING ' + (xData()?.id === 'haunted' ? xData().stats.swingBest : r.xSummary?.swingBest || 0) + '/4',
  },
  paint: {
    maxHits: 0,
    seconds: 180,
    clue: 'Clear in 180s with 90% of the floor painted and all 5 murals revealed. No hits, lives lost or wipes.',
    met: (r) => r.xSummary?.bossDead && r.xSummary.paintBest >= 0.9 && r.xSummary.murals === 5,
    progress: (r) =>
      'PAINT ' + Math.round((xData()?.id === 'paint' ? xPaintShare() : r.xSummary?.paintBest || 0) * 100) + '/90%',
  },
  drift: {
    maxHits: 0,
    seconds: 180,
    clue: 'Clear in 180s, deliver 20 salvage, defeat 4 enemies with wreckage, and brake at most 3 times. No hits, lives lost or wipes.',
    met: (r) =>
      r.xSummary?.bossDead && r.xSummary.delivered >= 20 && r.xSummary.rockKills >= 4 && r.xSummary.brakes <= 3,
    progress: (r) =>
      'SALVAGE ' + (xData()?.id === 'drift' ? xData().stats.delivered : r.xSummary?.delivered || 0) + '/20',
  },
  train: {
    maxHits: 0,
    seconds: 150,
    clue: 'Clear in 150s, recover all 3 mail bags and 6 bonds, and land 6 vaults on moving mail cars. No hits, lives lost or wipes.',
    met: (r) => r.xSummary?.bossDead && r.xSummary.bags === 3 && r.xSummary.bonds === 6 && r.xSummary.vaults >= 6,
    progress: (r) => 'BONDS ' + (xData()?.id === 'train' ? xData().stats.bonds : r.xSummary?.bonds || 0) + '/6',
  },
};
