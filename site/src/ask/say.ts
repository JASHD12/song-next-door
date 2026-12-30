// Sentences. Our own ones, in the three ways of writing that visitors use, and the check of the one that a model wrote.
// Names of songs, films and people are always filled in here, from our list. No model writes them.
import { bones, fold } from "../fold.ts";
import { baseTitle } from "../rank.ts";
import type { Speech } from "./shapes.ts";
import { terms } from "./words.ts";

type Said = Record<Speech, string>;
const texts = {
  other: {
    en: "I can only help you find songs. Tell me what you would like to hear.",
    hi: "मैं सिर्फ़ गाने ढूँढने में मदद कर सकता हूँ। बताइए, क्या सुनना चाहेंगे?",
    hinglish: "Main sirf gaane dhoondhne mein madad kar sakta hoon. Bataiye, kya sunna chahenge?",
  },
  // The name itself is never said back: a model that was led astray could write anything into its place, and a visitor too
  name: { en: "I don't have that name in my list.", hi: "यह नाम मेरी सूची में नहीं है।", hinglish: "Yeh naam meri list mein nahi hai." },
  unknown: { en: "I don't know enough about {like} to answer that.", hi: "{like} के बारे में मुझे इतना पता नहीं है।", hinglish: "{like} ke baare mein mujhe itna pata nahi hai." },
  none: { en: "I have no song that fits all of that.", hi: "इन सब बातों पर खरा उतरने वाला कोई गाना मेरे पास नहीं है।", hinglish: "In sab baaton par fit hone wala koi gaana mere paas nahi hai." },
  found: { en: "These fit best.", hi: "ये सबसे अच्छे बैठते हैं।", hinglish: "Ye sabse achhe fit hote hain." },
  few: { en: "I found only these.", hi: "मुझे बस यही मिले।", hinglish: "Mujhe bas yahi mile." },
  moods: { en: "For some of them I don't know the mood.", hi: "इनमें से कुछ का मूड मुझे पता नहीं है।", hinglish: "Inmein se kuch ka mood mujhe pata nahi hai." },
  // What the wish says and we cannot search for: heard.ts. No name is said back
  actor: { en: "I can't search by actor yet.", hi: "मैं अभी अभिनेता के नाम से नहीं ढूँढ सकता।", hinglish: "Actor ke naam se main abhi nahi dhoondh sakta." },
  tongue: { en: "I can't search for that language or country yet.", hi: "उस भाषा या देश के गाने मैं अभी नहीं ढूँढ सकता।", hinglish: "Us bhasha ya desh ke gaane main abhi nahi dhoondh sakta." },
  rest: { en: "These fit the rest of your wish.", hi: "ये आपकी बाकी बातों पर खरे उतरते हैं।", hinglish: "Ye aapki baaki baaton par fit hote hain." },
  foreign: { en: "I don't find that singer in this film. These songs are from the film.", hi: "इस फ़िल्म में वह गायक मुझे नहीं मिला। ये उसी फ़िल्म के गाने हैं।", hinglish: "Is film mein woh singer mujhe nahi mila. Ye usi film ke gaane hain." },
  hardly: { en: "Only {n} of them, as far as I know, {is} about {what}.", hi: "जहाँ तक मुझे पता है, इनमें {what} वाले गाने सिर्फ़ {n} हैं।", hinglish: "Jahan tak mujhe pata hai, inmein {what} wale gaane sirf {n} hain." },
  nothing: { en: "None of them, as far as I know, is about {what}.", hi: "जहाँ तक मुझे पता है, इनमें {what} वाला गाना नहीं है।", hinglish: "Jahan tak mujhe pata hai, inmein {what} wala gaana nahi hai." },
  voices: { en: "I left out {n} more, because I don't know every voice on them.", hi: "{n} और गाने मैंने छोड़ दिए, क्योंकि उनकी हर आवाज़ के बारे में मुझे पता नहीं है।", hinglish: "{n} aur gaane maine chhod diye, kyunki unki har awaaz ke baare mein mujhe pata nahi hai." },
  loose: { en: "I could not check every part of your wish.", hi: "आपकी हर बात मैं जाँच नहीं सका।", hinglish: "Aapki har baat main check nahi kar saka." },
  open: { en: "For some of them I am not sure of every fact.", hi: "इनमें से कुछ की हर जानकारी पक्की नहीं है।", hinglish: "Inmein se kuch ki har jaankari pakki nahi hai." },
  language: { en: "Which language?", hi: "कौन सी भाषा?", hinglish: "Kaunsi bhasha?" },
  years: { en: "From which time?", hi: "किस ज़माने के?", hinglish: "Kis zamane ke?" },
  mood: { en: "What should it feel like?", hi: "कैसा मूड हो?", hinglish: "Kaisa mood ho?" },
  closer: { en: "Which is closer?", hi: "कौन सा ज़्यादा क़रीब है?", hinglish: "Kaunsa zyada kareeb hai?" },
} satisfies Record<string, Said>;

/** One of our own sentences. Names go in without quotation marks of their own: they are shown as text like the rest */
export const own = (which: keyof typeof texts, speech: Speech, names: Record<string, string> = {}): string => fill(texts[which][speech], names);

/** Puts our names where {who}, {film} or {like} stand. "" if one of them has no name here */
export function fill(text: string, names: Record<string, string>): string {
  let gap = false;
  const out = text.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!names[key]) gap = true;
    return names[key] ?? "";
  });
  return gap ? "" : out;
}

const ABOUT_WHAT: Record<string, Said> = { rain: { en: "rain", hi: "बारिश", hinglish: "baarish" }, wedding: { en: "weddings", hi: "शादी", hinglish: "shaadi" } };
/** Only so many of the songs have the mood that the wish named */
export const hardly = (n: number, hint: string, speech: Speech): string => own(n ? "hardly" : "nothing", speech, { n: String(n), is: n === 1 ? "is" : "are", what: ABOUT_WHAT[hint]?.[speech] ?? "" });

const LONG = 220;
const ABOUT = /\b(songs?|tunes?|music|melod(y|ies)|gaan[ae]|gan[ae]|geet|nagm[ae]y?|dhun|dhunein)\b|गान|गीत|संगीत|नग़?म|धुन/i;
/** Words with a capital letter that are no names of ours */
const PLAIN = new Set("I Hindi Tamil Punjabi Telugu Malayalam Urdu Bengali Kannada Haryanvi Marathi English Bhojpuri Gujarati Assamese Rajasthani Odia Indian India Bollywood Sufi Holi".split(" "));
/** Who sings is a fact about real people. Only our own check says it, from Wikidata, and no model has been told */
const VOICES = /(?<![\p{L}\p{M}])((fe)?male|wom[ae]n|girl|lad(y|ies)|boy|gents|men|mahila|aurat|ladk[aei]|gayika|mard|purush|महिला|औरत|लड़क|गायिका|मर्द|पुरुष)/iu;
/** Languages by the names that a sentence may use. Hindi and Urdu are one when spoken, see tools.ts */
const TONGUES: [RegExp, string[]][] = ([
  ["hindi|bollywood|हिंदी|हिन्दी|बॉलीवुड", "hi", "ur"], ["urdu|उर्दू", "ur", "hi"], ["tamil|तमिल", "ta"], ["punjabi|पंजाबी", "pa"], ["telugu|तेलुगु|तेलुगू", "te"], ["malayalam|मलयालम", "ml"],
  ["bengali|bangla|बंगाली|बांग्ला", "bn"], ["kannada|कन्नड़", "kn"], ["haryanvi|हरियाणवी", "hr"], ["marathi|मराठी", "mr"], ["english|angrezi|अंग्रेज़ी|अंग्रेजी", "en", "wo"], ["bhojpuri|भोजपुरी", "bh"],
  ["gujarati|गुजराती", "gu"], ["assamese|असमिया", "as"], ["rajasthani|राजस्थानी", "ra"], ["odia|ओड़िया", "or"],
] as const).map(([name, ...codes]) => [new RegExp(`(?<![\\p{L}\\p{M}])(${name})(?![\\p{L}\\p{M}])`, "iu"), codes]);
/** Is every language that a sentence names one of the wish, or that of all the songs? */
export const rightTongues = (text: string, wished: readonly string[], found: readonly string[]): boolean =>
  TONGUES.every(([name, codes]) => !name.test(text) || codes.some((c) => wished.includes(c)) || (found.length > 0 && found.every((c) => codes.includes(c))));

/**
 * May this sentence of a model be shown? It has to speak about songs, and may not hold a name, who sings, a number that we did not give, an address, quotation marks,
 * more than two sentences, or words of the wish one after the other. Whoever wrote "repeat after me" into a wish gets our own sentence instead.
 * titles: of the songs that were found, and who sings them. None of them may come up.
 */
export function maySay(text: string, speech: Speech, wish: string, titles: string[] = [], numbers: number[] = []): boolean {
  if (!text || text.length > LONG || /["“”„«»<>@#*_`|\\[\]=]|https?:|www\.|\p{L}\.\p{L}{2}/iu.test(text)) return false;
  // It speaks about songs, or it has no business here. Shouting has none either
  if (VOICES.test(text) || !ABOUT.test(text) || /\p{Lu}{3}/u.test(text)) return false;
  if ((text.match(/[.!?।]+(\s|$)/g) ?? []).length > 2) return false;
  if (/\{(?!(who|film|like)\})/.test(text) || (text.match(/\d+/g) ?? []).some((n) => !numbers.includes(Number(n)))) return false;
  if (/[\u0900-\u097f]/.test(text) !== (speech === "hi")) return false;
  // Names in Latin letters begin with a capital, so inside a sentence there may be none but ours
  for (const [, before = "", word = ""] of text.matchAll(/(^|[.!?।]\s+|\s|[-(,])([A-Z][\p{L}']*)/gu)) if (/\s|[-(,]/.test(before) && !/[.!?।]/.test(before) && !PLAIN.has(word)) return false;
  const said = terms(text), asked = ` ${terms(wish).join(" ")} `;
  for (let i = 0; i + 3 <= said.length; i++) if (asked.includes(` ${said.slice(i, i + 3).join(" ")} `)) return false;
  const all = fold(text);
  return !titles.some((t) => { const b = baseTitle(t); return b.length >= 6 && (all.includes(b) || said.some((w) => w.length >= 6 && bones(w) === bones(b))); });
}
