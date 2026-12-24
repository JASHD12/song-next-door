// Which video belongs to which song? Plain functions: no network and no files here. Section 7.11 of HANDOVER.md.
// One wrong song harms more than ten missing ones, so in doubt there is no video.
import { bones, fold } from "../site/src/fold.ts";
import type { SongFile } from "../site/src/types.ts";

/** A song of songs.json, as the matching sees it */
export interface Song { row: number; title: string; film: string; /** surely a film, not perhaps an album */ sure: boolean; singers: string[]; language: string }

/** What YouTube says about an upload. `language`: only if everything on its channel is in one language. */
export interface Upload { id: string; title: string; text: string; channel: string; language?: string }

export interface Match { row: number; id: string; film: boolean; singer: boolean; /** the title is spelled a little differently, or goes on */ loose: boolean; kind: Kind }
export type Kind = "lyric" | "topic" | "video" | "other";

const words = (text: string) => text.split(/\s+/).filter(Boolean);
const folded = (list: string) => new Set(words(list).map((word) => fold(word)));

// Words around a title that say nothing about which song it is
const NOISE = folded(`full video videos song audio official lyrical lyric lyrics with hd hdr uhd hq 2k 4k 8k 60fps 720p 1080p 1080 dolby atmos digital remastered remaster
  restored music original motion picture soundtrack ost movie film cinema new latest hit hits super superhit blockbuster exclusive out now visualizer visualiser mv clip title track
  the in and a of hindi tamil telugu kannada malayalam punjabi bengali bangla marathi urdu bhojpuri gujarati haryanvi english odia assamese bollywood tollywood kollywood
  item romantic love popular best evergreen old classic 1st first single tseries colour color prod 80s 90s 2000s`);
const KINDS = folded("song video audio lyrical lyric lyrics");
// The names of a whole film's songs, never of one song
const SEVERAL = folded("songs jukebox album nonstop collection playlist movie film");
// Other recordings of a song, and videos that are not the song. They must stand in both titles or in neither.
const VERSIONS = folded(`remix mix reprise unplugged acoustic live karaoke instrumental cover slowed reverb sped lofi flip 8d 3d 9d teaser trailer promo glimpse jukebox mashup medley
  theme bgm score extended recreated recreation version dance happy sad raw encore lounge club trap house interlude intro outro skit making bts behind scene scenes dialogue dialogues
  status short shorts reel reels tutorial reaction dj ringtone flute piano guitar violin sax saxophone tribute performance award awards concert tour rehearsal session sessions
  orchestral orchestra chillout chill ambient qawwali male female duet solo kids child bit part pt nonstop mixtape sneak peek preview announcement launch event
  interview speech review explained meaning translation parody spoof fan fanmade edit edm techno rock jazz folk electronic afro afrobeat drill bass boosted revisited reimagined
  refix redux rendition refreshed studio unwind chapter climax freestyle bonus verse vocals vocal
  jhankar revival revived reprised reverbed loop looped remake remade rework reworked nightcore stripped acapella acappella poster
  sitar veena santoor sarangi shehnai tabla dholak harmonium mandolin ukulele cello trumpet clarinet nadaswaram`);
// Written in two words. "First Look" is a video that is not the song.
const IN_TWO = { "lo fi": "lofi", "non stop": "nonstop", "mash up": "mashup", "re mix": "remix", "un plugged": "unplugged", "a cappella": "acapella", "first look": "look" };
const TWO = new Map(Object.entries(IN_TWO).map(([two, one]) => [two.split(" ").map((word) => fold(word)).join(" "), fold(one)]));
// Two spellings of the same recording
const SAME = new Map(Object.entries({ reprised: "reprise", revived: "revival", looped: "loop", reverbed: "reverb", slow: "slowed", acappella: "acapella" }).map(([a, b]) => [fold(a), fold(b)]));
const VERSION = fold("version"), SLOW = fold("slow"), LOOP = fold("loop"), HOURS = folded("hour hours hr hrs"), JHANKAR = fold("jhankar");
const MOODS = folded("happy sad"), SONGS = folded("song songs"); // "Hindi Sad Song" is an advert, "Tum Hi Ho (Sad)" is another recording
const ALONE = folded("male female");
// "Film Version" is the song itself. Whatever else stands before "Version" is another recording: "Rain Version", "Wedding Version", "New Version".
const FINE_VERSION = folded("film original orignal full complete official video audio lyrical lyric song album movie single main studio theatrical soundtrack ost digital remastered restored hd hdr uhd hq 2k 4k 8k");
const LANGUAGES: Record<string, string> = {
  hindi: "hi", tamil: "ta", telugu: "te", kannada: "kn", malayalam: "ml", punjabi: "pa", bengali: "bn", bangla: "bn", marathi: "mr", urdu: "ur", bhojpuri: "bh", gujarati: "gu",
  haryanvi: "hr", english: "en", odia: "or", assamese: "as",
};
const LANGUAGE_OF = new Map(Object.entries(LANGUAGES).map(([name, code]) => [fold(name), code]));
const SEASON = fold("season"), EPISODE = fold("episode"), COKE = fold("coke"), STUDIO = fold("studio");
// Between these nobody dubs, and labels use the names loosely
const NORTH = ["hi", "ur", "pa", "hr"];
const together = (a: string, b: string) => a === b || (NORTH.includes(a) && NORTH.includes(b));

/** One word of a title. `after`: a new part begins before it. `cross`: an "x" stands before it. */
interface Word { text: string; folded: string; after: boolean; cross: boolean }

const MARKS = /[|•·~"“”„«»()[\]{}<>—–\\/,&+*!?;►▶]|(?:^|\s)[-:'‘’_.]+(?=\s|$)|[:'’](?=\s|$)|(?:^|\s)['‘’](?=\S)/g;
const JOINTS = new Set(["ft", "ft.", "feat", "feat.", "featuring", "by", "from", "x", "starring", "singer", "singers"]);

/** A title as words, with the places where labels begin something new: film, song, singers, actors */
export function read(text: string): Word[] {
  const out: Word[] = [];
  let after = true, cross = false;
  for (const part of text.normalize("NFKC").replace(MARKS, " \n ").split(/[^\S\n]+/)) {
    if (part.includes("\n") || JOINTS.has(part.toLowerCase())) { after = true; cross = part.toLowerCase() === "x"; continue; }
    const form = fold(part);
    if (!form) continue; // other letters, signs, pictures
    out.push({ text: part, folded: form, after, cross });
    after = cross = false;
  }
  return out;
}

const join = (list: Word[]) => fold(list.map((w) => w.text).join(" "));
/** A name the way it is found in titles */
const form = (name: string) => join(read(name));
const isNumber = (word: string) => /^((19|20)\d\d|s\d\d?e\d\d?)$/.test(word);
/** "Season 9", "Episode 2" */
const isPart = (title: Word[], i: number) => [title[i - 1], title[i], title[i + 1]].some((w, k) => w && (w.folded === SEASON || w.folded === EPISODE) && (k === 1 || (k === 0 && /^\d+$/.test(title[i]!.folded))));

type Run = [first: number, last: number];

/** Where a name stands in a title: first and last word, or null */
function find(name: string, title: Word[], from = 0): Run | null {
  if (!name) return null;
  for (let i = from; i < title.length; i++) {
    if (title[i]!.folded[0] !== name[0]) continue;
    for (let j = i; j < title.length && j < i + 12; j++) {
      const run = join(title.slice(i, j + 1));
      if (run === name) return [i, j];
      if (run.length > name.length) break;
    }
  }
  return null;
}

/** All places where a name stands */
function findAll(name: string, title: Word[]): Run[] {
  const out: Run[] = [];
  for (let from = 0, at; (at = find(name, title, from)); from = at[0] + 1) out.push(at);
  return out;
}

/** The part of a title in which a word stands */
function part(title: Word[], [first, last]: Run): Run {
  let a = first, b = last;
  while (a > 0 && !title[a]!.after) a--;
  while (b + 1 < title.length && !title[b + 1]!.after) b++;
  return [a, b];
}

/** How many letters must change to turn one into the other. Stops counting after `most`. */
export function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let line = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(line[j]! + 1, next[j - 1]! + 1, line[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    if (Math.min(...next) > most) return most + 1;
    line = next;
  }
  return line[b.length]!;
}

/** Very rough: "Solvadhu" and "Solvathu" are the same. Only finds what may fit; the letters are compared after that. */
const rough = (name: string) => bones(name).replace(/d/g, "t").replace(/b/g, "p").replace(/g/g, "k");

/** Are two names nearly the same? One letter in seven may differ. */
const near = (a: string, b: string, each = 7) => {
  const most = Math.floor(Math.min(a.length, b.length) / each);
  return a === b || (most > 0 && rough(a) === rough(b) && distance(a, b, most) <= most);
};

/** The name before any bracket or dash: "Pushpa - The Rise" is "Pushpa" to a label. */
const short = (name: string) => name.split(/ \(| \[| [-–—] | \| |: /)[0]!;

/** The names under which a film is known */
function filmNames(film: string): string[] {
  const all = film.split(" / ").flatMap((name) => [name, short(name)]).map((name) => form(name.replace(/\((original motion|from|soundtrack).*$/i, "")));
  return [...new Set(all)].filter(Boolean);
}

interface Known extends Song { base: string; rough: string; films: string[]; names: { full: string; lean: string; words: number }[]; versions: Set<string>; /** words of its film and singers */ own: Set<string>; /** singers with a name like an ordinary word: "Aur" */ brief: Set<string> }

/** What makes it another recording. `own`: words that only say which song it is, such as its singers: "Palak Muchhal Version" */
const versionsIn = (title: Word[], leave: (i: number) => boolean, own: Set<string>) => {
  const out = new Set<string>();
  const add = (word: string) => out.add(SAME.get(word) ?? word);
  title.forEach((w, i) => {
    if (leave(i)) return;
    const next = title[i + 1], two = next && !leave(i + 1) && !next.after ? TWO.get(`${w.folded} ${next.folded}`) : undefined;
    if (two) add(two);
    if (HOURS.has(w.folded) && /^\d+$/.test(title[i - 1]?.folded ?? "")) add(LOOP); // "1 Hour"
    if (w.folded === SLOW && w.after && (!next || next.after)) add(SLOW); // "Slow Romantic Song" is an advert
    if (w.folded === VERSION) {
      // "Version 2", also "Version, 02". The first one is the song itself.
      if (Number(next?.folded) > 1) add(`version${Number(next!.folded)}`);
      let k = i;
      while (!title[k]!.after && k > 0 && FINE_VERSION.has(title[k - 1]!.folded)) k--;
      const kind = title[k]!.after ? undefined : title[k - 1];
      if (kind && !leave(k - 1) && !own.has(kind.folded) && !LANGUAGE_OF.has(kind.folded)) add(kind.folded);
      return;
    }
    if (!VERSIONS.has(w.folded) || w.folded === STUDIO) return;
    if (MOODS.has(w.folded) && SONGS.has(next?.folded ?? "")) return;
    add(w.folded);
  });
  return out;
};

const LABELLED = /^[^\p{L}]*(?:(song|track)|(movie|film|album|movie\/album|album\/movie|film\/album)|(singers?|vocals?|vocalists?|sung by|playback singers?|artists?|singers? name|singer\(s\)))\s*(?:name|title|credits?)?\s*[:\-–=~]+\s*(.+)$/iu;

/** What the text below a video says about film and singers. Topic texts are written by YouTube and always look the same. */
export function told(upload: Upload): { topic: boolean; films: string[]; singers: string[]; prose: string } {
  const lines = upload.text.split("\n").map((line) => line.trim());
  const topic = / - Topic$/.test(upload.channel);
  if (topic) {
    const at = lines.findIndex((line) => line.includes(" · "));
    const album = lines.slice(at + 1).find(Boolean) ?? "";
    return { topic, films: at < 0 || album.startsWith("℗") ? [] : [album], singers: [upload.channel.slice(0, -8), ...(at < 0 ? [] : lines[at]!.split(" · ").slice(1))], prose: "" };
  }
  const films: string[] = [], singers: string[] = [], prose: string[] = [];
  for (const line of lines.slice(0, 60)) {
    if (/https?:|www\.|bit\.ly|subscribe|#|@/i.test(line)) continue;
    const found = LABELLED.exec(line);
    if (found?.[2]) films.push(found[4]!);
    else if (found?.[3]) singers.push(found[4]!);
    else if (!found && prose.join(" ").length < 500) prose.push(line);
  }
  return { topic, films, singers, prose: prose.join(" | ").slice(0, 600) };
}

const kindOf = (title: Word[], topic: boolean): Kind => {
  if (topic) return "topic";
  const has = (list: string) => { const set = folded(list); return title.some((w) => set.has(w.folded)); };
  return has("lyrical lyric lyrics audio visualizer visualiser") ? "lyric" : has("video full song 4k") ? "video" : "other";
};

// They sing on many of our songs, but labels also name them as actors or for the words of a song
const NOT_ONLY_SINGERS = ["Kamal Haasan", "Farhan Akhtar", "Silambarasan TR", "Shruti Haasan", "Amitabh Bachchan", "Ayushmann Khurrana", "Andrea Jeremiah", "Ranveer Singh", "Aamir Khan",
  "Thalapathy Vijay", "Ali Zafar", "Vineeth Sreenivasan", "Diljit Dosanjh", "Parmish Verma", "Ammy Virk", "Jassie Gill", "Amrinder Gill", "Kishore Kumar", "Pawan Singh", "Babbu Maan",
  "Harrdy Sandhu", "Guru Randhawa", "Raqueeb Alam", "Anantha Sriram", "Karthik Netha", "Siddharth - Garima", "Chandra Bose", "Rafeeq Ahamed", "Girish Puthencheri", "Gangai Amaran", "Muhsin Parari"];

/** Finds the songs of one file in the titles of uploads */
export class Matcher {
  private byTitle = new Map<string, Known[]>();
  private byRough = new Map<string, Known[]>();
  private films = new Set<string>();
  /** Singers with many songs. If a video names one of them and none of ours, it is another recording. */
  private stars: string[] = [];

  /** `quiet`: people who are named for other reasons, such as composers */
  constructor(songs: Song[], quiet: string[] = []) {
    const others = new Set([...quiet, ...NOT_ONLY_SINGERS].map((name) => fold(name)));
    const put = (map: Map<string, Known[]>, key: string, song: Known) => { const list = map.get(key); if (list) list.push(song); else map.set(key, [song]); };
    const count = new Map<string, number>();
    for (const song of songs) {
      const whole = form(song.title), base = form(short(song.title)) || whole;
      if (!base) continue; // written in letters that fold does not know
      const title = read(song.title);
      const at = find(base, title) ?? [0, 0];
      const films = filmNames(song.film);
      const names = song.singers.map((name) => {
        const list = words(name), full = form(name), one = full === fold(list[0] ?? ""); // "Aditya A" is no more than "Aditya"
        return { full, lean: one ? "" : fold(`${list.slice(0, -1).join(" ")} ${list.at(-1)![0]}`), words: one ? 1 : list.length };
      }).filter((name) => name.full);
      const own = new Set([...read(song.film), ...song.singers.flatMap((name) => read(name))].map((w) => w.folded));
      for (const name of [...films, ...names.map((x) => x.full)]) own.add(name);
      const known: Known = { ...song, base, rough: rough(base), films, names, versions: versionsIn(title, (i) => i >= at[0] && i <= at[1], own), own, brief: new Set(names.filter((name) => name.words < 2 && name.full.length < 5).map((name) => name.full)) };
      put(this.byTitle, base, known);
      if (whole !== base) put(this.byTitle, whole, { ...known, base: whole, versions: new Set() }); // "Jhol - Acoustic", all of it
      put(this.byRough, known.rough, known);
      if (song.sure) for (const name of films) if (name.length > 4) this.films.add(name);
      for (const name of names) if (name.words > 1) count.set(name.full, (count.get(name.full) ?? 0) + 1);
    }
    this.stars = [...count].filter(([name, n]) => n >= 8 && !others.has(name)).map(([name]) => name);
  }

  /** The songs to which an upload belongs. Usually none or one. Several, if songs.json has a recording more than once. */
  songsOf(upload: Upload): Match[] {
    const title = read(upload.title);
    if (!title.length) return [];
    let named: boolean | undefined; // looked up once for each upload, and only if it matters
    const facts = { ...told(upload), star: (stars: string[], text: Word[]) => (named ??= stars.some((name) => find(name, text))) };
    const kind = kindOf(title, facts.topic);
    const tried = new Set<string>();
    let good: { song: Known; run: Run; match: Match }[] = [];
    const attempt = (song: Known, run: Run, loose: boolean) => {
      const key = `${song.row} ${song.base}`;
      if (tried.has(key)) return;
      const match = this.fits(song, run, loose, title, upload, facts, kind);
      if (match) { tried.add(key); good.push({ song, run, match }); }
    };
    for (let i = 0; i < title.length; i++) {
      for (let j = i; j < title.length && j < i + 12; j++) {
        const run = join(title.slice(i, j + 1));
        for (const song of this.byTitle.get(run) ?? []) attempt(song, [i, j], false);
        if (run.length > 6) for (const song of this.byRough.get(rough(run)) ?? []) if (song.base !== run && near(run, song.base)) attempt(song, [i, j], true);
      }
    }
    // "Kabir Singh: Tujhe Kitna Chahne Lage" is not the song "Kabir Singh"
    if (good.some((g) => !g.song.films.includes(g.song.base))) good = good.filter((g) => !g.song.films.includes(g.song.base));
    // Two songs of the same title: the one whose film is named, and the same recording on another album
    if (good.some((g) => g.match.film)) {
      const named = good.filter((g) => g.match.film);
      const again = (a: Known) => named.some((b) => near(a.base, b.song.base) && a.names.some((x) => b.song.names.some((y) => x.full === y.full)));
      good = good.filter((g) => g.match.film || (!g.song.sure && again(g.song)));
    }
    // "Tum Hi Ho Bandhu" is not "Tum Hi Ho", and the right spelling beats a loose one
    const worth = (g: { run: Run; match: Match }) => g.run[1] - g.run[0] + (g.match.loose ? 0 : 0.5);
    good = good.filter((g) => !good.some((other) => other.run[0] <= g.run[1] && other.run[1] >= g.run[0] && worth(other) > worth(g)));
    // Two different songs in one title, and nothing says which
    if (good.some((g) => !near(g.song.base, good[0]!.song.base))) return [];
    // One film in two languages, and nothing says which
    if (good.some((g) => !together(g.song.language, good[0]!.song.language))) return [];
    return good.map((g) => g.match).filter((match, i, all) => all.findIndex((other) => other.row === match.row) === i);
  }

  private fits(song: Known, run: Run, loose: boolean, title: Word[], upload: Upload, facts: ReturnType<typeof told> & { star(stars: string[], text: Word[]): boolean }, kind: Kind): Match | null {
    const [first, last] = run;
    if (title[first]!.cross || title[last + 1]?.cross) return null; // "Shayad X Samjhawan"
    const inRun = (i: number) => i >= first && i <= last;
    const plain = (w: Word) => NOISE.has(w.folded) || SEVERAL.has(w.folded) || isNumber(w.folded) || song.own.has(w.folded);
    const others = [...title.slice(0, first), ...title.slice(last + 1).map((w, i) => (i === 0 ? { ...w, after: true } : w))];

    // "Pyar (Rain Version)" looks like "Pyar" with another ending
    if (loose && title.some((w, i) => i > first && i <= last && w.after && !read(song.title).some((x) => x.folded === w.folded) && (VERSIONS.has(w.folded) || (title[i + 1]?.folded === VERSION && !title[i + 1]!.after)))) return null;

    // Who sings?
    /** Does a text name it? Short names only count where nothing else stands beside them: "Dil" is a film, and also a word. */
    const names = (text: Word[], name: string, long: number) => findAll(name, text).some((at) => {
      const [a, b] = part(text, at);
      return name.length >= long || text.slice(a, b + 1).every((w, i) => (i + a >= at[0] && i + a <= at[1]) || plain(w));
    });
    const heard = facts.singers.map(read), prose = read(facts.prose);
    const singers = song.names.filter(({ full, lean, words }) => heard.some((line) => names(line, full, words > 1 ? 0 : 99)) || names(others, full, words > 1 ? 0 : 99)
      || (words > 1 && (find(full, prose) !== null || (lean.length > 5 && find(lean, others) !== null))));
    const singer = singers.length > 0 || (facts.topic && song.singers.some((name) => facts.singers.includes(name))); // also in letters that fold does not know
    if (!singer && (facts.topic || facts.singers.length || facts.star(this.stars, title))) return null; // somebody else

    // From which film?
    const isTitle = song.films.includes(song.base); // a title song: the name of the film proves nothing
    const track = title.some((w, i) => w.folded === fold("title") && [fold("track"), fold("song")].includes(title[i + 1]?.folded ?? ""));
    const lines = facts.films.map(read);
    const film = isTitle ? song.sure && track : song.films.some((name) => names(others, name, 8) || lines.some((line) => find(name, line)?.[0] === 0))
      || (singer && song.films.some((name) => name.length > 5 && others.some((w, i) => w.after && [0, 1, 2, 3, 4].some((n) => i + n < others.length && near(join(others.slice(i, i + n + 1)), name, 6)))));
    if (!film && song.sure) {
      if (lines.length && !song.films.some((name) => lines.some((line) => find(name, line)))) return null; // it names another film
      const [, end] = part(title, run);
      const parts = title.flatMap((w, i) => (i > end && w.after ? [part(title, [i, i])] : []));
      if (parts.some(([a, b]) => { const name = join(title.slice(a, b + 1)); return this.films.has(name) && !song.own.has(name) && name !== song.base; })) return null;
    }
    if (!(film || singer) || (loose && !(film && singer))) return null;

    const coke = (text: Word[]) => find(COKE + STUDIO, text) !== null, onCoke = coke(title) || lines.some(coke);
    // Is it the title? Everything before it, and beside it, must be explained: film, singers, "Full Video Song"
    const [start, end] = part(title, run);
    /** "Pardes Slow Version": the word before "Version" is explained. If it fits is asked below. */
    const newVersion = (i: number) => title[i + 1]?.folded === VERSION && !title[i + 1]!.after;
    const said = (i: number) => inRun(i) || plain(title[i]!) || VERSIONS.has(title[i]!.folded) || newVersion(i) || (onCoke && (isPart(title, i) || title[i]!.folded === COKE));
    for (let i = 0; i < start; i++) if (!said(i)) return null;
    const strange = [];
    for (let i = start; i <= end; i++) if (!said(i) || (!inRun(i) && song.brief.has(title[i]!.folded))) strange.push(i);
    // Labels like to go on with the words of the song: "Har Kisi Ko Nahi Milta Yahan Pyaar"
    const goesOn = strange.length > 0;
    if (goesOn && !(film && singer && !loose && !facts.topic && song.base.length > 6 && last > first && strange.length < 7 && strange[0]! > last)) return null;
    const filmRuns = song.films.flatMap((name) => findAll(name, title));
    if (filmRuns.some(([a, b]) => a <= first && b >= last && b - a > last - first)) return null; // only a part of the film's name
    if (!film && !facts.topic && start === first && end === last) {
      // "Param Sundari: Pardesiya Song": the part with "Song" is the title
      const next = title.slice(end + 1), stop = next.findIndex((w, i) => i > 0 && w.after), after = stop < 0 ? next : next.slice(0, stop);
      if (after.some((w) => KINDS.has(w.folded)) && after.some((w) => !plain(w) && !VERSIONS.has(w.folded))) return null;
    }
    if ((isTitle ? song.sure : !film && this.films.has(song.base)) && !facts.topic && !track) {
      // "Leo - Naa Ready": here the first part is the film, not the song
      const next = title.slice(end + 1), stop = next.findIndex((w, i) => i > 0 && w.after);
      const own = (list: Word[]) => list.length > 0 && list.every((w) => NOISE.has(w.folded) && !SEVERAL.has(w.folded));
      if (!own(title.slice(start, end + 1).filter((_, i) => !inRun(i + start))) && !own(stop < 0 ? next : next.slice(0, stop))) return null;
    }

    // Is it the same recording?
    const nameRuns = song.names.flatMap(({ full }) => findAll(full, title));
    const covered = (i: number) => inRun(i) || [...filmRuns, ...nameRuns].some(([a, b]) => i >= a && i <= b);
    const versions = versionsIn(title, covered, song.own);
    if (lines.some((line) => line.some((w) => w.folded === JHANKAR)) && !song.versions.has(JHANKAR) && !song.own.has(JHANKAR)) return null; // a whole album with new drums
    if ([...versions].some((v) => !song.versions.has(v))) return null;
    const missing = [...song.versions].filter((v) => !versions.has(v));
    if (missing.length && !(singer && missing.every((v) => ALONE.has(v)))) return null; // "(Male)", and the video names the man
    if (onCoke !== (coke(read(song.title)) || coke(read(song.film))) && singers.length < 2) return null; // sung again on television

    // Is it in the same language?
    const spoken = title.flatMap((w, i) => (covered(i) ? [] : LANGUAGE_OF.get(w.folded) ?? []));
    if (upload.language) spoken.push(upload.language);
    if (song.language && spoken.length && !spoken.some((code) => together(code, song.language))) return null;

    return { row: song.row, id: upload.id, film, singer, loose: loose || goesOn, kind };
  }
}

/** The songs of songs.json as the matching sees them */
export function songsOf(file: SongFile): Song[] {
  return file.songs.map(([, title, film, singers, , language], row) => ({
    row, title, film: file.films[film]?.[0] ?? "", sure: file.films[film]?.[1] === 1, singers: singers.map((k) => file.singers[k] ?? ""), language,
  }));
}
