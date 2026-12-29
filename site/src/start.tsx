// The start view: the languages, six songs one tap away, and shelves of songs with covers, decades, singers and films. What the build draws of it
// depends on page.view alone. The rest comes into room that is kept for it.
import { useLayoutEffect, useMemo } from "preact/hooks";
import { bestList, chartList, filmList, languageList, myPage, singerList } from "./address.ts";
import { CoverTile } from "./apple-parts.tsx";
import { Art, dividable, langOf, letterOf, SongArt } from "./art.tsx";
import { placed } from "./folder.ts";
import { GoingOn, Room } from "./going-on.tsx";
import { CHART, type Times } from "./lists.ts";
import { rowsOf } from "./mine.ts";
import type { Front, Gone, Page, Shown, View } from "./page.ts";
import { Shelf } from "./shelf.tsx";
import { sign } from "./sign.ts";
import { ROOM, Row } from "./song.tsx";
import { BRING, Mark, Thing, WAYS } from "./thing.tsx";
import { shortFacts } from "./words.ts";

/** The names of the languages in their own letters, by the codes of songs.json */
export const OWN: Record<string, string> = {
  hi: "हिन्दी", ta: "தமிழ்", pa: "ਪੰਜਾਬੀ", te: "తెలుగు", ml: "മലയാളം", ur: "اردو", bn: "বাংলা", hr: "हरियाणवी", kn: "ಕನ್ನಡ", mr: "मराठी", gu: "ગુજરાતી", or: "ଓଡ଼ିଆ", as: "অসমীয়া", bh: "भोजपुरी", ra: "राजस्थानी",
};
/** Their codes on the web, where they differ from ours */
export const WEB: Record<string, string> = { hr: "bgc", bh: "bho", ra: "raj" };

/** A link led here to something that we do not have */
const SORRY: Record<Exclude<Gone, "">, string> = {
  song: "We don't have this song any more.",
  list: "We don't have songs for this.",
  chart: "We have no songs from Apple's India chart right now.",
  player: "We can only look for this song when the player is closed.",
};

/** Also for the visitor's own pages that are still empty: then only the songs to begin with, the languages and the decades. */
export function Start({ page, view }: { page: Page; view: Extract<View, { at: "start" }> }) {
  const home = page.view.at === "start";
  const { front } = view;
  const { lib, own } = page;
  // Whoever has songs here knows what the site is for. theme.js says so before the first drawing, and this when they come back within a visit.
  useLayoutEffect(() => {
    if (home && lib && own) document.documentElement.classList.toggle("returning", own.mine.likes.length + own.mine.lately.length > 0);
  }, []);
  return (
    <>
      {view.gone && <p class="notice" role="alert">{SORRY[view.gone]}</p>}
      {/* Its room is there from the first moment, for those who stopped somewhere: see theme.js */}
      {home && (lib && own ? <GoingOn page={page} lib={lib} own={own} /> : page.songs !== "failed" && <Room />)}
      <section aria-labelledby="languages">
        <h2 id="languages" class={home ? "unseen" : undefined}>Choose a language</h2>
        <ul class="languages">
          {view.languages.map(([code, name]) => (
            <li key={code}><a {...page.link(languageList(name))}><Language code={code} name={name} /></a></li>
          ))}
        </ul>
      </section>
      <Quick page={page} songs={view.songs} home={home} />
      {home && front && <Covers page={page} id="starters" title="Songs to start with" songs={front.starters} />}
      {home && front && <Why page={page} how={front.how} />}
      {home && front && (
        <Shelf id="ways" title="More ways to find a song" kind="paths">
          {[...WAYS, BRING, ALONG].map(([what, name, says, sign, colour]) => <li key={what}><Thing page={page} what={what} name={name} says={says} picture={<Mark sign={sign} colour={colour} />} /></li>)}
        </Shelf>
      )}
      {home && front && <Lately page={page} popular={front.popular} />}
      {view.times.length > 0 && (
        <section aria-labelledby="times">
          <h2 id="times">Best of each decade</h2>
          <ul class="times">{view.times.map((times) => <li key={times.code}><Street page={page} {...times} /></li>)}</ul>
        </section>
      )}
      {home && front && (
        <>
          <Shelf id="singers" title="Singers" kind="faces" says={<a {...page.link(myPage("taste"))}>Or start with singers you like</a>}>
            {front.singers.map(({ name, colour }) => (
              <li key={name}><a {...page.link(singerList(name))}><Art colour={colour} form="round">{letterOf(name)}</Art><span class="name">{dividable(name)}</span></a></li>
            ))}
          </Shelf>
          <Shelf id="world" title="International" kind="tiles" to={page.link(languageList("International"))}>
            {front.world.map((song) => <li key={song.id}><a {...page.link(song.page)}><SongArt song={song} /><span class="name">{song.facts.title}</span> <span class="facts">{song.facts.singers[0]}</span></a></li>)}
          </Shelf>
          <Shelf id="films" title="Films" kind="posters">
            {front.films.map((song) => <li key={song.id}><Poster page={page} song={song} /></li>)}
          </Shelf>
        </>
      )}
    </>
  );
}

/** Not a way to a song, but the last tile of that row: nobody would look for it. It makes a copy, so its line promises no more */
const ALONG: (typeof WAYS)[number] = ["along", "Copy my songs", "To your other phone or laptop, without a login", "bring", 5];

/** Its name in its own letters, and in English */
const Language = ({ code, name }: { code: string; name: string }) => <>{OWN[code] && <><span lang={WEB[code] ?? code}>{OWN[code]}</span> </>}<span>{name}</span></>;

/** So many quick tiles */
const QUICK = 6;

/** Six songs, one tap away: the visitor's last ones if this device has kept some, and examples in the places that are left. The room is the same. */
function Quick({ page, songs, home }: { page: Page; songs: Shown[]; home: boolean }) {
  const { lib, own } = page;
  // As they are when this view comes: nothing changes its place while the visitor looks at it.
  const last = useMemo(() => {
    if (!home || !lib || !own) return [];
    const { lately, likes } = own.mine;
    return page.painted([...new Set(rowsOf(lib, [...lately, ...likes]))].slice(0, QUICK));
  }, [lib, home, page.forgotten]);
  const all = [...last, ...songs.filter(({ id }) => !last.some((song) => song.id === id))].slice(0, QUICK);
  return (
    <section aria-labelledby="examples">
      <h2 id="examples">{!last.length ? "Start with one of these" : last.length < QUICK ? "Your last songs, and more" : "Your last songs"}</h2>
      <ul class="houses quick">
        {all.map((song) => (
          <li key={song.id}><a class={`wall c${song.colour}`} {...page.link(song.page)}>
            <SongArt song={song} /><span><span class="name" lang={langOf(song.facts.title)}>{song.facts.title}</span> <span class="facts">{song.facts.singers[0]}</span></span>
          </a></li>
        ))}
      </ul>
    </section>
  );
}

/** A shelf of songs with Apple's covers */
const Covers = ({ page, id, title, songs, to, says }: { page: Page; id: string; title: string; songs: Shown[]; to?: { href: string; onClick: (e: MouseEvent) => void } | undefined; says?: string | undefined }) => (
  <Shelf id={id} title={title} kind="covers" to={to} says={says}>{songs.map((song) => <CoverTile key={song.id} page={page} song={song} name={`${id}-${song.row}`} />)}</Shelf>
);

/** An empty line that is as high as one with words */
const GAP = "\u00a0";

/** Songs of Apple's India chart. Its answer comes late, so its room is kept until then, and where nobody knows the chart it has well-known new songs. */
function Lately({ page, popular }: { page: Page; popular: Shown[] }) {
  const songs = useMemo(() => page.lately, [page.charted, page.lib]);
  if (!songs) return (
    <div class="shelf wait" aria-hidden="true">
      <div class="head"><h2>{GAP}</h2></div>
      <ul class="row covers">{popular.map(({ id }) => <li key={id}><span class="art" /><span class="name">{GAP}</span><span class="facts" /><span class="with next" /></li>)}</ul>
    </div>
  );
  return page.onChart.length
    ? <Covers page={page} id="lately" title={CHART} songs={songs} to={page.link(chartList)} />
    : <Covers page={page} id="lately" title="Hindi songs of the 2020s" songs={songs} to={page.link(bestList("hi", 2020))} />;
}

/** What a visitor gets here that a music app does not give. Each sentence is true of the whole site, and agrees with the page Privacy. No other service has its name here: Apple's covers stand on this page */
const POINTS = [
  ["You see why", "Each next song says why it is there."],
  ["You decide", "Like or skip, and the next five change. Nobody can pay to be in the list."],
  ["Made for Indian music", "Start with a language, a film, a singer or a decade, from the 1950s on."],
  ["It's yours", "No login. Your list of likes stays on your device."],
] as const;
/** One of so many: how often the song that people really played next was among our five, and among five by the same singer. As in docs/results.json: a test compares them */
export const CHANCES = [8, 20] as const;

/** Why somebody should use this: with a real song, the first of its next songs, and the reason that stands on its card too. One line for those who know it already. */
const Why = ({ page, how }: { page: Page; how: Front["how"] }) => (
  <>
  <p class="short">Songs that fit, each with its reason. <a href={placed("/about")}>How it works</a></p>
  <section class="purpose" aria-labelledby="how">
    <h2 id="how">Why use this beside your music app?</h2>
    <ol class="example">
      {how && <>
        <li><span class="step">You pick a song</span><HowSong page={page} song={how.song} /></li>
        <li><span class="step">We show one that fits, and say why</span><span class="why">{how.reason}</span><HowSong page={page} song={how.next} /></li>
      </>}
    </ol>
    <ul class="points">
      {POINTS.map(([name, words], i) => <li key={name}><Art colour={[4, 0, 1, 3][i] ?? 0} year={1960 + i * 20} form="arch" /><div><h3>{name}</h3><p>{words}</p></div></li>)}
    </ul>
    <p class="measured">
      Our test with Indian songs: the song that people really played next was among our five in <b>about 1 of {CHANCES[0]}</b> cases.
      With five popular songs by the same singer: 1 of {CHANCES[1]}. <a href={placed("/about")}>How we tested it</a>
    </p>
  </section>
  </>
);

const HowSong = ({ page, song }: { page: Page; song: Shown }) => (
  <a class={`wall c${song.colour}`} {...page.link(song.page)}><SongArt song={song} /><span><span class="name">{song.facts.title}</span> <span class="facts"><Row facts={shortFacts(song.facts)} explicit={song.facts.explicit} /></span></span></a>
);

/** A language, and a painted door for each of its decades */
const Street = ({ page, code, name, decades }: Times & { page: Page }) => (
  <>
    <h3><Language code={code} name={name} /></h3>
    <ul>
      {decades.map((decade) => (
        <li key={decade}><a {...page.link(bestList(code, decade))}><Art colour={(decade / 10) % 6} year={decade} form="arch" /><span><span class="unseen">{name} songs of the </span>{decade}s</span></a></li>
      ))}
    </ul>
  </>
);

/** A film as a poster of our own: its name in painted letters */
const Poster = ({ page, song }: { page: Page; song: Shown }) => (
  <a class={`poster wall c${song.colour}`} {...page.link(filmList(song.facts.film, song.id))}>
    <Art colour={song.colour} year={song.facts.year} id={song.id} />
    <span class={`sign ${sign(song.facts.film, ROOM.poster)}`}>{song.facts.film}</span> <span class="facts">{song.facts.year}</span>
  </a>
);

/** Beside the first words of the site: a street of doors at night, each with the pattern of its decade. Only to look at */
export const Doors = () => <div class="lane" aria-hidden="true">{[1960, 1970, 1980, 1990, 2010, 2020].map((year, i) => <Art key={year} colour={[5, 0, 1, 4, 3, 0][i] ?? 0} year={year} form="arch" />)}</div>;

/** A closed door with two wings */
export const Door = () => (
  <svg class="door" viewBox="0 0 40 60" aria-hidden="true">
    <path class="frame" d="M0 60V20a20 20 0 0 1 40 0v40z" /><path d="M5 60V20A15 15 0 0 1 19 5v55zM21 60V5a15 15 0 0 1 14 15v40z" /><circle class="frame" cx="15" cy="36" r="2" /><circle class="frame" cx="25" cy="36" r="2" />
  </svg>
);

/** The small wall of a song in the visitor's own lists, with the first letter of its title. Without a colour: we do not have the song. */
export const Letter = ({ title, colour }: { title: string; colour?: number | undefined }) => (
  <span class={colour === undefined ? "number" : `number wall c${colour}`} aria-hidden="true">{[...title.normalize("NFC")][0]?.toUpperCase()}</span>
);
