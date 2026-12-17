# Final fix report
All 7 items done. Tests added first for 1-4 (streets.test.ts, resolveLocation.test.ts); RED observed for items 1-3 (isNearMention assertions failed), item 4 test confirmed non-vacuous (streetArea('duong thi xuan quy') is Hoi An|cam an). GREEN: npm test 218/218 pass, tsc clean.
- streets.ts: NEAR_BEFORE gains access/parallel/connects/leading/drive/ride/bike/away-from phrases, `within` only with a distance, leading (?<![a-z]) on NEAR_BEFORE and VIEW_BEFORE.
- resolveLocation.ts: street rung skips streets that would move a listing into Hoi An unless text corroborates Hoi An.
- sheets.ts: applyLadder helper (try/catch, console.error with slug, falls back to detectNeighborhood); row literal skips detectNeighborhood when ladder on.
- placement.ts: ̀-ͯ escape.
- Spec doc updated (rollout, Supabase write-back, 1sjatf, report script note).
