// Whether the page's words fit where they are drawn: shared by the browser tests that look at screens in the test
// languages and at window sizes from phones to wide screens.
import type {Page} from '@playwright/test';

// The page's text that is shown, with where it is drawn, and every way it fails to fit: past the edge of an ancestor
// that clips (overflow hidden or clip), cut short with an ellipsis, outside the window, past the edge of the box it
// sits in (the nearest block with a background or border: a card, a button, a plate) even where nothing clips it,
// partly under another box, or over other text by more than a sliver. Text in a scrolling box counts only where the
// box shows it (the player scrolls to the rest); text under another full-screen layer (a dialog over the HUD) is not
// shown, but text under a box in its own layer (two HUD parts) is a collision; screen-reader text (.sr-only) is
// hidden on purpose. What lies on
// top is found by asking the page what is at points along each piece of text, down to the first thing that paints
// there (a background, an image, a canvas), so for the check every element answers (the HUD lets clicks through).
export async function textMisfits(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Box = {l: number; t: number; r: number; b: number};
    const out: string[] = [], shown: {el: Element; s: string; rects: Box[]}[] = [];
    const short = (s: string) => s.replace(/\s+/g, ' ').slice(0, 50);
    const cut = (r: Box, c: Box): Box => ({l: Math.max(r.l, c.l), t: Math.max(r.t, c.t), r: Math.min(r.r, c.r),
      b: Math.min(r.b, c.b)});
    const union = (rs: Box[]): Box => rs.reduce((u, r) => ({l: Math.min(u.l, r.l), t: Math.min(u.t, r.t),
      r: Math.max(u.r, r.r), b: Math.max(u.b, r.b)}));
    const hidden = (el: Element): boolean => {
      if (!el.checkVisibility({visibilityProperty: true})) return true;   // display none, or a folded <details>
      let alpha = 1;
      for (let a: Element | null = el; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display === 'none' || cs.visibility === 'hidden') return true;
        alpha *= Number(cs.opacity);
      }
      return alpha < 0.05;
    };
    const label = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}`;
    const layer = (e: Element | null): Element | null => {     // the nearest positioned full-screen ancestor
      for (let a = e; a; a = a.parentElement) {
        const r = a.getBoundingClientRect();
        if (getComputedStyle(a).position !== 'static' && r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9) {
          return a;
        }
      }
      return null;
    };
    // The box text visibly sits in: the nearest block (not inline) from the text up with a background or a border.
    const boxOf = (e: Element): Element | null => {
      for (let a: Element | null = e; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display.startsWith('inline') && cs.display !== 'inline-block' || cs.display === 'contents') continue;
        const filled = cs.backgroundImage !== 'none' || !/^(transparent|rgba\(.*,\s*0\))$/.test(cs.backgroundColor);
        const edged = ['Top', 'Right', 'Bottom', 'Left'].some(side =>
          parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 &&
          !/^(transparent|rgba\(.*,\s*0\))$/.test(cs.getPropertyValue(`border-${side.toLowerCase()}-color`)));
        if (filled || edged) return a;
      }
      return null;
    };
    const paints = (e: Element): boolean => {
      if (e instanceof SVGElement || /^(CANVAS|IMG|VIDEO)$/.test(e.tagName)) return true;
      const cs = getComputedStyle(e);
      return cs.backgroundImage !== 'none' || !/^(transparent|rgba\(.*,\s*0\))$/.test(cs.backgroundColor);
    };
    const answer = document.createElement('style');
    answer.textContent = '* { pointer-events: auto !important; }';
    document.head.append(answer);
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement, s = (n.textContent ?? '').trim();
      if (!s || !el || el.closest('script,style,[hidden],[aria-hidden="true"],.sr-only') || hidden(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      let rects: Box[] = [...range.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5)
        .map(r => ({l: r.left, t: r.top, r: r.right, b: r.bottom}));
      let why = '';
      for (let a: Element | null = el; a && a !== document.documentElement && rects.length; a = a.parentElement) {
        const cs = getComputedStyle(a), ar = a.getBoundingClientRect();
        const clip = {l: ar.left + a.clientLeft, t: ar.top + a.clientTop, r: ar.left + a.clientLeft + a.clientWidth,
          b: ar.top + a.clientTop + a.clientHeight};
        const all = union(rects), name = label(a);
        for (const [axis, mode, lo, hi] of [['x', cs.overflowX, 'l', 'r'], ['y', cs.overflowY, 't', 'b']] as const) {
          if (mode === 'visible') continue;
          const past = all[lo] < clip[lo] - 1 || all[hi] > clip[hi] + 1;
          const ellipsis = a === el && axis === 'x' && cs.textOverflow === 'ellipsis';   // reported below
          if (mode !== 'auto' && mode !== 'scroll' && past && !ellipsis) why ||= `clipped by ${name} (${axis})`;
          // What is past the edge is not shown (scrolled away, or cut): only the rest is looked at from here on, and a
          // sliver at a scrolling edge is scrolled away.
          rects = rects.map(r => cut(r, {...{l: -1e9, t: -1e9, r: 1e9, b: 1e9}, [lo]: clip[lo], [hi]: clip[hi]}))
            .filter(r => r.r - r.l > 6 && r.b - r.t > 6);
        }
      }
      if (!rects.length) {            // scrolled out of its box, or wholly cut
        if (why) out.push(`${why}: "${short(s)}"`);
        continue;
      }
      const spots = (r: Box) => {      // every 10 px along the line, at three heights
        const n = Math.max(3, Math.ceil((r.r - r.l) / 10));
        return [0.3, 0.5, 0.7].flatMap(fy => Array.from({length: n}, (_, i) =>
          [r.l + (r.r - r.l) * (i + 0.5) / n, r.t + (r.b - r.t) * fy] as const));
      };
      const home = layer(el), under = rects.flatMap(spots).map(([x, y]) => {
        for (const hit of document.elementsFromPoint(x, y)) {
          if (hit === el || el.contains(hit) || hit.contains(el)) return '';
          if (paints(hit)) return layer(hit) !== home ? 'layer' : label(hit);
        }
        return 'the window edge';
      });
      const box = under.find(u => u && u !== 'layer');
      if (!box && under.every(Boolean)) continue;   // under another full-screen layer
      if (box) why = `under ${box}`;
      const all = union(rects);
      if (getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) {
        why ||= 'ends in an ellipsis';
      }
      if (all.l < -1 || all.t < -1 || all.r > innerWidth + 1 || all.b > innerHeight + 1) why ||= 'outside the window';
      const holder = boxOf(el), hr = holder?.getBoundingClientRect();
      const past = hr && (all.l < hr.left - 1 || all.r > hr.right + 1 || all.t < hr.top - 1 || all.b > hr.bottom + 1);
      if (holder && past) {
        const kind = holder.className ? `.${String(holder.className).split(' ')[0]}` : '';
        why ||= `past the edge of ${label(holder)}${kind}`;
      }
      if (why) out.push(`${why}: "${short(s)}"`);
      shown.push({el, s, rects});
    }
    answer.remove();
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        const a = shown[i] as (typeof shown)[number], b = shown[j] as (typeof shown)[number];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const over = a.rects.some(p => b.rects.some(q => {
          const w = Math.min(p.r, q.r) - Math.max(p.l, q.l), h = Math.min(p.b, q.b) - Math.max(p.t, q.t);
          const small = Math.min((p.r - p.l) * (p.b - p.t), (q.r - q.l) * (q.b - q.t));
          return w > 1 && h > 1 && w * h > 0.15 * small;
        }));
        if (over) out.push(`overlaps: "${short(a.s)}" and "${short(b.s)}"`);
      }
    }
    return out;
  });
}
