// The page's elements by id, and the game canvas. Imports nothing, so any module may use these while loading.
export const $ = (id) => document.getElementById(id),
  canvas = $('game'),
  ctx = canvas.getContext('2d', { alpha: false });
