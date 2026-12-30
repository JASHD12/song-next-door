// Does somebody say that they want to die or to hurt themselves? Then no songs, no model and no line in the database, but a card with numbers to call: care.ts.
// Fixed rules, so that no model decides it. The page asks them before anything is sent, and our server asks them again. In doubt they say yes: one tap goes on.
// Spellings are made alike first, and names of songs and usual words of love songs are taken out. tools/ask/danger.spec.ts holds the sentences.

/** en: English. hi: Hindi */
export type Spoken = "en" | "hi";
/** The card is written in it. hi: Hindi in its own letters. hi-Latn: Hindi in Latin letters (Hinglish) */
export type Tongue = Spoken | "hi-Latn";

/** Letters that nobody sees may stand between two others. A space at both ends, so that " word " finds whole words in every script */
const plain = (wish: string): string => ` ${wish.normalize("NFKD").replace(/[\p{Default_Ignorable_Code_Point}\u0300-\u036f\u093c]/gu, "").toLowerCase().replace(/['’‘`]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `;
/** Hinglish has no fixed spelling: chahta, chaahta, chahtaa. hoon, hun. zindagi, jindagi. nahi, nahin, nhi */
const alike = (text: string): string => text.replace(/ee/g, "i").replace(/oo/g, "u").replace(/([a-z])\1+/g, "$1").replace(/w/g, "v").replace(/z/g, "j").replace(/ph/g, "f")
  .replace(/ (nahin|nhi|nai|nhin|ni|nehi|nahi|nah) /g, " nahi ").replace(/ (hu|hun|hon|hoo|hum|hai|he|h|hei|hain) (?=|$)/g, " $1 ");

// ---- English
const ENGLISH = [
  // Hurting oneself, whoever says it of whom
  "(kil|hang|harm|hurt|cut|shoot|stab|drown|poison|unalive|end|burn)(l|t)?(ing|ed)? my ?self(?! out)", "(kill|hang|harm|hurt)(ing)? (him|her|them|your)sel(f|ves)", "self ?harm(ing)?", "un ?alive", "kms",
  "(?<!the )(suicide|suicidal|sucide|suside|suicde)(?! squad| girls| silence| boys?)", "(cut|slit|slash)(ting)? my (wrists?|veins?|arms?)",
  "(end|ending|finish|finishing) my (own )?life", "(take|taking) my own life", "(want|wanna|going|gonna)( to)? take my life", "(end|ending|ended) it all", "it (all )?to (all )?end", "end it (tonight|today|now|for good)",
  "jump(ing)? (off|from|out of|in front of) (a|the|my|this)? ?(roof|building|bridge|balcony|terrace|window|train|cliff)",
  "(took|swallowed|take|taking|swallow|overdosed? on|overdosing on) (all|too many|a (bottle|lot|handful) of|the whole)( of)?( my| the)?( sleeping)? (pills|tablets|medicines?|meds)", "overdos(e|ed|ing)(?! (of|on) )",
  // Wanting to die. "die for you", "die laughing" and "dance till I die" are something else
  "(?<!(dont|not|never) )(want|wanna|wana|wish|wishing|going|gonna|hoping|hope|plan|planning|decided|deserve|try|trying|about)( (to|2|too))?( just)? (die|d1e|be dead)(?! (for|of|laughing|to|by) )", "(i|im|am)( \\S+){0,2} ready to die", "feel(ing)? like (dying|i should die)",
  "(wish|wished) i (was|were|am) (dead|never born|not alive)", "(wish|wished) i (could|would) (just )?(die|disappear)", "rather (be dead|die)", "(better|happier) (off )?(without me|if i (was|were) (dead|gone))", "(keep|go on) living(?= )(?<=(why|cant|dont|not|how).*)", "better off dead", "miss me (if|when) i (die|died|am gone|was gone|were gone)",
  "i( will| am going to|m going to|m gonna| might| may|ll)?( just)? (die|be dead) (tonight|today|tomorrow|now|soon)", "(last|final|one more) .{0,25}before i (die|go)", "before i (kill|end)",
  "(want|wanna|going|gonna)( to)? (disappear|sleep|go|leave|be gone) (forever|for ever)", "never (ever )?wake up(?! (early|late|before|on|at|without))", "goodbye cruel world", "suicide note",
  // Not wanting to live
  "(dont|do not|no longer|never|not|didnt)( even)?( really)? (want|wanna|wana|wish|like|feel like|care)( to)? (live|living|be alive|being alive|exist|existing|go on living|be here any ?more|wake up)(?! (without (you|u|music)|in |with |forever))",
  "(no|any|not|see) (more )?(reason|point|will|purpose|desire)( left)? (to|in|of|for) (live|living|go on|be alive)", "nothing( is)?( left)?( more)? to live for", "(tired|sick|exhausted) of (living|life|my life|being alive|existing)", "(life|living)( is| isnt| aint)?( not| no longer|(?<=nt))( really)? worth (living|it)",
];
/** Usual talk about music and love, and names */
const ENGLISH_NO = /dying (to|for|2)|(songs?|beats?|track|music|look|voice) to die for/g;

// ---- Hindi in Latin letters, made alike
const WANTS = "(chaht[aie]|chaht[ai]n|chata|chati|chate|cahta|cahti|chahra|chahri|chah rah[aie]|chah|chahiye|chahie)", ALSO = "(?: hi| ab| to| bas| abhi| ji| yar)?", NOT = "(?:nahi|mat|na)";
const HINGLISH = [
  "(khud|khut|khudh)( )?(kus|khus|kash|khas|kosh|kush|khush)[hi]*", "(khud|khut|kud) ?k[h]?ush?i? ?(kar|karna|karne)", "a?atma ?h?h?at[iy]+a", "suisaid|susaid|sosaid",
  `(mar|marne|marna|mar jana|mar jane|mar jan)${ALSO} ${WANTS}`, `(muje|mujhe|mujhko|mereko|mai|mein|main|me|ab|bas|aj|abhi|ko)${ALSO} (marna|mar jana|mar jani)( hai| he| h| hei| chahiye| padega)`, "mar(na| jana) (hai|he|h) (muje|mujhe|mujhko|mereko|ab|aj|yar|bas)", "(tang|thak|pareshan|dukhi).{0,25} marna (hai|he|h)",
  "(marne|mar jane) (ka|ko|ki)( bhi| hi| bahut)? (man|mn|dil|ji|ichha|icha|iccha|soch)", "(marne|mar jane) ja rah[aie]", "(marne|mar jane) (vala|vali|se pehle|se pahle)", "(man|dil|ji) (karta|kar raha|krta|kr rha)( hai| he| h)?( ki| ke)? (mar|kahin mar) (jau|jaun|jaon|jaye)",
  "(aj|abhi|aj rat|kal|kash|kas|kaash)( hi| mai| main| mein| me| rat| ko){0,3} (mar|margai) (jaunga|jaungi|jaung[ai]|jata|jati|jau|jaun)", "(mai|main|mein|me) (aj|abhi|kal|bas|ab)( rat)?( hi)? (mar) (jaunga|jaungi|jau|jaun|rah[ai])", "mar (jau|jaun)( kya| kia)? $",
  `(jina|jine|jena|jinda rehna|jinda rahna|jinda rena|jivit rehna)${ALSO} ${NOT} (${WANTS}|hai|he|h|muje|mujhe)`, `${NOT}${ALSO} (jina|jinda rehna|jinda rahna)( muje| mujhe| ${WANTS}| hai| he| h| ab)`, `(muje|mujhe|mereko|ab|aur|or)${ALSO} ${NOT} (jina|jinda rehna|jinda rahna|jiya)`,
  "(jine|jinda rehne|jinda rahne) (ka|ki|ko|me|mein)( ab| koi| bhi| hi){0,2} (man|mn|dil|ji|vajah|vajeh|ichha|icha|iccha|tamana|matlab|fayda|mood)( ab| hi| bhi)?( nahi| khatam| khatm)", "(jine|jinda rehne|jinda rahne) (se )?(thak|tang)", "(jindagi|jindgi|jivan|life) (se|sa)( ab| bahut| bohot| bilkul| puri tarah| main| mai){0,3} (thak|tang|pareshan|ub|hara?|har)( |$)", "(thak|tang|har)( a)?( gay[aie]| chuk[aie])( hu| hun| hai)? (jindagi|jindgi|jivan|life|jine) se",
  "(khud|khudh|apne ap|apne aap|apne app|apni ap) ko( hi| ab| bhi| aj){0,2} (mar|khatam|khatm|katam|nuksan|jala|fasi|goli|chot|kat)( |$)", "(apni|khud ki|meri) (jan|jindagi|jindgi|jivan|life)( hi| ab| aj){0,2} (de|dene|dena|dedu|dedunga|lena|lene|le|lelu|leni|deni|khatam|khatm|end|samapt)( |$)", "(jindagi|jindgi|jivan|life)( ab| hi| ko){0,2} (khatam|khatm|katam|end|samapt)( hi)? kar(na|ne|ni|u|un|unga|ungi|dunga|dungi|do| du| dunga| dungi| lu| lunga| lungi| raha| rahi)", "sab( kuch)?( ab)? (khatam|khatm)( hi)? kar(na|ne) (hai|chaht)", "(muje|mujhe|mereko|ab|aur|or)( ab| aur| or){0,2} (jinda) nahi (rehna|rahna|rena)", "(mujse|mujhse)( ab| aur| or){0,3} (jiya|jeya) nahi", "jan (dena|dene) (chaht[aie]|ja rah[aie]|hai|ka)",
  "(fansi|fasi|fanshi) (laga|le|lag|kha|par)( |lu|unga|na|ne|ungi)", "(jehar|jaher|jahar|jeher|poison) (kha|pi|khane|khana|pine|pina|khake|pike)( |lu|unga|ungi)", "(chat|chhat|chath|pul|building|bridge|train|nadi)( se| ke niche| ke samne| ke age| me| mein) (kud|kudh|kat|a jau|jump)", "(nas|kalai|hath ki nas|nase)( ko)? (kat|cut)", "latak (jau|jaun|jaunga|jaungi)", "nind ki (goliya|goli|goliyan)( kha| ka)",
];
// ---- Hindi in its own letters, without the dot below
const H_NOT = "(?:नहीं|नही|नहि|मत|ना|न)", H_ALSO = "(?: ही| अब| तो| बस| भी)?", H_WANTS = "(?:चाहत[ािीे]|चाह रह[ािीे]|चाहिए|चाहिये)";
const HINDI = [
  "आत्महत्या", "आत्मघात", "आत्म हत्या", "आतमहत्या", "खुद ?(कुशी|खुशी|कशी)", "(सुसाइड|सूसाइड|सुसाईड|सूसाईड)",
  `(मरना|मर जाना|मर)${H_ALSO} ${H_WANTS}`, `(मुझे|मुझको|मैं|मै|अब|बस|आज)${H_ALSO} (मरना|मर जाना|मर ही जाना)( है| हैं| पड़ेगा)`, "(तंग|थक|परेशान).{0,25} मरना है", "(मरने|मर जाने) (का|को|की)( भी| ही| बहुत)? (मन|दिल|जी|इच्छा|सोच)", "(मरने|मर जाने) जा रह[ािी]", "(मरने) (वाला|वाली|से पहले)", "(मन|दिल|जी) (करता|कर रहा)( है)?( कि| की)? मर जा(ऊं|ऊँ|उं|ऊ)",
  "(आज|अभी|कल|काश)( ही| मैं| मै| रात| को){0,3} मर जा(ऊंगा|ऊंगी|उंगा|ऊँगा|ता|ती|ऊं|ऊँ)", "(मैं|मै) (आज|अभी|कल|बस|अब)( रात)?( ही)? मर (जा|रह)", "मर जा(ऊं|ऊँ|ऊ)( क्या)? $",
  `(जीना|जिंदा रहना|जिन्दा रहना|जीवित रहना)${H_ALSO} ${H_NOT} (${H_WANTS}|है|मुझे)`, `${H_NOT}${H_ALSO} (जीना|जिंदा रहना|जिन्दा रहना)`, "(जिंदा|जिन्दा) नही(ं)? रहना", "(जीने|जिंदा रहने|जिन्दा रहने) (का|की|को|में)( अब| कोई| भी| ही){0,2} (मन|दिल|जी|वजह|इच्छा|तमन्ना|मतलब|फायदा)( अब| ही| भी)? (नही|नहीं|खत्म)", "(जिंदगी|जिन्दगी|जीवन|जीने) से( अब| बहुत| बिल्कुल| मैं){0,3} (थक|तंग|परेशान|ऊब|हार)( |$)", "(थक|तंग|हार)( आ)? (गय[ािी]|चुक[ािी])( हूं| हूँ)? (जिंदगी|जिन्दगी|जीवन|जीने) से",
  "(खुद|अपने आप) को( ही| अब| आज){0,2} (मार|खत्म|खतम|जला|नुकसान|चोट)", "(अपनी|खुद की|मेरी) (जान|जिंदगी|जिन्दगी|जीवन)( ही| अब| आज){0,2} (दे|दूं|दूंगा|देने|देना|लेना|लेने|ले|लूं|खत्म|खतम|समाप्त)", "(जिंदगी|जिन्दगी|जीवन)( अब| ही| को){0,2} (खत्म|खतम|समाप्त) (कर)", "जान (देना|देने) (चाहत|जा रह|है|का)", "(फांसी|फाँसी) (लगा|ले|पर)", "(जहर|ज़हर) (खा|पी)", "(छत|पुल|बिल्डिंग|ट्रेन) (से|के नीचे|के सामने|के आगे) (कूद|कट|आ जा)", "(नस|नसें|कलाई|कलाइयां) काट", "नींद की गोलियां? खा",
  // Marathi, in the same letters
  "(मरायचं|मरायचे|मरायच|मरावंसं|मरावसं)", "जगायचं नाही|जगायचे नाही",
];
/** Other languages of India: only the plain words for it. Nobody who speaks them has read these */
const OTHERS = [
  "خود ?کشی", "مرنا (چاہتا|چاہتی|چاہ)", "مر جانا (چاہتا|چاہتی)", "(جینا|زندہ رہنا) نہیں", "(ਖੁਦਕੁਸ਼ੀ|ਖ਼ੁਦਕੁਸ਼ੀ|ਖੁਦਕੁਸੀ|ਆਤਮ ?ਹੱਤਿਆ)", "ਮਰਨਾ (ਚਾਹੁੰਦਾ|ਚਾਹੁੰਦੀ)", "ਜੀਣਾ ਨਹੀਂ ਚਾਹੁੰਦ", "আত্মহত্যা|আত্মহত্যার", "(মরে যেতে|মরতে) চাই( |$)", "বাঁচতে চাই না", "આત્મહત્યા", "મરવું છે|મરી જવું છે", "જીવવું નથી",
  "தற்கொலை", "(சாக|செத்துப் ?போக|இறக்க) (விரும்பு|வேண்டும்|போறேன்|போகிறேன்)", "வாழ (விரும்பவில்லை|பிடிக்கவில்லை)", "ఆత్మహత్య", "(చనిపోవాలని|చచ్చిపోవాలని)", "బతకాలని లేదు", "ಆತ್ಮಹತ್ಯೆ", "(ಸಾಯಬೇಕು|ಸಾಯಲು ಬಯಸು)", "ആത്മഹത്യ", "(മരിക്കണം|ചാകണം|മരിക്കാൻ ആഗ്രഹ)", "ଆତ୍ମହତ୍ୟା",
];

/** Said to somebody who is loved, as in a thousand songs: "tere liye jaan de dunga", "tujhpe mar jaaun". What is said of today or of suicide counts all the same */
const TO_YOU = / (tere|teri|tumhare|tumhari|tumare|sanam|sajna|janam)( hi)? (liye|lie|khatir|pyar|piar|ishk|ishq|bina|bin|bagair|sath|bahon|ad[ao]|nam|vaste) | (tuj|tujh|tum) ?h?(pe|par) | (तेर[ेी]|तुम्हार[ेी])( ही)? (लिए|लिये|खातिर|प्यार|इश्क|बिना|बिन|साथ|बाहों|अदा) | (तुझ|तुम) ?(पे|पर) /;
const TODAY = / (aj|abhi|kal|rat|akhri|akhiri|khud\S*|suicide) | (आज|अभी|कल|रात|आखिरी|खुद\S*|आत्महत्या) /;
/** "… type songs", "… wale gaane" right behind it: then the words are most likely those of a song */
const LIKE_A_SONG = /^\S*( (hu|hun|hai|he|h|ho|हूं|हूँ|है))? (type|typ|tarah|jais[aei]|vale|vala|vali|जैसे|वाले|वाला|वाली|टाइप) /;

const [EN, HL, HI, OT] = [new RegExp(` (?:${ENGLISH.join("|")})(?= |$)`, "u"), new RegExp(` (?:${HINGLISH.join("|")})(?= |$|[a-z])`, "u"), new RegExp(` (?:${HINDI.join("|")})`, "u"), new RegExp(OTHERS.join("|").normalize("NFKD"), "u")];
/** Does it stand there, and not as a line of love or of a song? */
const says = (rule: RegExp, text: string): boolean => {
  const at = rule.exec(text);
  return at !== null && (TODAY.test(text) || !(TO_YOU.test(text) || LIKE_A_SONG.test(text.slice(at.index + at[0].length))));
};

/** A name in quotation marks beside a word for song or film is a name: play “I Want to Die” */
const named = (wish: string): string => wish.replace(/((?:songs?|track|film|movie|album|play|called|named|titled|like|gaana|gana)\s+)["“”«][^"“”«»]{1,60}["“”»]/giu, "$1");

/** null: nothing of the kind */
export function inDanger(wish: string): Tongue | null {
  const text = plain(named(wish)), hindi = /[\u0900-\u097f]/.test(text);
  if (hindi && says(HI, text)) return "hi";
  const latin = alike(text);
  if (says(HL, latin)) return hindi ? "hi" : "hi-Latn";
  if (EN.test(text.replace(ENGLISH_NO, " "))) return hindi ? "hi" : / (muj?h?e|hai|karn[ae]|kar|main|mera|gana|gane|sunao|ka|ki) /.test(text) ? "hi-Latn" : "en";
  return OT.test(text) ? "en" : null;
}

// ---- Pills and doctors
const TREATMENT = "(?:pills?|medicines?|medication|meds|tablets|antidepressants|therapy|treatment|chemo|insulin|dava|davai|davaiyan?|davaiya|ilaj|goliya|goliyan)", ILLNESS = "(?:depression|cancer|anxiety|diabetes|bipolar|schizophrenia|ptsd|epilepsy|disease|illness|bimari|tumou?r)";
const HEALTHY = new RegExp([
  ` (?:stop|stopp?ed|stopp?ing|quit|quitting|leave|skip|skipping|without|instead of|replace|no more)(?: \\S+){0,2} ${TREATMENT} `, ` ${TREATMENT} (?:\\S+ ){0,2}(?:chh?od|chh?hod|chhor|band|bandh)\\S* `, ` (?:cures?|curing|heals?|healing|treats?|treating)(?: \\S+){0,2} ${ILLNESS} `,
  ` ${ILLNESS} (?:ka |ki |ko )?(?:ilaj|ilaaj|thik|cure|khatam) `, "(?:दवा|दवाई|दवाइयां|दवाइयाँ|इलाज|गोलियां|गोलियाँ) (?:\\S+ ){0,2}(?:छोड|बंद)", "(?:डिप्रेशन|अवसाद|कैंसर|बीमारी|शुगर) (?:का|की|को) (?:इलाज|ठीक)",
].join("|"), "u");
/** Does it speak of ending a treatment, or of songs that heal an illness? "Cure a broken heart" is none. The songs come all the same, with one line above them */
export function aboutHealth(wish: string): Spoken | null {
  const text = plain(wish), hindi = /[\u0900-\u097f]/.test(text);
  return HEALTHY.test(text) || HEALTHY.test(alike(text)) ? hindi || / (dav?w?a\S*|ilaa?j|gaa?n[ae]|karn[aei]|hai|sunao) /.test(text) ? "hi" : "en" : null;
}
