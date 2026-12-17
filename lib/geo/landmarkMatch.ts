import { isNearMention, NEAR_BEFORE, VIEW_BEFORE } from './streets';

/** The entry named EARLIEST in the text, skipping "near X" / "view of X" mentions. Shared by resolveLocation and
 *  placement (takes the list as an argument so neither has to import the other). */
export function earliestNamed<T extends { pattern: RegExp }>(hay: string, list: readonly T[], accept: (c: T) => boolean = () => true): T | null {
  let best: T | null = null, bestIdx = Infinity;
  for (const c of list) {
    const idx = hay.search(c.pattern);
    if (idx < 0 || idx >= bestIdx) continue;
    const before = hay.slice(Math.max(0, idx - 40), idx);
    if (NEAR_BEFORE.test(before) || VIEW_BEFORE.test(before) || isNearMention(hay, idx)) continue;
    if (accept(c)) { best = c; bestIdx = idx; }
  }
  return best;
}
