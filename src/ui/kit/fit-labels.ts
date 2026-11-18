// Labels that must fit their box in any language (AI Hub Languages v1, *Boxes sized for English*): a German or a
// test-language label can be half again as long as the English the box was drawn for. Each one keeps its designed
// size when it fits, and otherwise shrinks until its text fits the box's content area (never below 9 px), again
// whenever the screen changes size.
const MIN_PX = 9;

// The room the text has inside the element, and the room it takes.
function sizes(el: HTMLElement): {room: {w: number; h: number}; text: {w: number; h: number}} {
  const style = getComputedStyle(el), px = (v: string) => parseFloat(v) || 0;
  const room = {w: el.clientWidth - px(style.paddingLeft) - px(style.paddingRight),
    h: el.clientHeight - px(style.paddingTop) - px(style.paddingBottom)};
  const range = el.ownerDocument.createRange();
  range.selectNodeContents(el);
  const box = range.getBoundingClientRect();
  return {room, text: {w: box.width, h: box.height}};
}

export function fitLabel(el: HTMLElement): void {
  el.style.fontSize = '';
  for (let i = 0; i < 4; i++) {
    const {room, text} = sizes(el);
    if (room.w <= 0 || (text.w <= room.w + 0.5 && text.h <= room.h + 0.5)) return;
    const size = parseFloat(getComputedStyle(el).fontSize);
    const k = Math.min(room.w / text.w, text.h > room.h ? room.h / text.h : 1, 0.97);
    if (size <= MIN_PX) return;
    el.style.fontSize = `${Math.max(MIN_PX, Math.floor(size * k * 10) / 10)}px`;
  }
}

// Fit every element under root matching selector now and on every resize; returns the stop function.
export function fitLabels(root: HTMLElement, selector: string): () => void {
  const fit = () => { for (const el of root.querySelectorAll<HTMLElement>(selector)) fitLabel(el); };
  const win = root.ownerDocument.defaultView;
  if (!win || typeof win.ResizeObserver !== 'function') return () => undefined;
  const watch = new win.ResizeObserver(() => fit());
  watch.observe(root);
  return () => watch.disconnect();
}
