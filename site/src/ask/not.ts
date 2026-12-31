// What a wish does not want, read by fixed rules after the model: "no english songs", "sad nahi", "हिंदी छोड़कर". On the test copy the real model turned three of
// thirty such words around and wished for just that. So what stands behind or before a "not" here never stays on the positive side of a plan, whoever made it.
// First everything that we can search for gets a sign of its own (languages, moods, times, names), then the small words around the signs decide.
import { bones, fold } from "../fold.ts";
import { baseTitle } from "../rank.ts";
import type { Names } from "./names.ts";
import { LANGUAGES, type Plan } from "./shapes.ts";
import { terms } from "./words.ts";

/** What a plan has no field for. The page keeps it beside the plan, and our server never hears of it */
export interface Nots { moods: string[]; years: [from: number, to: number][]; /** Titles, as Shop.base has them */ songs?: string[] }
export const NO_NOTS: Nots = { moods: [], years: [] };

type Thing = { is: "language" | "mood" | "singer" | "film"; of: string[] } | { is: "years"; of: [number, number] } | { is: "original" | "clean" | "song" | "aarti" };

const START = "(?<![\\p{L}\\p{M}\\p{N}\\ue000-\\uf8ff])", END = "(?![\\p{L}\\p{M}\\p{N}\\ue000-\\uf8ff])";
const word = (ways: string) => new RegExp(`${START}(?:${ways})${END}`.normalize("NFC"), "giu");

const LANGUAGE: [string, string][] = [
  ["hi", "hindi|bollywood|हिंदी|हिन्दी|बॉलीवुड"], ["ta", "tamil|तमिल"], ["pa", "punjabi|panjabi|पंजाबी"], ["te", "telugu|telegu|तेलुगु|तेलुगू"], ["ml", "malaya+lam|मलयालम"], ["ur", "urdu|उर्दू"], ["bn", "bengali|bangla|बंगाली|बांग्ला"],
  ["kn", "kannada|कन्नड़|कन्नड़"], ["hr", "har[iy]+anvi|हरियाणवी"], ["mr", "marathi|मराठी"], ["en", "english|inglish|angre[zj]i|अंग्रेज़ी|अंग्रेजी|अंग्रेज़ी|इंग्लिश"], ["wo", "international|foreign|western|hollywood"], ["bh", "bhojpuri|भोजपुरी"],
  ["gu", "gujarati|gujrati|गुजराती"], ["as", "assamese|असमिया"], ["ra", "rajasthani|राजस्थानी"], ["or", "odia|oriya|ओड़िया|ओड़िया|उड़िया"],
];
/** Words for a mood, and those of our labels that somebody who does not want it would not want either */
const MOOD: [string[], string][] = [
  [["sad", "heartbreak"], "sad|sadd|udaa?s|dukhi|du[kh]+\\s?bhar[aei]|dard\\s?(?:bhar[aei]|naak|wal[aei])|depressing|gloomy|tragic|ron[ae]\\s?(?:dhon[ae]|wal[aei])|tear\\s?jerkers?|उदास|दुखी|दर्द\\s?भर[ाेी]|दुख\\s?भर[ाेी]|सैड|रोने\\s?(?:धोने|वाल[ाेी])"],
  [["heartbreak"], "break\\s?-?ups?|heart\\s?-?breaks?|heart\\s?-?broken|ब्रेकअप"],
  [["romantic"], "romantic|romance|love\\s+(?:songs?|ballads?)|lovey\\s?-?dovey|mushy|pya+r\\s+(?:wal[aei]|bhar[aei])|रोमांटिक|प्यार\\s+(?:वाल[ाेी]|भर[ाेी])"],
  [["happy"], "happy|cheerful|khush(?:i|iyon)?(?:\\s+wal[aei])?|खुश|ख़ुश"],
  [["calm"], "slow(?:er)?|soft|chill|calm|mellow|sleepy|dh[ie]+m[aei]|शांत|धीम[ाेी]|स्लो"],
  [["party", "rap"], "fast(?:er)?|loud|noisy|hard|heavy|upbeat|te[zj]|shor(?:\\s+(?:sharaba|wal[aei]))?|तेज़?|तेज|शोर"],
  [["party"], "party|dance|dj|club|item\\s+(?:songs?|numbers?)|पार्टी|डांस"],
  [["rap"], "rap|raps|hip\\s?-?hop|रैप"], [["devotional"], "devotional|religious|bhajans?|bhakti|भजन|भक्ति"], [["ghazal"], "gh?azals?|ग़ज़ल(?:ें)?|गजल(?:ें)?"], [["sufi"], "sufi|qaw+ali|सूफ़ी|सूफी|क़व्वाली|कव्वाली"],
  [["classical"], "classical|shastriya|शास्त्रीय"], [["patriotic"], "patriotic|desh\\s?bhakti|देशभक्ति"], [["funny"], "funny|comedy|मज़ाकिया"], [["wedding"], "weddings?|sha+di|शादी"], [["rain"], "rain|rainy|ba+rish|बारिश"],
];
/** Until when songs are old for somebody who wants no old ones, and since when they are new. Our own choice */
const OLD: [number, number] = [0, 1999], NEW: [number, number] = [2018, 9999];
const DECADES: Record<string, number> = { fifties: 1950, sixties: 1960, seventies: 1970, eighties: 1980, nineties: 1990, साठ: 1960, सत्तर: 1970, अस्सी: 1980, नब्बे: 1990 };

const M = "[\\ue000-\\uf8ff]";
/** Small words that may stand between "not" and what it speaks of. Any other word ends it: "not sure about hindi", "not only hindi" */
const FILL = "(?:(?:any|a|an|the|one|ones|more|too|very|so|much|many|really|those|these|that|such|from|by|in|of|with|to|be|for|me|us|some|another|other|songs?|music|tracks?|stuff|mood|language|anything|fan|into|fond|interested|keen|big)\\s+)";
const VERBS = "(?:want|wanna|need|like|love|play|playing|give|send|show|put|include|including|add|suggest|recommend|hear|listen|enjoy|sung|sing|please)\\s+";
const NOT = [
  `(?:no|non|nothing|not|without|sans|minus|excluding|exclude|except(?:\\s+for)?|other\\s+than|apart\\s+from|(?:anything|everything|all)\\s+but|avoid|skip|leave\\s+out|instead\\s+of|rather\\s+than|hate|dislike|can['’]?t\\s+stand|(?:tired|sick|bored|fed\\s+up)\\s+(?:of|with)|enough|less|stop(?:\\s+(?:playing|with))?)\\s+`,
  `(?:not|don['’]?t|do\\s+not|doesn['’]?t|didn['’]?t|never)\\s+(?:${VERBS}|${FILL}){1,5}?`,
].join("|");
const OR = "\\s(?:,\\s)?(?:or|nor|ya|/|या)\\s", SAME_KIND = "\\s(?:and|aur|&|और)\\s";
const BEFORE = new RegExp(`${START}(?:${NOT})${FILL}{0,4}(${M}(?:(?:${OR}|${SAME_KIND})${FILL}{0,2}${M})*)`, "giu");
/** "Why not", "if not", "or not", "I am not happy today": no wish to leave something out */
const NO_WISH = /(?<![\p{L}\p{M}])(?:(?:is|are)\s+there|have|has|got|find|found|why|if|or|whether|i['’]?m|i\s+am|we\s+are|we['’]?re|(?:he|she)['’]?s|feeling|feel|agar|kyu?n?|kyon?|क्यों|अगर)\s+$/iu;
const HINDI_BEFORE = new RegExp(`${START}(?:(?<!(?:^|\\s)(?:k|ke|ki|के|की)\\s+)(?:bina|bagair|बिना|बग़ैर|बगैर)|(?:mat|मत)\\s+(?:laga|baja|chala|suna|dikha|do|de|dal|लगा|बजा|चला|सुना|दिखा|दो|दे)[\\p{L}\\p{M}]*)\\s+(?:(?:koi|kisi|कोई|किसी)\\s+)?(${M}(?:(?:${OR}|${SAME_KIND})${M})*)`, "giu");
const NEITHER = new RegExp(`${START}(?:neither|na|naa|न|ना)\\s+(${M})(?:\\s+(?:songs?|gaa?ne|ho|hon|हो|हों))?\\s*(?:,\\s*)?(?:aur\\s+|और\\s+)?(?:nor|na|naa|न|ना)\\s+(${M})`, "giu");
const LINK = "(?:songs?|music|ga+n[aeo]n?|geet|wal[aei]|wa+l[aei]|va+l[aei]|typ?e?|jais[aei]|k|ka|ke|ki|ko|se|me|mein|main|bhasha|language|mood|bhi|bilkul|ekdum|please|pls|yaar|aaj|abhi|ab|itn[aei]|zy?ada|jyada|film|movie|awa+[zj]|aawa+[zj]|voice|sunn[ae]|mann?|pasand|mujhe|गान[ाेों]+|गीत|वाल[ाेी]|जैस[ाेी]|टाइप|का|के|की|को|से|में|भाषा|मूड|भी|बिल्कुल|बिलकुल|प्लीज़|यार|आज|अभी|अब|इतन[ाेी]|ज़्यादा|ज़्यादा|ज्यादा|फ़िल्म|फ़िल्म|फिल्म|आवाज़|आवाज़|आवाज|सुनन[ाे]|मन|पसंद|मुझे)\\s+";
const NAHI = "nahi+n?|nhi+n?|nai(?=\\s*(?:$|[,.!]|chahi|sun|baj|lag|do\\s|de))|nahee|mat|नहीं|नही|मत|नको|nako", GONE = "(?:k|ke|के)\\s+(?:alawa|ala+va|ilawa|siwa|siva|sivay|siway|bina|bagair|अलावा|सिवा|सिवाय|बिना|बग़ैर|बगैर)|(?:ko\\s+|को\\s+)?(?:chh?od(?:\\s?(?:ke|kar|k|do|kr))?|chh?odo|chh?odkar|छोड़\\s?(?:कर|के|दो)|छोड़\\s?(?:कर|के|दो)|छोड़ो|छोड़ो|hata\\s?(?:o|ke|kar|do)|हटा\\s?(?:ओ|कर|के|दो))";
const NA = "(?:na|naa|न|ना)\\s+(?:ho|hon|hone|do|dena|baja\\S*|laga\\S*|suna\\S*|chala\\S*|हो|हों|दो|देना|बजा\\S*|लगा\\S*|सुना\\S*)";
const AFTER = new RegExp(`(${M}(?:(?:${OR}|${SAME_KIND})${M})*)\\s+(?:${LINK}){0,5}?(?:(${NAHI})|(${GONE})|(?:${NA}))${END}`, "giu");
/** "Sirf hindi nahi" is "not only Hindi" */
const ONLY = /(?<![\p{L}\p{M}])(?:sirf|only|just|kewal|keval|सिर्फ़|सिर्फ़|सिर्फ|केवल)\s+$/iu;
/** "Hindi nahi to punjabi", "hindi nahi hai kya", "hindi nahi mila", "main khush nahi hoon": no wish either */
const NAHI_NO_WISH = /^\s*(?:toh?|तो|hai|hain|tha|the|hu|hun|hoon|mil\S*|aa?[ty]\S*|dikh\S*|है|हैं|था|थे|हूँ|हूं|मिल\S*|आत\S*|दिख\S*)(?![\p{L}\p{M}])/iu, STILL = /(?<![\p{L}\p{M}])(?:jo|जो)\s+(?:\S+\s+){0,3}$/iu, MIND = /(?:mann?|pasand|मन|पसंद)\s+\S+$/iu;
/** "Hindi ke alawa punjabi bhi" is "Punjabi too" */
const TOO = new RegExp(`^\\s*(?:\\S+\\s+){0,2}?${M}\\s+(?:\\S+\\s+)?(?:bhi|too|also|भी)${END}`, "iu");
const NAMED_AFTER = new RegExp(`\\s(?:${LINK}){0,2}(?:(?:${NAHI})|(?:${GONE}))${END}`, "giu"), NAMED_BEFORE = new RegExp(`${START}(?:(?:${NOT})${FILL}{0,4}|(?:bina|बिना)\\s+)`, "giu");
/** Words that no singer's name is, though somebody may be called so */
const NO_NAME = new Set("mann dil pyaar pyar love more music songs song gaana gaane geet kuch koi aur bhi sab bahut time mood good great only just sure please want like this that them those these what much many very other type wala wale wali purana purane naya naye worries problem idea matter clue need chahiye yaar bhai mujhe mera meri apna kisi baat karna accha achha theek pasand".split(" "));

/** "Bas Yaaron aur Pal chhod ke": which songs shall not come. Only names that we have, of the singers and films of the wish */
const TITLES_AFTER = new RegExp(`${START}(?:(?:${NAHI})|(?:${GONE}))${END}`, "giu"), TITLES_BEFORE = /(?<![\p{L}\p{M}])(?:except(?:\s+for)?|excluding|without|other\s+than|apart\s+from|but\s+not|not|no|minus|bina|बिना)\s+/giu, AND = /\s+(?:aur|and|or|ya|nor|&|और|या)\s+|\s*[,&]\s*/iu, STARTS_AS = /(?<![\p{L}\p{M}])(?:likes?|similar|same|usi|isi|wahi|jais[aei]|types?|vibes?|जैस[ाेी]|उसी|इसी|वही)(?![\p{L}\p{M}])/iu;
function songsOut(wish: string, plan: Plan, names: Names): string[] {
  const singers = [...plan.singers, ...plan.composers].flatMap((n) => names.singer(n)), films = plan.films.flatMap((n) => names.film(n)), out = new Set<string>(), some = singers.length + films.length > 0;
  // Three times "not" and six names each are enough. The search over the names takes a moment
  /** The longest run of words at this end of the part that is a title */
  const take = (part: string, atEnd: boolean): boolean => {
    const words = part.trim().split(/\s+/).filter(Boolean);
    for (let n = Math.min(7, words.length); n > 0; n--) {
      const some_ = atEnd ? words.slice(-n) : words.slice(0, n), text = some_.join(" ");
      if (some_.every((w) => NO_NAME.has(w.toLowerCase())) || (n === 1 && (!some || fold(text).length < 3)) || names.sings(text)) continue;
      const got = names.titled(text, singers, films);
      if (got.length) { got.forEach((b) => out.add(b)); return true; }
    }
    return false;
  };
  const text = wish.normalize("NFC").replace(/["“”„]/g, " ");
  for (const m of [...text.matchAll(TITLES_AFTER)].slice(0, 3)) for (const part of (text.slice(0, m.index).split(/[.;!?।]/u).at(-1) ?? "").split(AND).slice(-6).reverse()) if (!take(part.replace(/\s+(?:ko|को)\s*$/iu, ""), true)) break;
  for (const m of [...text.matchAll(TITLES_BEFORE)].slice(0, 3)) for (const part of (text.slice(m.index + m[0].length).split(/[.;!?।]/u)[0] ?? "").split(AND).slice(0, 6)) if (!take(part, false)) break;
  return [...out];
}

/** "No aarti": the songs of our list that are one, by hand */
const AARTIS = ["Ganpati Aarti", "Jai Ganesh Deva", "Shendur Laal Chadhayo", "Sukhkarta Dukhharta", "Om Jai Jagdish Hare", "Aarti"].map(baseTitle);

/** ours: singers and films whose songs the wish asks for: "lucky ali ke gaane laga do" */
interface Read { wished: Thing[]; not: Thing[]; ours: Thing[] }
const SONG_WORD = "(?:songs?|music|tracks?|ga+n[aeo]n?|geet|nagm[aey]+|गान[ाेों]+|गीतों?)";
const THEIRS = new RegExp(`(${M})\\s+(?:(?:ji|k|k[aei]|['’]?s|film|movie|जी|क[ाेी]|फ़िल्म|फिल्म)\\s+){0,3}(?:[\\p{L}\\p{M}\\ue000-\\uf8ff]+\\s+)?${SONG_WORD}${END}|${START}(?:${SONG_WORD}\\s+(?:sung\\s+)?(?:by|of|from)|play(?:\\s+some)?)\\s+(${M})`, "giu");
/** "Lucky Ali ke gaane bahut sun liye": enough of them */
const ENOUGH = /^\s*(?:\S+\s+)?(?:bahut|bohot|bohut|kaa?fi|enough|already|heard|sun\s+(?:li|chuk)\S*|बहुत|काफ़ी|काफी|सुन\s+(?:लि|चुक)\S*)(?![\p{L}\p{M}])/iu, HEARD = /(?<![\p{L}\p{M}])(?:heard|listened|enough|already|tired|bored|sick)\s+(?:[^\s,.;!?।]+\s+){0,4}$/iu;

/** The things that a wish names, on either side of a "not" */
export function read(wish: string, plan: Plan, names?: Names): Read {
  const things: Thing[] = [], sign = (thing: Thing) => ` ${String.fromCodePoint(0xe000 + things.push(thing) - 1)} `;
  // Names first: "No Love" may be a song, and "Bina" a singer. What stands in quotation marks is a name too
  let words = wish.normalize("NFC").toLowerCase().replace(/[“”„«»]/g, "\"").replace(/"[^"]{1,80}"/g, (all) => (plan.films.concat(plan.notFilms, plan.singers, plan.notSingers).some((n) => fold(n) === fold(all)) ? all.replace(/"/g, " ") : sign({ is: "song" })))
    .replace(/\bw\/o\b/g, "without").replace(/([,.;!?।()"/&])/g, " $1 ").trim().split(/\s+/);
  const put = (name: string, thing: Thing, parts: boolean) => {
    const whole = fold(name), frame = bones(whole), long = name.split(/\s+/).length + 1, some = parts ? new Set(name.split(/\s+/).map(fold).filter((w) => w.length >= 4)) : new Set<string>();
    // Our letters make one k of "KK", and "k" is a small word in many a wish
    if (whole.length < 2) { const short = name.trim().toLowerCase(); if (short.length > 1) words = words.map((w) => (w === short ? sign(thing).trim() : w)); return; }
    for (let at = 0; at < words.length; at++) {
      if (!fold(words[at] ?? "")) continue; // a comma or a sign before a name stays
      const most = Math.min(long, words.length - at), upTo = Array.from({ length: most }, (_, i) => i + 1), part = (n: number) => words.slice(at, at + n);
      // The same letters, then words of the name ("honey singh"), then the same frame of consonants, the shortest first: it does not see that "nahin" stands behind
      const n = upTo.find((n) => fold(part(n).join(" ")) === whole) ?? (parts ? upTo.findLast((n) => part(n).every((w) => some.has(fold(w)))) : undefined) ?? upTo.find((n) => frame.length >= 3 && (n > 1 || !parts) && bones(fold(part(n).join(" "))) === frame);
      if (n) words = [...words.slice(0, at), sign(thing).trim(), ...words.slice(at + n)];
    }
  };
  for (const name of [plan.like, plan.title]) if (name) put(name, { is: "song" }, false);
  for (const name of [...plan.films, ...plan.notFilms]) put(name, { is: "film", of: [name] }, false);
  for (const name of [...plan.singers, ...plan.composers, ...plan.notSingers, plan.by].filter(Boolean)) put(name, { is: "singer", of: [name] }, true);
  let text = ` ${words.join(" ")} `;
  const mark = (pattern: RegExp, thing: (all: string, n: string) => Thing | null) => { text = text.replace(pattern, (all: string, n: unknown) => { const t = thing(all, typeof n === "string" ? n : ""); return t ? sign(t).trim() : all; }); };
  for (const [code, ways] of LANGUAGE) mark(word(ways), () => ({ is: "language", of: code === "en" ? ["en", "wo"] : [code] }));
  for (const [of, ways] of MOOD) mark(word(ways), () => ({ is: "mood", of }));
  const year = (n: string) => { const y = Number(n); return y > 1900 && y < 2100 ? y : 0; };
  mark(word("(?:before|pre)\\s+(\\d{4})"), (_, n) => (year(n) ? { is: "years", of: [0, year(n) - 1] } : null));
  mark(word("(?:after|post)\\s+(\\d{4})"), (_, n) => (year(n) ? { is: "years", of: [year(n) + 1, 9999] } : null));
  mark(word("(\\d{4}|\\d0)(?:['’]?s|\\s+(?:ke|के)\\s+(?:dashak|दशक))"), (_, n) => { const y = n.length === 4 ? year(n) : Number(n) + (Number(n) < 30 ? 2000 : 1900); return y ? { is: "years", of: [y, y + 9] } : null; });
  mark(word(Object.keys(DECADES).map((w) => (/^[a-z]/.test(w) ? w : `${w}\\s+के\\s+दशक`)).join("|")), (all) => { const y = DECADES[all.split(/\s/)[0] ?? ""]; return y ? { is: "years", of: [y, y + 9] } : null; });
  mark(word("old|oldies|puran[aei]|vintage|retro|पुरान[ाेी]"), () => ({ is: "years", of: OLD }));
  mark(word("new|latest|modern|nay[aei]|नय[ाेी]|नए"), () => ({ is: "years", of: NEW }));
  mark(word("remix(?:es|ed)?|lo\\s?-?fi|covers?|mash\\s?-?ups?|रीमिक्स|लोफाई|लोफ़ाई"), () => ({ is: "original" }));
  mark(word("aa?ra?ti(?:yan|yaan|s)?|aarthi|आरती|आरतियाँ|आरतियां"), () => ({ is: "aarti" }));
  mark(word("explicit|vulgar|abusive|dirty|swear\\s+words?|swearing|ga+li(?:yan|yon|yaan)?|ashleel|गाली|गालियाँ|गालियां|अश्लील"), () => ({ is: "clean" }));

  text = text.replace(/\s+/g, " "); // one space each, so that no pattern can try many ways through the same spaces
  // A singer that the model has not written down at all. Only sure names of well known people: whole words, right beside the "not"
  if (names) {
    const known = (w: string[]) => { const name = w.join(" "); return !w.some((x) => NO_NAME.has(x) || !/^[\p{L}\p{M}.]+$/u.test(x)) && fold(name).length >= 4 && names.sings(name); };
    const row = text.trim().split(/\s+/), place = (index: number) => text.slice(0, index).trim().split(/\s+/).filter(Boolean).length;
    const ends = [...text.matchAll(NAMED_AFTER)].map((m) => place(m.index + 1)), starts = [...text.matchAll(NAMED_BEFORE)].filter((m) => !NO_WISH.test(text.slice(0, m.index))).map((m) => place(m.index + m[0].length));
    const spans: [number, number][] = [...starts.flatMap((at) => [3, 2, 1].map((n): [number, number] => [at, at + n])), ...ends.flatMap((e) => [3, 2, 1].map((n): [number, number] => [e - n, e]))];
    for (const [a, b] of spans) {
      if (a < 0 || b > row.length || !known(row.slice(a, b))) continue;
      text = ` ${[...row.slice(0, a), sign({ is: "singer", of: [row.slice(a, b).join(" ")] }).trim(), ...row.slice(b)].join(" ")} `;
      break;
    }
  }

  const negated = new Set<number>(), number = (c: string) => (c.codePointAt(0) ?? 0) - 0xe000, signs = (group: string) => [...group].filter((c) => new RegExp(M, "u").test(c)).map(number);
  /** "No rap and hindi please": "and" goes on only among things of one kind */
  const take = (group: string, last = false) => {
    let parts = group.split(new RegExp(SAME_KIND, "iu"));
    if (parts.length > 1 && new Set(signs(group).map((i) => things[i]?.is)).size > 1) parts = last ? parts.slice(-1) : parts.slice(0, 1);
    for (const part of parts) for (const i of signs(part)) negated.add(i);
  };
  for (const m of text.matchAll(BEFORE)) if (!NO_WISH.test(text.slice(0, m.index)) || /\s(?:fan|into|fond|interested|keen)\s/iu.test(m[0])) take(m[1] ?? "");
  for (const m of text.matchAll(HINDI_BEFORE)) take(m[1] ?? "");
  for (const m of text.matchAll(NEITHER)) for (const g of m.slice(1, 3)) take(g ?? "");
  for (const m of text.matchAll(AFTER)) {
    const before = text.slice(0, m.index), after = text.slice(m.index + m[0].length);
    if (m[2] && (ONLY.test(before) || (NAHI_NO_WISH.test(after) && !STILL.test(before) && !MIND.test(m[0])))) continue;
    if (m[3] && TOO.test(after)) continue;
    take(m[1] ?? "", true);
  }
  // Signs stand in the order of the lists above, so ask the text which of them are left in it
  const left = signs(text), theirs = [...text.matchAll(THEIRS)].filter((m) => !ENOUGH.test(text.slice(m.index + m[0].length)) && !HEARD.test(text.slice(0, m.index))).flatMap((m) => signs(m[1] ?? m[2] ?? ""));
  return { ours: theirs.flatMap((i) => { const t = things[i]; return t && !negated.has(i) ? [t] : []; }), wished: left.flatMap((i) => { const t = things[i]; return t && !negated.has(i) ? [t] : []; }), not: left.flatMap((i) => { const t = things[i]; return t && negated.has(i) ? [t] : []; }) };
}

const of = (things: Thing[], is: "language" | "mood" | "singer" | "film"): string[] => things.flatMap((t) => (t.is === is ? t.of : []));
const less = (all: string[], out: string[]): string[] => { const gone = new Set(out.map(fold)); return all.filter((x) => !gone.has(fold(x))); };
const more = (all: string[], others: string[]): string[] => [...all, ...less(others, all)];

/** The languages that a wish names, wanted or not */
export const named = (wish: string, plan: Plan): string[] => { const { wished, not } = read(wish, plan); return of([...wished, ...not], "language"); };
/** The labels of ours that these words name */
export const moodsNamed = (words: string, plan: Plan): string[][] => { const { wished, not } = read(words, plan); return [...wished, ...not].flatMap((t) => (t.is === "mood" ? [t.of] : [])); };
export const speaksOfTime = (wish: string): boolean => TIME.test(wish);

/** "Lucky Ali ke gaane laga do, bas Ek Pal Ka Jeena mat lagana": the "not" stands beside the title, and a model put it to the singer. The singer, or the film, is what the wish wants */
function notTheTitle(names: Names, plan: Plan, wish: string): Plan {
  if (plan.kind === "other" || !(plan.notSingers.length || plan.notFilms.length)) return plan;
  if (!songsOut(wish, { ...plan, singers: [...plan.singers, ...plan.notSingers], films: [...plan.films, ...plan.notFilms] }, names).length) return plan;
  const { ours } = read(wish.replace(/(\p{L})(['’]s)(?!\p{L})/giu, "$1 $2"), plan, names), here = (all: string[], is: "singer" | "film") => { const gone = less(all, of(ours, is)); return all.filter((x) => !gone.includes(x)); };
  const singers = here(plan.notSingers, "singer"), films = here(plan.notFilms, "film");
  return { ...plan, singers: more(plan.singers, singers), notSingers: less(plan.notSingers, singers), films: more(plan.films, films), notFilms: less(plan.notFilms, films) };
}

/** The plan without anything that the wish, or one before it in this talk, has said no to. Named without a "not" in the new wish it is welcome again */
export function withNots(names: Names, plan: Plan, wish: string, before?: { plan: Plan; nots?: Nots }): { plan: Plan; nots: Nots } {
  plan = notTheTitle(names, plan, wish);
  // A song that shall not come is no song to start from either, unless the wish says "like" of it
  const songs = plan.kind === "other" ? [] : songsOut(wish, plan, names), is = (title: string) => title !== "" && !STARTS_AS.test(wish) && songs.some((b) => fold(title) === b || terms(title).some((_, i, all) => fold(all.slice(i).join(" ")) === b || fold(all.slice(0, i + 1).join(" ")) === b));
  if (is(plan.like)) plan = { ...plan, like: "", by: "", same: [], singers: plan.singers.length || !plan.by ? plan.singers : [plan.by] };
  if (is(plan.title)) plan = { ...plan, title: "" };
  const { wished, not } = read(wish, plan, names), had = before?.nots ?? NO_NOTS, gone = [...new Set([...songs, ...(not.some((t) => t.is === "aarti") ? AARTIS : []), ...(had.songs ?? [])])];
  const asked = of(wished, "language"), out = less([...of(not, "language"), ...less(before?.plan.notLanguages ?? [], asked)], asked);
  const singers = less(of(not, "singer"), of(wished, "singer")), films = less(of(not, "film"), of(wished, "film"));
  const oldSingers = less(before?.plan.notSingers ?? [], of(wished, "singer")), oldFilms = less(before?.plan.notFilms ?? [], of(wished, "film"));
  const moods = less([...new Set([...of(not, "mood"), ...had.moods])], of(wished, "mood"));
  const span = (things: Thing[]) => things.flatMap((t) => (t.is === "years" ? [t.of] : [])), years = [...span(not), ...(span(wished).length ? [] : had.years)].filter(([from, to], i, all) => all.findIndex(([a, b]) => a === from && b === to) === i);
  const within = years.some(([from, to]) => (plan.from || plan.to) && (plan.from || 0) >= from && (plan.to || 9999) <= to);
  const says = new Set([...out, ...(plan.notLanguages)]), notSingers = more(more(plan.notSingers, singers), oldSingers), notFilms = more(more(plan.notFilms, films), oldFilms);
  // The model writes a language down on both sides now and then. Then the "not" counts, unless the wish names it without one
  const notLanguages = LANGUAGES.filter((l) => says.has(l) && !(asked.includes(l) && !out.includes(l) && plan.languages.includes(l)));
  return {
    plan: {
      ...plan, notLanguages, languages: plan.languages.filter((l) => !notLanguages.includes(l as (typeof LANGUAGES)[number])), moods: plan.moods.filter((m) => !moods.includes(m)),
      singers: less(plan.singers, notSingers), composers: less(plan.composers, singers), notSingers, films: less(plan.films, notFilms), notFilms, ...(within ? { from: 0, to: 0 } : {}),
      original: plan.original || not.some((t) => t.is === "original"), clean: plan.clean || not.some((t) => t.is === "clean"),
      // A mood that is not wanted is no word to look for either
      words: not.length ? plan.words.split(" ").filter((w) => { const { wished: [t] } = read(w, { ...plan, like: "", title: "" }); return !t || !(t.is === "mood" ? t.of.some((m) => moods.includes(m)) : t.is === "language" && t.of.some((l) => out.includes(l))); }).join(" ") : plan.words,
    },
    nots: { moods, years, ...(gone.length ? { songs: gone } : {}) },
  };
}

/** Does a sentence say that the songs are what the wish did not want? */
/** "Soft songs for a wet day" describes, and names no label of ours */
const SOFT = /(?<![\p{L}\p{M}])(?:soft|slow|beautiful|lovely|nice)(?![\p{L}\p{M}])/giu;
export function claims(text: string, plan: Plan, nots: Nots, /** The moods of the songs that are shown */ songs?: readonly (readonly string[])[]): boolean {
  const { wished, not } = read(text, plan), all = [...wished, ...not], both = read(text.replace(SOFT, " "), plan), said = of([...both.wished, ...both.not], "mood");
  // Three of the songs have one of the moods that it names, and none of these moods is on no song at all
  if (songs && said.length && (songs.filter((m) => m.some((x) => said.includes(x))).length < Math.min(3, songs.length) || said.some((x) => !songs.some((m) => m.includes(x))))) return true;
  return of(all, "language").some((l) => plan.notLanguages.includes(l) && !plan.languages.includes(l)) || of(all, "mood").some((m) => nots.moods.includes(m) && !plan.moods.includes(m))
    || all.some((t) => t.is === "years" && nots.years.some(([from, to]) => t.of[0] === from && t.of[1] === to));
}

// ---- A further wish changes only what it says

const TIME = /\d{2}|[०-९]{2}|(?<![\p{L}\p{M}])(?:old(?:er|ies)?|new(?:er)?|latest|recent|modern|classic|retro|vintage|years?|decades?|era|times?|eighties|nineties|sixties|seventies|puran[aei]|nay[aei]|na[iy]+|sa+l|zaman[aei]|jaman[aei]|daur|dashak|aa?j\s?kal|pehl[aei]|baad|पुरान[ाेी]|नय[ाेी]|नए|नई|साल|ज़मान[ाेी]|ज़मान[ाेी]|जमान[ाेी]|दौर|दशक|आजकल|पहल[ाेी]|बाद)(?![\p{L}\p{M}])/iu;
const PERSON = /(?<![\p{L}\p{M}])(?:him|her|them|his|he|she|singers?|artists?|voices?|duets?|composers?|(?:some|any)(?:one|body)|else|anything|everyone|kisi|dusr[aei]|doosr[aei]|gayak|gayika|sab|all|isk[aeo]|usk[aeo]|unk[aeo]|ink[aeo]|किसी|दूसर[ाेी]|गायक|गायिका|उसक[ाेी]|उनक[ाेी]|इनक[ाेी]|इसक[ाेी]|सब)(?![\p{L}\p{M}])/iu;
const AFRESH = /(?<![\p{L}\p{M}])(?:songs?|music|ga+n[aeo]n?|geet|instead|forget|never\s?mind|leave|chh?odo|rehne|start|गान[ाेों]+|गीत|छोड़ो|रहने)(?![\p{L}\p{M}])/iu;
const SOMEBODY_ELSE = /(?<![\p{L}\p{M}])(?:(?:not|no|without|except)\s+(?:him|her|them|this\s+(?:singer|guy|one|artist)|that\s+(?:singer|guy|artist))|(?:some|any)(?:one|body)\s+else|(?:different|another|other)\s+(?:singers?|artists?|voices?)|(?:kisi|koi)\s+(?:aur|or|dusr[aei]|doosr[aei])\s+(?:k[aei]|singer|gayak|gayika|ki)|(?:isk[aeo]|usk[aeo]|unk[aeo]|ink[aeo]|inhe|unhe)\s+(?:\S+\s+){0,2}(?:nahi+n?|nhi|mat)|किसी\s+(?:और|दूसर[ाेी])\s+(?:का|की|के|गायक|सिंगर)|(?:उनक[ाेी]|इनक[ाेी]|उसक[ाेी]|इसक[ाेी])\s+(?:\S+\s+){0,2}(?:नहीं|मत))(?![\p{L}\p{M}])/iu;
const FEW_WORDS = 6;

export const afresh = (wish: string): boolean => AFRESH.test(wish);
/** "In tamil", "kuch aur, sad nahi": what the talk had before and this wish does not speak of stays, also where the model has forgotten it or thought of something else */
export function goneOn(plan: Plan, wish: string, before: Plan): Plan {
  if (plan.kind === "other") return plan;
  const names = (p: Plan) => [...p.singers, ...p.composers, ...p.films, p.like, p.title].filter(Boolean), old = names(before);
  let next = plan;
  if (SOMEBODY_ELSE.test(wish) && before.singers.length) {
    const gone = plan.singers.length ? plan.singers.filter((n) => less(before.singers, [n]).length < before.singers.length) : before.singers;
    next = { ...next, singers: less(plan.singers, gone), notSingers: more(plan.notSingers, gone) };
  }
  if (less(names(next), old).length) return next; // it names somebody or something new
  if (!TIME.test(wish) && (before.from || before.to)) next = { ...next, from: before.from, to: before.to };
  const { wished, not } = read(wish, plan), named = [...wished, ...not];
  if (AFRESH.test(wish) || wish.trim().split(/\s+/).length > FEW_WORDS) return next;
  if (!named.some((t) => t.is === "language") && before.languages.length) next = { ...next, languages: before.languages };
  if (!next.moods.length && !named.some((t) => t.is === "mood")) next = { ...next, moods: before.moods };
  if (!PERSON.test(wish)) {
    if (!next.singers.length) next = { ...next, singers: less(before.singers, next.notSingers) };
    if (!next.composers.length) next = { ...next, composers: before.composers };
  }
  if (!next.like && !next.title && before.like) next = { ...next, like: before.like, by: before.by, same: before.same, taste: next.taste || before.taste };
  if (!next.films.length && !/(?<!\p{L})(?:films?|movies?|फ़िल्म|फिल्म)/iu.test(wish)) next = { ...next, films: less(before.films, next.notFilms) };
  return names(next).length || next.languages.length || next.moods.length || next.from || next.to ? { ...next, kind: "songs" } : next;
}
