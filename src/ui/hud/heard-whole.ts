// What screen readers hear for a line from the simulation. A line with a second row (the same id plus .sub, as TILT's
// display notices have: a headline, then the row under it) is heard whole.
import {hasLine, lineText, t} from '../../lang/lang-api.ts';

export function heardWhole(ref: Parameters<typeof lineText>[0]): string {
  const sub = `${ref.id}.sub`;
  return hasLine(sub) ? t('hud.spoken_two', {first: lineText(ref), second: lineText({id: sub, values: ref.values})})
    : lineText(ref);
}
