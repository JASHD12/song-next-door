// "From the same year as …" and "like … but older": what a wish says about the years beside a song. Plain rules read it here, after the model. The model
// can only guess at the year of a song, and our list knows it: on the test copy it wrote "same film" for the year, and "up to 1990" for older.
// The page does this with every plan, also with one that our server has kept, so an old one can do no harm.
import { bones, fold } from "../fold.ts";
import type { Plan, Same } from "./shapes.ts";
import type { Tools } from "./tools.ts";

/** new: "like … but new" in Hindi, which has no word of its own for newer. Then a later year of the model counts too */
type Beside = "same" | "older" | "newer" | "new";

const START = "(?<![\\p{L}\\p{M}\\p{N}])", END = "(?![\\p{L}\\p{M}\\p{N}])";
const says = (...ways: string[]) => new RegExp(`${START}(?:${ways.join("|")})${END}`, "iu");
const SONG = "@"; // stands where the wish names the song
const YEAR = "year|saal|sal|baras|varsh|साल|वर्ष|बरस";
const BUT = "but|only|just|par|pe?r|lekin|magar|पर|लेकिन|मगर|किन्तु|किंतु", BIT = "(?:a|an|bit|little|thod[aei]|zy?ada|jyada|kuch|koi|aur|bas|थोड़[ाेी]|ज़्यादा|ज्यादा|कुछ|कोई|और|बस)\\s+";
const OLD = "puran[aei]|पुरान[ाेी]", NEW = "nay[aei]|nayee|nai|नय[ाेी]|नए|नई";
/** "Of old times" is a time of its own, not one beside the song */
const TIMES = "(?!\\s+(?:wal[aei]\\s+|वाल[ाेी]\\s+)?(?:zaman|jaman|daur|time|waqt|era|din|film|ज़मान|जमान|ज़मान|दौर|वक़्त|वक्त|दिन|फ़िल्म|फिल्म|फ़िल्म))";
/**
 * "Old" and "new" count only where they speak of the songs: at the end, before a word for songs, or before a small word. "A new bride", "old friends", "older
 * people" and "more modern beats" are about something else, and then the plan of the model stays. A noun that is not in this list ends the matter.
 */
const SONGS = "(?:(?:hindi|tamil|telugu|punjabi|malayalam|kannada|bengali|marathi|urdu|bollywood|filmi|film|movie|हिंदी|हिन्दी|तमिल|पंजाबी)\\s+)?(?:songs?|ones?|tracks?|tunes?|music|hits?|stuff|melod(?:y|ies)|classics?|ga+n[aeoy]n?|geet|nagm[aey]+|गान[ाेों]+|गीतों?|नग़?म[ाेों]+)";
const SMALL = "and|or|but|not|please|plz|like|from|for|in|with|that|which|too|also|lekin|magar|par|aur|ya|ho|hona|hon|hai|hain|chahiye|chahie|do|dena|suna[on]?|sunado|baja[on]|laga[on]|dikha[on]|bata[on]|mein|nahi|nahin|हो|होना|है|हैं|चाहिए|दो|सुनाओ|बजाओ|लगाओ|दिखाओ|और|लेकिन|मगर|पर|में|नहीं";
const alone = (more = "") => `(?=\\s*(?:$|[,.;!?।…"“”@]|(?:${SONGS}|${SMALL}${more})${END}|(?:wal[aei]|वाल[ाेी])(?:\\s*(?:$|[,.;!?।@])|\\s+(?:${SONGS}|${SMALL})${END})))`;
const ALONE = alone("|than\\s+(?:@|it|that|this|these)"), OR_VERSION = alone("|version");
/** "I'm older now", "my older one" */
const NO_ONE = "(?<!(?:i['’]?m|i\\s+am|we['’]?re|we\\s+are|getting|my|our|his|her|their|mer[aei]|hamar[aei])\\s+)";
/** The same for the year: "same year batch reunion" and "us saal ki yaad" are about people */
const OF_SONGS = `(?=\\s*(?:$|[,.;!?।…"“”@]|(?:${SONGS}|${SMALL}|as|when|if|jab|jaise|wal[aei]|a+y[aei]|aa?yi|nikl[aei]|released?|जब|जैस[ाेी]|वाल[ाेी]|आय[ाेी]|आई|निकल[ाेी])${END}|(?:k[aei]|क[ाेी])\\s+(?:\\S+\\s+){0,3}?${SONGS}${END}))`;

// "After Kesariya" and "Kesariya ke baad" alone are about what to play next, so they do not count
const PATTERNS: [Beside, RegExp][] = [
  ["same", says(
    `(?:same|exact|very)\\s+(?:\\p{L}+(?:\\s*,|\\s+and|\\s+aur|\\s*&)\\s+(?:the\\s+)?(?:same\\s+)?)?(?:release\\s+)?(?:${YEAR})${OF_SONGS}`, `that\\s+year${OF_SONGS}`, "year\\s+as",
    `year\\s+(?:that\\s+|when\\s+|in\\s+which\\s+)?${SONG}\\s+(?:\\p{L}+\\s+){0,2}(?:out|released?|made)`,
    `(?:usi|ussi|us|wahi|jis|ek\\s+hi|उसी|उस|वही|जिस|एक\\s+ही)\\s+(?:${YEAR})${OF_SONGS}`, `(?:${SONG}\\s+)(?:ke|wal[aei]|के|वाल[ाेी])\\s+(?:hi\\s+|ही\\s+)?(?:${YEAR})${OF_SONGS}`,
  )],
  ["older", says(
    `${NO_ONE}older${ALONE}`, "(?:came\\s+out|released|made|from)\\s+earlier", `from\\s+before\\s+(?:it|that|${SONG})`, `before\\s+${SONG}\\s+(?:came|was|released?)`,
    `(?:se|से|usse|uss?e|isse|उससे|इससे)\\s+(?:bhi\\s+|भी\\s+|${BIT})?(?:${OLD})${TIMES}${ALONE}`, `(?:${SONG}\\s+(?:se|से)|us\\s+se|usse|isse|उससे|इससे|उस\\s+से)\\s+(?:pehl[aei]|pahl[aei]|पहल[ाेी])\\s+(?:k[aei]|wal[aei]|क[ाेी]|वाल[ाेी])`,
    `(?:thod[aei]|zy?ada|jyada|थोड़[ाेी]|ज़्यादा|ज्यादा)\\s+(?:${OLD})${TIMES}${ALONE}`, `(?:${BUT})\\s+(?:${BIT}){0,2}(?:${OLD})${TIMES}${ALONE}`,
  )],
  ["newer", says(
    `${NO_ONE}newer${ALONE}`, `more\\s+(?:recent|modern)${ALONE}`, "(?:came\\s+out|released|made)\\s+later", `from\\s+after\\s+(?:it|that|${SONG})`, `after\\s+${SONG}\\s+(?:came|was|released?)`,
    `(?:se|से|usse|isse|उससे|इससे)\\s+(?:bhi\\s+|भी\\s+|${BIT})?(?:${NEW})${TIMES}${ALONE}`, `(?:${SONG}\\s+(?:se|से|ke|के)|us\\s+ke|uske|उसके|उस\\s+के)\\s+(?:baad|बाद)\\s+(?:k[aei]|wal[aei]|क[ाेी]|वाल[ाेी])`,
  )],
  ["new", says(`(?:${BUT})\\s+(?:${BIT}){0,2}(?:${NEW})${TIMES}${OR_VERSION}`)],
];
/** "Naye gaane", "something new", "what came out lately": new songs, and no new bride */
const KINDS = "|(?:(?:romantic|sad|happy|party|dance|love|rap|sufi|devotional|pop)\\s+)?(?:hindi|bollywood|tamil|punjabi|panjabi|telugu|telegu|malaya+lam|urdu|bengali|bangla|kannada|haryanvi|marathi|english|bhojpuri|gujarati|gujrati|assamese|rajasthani|romantic|sad|happy|party|dance|love|rap|sufi|devotional|pop|releases?|हिंदी|हिन्दी|तमिल|पंजाबी|तेलुगु|मलयालम|बंगाली|कन्नड़|मराठी|भोजपुरी|गुजराती|हरियाणवी|रोमांटिक)(?=\\s+(?:songs?|music|tracks?|hits?|wal[aei]|one|ones|ga+n\\S*|geet|गान\\S*|गीत)|\\s*(?:$|[,.;!?।]))";
const FRESH = [says(`(?:brand\\s+)?(?:new|newest|latest|${NEW})${TIMES}${alone(KINDS)}`), says("lately|recent(?:ly)?|just\\s+(?:came\\s+out|released)|abhi\\s+(?:abhi|ke|wal[aei]|aa?y[aei])|aa?j\\s?kal\\s+(?:ke|wal[aei])|ha+l\\s+(?:hi\\s+)?(?:ke|mein)|अभी\\s+(?:अभी|के|वाल[ाेी]|आए)|आजकल\\s+(?:के|वाल[ाेी])|हाल\\s+(?:ही\\s+)?(?:के|में)")];
/** Does the wish want what is new, and names no time itself? */
export function fresh(wish: string): boolean {
  if (TIME.test(wish) || /\d{4}/.test(wish)) return false;
  return FRESH.some((pattern) => {
    const found = pattern.exec(wish);
    if (!found) return false;
    const to = found.index + found[0].length;
    return !NOT.test(wish.slice(0, to).split(CLAUSE).at(-1) ?? "") && !NOT_AFTER.test(wish.slice(to).split(CLAUSE)[0] ?? "");
  });
}
/** A wish that names a time itself has said enough, and the model reads numbers well */
const TIME = /[\d०-९]{2}(?![\d०-९]*\s*(?:songs?|gaan|गाने))|(?<!\p{L})(?:(?:twen|thir|for|fif|six|seven|eigh|nine)ties|decades?|dashak|(?:last|past|pichh?le|this|is)(?=.*(?:years?|sa+l)))(?!\p{L})|दशक|पिछले|इस\s+साल/iu;
const NOT = /(?<![\p{L}\p{M}])(?:no|not|never|without|don['’]?t|nahi|nahin|mat|बिना|नहीं|मत|न)(?![\p{L}\p{M}])/iu, NOT_AFTER = /^\s*(?:\S+\s+){0,2}(?:nahi|nahin|mat|नहीं|मत)(?![\p{L}\p{M}])/iu;
const CLAUSE = /[,.;!?।]|(?<![\p{L}\p{M}])(?:but|par|lekin|magar|पर|लेकिन|मगर)(?![\p{L}\p{M}])/iu;

/** The wish with a sign in place of the song and without the other names of the plan: "Purani Jeans" says nothing about years. Spelled in any way that our search would take */
export function signed(wish: string, { like, by, title, films, singers, notFilms, notSingers }: Plan): string {
  let words = wish.normalize("NFC").replace(/([,.;!?।"“”])/g, " $1 ").trim().split(/\s+/);
  for (const [i, name] of [like, by, title, ...films, ...singers, ...notFilms, ...notSingers].entries()) {
    const whole = fold(name), frame = bones(whole), most = name.split(/\s+/).length + 2;
    if (whole.length < 2) continue;
    for (let at = 0; at < words.length; at++) {
      if (!fold(words[at] ?? "")) continue; // a comma or a sign before a name stays
      const parts = Array.from({ length: Math.min(most, words.length - at) }, (_, n) => fold(words.slice(at, at + n + 1).join(" "))); // the same letters first: "Tum Se" has the frame of "Tum Se Hi"
      const long = 1 + (parts.includes(whole) ? parts.indexOf(whole) : frame.length >= 3 ? parts.findIndex((part) => bones(part) === frame) : -1);
      if (long) words = [...words.slice(0, at), i ? "…" : SONG, ...words.slice(at + long)];
    }
  }
  return words.join(" ");
}

/** What the wish says about the years beside its song. null: nothing, or something that we cannot be sure of */
export function besideIn(wish: string): Beside | null {
  for (const [is, pattern] of PATTERNS) {
    const found = pattern.exec(wish);
    if (!found) continue;
    const to = found.index + found[0].length, before = wish.slice(0, to).split(CLAUSE).at(-1) ?? "", after = wish.slice(to).split(CLAUSE)[0] ?? "";
    if (NOT.test(before) || NOT_AFTER.test(after)) return null;
    return is === "same" || !TIME.test(wish) ? is : null;
  }
  return null;
}

/** Does the wish itself speak of this? "Film songs" are no songs of the same film */
const SPOKEN: Record<Exclude<Same, "year">, RegExp> = {
  film: /(?<!\p{L})(?:film|movie|album|soundtrack|picture)(?!\p{L}|\s+(?:songs?|music|hits?|tracks?|gaan|gan[ae]))|(?<!\p{L})(?:फ़िल्म|फिल्म|फ़िल्म)(?![\p{L}\p{M}]|\s+(?:गान|गीत|संगीत))/iu,
  singer: /sing|sung|artist|voice|vocal|gaya|gayak|gayik|awa+[zj]|गाय|आवाज/iu,
  composer: /compos|music|made|tune|sangeet|bana|dhun|संगीत|बना|धुन/iu,
};

const LIKENESS = /(?<!\p{L})(?:likes?|similar|vibes?|feel|style|types?|jais[aei]|tarah|जैस[ाेी]|तरह|टाइप)(?![\p{L}\p{M}])/iu;
const A_FILM = "(?:film|movie|album|soundtrack|picture|फ़िल्म|फिल्म|फ़िल्म)", A_SONG = "(?:song|track|ga+n[ae]|geet|गान[ाे]|गीत)";
/** "Tum Se Hi from Jab We Met", "Jab We Met ka Tum Se Hi": the film right beside the song */
const WHICH = new RegExp(`${SONG}\\s+(?:${A_SONG}\\s+)?(?:(?:from|of|in)\\s+)?(?:the\\s+)?(?:${A_FILM}\\s+)?…|(?:${A_FILM}\\s+)?…\\s+(?:${A_FILM}\\s+)?(?:k|k[aei]|wal[aei]|क[ाेी]|वाल[ाेी])\\s+(?:${A_SONG}\\s+)?${SONG}`, "iu"), FILMS = new RegExp(`…|${A_FILM}`, "iu");
/** "Songs like Tum Se Hi from Jab We Met": the film only says which song is meant. Whoever wants songs of the same film names it in another place, or says so */
export function whichFilm(plan: Plan, wish: string): Plan {
  if (!plan.like || !(plan.same.includes("film") || plan.films.length === 1)) return plan;
  const words = signed(wish, plan);
  if (!LIKENESS.test(words) || !WHICH.test(words) || FILMS.test(words.replace(WHICH, " "))) return plan;
  return { ...plan, by: plan.by || (plan.films[0] ?? ""), films: [], same: plan.same.filter((what) => what !== "film") };
}

/** The plan with the years that the wish means. talked: the plan before this wish */
export function withYears(tools: Tools, plan: Plan, wish: string, talked?: Plan): Plan {
  if (!plan.like || plan.kind === "other") return plan;
  const is = besideIn(signed(wish, plan)), row = is ? tools.names.song(plan.like, plan.by) : -1;
  if (!is || row < 0) return plan;
  const year = tools.year(row), others = plan.same.filter((what) => what !== "year");
  // "same" without a year in our list ends in "I don't know enough about …". That is true for older and newer too, and better than a guess
  if (is === "same" || !year) return { ...plan, from: year, to: year, same: [...others.filter((what) => is !== "same" || SPOKEN[what].test(wish)), "year"] };
  // "Even older", when the talk is there already: older than what was shown, and that is the model's to say
  const there = talked !== undefined && talked.like !== "" && tools.names.song(talked.like, talked.by) === row && !talked.same.includes("year");
  if (is === "older") return there && talked.to > 0 && talked.to < year ? plan : { ...plan, from: 0, to: year - 1, same: others };
  return there && talked.from > year ? plan : { ...plan, from: is === "new" ? Math.max(plan.from, year + 1) : year + 1, to: 0, same: others };
}
