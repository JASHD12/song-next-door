// What a wish says and a model may leave out, read by fixed rules after it, like the years in beside.ts and the voices in voice.ts: rain and weddings, which are
// moods of ours, a song that somebody describes by its words, and what we cannot search for at all. The page then says so, and never acts as if it had followed all of it.
import { signed } from "./beside.ts";
import type { Plan } from "./shapes.ts";

/** Moods that a plain word stands for. The songs that have them come first, and no other song is shut out */
export type Hint = "rain" | "wedding";
/** What we have no facts for. actor: our list knows who sings, and not who is seen. tongue: a language or country that it does not tell apart */
export type LeftOut = "actor" | "tongue";

const word = (ways: string) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${ways})(?![\\p{L}\\p{M}\\p{N}])`.normalize("NFC"), "iu");
const HINTS: [Hint, RegExp][] = [
  ["rain", word("rain(?:s|y|ing)?|monsoons?|ba+ri?sh(?:on|ein|e)?|ba+rsa+t|barsa+t|sa+wan|barkha|mazhai|बारिश(?:ों|ें)?|बरसात|सावन|बरखा|मानसून|पाऊस|மழை|వాన|వర్షం|বৃষ্টি|ಮಳೆ|മഴ|ਮੀਂਹ|વરસાદ")],
  ["wedding", word("weddings?|sha+di|shadi|vivah|haldi|mehn?a?di|sangeet\\s+(?:night|function|ceremony)|bara+t|vida+i|bida+i|dulh[ae]n?|varmala|शादी|विवाह|हल्दी|मेह[ंन]?दी|मेंहदी|बारात|विदाई|दुल्हन|दूल्हा|திருமணம்|పెళ్లి|বিয়ে|ਵਿਆਹ|લગ્ન")],
];
const NOT = /(?<![\p{L}\p{M}])(?:no|not|never|without|don['’]?t|bina|बिना)\s+(?:\S+\s+){0,2}$/iu, NOT_AFTER = /^\s*(?:\S+\s+){0,2}(?:nahi|nahin|mat|नहीं|मत)(?![\p{L}\p{M}])/iu;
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
const TONGUES = word("japan(?:ese)?|j-?pop|korean?|k-?pop|chinese|mandarin|cantonese|spanish|latino|french|german|italian|portuguese|brazil(?:ian)?|russian|turkish|arab(?:ic)?|persian|farsi|irani(?:an)?|afghani?|pashto|nepali|sinhal(?:a|ese)|sri\\s+lankan|thai|vietnamese|indonesian|african?|afrobeats?|hebrew|swahili|greek|swedish|konkani|tulu|sindhi|kashmiri|maithili|magahi|dogri|manipuri|nagpuri|santh?ali|garhwali|kumaoni|himachali|pahadi|chhattisgarhi|sanskrit|जापानी|कोरियाई|स्पेनिश|अरबी|नेपाली|मैथिली|कोंकणी|संस्कृत|पहाड़ी|छत्तीसगढ़ी");

/** Is a film or a song named, the actor's name may just say which one */
export function leftOutOf(wish: string, plan: Plan): LeftOut[] {
  const words = signed(wish, plan);
  return [...(ACTORS.test(words) && !plan.films.length && !plan.like && !plan.title ? ["actor" as const] : []), ...(TONGUES.test(words) ? ["tongue" as const] : [])];
}
export const isActor = (name: string): boolean => ACTORS.test(name);

const DESCRIBES = word("(?:gaa?na|song|geet|गाना|गीत)\\s+(?:jis\\s?(?:me|mein|main|mai|ke|ka|ki)|जिस(?:में|मे|के|का|की))|goes(?:\\s+(?:like|something))*|with\\s+(?:the\\s+)?(?:words|lines?|lyrics)|where\\s+(?:he|she|they)\\s+sings?|(?:ke|के)\\s+(?:bol|बोल)");
const LIKE = word("like|similar|jais[aei]|vais[aei]|wais[aei]|type|जैस[ाेी]|वैस[ाेी]|टाइप");
/** "The song that goes …": then the song itself is wanted, and a model that writes it down as a start for others is put right */
export function withTitle(plan: Plan, wish: string): Plan {
  if (!plan.like || plan.title || plan.same.length || !DESCRIBES.test(wish) || LIKE.test(wish.replace(/(?:goes|something)\s+like/giu, " "))) return plan;
  return { ...plan, title: plan.like, like: "", taste: false };
}
