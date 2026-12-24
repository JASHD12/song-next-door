# Second group of parts (24 December 2026, 11:10 UTC)

Binding: /home/user/wt/RULES.md; for the website also /home/user/wt/WEB.md; for the app HANDOVER-APP.md section 2 and app/src/contracts.ts. The first group (about 36 agents) is still building. Your part stands on theirs: read their files on the common branch (`git show web-build:site/src/…`, `git merge` often), write against the signatures in WEB.md and contracts.ts, and use stand-ins until the real file is there. You may put one or two lines into another agent's page to show your component; everything else stays in files of your own.

**Website** (branch `web-build`; page.ts, app.tsx, address.ts belong to `wglue`)
| Agent | Port | Tests | Files |
|---|---|---|---|
| wrelated | 9010 | 49 | related.ts, related.tsx: "Singers next door" |
| wtaste | 9020 | 50 | taste.tsx, taste.ts: /?my=taste |
| wresume | 9030 | 51 | going-on.ts, going-on.tsx |
| wimport | 9040 | 52 | bring.ts, bring.tsx: /?my=bring |
| wspeed | 9050 | 53 | own-pages.tsx, sizes |

**App** (branch `app-build`). The logic comes from the website's plain files through app/src/shared.ts, never copied. When `web-build` has a file that you need, merge `web-build` into your branch (clashes in site/ and docs: take web-build's version).
| Agent | Files | Shown by |
|---|---|---|
| amixes | app/src/taste.ts (first, others need it): `mineOf(store): Mine` from likes, history and playlists; src/mixes/{shelf,page}.tsx | Home, route /mix |
| adecades | src/find/{decades,chart}.tsx, the lists `best` and `chart` of page List | Home, Search before typing |
| asharelist | src/share-list.ts, src/pages/shared.tsx, route /shared | Playlist, links |
| anumbers | src/pages/numbers.tsx, route /numbers | Library |
| asuggest | src/find/{suggest,related}.tsx | Playlist, artist and film lists |
| weblook | nothing in the repo except app/tools/look/ | |
