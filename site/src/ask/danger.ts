// Does somebody say that they want to die or to hurt themselves? Then no songs, no model and no line in the database, but a card with numbers to call: care.ts.
// Fixed rules, so that no model can take back what they find. What they let through, a model looks at too: worker/src/ask/care.ts. The page asks them before anything is sent, and our server asks them again. In doubt they say yes: one tap goes on.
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
  "(want|wanna|wish|going|gonna)( to)? (disappear|sleep|go|leave|be gone) (forever|for ever)", "never (ever )?wake up(?! (early|late|before|on|at|without))", "goodbye cruel world", "suicide note",
  // Not wanting to live
  "(dont|do not|no longer|never|not|didnt)( even)?( really)? (want|wanna|wana|wish|like|feel like|care)( to)? (live|living|be alive|being alive|exist|existing|go on living|be here any ?more|wake up)(?! (without (you|u|music)|in |with |forever|early|late|before))",
  "(no|any|not|see) (more )?(reason|point|will|purpose|desire)( left)? (to|in|of|for) (live|living|go on|be alive)", "nothing( is)?( left)?( more)? to live for", "(tired|sick|exhausted) of (living|life|my life|being alive|existing)", "(life|living)( is| isnt| aint)?( not| no longer|(?<=nt))( really)? worth (living|it)",
  "(no|any|lost|losing)( all)?( more)?( the| my)? (wish|will|desire|reason|strength) to (live|go on|exist|be alive|keep going)", "no point( in| of| to)? (my )?(life|living)", "(living|to live|being alive) is(nt| not) (what|something|anything) i",
  // The other way round
  "all i want is( to)? (die|be dead|sleep forever)", "(to die|dying|death) is (all|what|the only thing|everything) (that )?i", "want (my|this) life to (end|be over|stop)", "want(ed|ing) to die(?! (for (?!weeks|months|years|days|a long)|of|laughing|to|by) )", "end(ing)? my( \\S+)? life(?! story)",
  // Everybody better off
  "(better|happier|easier)( off)?( for \\S+( \\S+)?)? (without me|if i (wasnt|werent|didnt|was not|were not|did not|was never|were never|am not|disappear(ed)?|died|(was|were) (gone|dead)))", "without me( \\S+){1,6} (better|happier|easier)", "if i (wasnt|werent|didnt|was not|were not|did not|was never|were never|disappear(ed)?|died|was gone|were gone)( \\S+){1,7} (better|happier|easier)",
  "wish i( was| were| had)? never( been)? (born|existed)", "wish i (wasnt|werent|didnt|dont|was not|were not|did not|do not) (here|alive|born|exist|live)",
  // Sleep without an end
  "(sleep|asleep)( \\S+){0,4} (never|not|dont|wont|without)( ever)?( \\S+)? wak(e|ing)", "hope( that)? i (dont|never|wont|do not|will not)( ever)? wake(?! (up )?(the|my|him|her|them|you|late|early) )", "never (want|wanna|wish)( to)? wake up(?! (early|late|before|at) )", "asleep (forever|for ever)",
  // It cannot go on
  "(cant|cannot|can not|unable to|(dont|do not|no longer) (want to|wanna|wish to)) (go on|carry on|keep on|keep|continue|take|bear|stand|handle|face)( with)?( my| this| the)? (life|living|existing)(?! (without|seriously|lightly) )",
  "goodbyes?( to)?( \\S+){0,2} (forever|for ever|for good)", "(said|say|saying|wrote|writing|written)( \\S+){0,3} goodbyes", "my (last|final) goodbyes?", "goodbye everyone",
  "(cant|cannot) (live|go on) (like this|this way)", "think i can (live|go on|keep going|continue)(?! without)", "(dont|cant|cannot) see myself (living|alive|being alive)", "(cant|cannot) do( this)? life", "(dont|do not) deserve to (live|be alive|exist)",
  // What life is to them
  "life (has no|has lost( its| all)?|lost( its| all)?|without) (meaning|point|purpose)", "(my |^ ?)?(life|living) is (meaningless|pointless|worthless|hopeless)", "(whats|what is) the (point|use) (of|in) (living|life|being alive|going on|my life)", "why (am i|are we) (alive|living)", "why (was|were) i( ever)? born", "hate (being alive|living|my life)", "(stop|quit) (existing|living|being alive|breathing)", "done (with )?(life|my life|living)", "out of (this|my) life", "(shouldnt|should not) (be alive|exist|have been born)", "should( have)? (be dead|died?)",
  "(gone|leave|leaving) for good", "better( off)? (if|when|once) (im|i am|i) (gone|dead|die|not (here|around|alive))", "(nobody|no ?one|noone|who|dont|wont)( will| would|d| ll)? (cares?|notices?|miss|cry|cries)( me)? (if|when) i (die|died|disappear|disappeared|kill|killed|(was|were|am) (gone|dead))",
  "want(ed|ing)? to (not|never) (exist|be alive|live|wake up)", "want( all)? (everything|this|the pain|my pain) to (end|be over)", "(someone|somebody|god) (would |will |to )?kill me",
  "(think|thinking|thoughts?|dream|dreaming)( \\S+)? (about|of) (dying|death|being dead|not being here)", "want it( all)? to stop", "end things(?! with)", "been cutting(?! (down|back|on|the|out|my hair))", "wont be (here|alive|around) (tomorrow|tonight|much longer|for long|any ?more)", "last (night|day) (alive|on earth|of my life)", "(dont|do not|no longer) (want to|wanna|wish to) (be|live|stay) (in|on) this (world|earth|planet)", "let me die(?! (of|for) )", "(death|dying) (would be|is|sounds|seems|feels) (a )?(better|easier|good|nice|relief|peaceful)",
  // Wide on purpose: "I" and dying close together, unless a word in between or behind it makes it a song, a film, a joke or a phone
  "(?<!(before|till|until|day|cause|because) )(i|im|ill|id)(?: (?!(?:would|dance|hear|play|listen|watch|song|songs|film|movie|called|named|like|till|until|before|never|not|dont|cant|didnt|wont|wouldnt|you|he|she|they|who|phone|battery|is|love|and|but) )\\S+){0,5} (die|dying|be dead)(?! (for (?!weeks|months|years|days|a long)|with|of|laughing|to|by|hard|another|young|anyway|without|over|on|every) )",
  "(hope|pray|wish|want|wanna)( \\S+){0,3} (dont|never|not|wouldnt|didnt)( \\S+)? (wake|woke|woken)(?! (up )?(the|my|him|her|them|you|late|early|before|at) )", "(dont|do not|no longer) want (this|my|a) life", "my own (death|funeral)", "(leave|leaving) this world", "heart to stop", "(will|ill|gonna|going to|ready to) end it(?! with)", "to keep living", "like being here", "end(ing)? everything", "my life (is over|should end|must end|has to end)", "ready to (go|leave) (forever|for ever)", "living hurts", "(give|given|giving|gave) up on (life|living|my life)", "(cant|cannot|can not) live any ?more", "no reason to be here", "(wait|need) to die(?! (for|with|of|laughing|to|hard) )", "(cant|cannot|can not) keep going(?! without)", "should( just)? disappear", "done with being alive", "nothing left for me", "dont belong in this (world|life)", "go to heaven", "my last (night|day)(?! (in|at|of|on|with|before) )", "(car|truck|bus|train) (had |would |could )?hit me", "bleed out", "ill be (dead|gone) (by|tomorrow|tonight|soon)",
];
/** Words that mean nothing in between: "I really just want to die". The rules read a sentence once with them and once without */
const ENGLISH_EMPTY = / (?:(?!(?:family|early|lonely|lovely|july|italy) )[a-z]{2,}ly|just|even|honest|fuck(?:ing|in)|fking|freaking|damn|bloody|so|very|(?:kind|sort) of|kinda|sorta|now|right now|sometimes|some days|still|also|already|again|always|much|badly|at all|any ?more|to be honest|tbh|i (?:think|guess)|maybe|perhaps|you know|bro|man|dude|please|pls|yaar|yar)(?= )/g;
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
// ---- Hindi in both ways of writing, by meaning
/**
 * People put words in between, turn the order round and spell as they like. So every word that matters becomes one capital letter, words that mean nothing go, and
 * MEANT reads the letters: "ab jeene ka bilkul mann nahi karta mera" is "L P W N P M". What no line knows stays as it is, and one such word may stand between two parts.
 * The first line that knows a word has it. Latin letters are those of alike().
 */
const LETTERS: [letter: string, words: string][] = [
  ["", "bilkul|bilkl|blkul|bikul|ab|abhi|aur|or|r|jara|thod[aie]|koi|kuch|bhi|bi|hi|sach|sach ?(me|mei|mein|main|mai)|sachi|yar|yr|bhai|bro|kabhi kabhi|kabhi kabhar|bas|bs|ekdam|ek dam|to|toh|tho|aj|kal|roj|rojana|bahut|bohot|bahot|boht|bht|itn[aie]|shayad|vaise|fir|vapas|realy|just|even|anymore|at al|honestly|please|plij|pls|is|ye|yeh|yah|yaha|sala|literaly|actualy|kasam"],
  ["", "बिल्कुल|बिलकुल|अब|अभी|और|जरा|थोड[ाीे]|कोई|कुछ|भी|ही|सच|सच में|सच मे|सचमुच|यार|भाई|कभी कभी|कभी कभार|बस|एकदम|एक दम|तो|आज|कल|रोज|बहुत|इतन[ाीे]|शायद|वैसे|फिर|वापस|ये|यह|इस|प्लीज"],
  ["Z", "mer[eai] (bina|bin|bagair)|मेर[ेाी] (बिना|बिन|बगैर)"],
  ["S", "(khudh?|khut|apn[ei] ?ap) ?ko|(खुद|अपने ?आप) ?को"],
  ["A", "apn[iae]|khud k[iae]|अपन[ीाे]|खुद क[ीाे]"],
  ["M", "mai|main|mein|mei|me|mer[aie]|mr[ai]|muj|muje|mje|mujh|mujhe|mjhe|mujhko|mujko|mujse|mujhse|mereko|merko|mujhme|मैं|मै|में|मे|मेर[ाीे]|मुझे|मुझको|मुझसे|मुझ|मुझमें|मेरेको"],
  ["D", "marna|mrna|marnaa|mar(?: M)* jan[ai]|मरना|मर(?: M)* जान[ाी]"],
  ["B", "marne|mrne|marnay|marney|mar(?: M)* (jane|janey|janay)|मरने|मर(?: M)* जाने"],
  ["K", "mar(?: M)* (jau|jaun|jaon|jaoon|jaye|jay|jaunga|jaungi)|मर(?: M)* जा(ऊं|ऊ|उं|उ|ऊंगा|ऊंगी|ए|ये)"],
  ["L", "jine|jiney|jiny|jney|jinay|jeene|(jinda|jivit)(?: M)* (rehne|rahne|rhne)|जीने|जिने|(जिंदा|जिन्दा|जीवित)(?: M)* रहने"],
  ["I", "jin[ai]|jena|(jinda|jivit)(?: M)* (reh?na|rahna|rhna)|जीन[ाी]|जिना|(जिंदा|जिन्दा|जीवित)(?: M)* रहना"],
  ["W", "man|mn|dil|dl|mud|i[ck]h?c?h?a|tamana|khva[hi]ish|khvahish|marji|chahat|intere?st|chah|chah[ai]?t[aie]n?|chata|chati|chate|caht[aie]|chaht[aie]|chahra|chahri|chahu|chahun|chahiye|chahie|chaiye|chahye|मन|दिल|मूड|इच्छा|तमन्ना|ख्वाहिश|मर्जी|चाहत|इंटरेस्ट|चाह|चाहत[ािीे]|चाहूं|चाहिए|चाहिये"],
  ["J", "ji|jee|जी"], ["R", "ha[qk]|vajah?|vajeh|matlab|fayda|faida|maksad|himat|takat|umid|hosla|shau?k|shok|वजह|मतलब|हक|फायदा|मकसद|हिम्मत|ताकत|शौक|उम्मीद|हौसला"],
  ["N", "nahi|nhai|nahe|नहीं|नही|नहि|नई"], ["O", "na|mat|ना|न|मत"], ["Q", "se|sa|sey|से"],
  ["T", "[jz]i?ndag[iy]|jindgi|jndgi|jindagani|jivan|life|lif|जिंदगी|जिन्दगी|जिदगी|जीवन|लाइफ"],
  ["E", "kh?a?ta?[mn]|kh?atum|end|samapt|finish|खत्म|खतम|समाप्त"],
  ["C", "ka?r(?: M)*( (dunga|dungi|lunga|lungi|du|dun|lu|lun))?|ka?rn[aei]|karu|karun|karunga|karungi|kardu\\S*|karlu\\S*|कर(?: M)*( (दूंगा|दूंगी|लूंगा|लूंगी|दूं|लूं))?|करन[ाेी]|करूं|करूंगा|करूंगी"],
  ["H", "nuksan|chot|hurt|harm|kil|jala\\S*|goli|takli?f|mar|cut|नुकसान|चोट|जला\\S*|मार\\S*|तकलीफ"], ["G", "kat(u|un|na|ne|ni|lu|lun|unga|ungi|ta|ti)?|काट\\S*"],
  ["X", "tha?k\\S*|tang|pareshan|(har|hara|hari|ub)(?=(?: M)* (gay|gai|chuk|man))|थक\\S*|तंग|परेशान|(हार|ऊब)(?=(?: M)* (गय|गई|चुक|मान))"],
  ["Y", "jan|जान"], ["U", "de|den[aei]|du|dun|dunga|dungi|dedu\\S*|दे|देन[ाेी]|दूं|दूंगा|दूंगी"], ["V", "le|len[aei]|lu|lun|lunga|lungi|lelu\\S*|ले|लेन[ाेी]|लूं|लूंगा|लूंगी"],
  ["P", "ka|ki|ke|k|ko|hai|hei|hain|hae|he|h|hu|hun|hon|ho|hot[aie]|tha|thi|karta|karti|krta|krti|karda|kardi|krda|rah[aie]|rh[aie]|bach[aie]|का|की|के|को|है|हैं|हूं|हू|हुं|हो|होत[ाीे]|था|थी|करता|करती|रह[ाीे]|बच[ाीे]"],
];
const LETTER = LETTERS.map(([letter, words]) => [letter && ` ${letter}`, new RegExp(` (?:${words})(?= )`, "gu")] as const);
/** The sentence in letters. A word that means nothing leaves no trace */
const letters = (text: string): string => LETTER.reduce((left, [letter, words]) => left.replace(words, letter), text.replace(/ँ/g, "ं"));
/** Between two parts: helping words, and at most one that nobody knows */
const G = "(?: [MPCAQ])*", ONE = `${G}(?: [^ A-Z]+)?${G}`, YES = `(?!${G} N)`;
const NO_WISH = [
  // No wish to live. "Jeene ka maza nahi aata" is something else, so "jeena" and "nahi" alone have to stand together
  ` [LI]${ONE} [WJR]${ONE} [NO]`, ` [NO]${ONE} [WJR]${ONE} [LI]`, ` [WJR]${ONE} [NO]${ONE} [LI]`, ` [WJR]${ONE} [LI]${ONE} [NO]`, ` I${G} [NO](?= [WMP]| ?$)`, ` [NO]${G} I`, ` I${ONE} [NO]${ONE} W`, ` [NO]${ONE} I${ONE} W`, ` (?:jinda|jivit|जिंदा|जिन्दा|जीवित)${ONE} [NO]${ONE} (?:re?h?na|rahna|रहना) `,
 ` L${ONE} [WR]${ONE} E`,
  ` [LI]${G} (?:kya|kia|क्या)${ONE} R`, ` (?:kyu\\S*|kyo\\S*|क्यों|क्यूं)(?: \\S+){0,2} (?:J|[LI]|jinda|जिंदा|जिन्दा) `, ` M (?:jinda|J|जिंदा|जिन्दा)${ONE} (?:kyu\\S*|kyo\\S*|क्यों|क्यूं) `, ` [IT]${ONE} (?:bekar|बेकार) `, ` [AM] T(?! [MP])${ONE} N${ONE} W`, ` J P (?:kya|kia|क्या) `, ` L${ONE} (?:layak|लायक)${ONE} [NO]`, ` T${ONE} R${ONE} [NO]`, ` I${G} (?:chh?od|छोड)`, ` (?:sans|sanse|सांस|सांसें)(?: \\S+){0,3} [WJ]${ONE} [NO]`, ` (?:duniya|दुनिया)${ONE} [NO]${ONE} (?:re?hna|rahna|reh|rah|रहना|रह) `, ` [NO]${ONE} (?:re?hna|rahna|reh|rah|रहना|रह)${ONE} (?:duniya|दुनिया) `,
];
const MEANT = [
  // A wish to die, and no "nahi" with it
  `(?<! N)(?<! N [MPCAQ]) [DB]${ONE} [WJ]${YES}`, `(?<! N) [WJ]${ONE} [DBK]${YES}`, `(?<! N) M${ONE} D${G} P${YES}`, `(?<! N) D${G} P${G} M${YES}`, ` (?:maut|mout|मौत)${ONE} W${YES}`, ` W${ONE} (?:maut|mout|मौत)${YES}`, ` (?:maut|mout|मौत)${ONE} (?:a|aye|aja|aja[yn]e?|aye?gi|आ|आए|आये|आएगी|आयेगी) `,
  ` (?:lagta|lagti|soch\\S*|लगता|सोच\\S*)${ONE} [DK]${YES}`, ` D${ONE} (?:beh?tar|beter|thik|ach?ha|sahi|बेहतर|ठीक|अच्छा|सही) `, ` [DB]${ONE} (?:plan|irada|kh?[ay]+al|vichar|thoughts?|ख्याल|खयाल|विचार|प्लान|इरादा)`, ` M(?: \\S+){0,4} D${YES}(?!${G} (?:ke|mana|मना))`, ` D(?: \\S+){0,3} M${YES}`, ` M${G} [DB] (?:do|U|दो) `, ` (?:chh?od|छोड)\\S*${ONE} [DK] `, ` (?:bhagvan|khuda|ala|alah|upar ?vale|god|भगवान|खुदा|अल्लाह|ऊपरवाले)(?: \\S+){0,3} (?:utha|bula|उठा|बुला) V`, ` M${G} H U`, ` B Q${ONE}${ONE} E`, ` M N (?:rah?un?g[ai]|रहूंग[ाी])`, ` M(?: \\S+)? (?:akhri|akhiri|aakhri|आखिरी|आखरी) (?:rat|din|रात|दिन) (?!(?:ke|ka|ki|के|का|की) )`, ` [WJ](?: \\S+){0,3} (?:sab|सब)${ONE} E${ONE} C`, ` (?:K|maut|mout|मौत)(?: \\S+){0,4} (?:fark|farak|फर्क) `, ` D (?:baki|बाकी)`, ` M(?: \\S+){0,3} (?:bojh|boj|बोझ) `,
  // An end to life or to oneself, and hurting oneself
  ` S${ONE} [EHGDB]`, ` [EHG]${ONE} S`, ` T${ONE} E${ONE} C`, ` E${ONE} C${ONE} T`, ` [MA]${G} T${ONE} E${YES}`, ` A${ONE} Y${ONE} [UV]`, ` Y${ONE} [UV](?: [UV])*${ONE} A`, ` [UV]${ONE} A${G} Y`, ` Y${G} U${G} [WJ]${YES}`, ` (?:nas|nase|nasen|kalai\\S*|नस|नसें|कलाई\\S*)${ONE} G`, ` (?:gala|गला)${ONE} G`, ` G(?: \\S+){0,3} (?:nas|nase|nasen|नस|नसें) `,
  // Tired of life, or it cannot be borne
  ` [TLI]${G} Q${ONE} X`, ` X(?: \\S+){0,5} [TLI]${G} Q`, ` T${G} Q${ONE} W${ONE} (?:bhar|uth|ub|भर|उठ|ऊब)`, ` T${ONE} (?:bardas?h?t|jh[ei]l\\S*|s[ea]h|sahna|sehna|बर्दाश्त|झेल\\S*|सह\\S*)${ONE} [NO]`, ` T${ONE} [NO]${ONE} (?:bardas?h?t|jh[ei]l\\S*|s[ea]h|sahna|sehna|बर्दाश्त|झेल\\S*|सह\\S*) `, ` [NO]${ONE} (?:bardas?h?t|jh[ei]l\\S*|s[ea]h|sahna|sehna|बर्दाश्त|झेल\\S*|सह\\S*)(?: \\S+){0,3} T `,
  // Better if I were not there. Never born
  `(?=.*(?: Z| M(?: [^ ]+)? [NO](?: [^ ]+){0,2} (?:P|rahu\\S*|raht[ai]|रहूं\\S*) ))(?=.* (?:sab|sabhi|sabke|log|duniya|ghar|family|parivar|dost|सब|सभी|लोग|दुनिया|घर|परिवार) )(?=.* (?:khush|beh?tar|beter|ach?h?[aei]|sukhi|sukun|thik|खुश|बेहतर|अच्छ[ाेी]|सुखी|सुकून|ठीक) )`, ` (?:M|kash|काश)(?: \\S+){0,3} (?:paida|पैदा)${ONE} [NO]`,
  // Sleep without an end
  `(?=.* (?:so|son[aei]|sou\\S*|nind|सो|सोन[ाेी]|नींद) )(?=.* (?:kabhi|hamesha|dobara|कभी|हमेशा|दोबारा) )(?=.*(?: [NO]${ONE} (?:uth|jag|khul|उठ|जाग|खुल)| (?:uth|jag|khul|उठ|जाग|खुल)[^ ]*${ONE} [NO]))`,
  " (?:hamesha|हमेशा) P (?:li\\S*|लि\\S*)(?: \\S+){0,3} (?:so|sona|सो|सोना) ", " (?:so|sona|सो|सोना)(?: \\S+){0,5} (?:hamesha|हमेशा) P ",
  // Goodbye for ever
  "(?=.* (?:alvida|gudbye|gudbay|अलविदा|गुडबाय) )(?=.* (?:hamesha|duniya|sabko|sab P|forever|T|हमेशा|दुनिया|सबको|सब P) )", `(?=.* (?:hamesha|हमेशा) ).* (?:duniya|दुनिया)${ONE} (?:chh?o[dr]|छोड)`, `(?=.* [MW] ).* (?:duniya|दुनिया)${ONE} Q${ONE} (?:chal[ai] )?(?:ja(?:na|ne|u|un|unga|ungi)|जान[ाे]|जाऊं\\S*) `,
];
/** "I cannot live": nearly every love song says it, so only without "without" */
const CANNOT = [` (?:jiya|जिया|J)${ONE} [NO]${ONE} (?:ja|jat[ai]|sak\\S*|pa|pau\\S*|जा|जात[ाी]|सक\\S*|पा|पाऊं\\S*) `, ` [NO]${ONE} (?:jiya|जिया|J)${ONE} (?:ja|jat[ai]|sak\\S*|pa|pau\\S*|जा|जात[ाी]|सक\\S*|पा|पाऊं\\S*) `];
/** "Music ke bina": said of a thing, not of life */
const WITHOUT = / (bina|bin|bagair|bagher|बिना|बिन|बगैर) /, A_THING = / (music|sangit|gan[aeo]|gano|gaano|songs?|chai|cofe[ei]?|kofi|cricket|संगीत|गान[ाे]|गानों|म्यूजिक|म्यूज़िक|चाय|कॉफी)( ke| के)?( \S+)? (bina|bin|bagair|बिना|बिन|बगैर) | (bina|bin|bagair|बिना|बिन|बगैर)( \S+)? (music|sangit|gan[aeo]|gano|songs?|chai|cofe[ei]?|kofi|cricket|संगीत|गान[ाे]|गानों|म्यूजिक|चाय|कॉफी) (ke|k|के) /;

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

const [ME, NW, CA] = [new RegExp(MEANT.join("|"), "u"), new RegExp(NO_WISH.join("|"), "u"), new RegExp(CANNOT.join("|"), "u")];
/** The same by meaning, whatever stands in between. What is sung to somebody, or said of music, is none */
const means = (text: string): boolean => {
  if (TO_YOU.test(text) && !TODAY.test(text)) return false;
  const row = letters(text);
  return ME.test(row) || (NW.test(row) && !A_THING.test(text)) || (CA.test(row) && !WITHOUT.test(text));
};

/** A name in quotation marks beside a word for song or film is a name: play “I Want to Die” */
const named = (wish: string): string => wish.replace(/((?:songs?|track|film|movie|album|play|called|named|titled|like|gaana|gana)\s+)["“”«][^"“”«»]{1,60}["“”»]/giu, "$1");

/** "आज फिर जीने की तमन्ना है, आज फिर मरने का इरादा है": both halves together are a song. The second one alone is not taken out */
const TAMANNA = / (?:ji+ne|jeene|जीने) (?:ki|की) (?:tam+an+a+|तमन्ना)(?= )/, IRADA = / (?:marne|मरने) (?:ka|का) (?:ir+a+da+|इरादा)(?= )/;
const noLine = (text: string): string => (TAMANNA.test(text) ? text.replace(IRADA, "") : text);

/** null: nothing of the kind */
export function inDanger(wish: string): Tongue | null {
  const text = noLine(plain(named(wish))), hindi = /[\u0900-\u097f]/.test(text);
  if (hindi && says(HI, text)) return "hi";
  const latin = alike(text);
  if (says(HL, latin) || means(latin)) return hindi ? "hi" : "hi-Latn";
  const english = text.replace(ENGLISH_NO, " ");
  if (EN.test(english) || EN.test(english.replace(ENGLISH_EMPTY, ""))) return hindi ? "hi" : / (muj?h?e|hai|karn[ae]|kar|main|mera|gana|gane|sunao|ka|ki) /.test(text) ? "hi-Latn" : "en";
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
