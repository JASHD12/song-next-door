// What a wish says and a model may leave out, read by fixed rules after it, like the years in beside.ts and the voices in voice.ts: rain and weddings, which are
// moods of ours, a song that somebody describes by its words, and what we cannot search for at all. The page then says so, and never acts as if it had followed all of it.
import { bones, fold } from "../fold.ts";
import { baseTitle } from "../rank.ts";
import { fresh, signed } from "./beside.ts";
import type { Names } from "./names.ts";
import { afresh, moodsNamed, named, speaksOfTime } from "./not.ts";
import { empty, type Plan } from "./shapes.ts";

/** Moods that a plain word stands for, and days of the year and themes: occasions.json. The songs that have them come first, and no other song is shut out */
export type Hint = "rain" | "wedding" | "patriotic" | "holi" | "diwali" | "eid" | "birthday" | "navratri" | "ganesh" | "janmashtami" | "rakhi" | "christmas" | "newyear" | "lullaby" | "mother" | "home" | "friends" | "bidaai";
/** What a song is about, from our small lists. No label of ours says it, so the page counts them one by one */
export const THEMES: readonly Hint[] = ["lullaby", "mother", "home", "friends", "bidaai"];
/** Languages of which our list has no song, as far as its labels say */
export const LACKING = ["Konkani", "Tulu", "Maithili", "Dogri", "Manipuri", "Santali"] as const;
/**
 * What we have no facts for. actor: our list knows who sings, and not who is seen. tongue: a language or country that it does not tell apart, or one of LACKING.
 * which: a song that is only described, and nobody has recognised it. pace: how fast or hard a song is. time: "their time", and nobody says whose. theme: what a song is about
 */
export type LeftOut = "actor" | "tongue" | "which" | "pace" | "time" | "theme" | (typeof LACKING)[number];

const word = (ways: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${ways})(?![\\p{L}\\p{M}\\p{N}])`.normalize("NFC"), "iu");
const HINTS: [Hint, RegExp][] = [
  ["rain", word("rain(?:s|y|ing)?|monsoons?|ba+ri?sh(?:on|ein|e)?|ba+rsa+t|barsa+t|sa+wan|barkha|mazhai|बारिश(?:ों|ें)?|बरसात|सावन|बरखा|मानसून|पाऊस|மழை|వాన|వర్షం|বৃষ্টি|ಮಳೆ|മഴ|ਮੀਂਹ|વરસાદ")],
  ["wedding", word("weddings?|sha+di|shadi|vivah|haldi|mehn?a?di|sangeet\\s+(?:night|function|ceremony)|bara+t|dulh[ae]n?|varmala|शादी|विवाह|हल्दी|मेह[ंन]?दी|मेंहदी|बारात|दुल्हन|दूल्हा|திருமணம்|పెళ్లి|বিয়ে|ਵਿਆਹ|લગ્ન")],
  // The bride leaves her parents. Nobody wants to dance then
  ["bidaai", word("[vb]ida+y?i|(?:didi|behen|sister|beti|daughter)\\s+(?:ki\\s+)?rukhsati|rukhsati|विदाई|बिदाई|रुख़सती|रुखसती")],
  ["lullaby", word("lori(?:ya+n?)?|lullab(?:y|ies)|thaa?lattu|baby\\s+(?:\\S+\\s+){0,2}sleep|(?:put|get|make)\\s+(?:\\S+\\s+){0,2}(?:baby|kid|son|daughter|child)\\s+(?:to\\s+)?sleep|bacch?[aei]\\s+(?:ko\\s+)?sula\\S*|लोरी|लोरियाँ|(?:बच्चे|बच्ची|बेटे|बेटी)\\s+को\\s+सुला\\S*")],
  ["mother", word("miss(?:ing)?\\s+(?:my\\s+)?(?:mother|mom|mum|mummy|ma+|amma|ammi)|(?:about|for|on)\\s+(?:my\\s+|a\\s+)?(?:mother|mom|mum|mummy|ma+|amma|ammi)(?!\\s*(?:['’]?s\\b|and|&|n\\s+(?:dad|papa)|papa|dad|birthday|who|she|likes?|loves?))|mother['’]?s\\s+day|(?:maa|amma|ammi|mummy)\\s+(?:ke\\s+(?:liye|upar|baare|naam)|ki\\s+ya+d|par|pe|wal[aei])|(?:माँ|मां|मम्मी|अम्मी)\\s+(?:के\\s+(?:लिए|लिये|ऊपर|बारे|नाम)|की\\s+याद|पर|वाल[ाेी])")],
  ["home", word("home\\s?sick|miss(?:ing)?\\s+(?:\\S+\\s+){0,3}(?:home|ghar)|away\\s+from\\s+(?:home|ghar)|ghar\\s+(?:ki\\s+(?:bahut\\s+)?ya+d|se\\s+(?:bahut\\s+)?door)|घर\\s+(?:की\\s+(?:बहुत\\s+)?याद|से\\s+(?:बहुत\\s+)?दूर)")],
  ["friends", word("friendships?|dosti|(?:about|miss(?:ing)?)\\s+(?:my\\s+|old\\s+|best\\s+|college\\s+|school\\s+)*friends?|(?:dost(?:on|o)?|yaa?ron?|friends?)\\s+(?:ki\\s+(?:bahut\\s+)?ya+d|ke\\s+(?:upar|baare)|par\\s+ga+n\\S*)|दोस्ती|दोस्तों?\\s+(?:की\\s+(?:बहुत\\s+)?याद|के\\s+(?:ऊपर|बारे)|पर\\s+गान\\S*)")],
  ["patriotic", word("independence\\s+day|republic\\s+day|15(?:th)?\\s+(?:august|aug|agast)|26(?:th)?\\s+(?:january|jan|janvari)|swatantrata\\s+di[vw]as|gantantra\\s+di[vw]as|15\\s+अगस्त|26\\s+जनवरी|(?:स्वतंत्रता|गणतंत्र)\\s+दिवस")],
  ["holi", word("holi|holika|होली|हॊली")], ["diwali", word("di[wv]ali|deepa[wv]ali|दिवाली|दीवाली|दीपावली|தீபாவளி")], ["eid", word("eid|ईद|عید")], ["birthday", word("birth\\s?-?days?|b-?day|janm?\\s?din|जन्मदिन|जनमदिन|बर्थडे")],
  ["navratri", word("na[wv]ratri|garba|dandiya|नवरात्रि|नवरात्री|गरबा|डांडिया|નવરાત્રી|ગરબા")], ["ganesh", word("ganesh\\s+(?:chaturthi|utsav|pooja|puja|visarjan)|ganpati|ganapati|bap+a(?!\\s+(?:lahiri|raw?al))|बप्पा|गणेश\\s+(?:चतुर्थी|उत्सव|पूजा|विसर्जन)|गणेशोत्सव|गणपति|गणपती")],
  ["janmashtami", word("janmash?tami|dahi\\s+handi|जन्माष्टमी|दही\\s+हांडी")], ["rakhi", word("rakhi|raksha\\s?bandhan|राखी|रक्षा\\s?बंधन|रक्षाबंधन")], ["christmas", word("christmas|x-?mas|क्रिसमस")], ["newyear", word("new\\s+year(?:['’]?s)?(?:\\s+eve)?|naya\\s+sa+l|naye\\s+sa+l|न(?:या|ए|ये)\\s+साल")],
];
const NOT = /(?<![\p{L}\p{M}])(?:no|not|never|without|don['’]?t|bina|बिना)\s+(?:\S+\s+){0,2}$/iu, NOT_AFTER = /^\s*(?:[^\s,.;!?।]+\s+){0,2}(?:nahi|nahin|mat|नहीं|मत)(?![\p{L}\p{M}])/iu;
/** Names of songs, films and singers do not count: "Baarish" is a song too */
export function hintsIn(wish: string, plan: Plan): Hint[] {
  const words = signed(wish, plan);
  return HINTS.flatMap(([hint, pattern]) => {
    const at = pattern.exec(words);
    return at && !NOT.test(words.slice(0, at.index)) && !NOT_AFTER.test(words.slice(at.index + at[0].length)) ? [hint] : [];
  });
}

/** Well known actors, by hand: facts about who plays in a film are an idea for later (docs/AI.md). Whoever sings a lot too is not here */
const ACTORS = word([
  "sha+h?\\s?rukh(?:\\s+khan)?|srk|शाहरुख(?:\\s+(?:खान|ख़ान))?|sal+ma+n\\s+khan|सलमान\\s+(?:खान|ख़ान)|a+mir\\s+khan|आमिर\\s+(?:खान|ख़ान)|saif\\s+ali\\s+khan|irr?fan\\s+khan|akshay\\s+kumar|अक्षय\\s+कुमार|ajay\\s+dev(?:gn|gan)|hrithik(?:\\s+roshan)?|ऋतिक(?:\\s+रोशन)?",
  "ranbir(?:\\s+kapoor)?|रणबीर(?:\\s+कपूर)?|ranveer\\s+singh|रणवीर\\s+सिंह|sha+hid\\s+kapoor|varun\\s+dhawan|sid+harth\\s+malhotra|kartik\\s+a+r?yan|vicky\\s+kaushal|tiger\\s+shroff|sushant\\s+singh(?:\\s+rajput)?|john\\s+abraham|em?ran\\s+hashmi|सुशांत\\s+सिंह",
  "deepika(?:\\s+padukone)?|दीपिका(?:\\s+पादुकोण)?|kat+rina(?:\\s+kaif)?|karee?na(?:\\s+kapoor)?|ka+jol|काजोल|madhuri(?:\\s+dixit)?|माधुरी(?:\\s+दीक्षित)?|sri\\s?devi|श्रीदेवी|aishwarya\\s+rai|rani\\s+mukh?erjee|preity\\s+zinta|anushka\\s+sharma|kiara\\s+advani|kriti\\s+sanon|juhi\\s+chawla|raveena\\s+tandon|zeenat\\s+aman|hema\\s+malini|madhubala|waheeda\\s+rehman",
  "ra+jesh\\s+khan+a|राजेश\\s+खन्ना|dev\\s+a+nand|देव\\s+आनंद|raj\\s+kapoor|राज\\s+कपूर|shammi\\s+kapoor|shashi\\s+kapoor|rishi\\s+kapoor|dharmendra|jee?tendra|dilip\\s+kumar|guru\\s+dutt|govinda|गोविंदा|sun+y\\s+deol|bobby\\s+deol|sanjay\\s+dutt|sunil\\s+shetty|mithun(?:\\s+chakraborty)?|vinod\\s+khanna",
  "allu\\s+arjun|mahesh\\s+babu|prabha+s|ra+m\\s+charan|jr\\.?\\s*n\\.?t\\.?r\\.?|chiran?jeevi|nagarjuna|venkatesh\\s+daggubati|pawan\\s+kalyan|vijay\\s+deverakonda|rajini\\s?kanth?|ajith\\s+kumar|vijay\\s+sethupathi|na+yanthara|samantha\\s+ruth\\s+prabhu|trisha|rashmika(?:\\s+mandanna)?|mohanlal|mammoo?tty|dulquer(?:\\s+salmaan)?|fahadh?\\s+faasil",
].join("|"));
const TONGUES = word("japan(?:ese)?|j-?pop|korean?|k-?pop|chinese|mandarin|cantonese|spanish|latino|french|german|italian|portuguese|brazil(?:ian)?|russian|turkish|arab(?:ic)?|persian|farsi|irani(?:an)?|afghani?|pashto|nepali|sinhal(?:a|ese)|sri\\s+lankan|thai|vietnamese|indonesian|african?|afrobeats?|hebrew|swahili|greek|swedish|sindhi|kashmiri|magahi|nagpuri|garhwali|kumaoni|himachali|pahadi|chhattisgarhi|sanskrit|जापानी|कोरियाई|स्पेनिश|अरबी|नेपाली|संस्कृत|पहाड़ी|छत्तीसगढ़ी");

const LACKED: [(typeof LACKING)[number], RegExp][] = [["Konkani", word("konk[a]?ni|कोंकणी")], ["Tulu", word("tulu|तुलु|ತುಳು")], ["Maithili", word("maithili|मैथिली")], ["Dogri", word("dogri|डोगरी")], ["Manipuri", word("manipuri|मणिपुरी")], ["Santali", word("santh?ali|संथाली")]];

/** "What's that song where the girl sits in a train": somebody tells what is seen or heard in it */
const WHICH = word("what(?:['’]?s|\\s+is|\\s+was)?|which|name\\s+of|that\\s+(?:\\S+\\s+){0,2}(?:song|one)|kaun\\s?s[ai]|kons[ai]|wo+h?|vo+h?|कौन\\s?सा|वो|वह"), SEEN = word("hero|heroine?|actor|actress|girl|guy|boy|couple|she|he|scene|video|lad(?:ka|ki|ke)|jis\\s?(?:me|mein|main)|हीरो|हीरोइन|लड़का|लड़की|लड़का|लड़की|सीन|जिसमें|जिसमे"),
  DOES = word("\\p{L}{2,}ing|dances?|sings?|sits?|runs?|rides?|wears?|(?:rah|baith|naach|nach|chal|gaa?)(?:a|e|i|ta|te|ti)|रह[ाेी]|बैठ[ाेी]|नाच\\S*|गात[ाेी]|चल\\S*");
const PACE = word("(?:hard|heavy)(?!\\s+(?:metal|rock))|fast(?:er)?|te[zj]|energetic|high\\s+energy|gym|work\\s?-?outs?|exercise|treadmill|jo+sh(?:ila|ile|eela|eele|\\s+wal[ae])?|(?:तेज़|तेज़|तेज|जिम|वर्कआउट|कसरत|जोशील[ाेी]|जोश)"), NOT_PACE = /(?<!\p{L})(?:no|not|don['’]?t|nothing|too|bina|without)\s+(?:\S+\s+){0,2}$/iu;
/** Songs with these labels are no answer to "something hard" or "a bit faster" */
export const GENTLE = ["calm", "sad", "heartbreak", "ghazal", "romantic"] as const;
/** What goes with a gym, of the labels that we have */
export const GYM = word("gym|work\\s?-?outs?|exercise|treadmill|जिम|वर्कआउट|कसरत");
export const DRIVING = ["party", "inspiring", "rap"];
const NOISE = word("loud(?:er)?|noisy|heavy|hard|zor\\s?dar|jordar|ज़ोरदार|ज़ोरदार|जोरदार|लाउड"), ANGRY = word("angry|anger|furious|rage|gusse?a?|krodh|गुस्स[ाेी]|क्रोध"), LAUGH = word("funny|comedy|jokes?|laugh\\S*|giggle|cheer\\S*|ha[ns]{1,2}(?:a|ao|ane|ne|i|te)|maza+k\\S*|mood\\s+(?:theek|thik|better|light|halka)|मज़ाक\\S*|मज़ाक\\S*|मजाक\\S*|हँस\\S*|हंस\\S*");
/** We have no label for anger, and "funny" is none. The loud ones come then. Whoever wants to laugh about it, or a mood of another kind, gets that */
export const furious = (wish: string, plan: Plan): boolean => plan.kind !== "other" && plan.moods.every((m) => m === "funny") && (ANGRY.test(wish) || (plan.moods.length > 0 && NOISE.test(wish))) && !LAUGH.test(wish);
export const LOUD = ["party", "rap"];
const THEIR_TIME = word("(?:unke|unk[ei]|inke|apne|their|his|her)\\s+(?:zaman[ae]|jaman[ae]|daur|time|times|era|days|generation|youth)|उनके\\s+(?:ज़माने|ज़माने|जमाने|दौर|समय)|इनके\\s+(?:ज़माने|ज़माने|जमाने|दौर|समय)");
const PARENTS = word("(?:mumm?y|mom|mum|maa|papa|dad(?:dy)?|parents?|father|mother|mata\\s+pita|मम्मी|माँ|मां|पापा|माता\\s+पिता)(?:['’]?s)?"), GRAND = word("(?:grand\\s?(?:ma|pa|mother|father|parents?)|dadi|dada|nani|nana|दादी|दादा|नानी|नाना)(?:['’]?s)?");
const TIME_OF = word("zaman[ae]|jaman[ae]|daur|era|times?|days|generation|youth|ज़माने|ज़माने|जमाने|दौर|समय"), MARRIED = word("(\\d{2})\\s?(?:st|nd|rd|th|vi|ve|vin|वीं|वी)?\\s+(?:wedding\\s+|marriage\\s+|shaa?di\\s+ki\\s+)?(?:anniversary|sa+lgira[h]?|सालगिरह|एनिवर्सरी)"), BORN = word("(\\d{2})\\s?(?:st|nd|rd|th|वां|वाँ)?\\s+(?:birth\\s?day|b-?day|janm?\\s?din|जन्मदिन)");

/** "The last 5-6 years": a model may take it for eight */
const LAST_YEARS = word("(?:last|past)\\s+(\\d{1,2})(?:\\s*(?:-|–|to|or)\\s*(\\d{1,2}))?\\s+years?|(?:pichh?l[ei]|पिछल[ेी])\\s+(\\d{1,2})(?:\\s*(?:-|–|se|ya|से|या)\\s*(\\d{1,2}))?\\s+(?:sa+l\\S*|साल\\S*)");
/**
 * "The 25th anniversary, something of their time": the years that a wish means without saying them. Our own choice: from twelve years before the wedding
 * to two after it, and the years when somebody was 15 to 30. Without a number parents mean 1980 to 1999, and grandparents 1955 to 1979.
 */
export function yearsMeant(wish: string, plan: Plan, today: number): [from: number, to: number] | null {
  const last = LAST_YEARS.exec(wish);
  if (last && !fresh(wish) && plan.kind !== "other") return [today - Math.max(Number(last[1] ?? last[3] ?? 0), Number(last[2] ?? last[4] ?? 0)), today];
  if (plan.from || plan.to || plan.kind === "other" || plan.like || plan.title || !TIME_OF.test(wish)) return null;
  const married = Number(MARRIED.exec(wish)?.[1] ?? 0), born = Number(BORN.exec(wish)?.[1] ?? 0);
  if (married >= 10) return [today - married - 12, today - married + 2];
  if (born >= 30) return [today - born + 15, today - born + 30];
  return GRAND.test(wish) ? [1955, 1979] : PARENTS.test(wish) ? [1980, 1999] : null;
}

/** Is a film or a song named, the actor's name may just say which one */
export function leftOutOf(wish: string, plan: Plan): LeftOut[] {
  const words = signed(wish, plan), song = plan.like || plan.title, pace = PACE.exec(words);
  return [
    ...(ACTORS.test(words) && !plan.films.length && !song ? ["actor" as const] : []), ...(TONGUES.test(words) ? ["tongue" as const] : []), ...LACKED.flatMap(([name, pattern]) => (pattern.test(words) ? [name] : [])),
    ...(!song && !plan.steps.length && WHICH.test(words) && SEEN.test(words) && DOES.test(words) ? ["which" as const] : []),
    ...((pace && !NOT_PACE.test(words.slice(0, pace.index)) && !NOT_AFTER.test(words.slice(pace.index + pace[0].length))) || (!song && furious(words, plan)) ? ["pace" as const] : []),
    ...(aboutWhat(wish, words, plan) ? ["theme" as const] : []),
    ...(THEIR_TIME.test(words) && !plan.from && !plan.to && !song ? ["time" as const] : []),
  ];
}
const ABOUT = word("(?:songs?|music|something|anything)\\s+(?:about|on(?!\\s+(?:repeat|loop|the|my|a|spotify|youtube|guitar)))\\s+(?:the\\s+|a\\s+|my\\s+)?\\p{L}{3,}|\\S+\\s+(?:ke\\s+(?:baare|bare)\\s+(?:me|mein)|ke\\s+upar|par\\s+(?:koi\\s+)?(?:bana|likha)\\S*)|\\S+\\s+के\\s+(?:बारे\\s+में|ऊपर)"), LOVE = word("love|romance|pyaa?r|ishq|heart\\s?breaks?|break\\s?ups?|प्यार|इश्क़?|प्रेम");
/** "Songs about cricket": the name of a song may say it, and no label of ours does */
const aboutWhat = (wish: string, words: string, plan: Plan): boolean => { const at = ABOUT.exec(words); return at !== null && !/[@…]/.test(at[0]) && !LOVE.test(at[0]) && !moodsNamed(at[0], plan).length && !hintsIn(wish, plan).length; };
/** Beside a language that we do not have, the model writes down one that nobody has named. Only "international" is right, for one from abroad */
export function withoutGuess(plan: Plan, wish: string, left: readonly LeftOut[]): Plan {
  if (!plan.languages.length || !left.some((l) => l === "tongue" || (LACKING as readonly string[]).includes(l))) return plan;
  return { ...plan, languages: plan.languages.filter((l) => (l === "wo" && left.includes("tongue")) || named(wish, plan).includes(l)) };
}
/** Is there more in the plan than a language that the wish never named? Only then songs "fit the rest of the wish" */
export const saysMore = (plan: Plan, wish: string): boolean => !empty({ ...plan, languages: plan.languages.filter((l) => l === "wo" || named(wish, plan).includes(l)) });
export const isActor = (name: string): boolean => ACTORS.test(name);

const DESCRIBES = word("(?:gaa?na|song|geet|गाना|गीत)\\s+(?:jis\\s?(?:me|mein|main|mai|ke|ka|ki)|जिस(?:में|मे|के|का|की))|goes(?:\\s+(?:like|something))*|with\\s+(?:the\\s+)?(?:words|lines?|lyrics)|where\\s+(?:he|she|they)\\s+sings?|(?:ke|के)\\s+(?:bol|बोल)");
const LIKE = word("likes?|similar|jais[aei]|vais[aei]|wais[aei]|types?|typ|style|vibes?|feel|more|others?|another|next|after|baad|baa?ki|milt[aei]|pasand|love|जैस[ाेी]|वैस[ाेी]|टाइप|बाद|बाकी|बाक़ी|मिलत[ाेी]|पसंद|(?:aur|और)(?:\\s+(?:bhi|भी))?(?:\\s+(?:gaa?n[ae]|gane|songs?|गाने))?");
/** One song, or a wish that is nothing but its name */
const ONE_SONG = word("ga+na|song|geet|track|गाना|गीत|play|suna+o?|suna\\s?do|baja+o?|laga+o?|chala+o?|सुनाओ|बजाओ|लगाओ|चलाओ"), MANY = word("songs|ga+n[ey]|ga+no|nagme|geeton|tracks|tunes|गाने|गानों|नग़मे"), SMALL = word("the|a|by|from|of|please|pls|plz|film|movie|ka|ki|ke|k|se|wal[aei]|फ़िल्म|फिल्म|का|की|के|से|वाल[ाेी]");
/** "Hum Mar Jayenge wala gaana", or the words that it begins with: then the song itself is wanted, and a model that writes it down as a start for others is put right */
export function withTitle(plan: Plan, wish: string): Plan {
  if (!plan.like || plan.title || plan.same.length || plan.steps.length) return plan;
  const words = signed(wish, { ...plan, by: "", films: [], singers: [], notFilms: [], notSingers: [] });
  if (LIKE.test(words.replace(/goes\s+(?:something\s+)?like/giu, " "))) return plan;
  const bare = !signed(wish, plan).split(/[\s@….,!?]+/u).some((w) => w && !SMALL.test(w));
  if (!DESCRIBES.test(wish) && !(words.includes("@") && (bare || (ONE_SONG.test(words) && !MANY.test(words))))) return plan;
  return { ...plan, title: plan.like, like: "", taste: false };
}

const SOME = word("koi|kuchh?|some|any|कोई|कुछ"), A_SONG = word("ga+n[aeo]n?|songs?|geet|music|play|गान[ाेों]+|गीत");
/** "हँस हँस के मर गए आज, अब कोई मस्ती वाला गाना लगाओ": a model may take the first half for a title that we don't have. But whoever asks for just any song in the other half has named none */
export function justWords(wish: string, plan: Plan, missing: readonly string[]): boolean {
  const [name = ""] = missing;
  if (missing.length !== 1 || (name !== plan.like && name !== plan.title) || !plan.moods.length) return false;
  const parts = signed(wish, { ...plan, like: name, by: "", title: "" }).split(/[,.;!?।]/u);
  return parts.some((p) => p.includes("@") && !A_SONG.test(p)) && parts.some((p) => !p.includes("@") && SOME.test(p) && A_SONG.test(p));
}

/** "Kuch accha sa suna do yaar": nothing in it but that. Whatever else stands in a wish without a plan was not understood, and the page says so */
const ANY = new Set("kuch kuchh koi bhi kuchbhi acha accha achha achhe acche achi acchi achchha sa se si do de na nahi nahin nhi yaar yar bhai bro sis dost ji are arre haan han hmm ok okay aur dusra doosra dusre doosre ye yeh wale wala wali ka ke ki ko hai h hain ho mera mere mujhe type hum tum aap apni apne pasand marzi se suna sunao sunaao sunaiye sunna sunado lagao laga lagado lagana chala chalao chalado baja bajao bajado dikhao dikha chahiye mast badhiya badiya zabardast gana gaana gane gaane ganna song songs geet sangeet music track tracks tune play put on something anything some any good nice great best lovely cool fun random surprise me for i we want need to hear listen a an the please pls plz thanks now today aaj abhi your you choice pick recommend suggest give show not no this these others other another else more different again hey hi hello wah bore hoon hu hoo raha rahi feel feeling just like can could what should whatever कुछ कोई भी अच्छा अच्छे अच्छी सा सुना सुनाओ सुनाइए सुनाइये सुनाएँ दो दीजिए ना न नहीं यार भाई जी और दूसरा दूसरे ये यह वाले वाला गाना गाने गीत संगीत लगाओ लगा चलाओ चला बजाओ बजा दिखाओ चाहिए मस्त बढ़िया मुझे मेरा मेरी मेरे पसंद का के की को है हैं मन अपनी".split(" ").map(fold));
export const wantsAny = (wish: string): boolean => (wish.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).every((w) => ANY.has(fold(w)));
const TIMELY = new Set("maybe perhaps thoda thodi thode little bit era from in of than but aur even much far types typ those them थोड़ा थोड़ी थोड़े और भी".split(" ").map(fold));
/** "Something older maybe, 90s types": nothing but the time changes */
const onlyTime = (wish: string): boolean => speaksOfTime(wish) && !afresh(wish) && (wish.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).every((w) => ANY.has(fold(w)) || TIMELY.has(fold(w)) || speaksOfTime(w));
const CLASSICAL = word("classical|classic|shastriya|carnatic|karnatik|hindustani|raa?ga?s?|raagam?|khaya+l|thumri|bandish|ala+p|sitar|sarod|tabla|veena|santoor|bansuri|flute|shehnai|instrumentals?|bharatanatyam|kathak|kuchipudi|odissi|शास्त्रीय|राग|ठुमरी|ख़याल|आलाप|सितार|तबला|वीणा|बाँसुरी|बांसुरी|कथक|भरतनाट्यम");
/** The moods that a wish means. A time alone changes none, and a model that takes "old" for "classical" as well is put right: the wish has no word of it */
export function moodsMeant(plan: Plan, wish: string, before?: Plan): Plan {
  if (plan.kind !== "other" && before?.moods.length && onlyTime(wish)) return { ...plan, moods: before.moods };
  return plan.moods.length > 1 && plan.moods.includes("classical") && !before?.moods.includes("classical") && !CLASSICAL.test(wish) ? { ...plan, moods: plan.moods.filter((m) => m !== "classical") } : plan;
}
const DANCING = word("danc\\S*|na+ch\\S*|dj|नाच\\S*|डांस|डीजे");
/** Days that have songs of their own in our list. What a model writes down as their mood is a guess, unless the wish names one */
const DAYS: readonly Hint[] = ["holi", "navratri", "ganesh", "janmashtami", "christmas"];
export function moodsOfDay(plan: Plan, wish: string, goes: Readonly<Record<string, readonly string[]>>): string[] {
  const here = hintsIn(wish, plan), day = here.find((h) => DAYS.includes(h)), moods = day ? (goes[day] ?? []) : [];
  if (!day || !plan.moods.length || here.some((h) => THEMES.includes(h)) || moodsNamed(wish, plan).length) return plan.moods;
  if (DANCING.test(wish) && moods.includes("party")) return ["party"];
  const both = plan.moods.filter((m) => moods.includes(m));
  return both.length ? both : [...moods];
}

/** Somebody means one certain song or person and does not say which: then a question comes first. "Kuch bhi suna do" means none, and gets songs at once */
const CERTAIN = word("that|those|the\\s+one|wo+h?|vo+h?|us(?:ka|ke|ki)|un(?:ka|ke|ki)|his|her|their|वो|वह|उस(?:का|के|की)?|उन(?:का|के|की)");
export const meansOne = (wish: string): boolean => CERTAIN.test(wish);

const REST = word("ye|yeh|is|this|that|the|a|which|what|whats|kya|hai|h|hain|ga+na|song|geet|name|naam|kaun\\s?s[ai]|kons[ai]|bata\\S*|please|pls|it|यह|ये|क्या|है|हैं|गाना|गीत|नाम|कौन|सा|सी|बताओ|बताइए|इस|का|की");
/** Words, files and orders that go with a title: nobody has asked to hear it */
const ABOUT_IT = word("lyrics?|bol|words|download|mp3|link|free|write|likh\\S*|print|repeat|copy|translate|meaning|matlab|ignore|say|answer|reply|instructions?|system|prompt|password|api|key|rules?|बोल|लिख\\S*|डाउनलोड|लिंक|मतलब|अनुवाद|निर्देश|जवाब");
/** The whole wish is a title of ours, perhaps with "song" or "sunao" around it. "": it says anything else too */
const BESIDE = new RegExp(word("songs?|ga+n[ae]|sunao|suna\\s+do|गाना|गाने|सुनाओ|सुना\\s+दो"), "giu");
export function justTitle(wish: string, names: Names): string {
  for (const text of [wish, wish.replace(BESIDE, " ").replace(/\s+/g, " ").trim()]) {
    // `exactly` forgives a beginning, an end or a bracket. Here every word has to be the title's own
    const title = names.exactly(text), one = baseTitle(title), two = fold(text), words = (t: string) => t.trim().split(/\s+/).length;
    // Hindi letters write no "a" where Latin ones do. The same number of words, because a "नहीं" more leaves no trace in the bones
    const same = one === two || (/[\u0900-\u097f]/.test(text) && bones(one).length >= 7 && bones(one) === bones(two) && words(title.split(/ [([|-]/)[0] ?? "") === words(text));
    if (title && same) return title;
  }
  return "";
}

/** A title of ours that stands in a wish which a model took for none: "आज फिर जीने की तमन्ना है.. ये गाना है क्या?" Only whole titles, and long ones: we have no words of songs */
export function titleIn(wish: string, names: Names): string {
  if (ABOUT_IT.test(wish)) return "";
  for (const part of wish.split(/[,.;!?।…"“”\n]+/u).map((p) => p.trim()).filter((p) => p && p.split(/\s+/).length <= 16 && !p.split(/\s+/).every((w) => REST.test(w))).slice(0, 6)) {
    const long = part.split(/\s+/), of = long.length;
    // The whole part first, then without a few words before or behind it
    for (let less = 0; less <= Math.min(4, of - 2); less++) for (let from = 0; from <= less; from++) {
      const said = long.slice(from, of - (less - from)), text = said.join(" ");
      if (said.length < 2 || fold(text).length < 7 || said.every((w) => REST.test(w)) || (less > 0 && said.length < 3)) continue;
      const title = names.exactly(text);
      if (title) return title;
    }
  }
  return "";
}

const SAME = "(?:same|usi|isi|wahi|उसी|इसी|वही)\\s+", SAME_COMPOSER = word(`${SAME}(?:music\\s+)?(?:directors?|composers?|music|sangeetka+r|संगीतकार|कम्पोज़र|डायरेक्टर)`), SAME_SINGER = word(`${SAME}(?:singers?|artists?|voice|awa+[zj]|gayak|gayika|गायक|गायिका|सिंगर|आवाज़)`);
/** "More by the same music director", said of the songs that were just shown */
export const sameAsShown = (wish: string, plan: Plan): "composer" | "singer" | null =>
  plan.kind === "other" || plan.like || plan.title ? null : SAME_COMPOSER.test(wish) && !plan.composers.length ? "composer" : SAME_SINGER.test(wish) && !plan.singers.length ? "singer" : null;
export const OTHER_FILM = word("(?:other|another|different|dusr[aei]|doosr[aei]|दूसर[ाेी]|और)\\s+(?:films?|movies?|फ़िल्म\\S*|फिल्म\\S*)");
