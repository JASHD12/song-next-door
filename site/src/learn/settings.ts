// The switch of "learning from likes and skips": docs/ML-PLAN.md, section 9. Apart from settings.ts, because our server reads it too, and that file only runs in a page.

/**
 * "on" or "off". Off: page, requests and files are the same as without all this. ONLY THE OWNER switches it on, and before that the table of
 * 0007_learning.sql must be there (docs/OWNER.md, section 11). Try it with VITE_LEARN=on npm run build, and for the server: npx wrangler dev --var LEARN:on
 */
export const LEARN: string = "off";
/** Songs behind the engine's best one whose order votes may change. The same number stands in engine/learn/__init__.py */
export const POOL = 6;
/** Who chose a card that takes part. draw: the lot, from the pool. today and new: the two engines, on the same page */
export const ARMS = ["draw", "today", "new"];
