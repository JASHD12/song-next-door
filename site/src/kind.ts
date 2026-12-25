// Does somebody ask for a kind of song instead of a name: "sad songs", "90s gaane", "old Hindi film songs"? The search box finds only songs, films
// and singers. So it says that, and offers the song finder with the language and the years that stand in the words. Nothing here guesses a mood.
import { myPage } from "./address.ts";

const list = (words: string): Set<string> => new Set(words.split(" "));
/** What a song is like or good for. The finder has no such question */
const MOODS = list("sad happy romantic romance love party dance dancing emotional heartbreak breakup chill relaxing relax calm soft slow sleep sleeping workout gym motivational inspirational devotional bhajan bhajans bhakti sufi ghazal ghazals " +
  "qawwali item rain rainy monsoon wedding sangeet birthday holi diwali navratri garba travel trip driving mood moods vibe vibes patriotic desh deshbhakti funny energetic melodious feel lofi " +
  "dard bhare dukhi udaas udas pyaar pyar mohabbat masti shaadi shadi khushi judaai nachne barish baarish दर्द भरे दुखी उदास प्यार रोमांटिक शादी पार्टी खुशी भजन भक्ति देशभक्ति बारिश डांस ग़ज़ल");
/** Whoever writes one of these wants more than one song */
const MANY = list("songs gaane gane gaano geets nagme naghme hits playlist tracks paadalgal padalgal paatalu patalu गाने गानों नगमे");
const SONG = list("song gaana gana geet music film films movie movies filmy track hit paadal paattu paata गाना गीत संगीत फिल्म फ़िल्म फिल्मी");
/** Words that say nothing about it here */
const IDLE = list("from of the in for to and a an some any best top old new latest good great all time most popular famous evergreen classic classics super superhit years year decade decades era early late " +
  "ke ka ki se aur wale wali waale purane purana naye naya nayi sadabahar dashak के का की से और वाले वाली पुराने नए नये सुपरहिट सदाबहार दशक");
const DECADES: Record<string, number> = { fifties: 1950, sixties: 1960, seventies: 1970, eighties: 1980, nineties: 1990 };
/** Hindi in its own letters, and what people call its songs */
const HINDI = list("bollywood हिंदी हिन्दी बॉलीवुड");

export interface Kind {
  /** It stands above what the search has found. Without it a song, film or singer may be meant, and those stand first */
  sure: boolean;
  /** One sentence: what the box can do */
  says: string;
  /** Where the finder begins with what is in the words, and what the way there is called */
  to: string;
  name: string;
}

/** The first year of the ten that a word names, 0 for none. next: the word after it. "90" alone may be anything, "90 ke gaane" is a time */
function decadeOf(word: string, next = ""): number {
  const [, century = "", tens] = /^(19|20)?(\d)0s$/.exec(word) ?? (/^(ke|ka|ki|wale|waale|के|का|की|वाले)$/.test(next) ? (/^(19|20)?(\d)0$/.exec(word) ?? []) : []);
  if (!tens) return DECADES[word] ?? 0;
  return Number(`${century || (Number(tens) < 5 ? "20" : "19")}${tens}0`);
}

/**
 * null: it asks for a song, a film or a singer. languages: those of the finder. singers: all names, because "Arijit Singh sad songs" is a kind too.
 * found: the search has found something. exact: also something with just this name.
 */
export function kindOf(text: string, languages: [code: string, name: string][], singers: string[], found: boolean, exact = false): Kind | null {
  const words: string[] = text.toLowerCase().normalize("NFC").replace(/(\d)['’]s\b/g, "$1s").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  let [mood, many, song] = [false, false, false];
  let language: [code: string, name: string] | undefined;
  const times: number[] = [];
  const others: string[] = [];
  for (const [i, word] of words.entries()) {
    const time = decadeOf(word, words[i + 1]) || (/^(19[4-9]|20[0-3])\d$/.test(word) && words.length > 1 ? Number(word) - (Number(word) % 10) : 0);
    const spoken = languages.find(([code, name]) => name.toLowerCase() === word || (code === "hi" && HINDI.has(word)));
    if (time) times.push(time);
    else if (spoken) language = spoken;
    else if (MOODS.has(word)) mood = true;
    else if (MANY.has(word)) many = true;
    else if (SONG.has(word)) song = true;
    else if (!IDLE.has(word)) others.push(word);
  }
  const signs = Number(mood) + Number(many || song) + Number(times.length > 0) + Number(language !== undefined);
  if (!signs) return null;
  // The last word is still being typed: "sad so"
  const last = others.at(-1);
  if (last && last === words.at(-1) && !/\s$/.test(text) && [...MANY, ...SONG, ...IDLE].some((word) => word.startsWith(last))) others.pop();
  const name = others.join(" ");
  // The "A." of A. R. Rahman is an idle word too, so it is looked for by itself
  const singer = name && (singers.find((one) => {
    const parts = one.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    return parts.filter((part) => !IDLE.has(part)).join(" ") === name && parts.every((part) => words.includes(part));
  }) ?? "");
  // "Love", "Geet" and "Hindi" may be names. "Songs" and "90s" are none, and two of these words together mostly are not either
  const clear = many || times.length > 0 || (signs > 1 && (mood || song)) || (words.length > 1 && mood && song);
  if (name && !singer && (found || !clear)) return null;
  if (!clear && (found || !mood)) return null;
  const [from, to] = [Math.min(...times), Math.max(...times)];
  const about = [singer, language?.[1], times.length > 0 && (from === to ? `${from}s` : `${from}s to ${to}s`)].filter(Boolean).join(", ");
  const asks = new URLSearchParams({ ...(language && { in: language[0] }), ...(times.length > 0 && { from: String(from), to: String(to + 9) }), ...(singer && { by: singer }) });
  return {
    sure: clear && !exact,
    says: `This box finds songs, films and singers${mood ? ", but no moods" : " by their names"}. ${about ? "The song finder has more like this." : "In the song finder you choose language, years and singer."}`,
    to: `${myPage("finder")}${about && `&${asks}`}`,
    name: about ? `Song finder: ${about}` : "Song finder",
  };
}
