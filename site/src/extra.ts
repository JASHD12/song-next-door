// What a song's page and the search box can do beyond the first view: the words behind a reason, "sad songs" and the like, and the next songs of a
// radio. page.bring() loads it, before anybody needs it: with a song on screen, and when somebody goes into the search box. It is not in
// parts.tsx, because whoever only looks at the start page needs none of it.
export { explained } from "./explain.ts";
export { kindOf } from "./kind.ts";
export { nextSongs, weighed } from "./radio-next.ts";
