// The frame's draw: camera, arena, actors, shots, pickups, effects and the room's view, then shake and flash.
// OWNER: wave-1 agent "render". This is the walking skeleton: shapes only, no art yet.
import type {FxEvent, SimEvent, World} from '../sim/sim-api.ts';
import {Camera} from './camera/camera.ts';
import type {DrawInfo, RenderOptions, Renderer, RoomViewRegistry} from './render-api.ts';
import {context2d, INK, pxText, type Ctx} from './sprites/pixel-kit.ts';

interface Particle { x: number; y: number; vx: number; vy: number; t: number; max: number; color: string }
interface Floater { x: number; y: number; text: string; color: string; size: number; t: number }

export function createRenderer(canvas: HTMLCanvasElement, views: RoomViewRegistry): Renderer {
  const g = context2d(canvas), camera = new Camera();
  const particles: Particle[] = [], floaters: Floater[] = [];
  let shake = 0, flash = 0, t = 0;

  const info = (dt: number, opts: RenderOptions, localPid: number): DrawInfo => ({
    t, dt, effects: opts.effects, glow: opts.glow, localPid, view: camera.view, camera,
    upright: (ctx, x, y, paint) => camera.upright(ctx, x, y, paint),
    spark: (x, y, color, count, speed) => addSparks(particles, x, y, color, count, speed),
    float: (x, y, text, color, size) => { floaters.push({x, y, text, color, size, t: 1.05}); },
  });

  return {
    camera,
    resize(w, h, dpr, safe) {
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      g.imageSmoothingEnabled = false;
      camera.resize(w, h, dpr, safe);
    },
    draw(world, localPid, dt, now, opts) {
      t += dt;
      const me = world?.players[localPid];
      camera.update(now, me ? {x: me.x, y: me.y} : null, !world || world.config.kind === 'demo' || !opts.effects);
      const d = info(dt, opts, localPid);
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050a10'; g.fillRect(0, 0, canvas.width, canvas.height);
      if (!world) return;
      camera.applyTransform(g);
      if (opts.effects && shake > 0) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      const view = views.get(world.circuit.current);
      if (!view?.floor?.(g, world, d)) drawArena(g);
      view?.below?.(g, world, d);
      drawActors(g, world, d, view);
      view?.above?.(g, world, d);
      stepEffects(g, particles, floaters, dt);
      g.setTransform(camera.view.dpr, 0, 0, camera.view.dpr, 0, 0);
      view?.overlay?.(g, world, d);
      if (opts.effects && flash > 0) drawFlash(g, flash);
      shake = Math.max(0, shake - dt * 30); flash = Math.max(0, flash - dt);
    },
    onEvents(events: readonly SimEvent[], world: World | null) {
      for (const e of events) {
        if (e.k !== 'fx') continue;
        handleFx(e, world);
      }
    },
    clearEffects() { particles.length = 0; floaters.length = 0; shake = 0; flash = 0; },
  };

  function handleFx(e: FxEvent, world: World | null): void {
    switch (e.fx) {
      case 'spark': addSparks(particles, e.x, e.y, e.color, e.count, e.speed); break;
      case 'explode': addSparks(particles, e.x, e.y, e.color, Math.ceil(e.r * 0.45), e.r * 3); break;
      case 'float': floaters.push({x: e.x, y: e.y, text: e.text, color: e.color, size: e.size, t: 1.05}); break;
      case 'shake': shake = Math.max(shake, e.amount); break;
      case 'flash': flash = Math.max(flash, e.amount); break;
      case 'room': if (world) views.get(world.circuit.current)?.fx?.(e as FxEvent & {fx: 'room'}, info(0, {
        effects: true, glow: true, damageNumbers: false, touchSticks: {move: null, aim: null, radius: 40}}, 0)); break;
      default: break;
    }
  }
}

function drawFlash(g: Ctx, amount: number): void {
  g.fillStyle = `rgba(255,255,255,${Math.min(0.6, amount)})`;
  g.fillRect(0, 0, 4000, 4000);
}

function addSparks(list: Particle[], x: number, y: number, color: string, count: number, speed: number): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
    list.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.3, max: 0.3, color});
  }
  if (list.length > 650) list.splice(0, list.length - 650);
}

function drawArena(g: Ctx): void {
  g.fillStyle = '#182832';
  g.fillRect(28, 22, 904, 516);
  g.fillStyle = '#2c3e43';
  g.fillRect(56, 62, 848, 431);
}

function drawActors(g: Ctx, w: World, d: DrawInfo, view: ReturnType<RoomViewRegistry['get']>): void {
  for (const it of w.pickups) { g.fillStyle = INK.gold; g.fillRect(it.x - 8, it.y - 8, 16, 16); }
  for (const e of w.enemies) {
    if (view?.enemy?.(g, e, w, d)) continue;
    g.fillStyle = e.hit > 0 ? '#ffffff' : '#a4b68b';
    g.beginPath(); g.arc(e.x, e.y, e.r, 0, Math.PI * 2); g.fill();
  }
  for (const p of w.players) {
    if (!p.connected || p.lives <= 0 || p.deadT > 0) continue;
    if (view?.player?.(g, p, w, d)) continue;
    g.fillStyle = INK.cyan;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = INK.white; g.beginPath(); g.moveTo(p.x, p.y);
    g.lineTo(p.x + Math.cos(p.aim) * 18, p.y + Math.sin(p.aim) * 18); g.stroke();
  }
  g.fillStyle = INK.cyan;
  for (const b of w.bullets) g.fillRect(b.x - 2, b.y - 2, 4, 4);
  g.fillStyle = INK.pink;
  for (const s of w.shots) g.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
}

function stepEffects(g: Ctx, particles: Particle[], floaters: Floater[], dt: number): void {
  for (const p of particles) {
    p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    g.globalAlpha = Math.max(0, p.t / p.max);
    g.fillStyle = p.color;
    g.fillRect(p.x - 1, p.y - 1, 3, 3);
  }
  g.globalAlpha = 1;
  for (let i = particles.length - 1; i >= 0; i--) if ((particles[i] as Particle).t <= 0) particles.splice(i, 1);
  for (const f of floaters) { f.t -= dt; f.y -= 28 * dt; pxText(g, f.text, f.x, f.y, f.size, f.color, 'center'); }
  for (let i = floaters.length - 1; i >= 0; i--) if ((floaters[i] as Floater).t <= 0) floaters.splice(i, 1);
}
