import { ctx } from '../core/dom.js';
// Big Money Big Prizes TV. Circuit v5: online co-op for four players. All art, audio, and game logic are local.
// Pixel art: never smooth the game canvas.
export function canvasSetup() {
  ctx.imageSmoothingEnabled = false;
}
