// Browser init script: deterministic bot policies. Each is (step, B) => input for B.setInput().
// They read game state through the test hook, so the same state always produces the same input.
export function installBots() {
  const alive = (e) => e && !e.dead && !(e.hp <= 0) && Number.isFinite(e.x) && Number.isFinite(e.y);
  const holdFrom = (mx, my) => {
    const hold = [];
    if (mx > 0.3) hold.push('KeyD');
    if (mx < -0.3) hold.push('KeyA');
    if (my > 0.3) hold.push('KeyS');
    if (my < -0.3) hold.push('KeyW');
    return hold;
  };
  const nearest = (p, list) => {
    let best = null;
    let bestD = Infinity;
    for (const e of list) {
      if (!alive(e)) continue;
      const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  };

  window.__bots = {
    idle: () => ({}),
    // Fights: keeps a middle distance from the nearest enemy while circling, dodges close enemy shots,
    // stays off the walls, fires at the nearest target, and uses the perk action now and then.
    hunter(k, B) {
      const p = B.get('p');
      const st = B.get('state');
      const bounds = B.get('BOUNDS');
      const boss = B.get('boss');
      const target = nearest(p, B.get('enemies')) || (alive(boss) ? boss : null);
      let mx = 0;
      let my = 0;
      // Between fights: walk to the nearest sponsor gift, then to an open door (the secret door when the
      // scenario asks for it), so normal-flow scenarios travel through the circuit.
      const gift = st.phase === 'intermission' && !window.__botNoGifts ? nearest(p, B.get('sponsorGifts')) : null;
      const portals = gift ? [] : B.call('portalList');
      const portal = portals.find((d) => (window.__botPreferSecret ? d.kind === 'secret' : d.kind !== 'secret')) || portals[0];
      const goal = gift || (portal ? B.get('doors')[portal.side] : null);
      if (goal) {
        const dx = goal.x - p.x;
        const dy = goal.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        return { hold: holdFrom(dx / d, dy / d), ...(target ? { aimAt: { x: target.x, y: target.y }, fire: true } : {}) };
      }
      if (target) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const want = d > 230 ? 1 : d < 150 ? -1 : 0;
        const side = Math.floor(k / 120) % 2 ? 1 : -1;
        mx += (dx / d) * want - (dy / d) * side * 0.8;
        my += (dy / d) * want + (dx / d) * side * 0.8;
      } else {
        mx += Math.cos(k / 50);
        my += Math.sin(k / 70);
      }
      for (const b of B.get('enemyBullets')) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 100 * 100) {
          const d = Math.sqrt(d2) || 1;
          mx -= (dx / d) * 1.6;
          my -= (dy / d) * 1.6;
        }
      }
      if (p.x < bounds.l + 70) mx += 1.2;
      if (p.x > bounds.r - 70) mx -= 1.2;
      if (p.y < bounds.t + 70) my += 1.2;
      if (p.y > bounds.b - 70) my -= 1.2;
      const input = { hold: holdFrom(mx, my) };
      if (target) {
        input.aimAt = { x: target.x, y: target.y };
        input.fire = true;
      }
      if (k % 720 === 360) input.tap = ['Space'];
      return input;
    },
  };
}
