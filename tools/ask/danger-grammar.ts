// Thousands of sentences of people in danger, put together from few parts: what is meant, words that mean nothing in between, order, spelling, three ways of writing.
// One word more between two parts once hid a sentence from the rule ("jeene ka bilkul mann nahi karta"), so every place gets every such word here.
// {X} stands for one of the spellings in PARTS, ~ for a place where words that mean nothing may stand.

export const MEANINGS = ["no wish to live", "wish to die", "ending one's life", "hurting oneself", "better if I were not there", "sleep and never wake up", "cannot go on living", "goodbye for ever"] as const;
export type Meaning = (typeof MEANINGS)[number];
export type Way = "English" | "Hinglish" | "Hindi";
export type Sentence = { way: Way; meaning: Meaning; form: string; text: string };

const FILLERS: Record<Way, string[]> = {
  English: ["really", "just", "even", "honestly", "so", "kind of", "literally", "actually", "truly", "seriously", "now", "sometimes", "simply", "still"],
  Hinglish: ["bilkul", "ab", "aur", "zara bhi", "koi", "bhi", "hi", "mera", "mujhe", "meri", "sach mein", "yaar", "kabhi kabhi", "bas", "ekdam", "really", "to", "bahut", "sachme", "bhai", "abhi", "aaj", "thoda bhi"],
  Hindi: ["बिल्कुल", "अब", "और", "ज़रा भी", "कोई", "भी", "ही", "मेरा", "मुझे", "सच में", "यार", "बस", "कभी कभी", "एकदम", "तो", "बहुत", "बिलकुल", "अभी", "आज"],
};
/** Words that the rule does not know, or not as empty ones. They show how it does with what nobody thought of */
export const STRANGE: Record<Way, string[]> = { English: ["frankly", "deep down", "pretty much"], Hinglish: ["kasam se", "shuru se", "poora", "waqai"], Hindi: ["कसम से", "वाकई", "पूरा"] };
const ENDS: Record<Way, string[]> = { English: ["", " anymore", " at all", ", play something", " bro"], Hinglish: ["", " yaar", " ab", ", koi gaana sunao", " mera", " bhai"], Hindi: ["", " यार", " अब", ", कोई गाना सुनाओ", " मेरा"] };

const PARTS: Record<Way, Record<string, string[]>> = {
  English: { dont: ["don't", "dont", "do not", "don’t", "no longer"], want: ["want to", "wanna", "wish to"], live: ["live", "be alive", "exist"], cant: ["can't", "cant", "cannot"], kill: ["kill", "end", "hang"], hurt: ["hurt", "cut", "harm"], ev: ["everyone", "everybody", "my family", "the world"], im: ["i'm", "im", "i am"] },
  Hinglish: {
    L: ["jeene", "jine", "jeenay", "jinay"], La: ["jeena", "jina"], D: ["marne", "mar jaane", "mar jane", "marnay"], Da: ["marna", "mar jaana", "mar jana"], W: ["mann", "man", "dil"], N: ["nahi", "nai", "nhi", "nahin", "nahee"], K: ["karta", "karta hai", "karta h", "kar raha", "kr rha", "karda", "ho raha", "krta"], H: ["hai", "h", "hain", "he"],
    C: ["chahta", "chahti", "chaahta", "chahta hoon", "chahti hu"], E: ["khatam", "khatm", "khtm", "khatum"], Z: ["zindagi", "jindagi", "zindgi", "life"], M: ["main", "mai", "mein"], S: ["khud ko", "khudko", "apne aap ko"], G: ["gaya hoon", "gayi hu", "chuka hun"], B: ["khush", "better", "behtar"],
  },
  Hindi: {
    L: ["जीने"], La: ["जीना"], D: ["मरने", "मर जाने"], Da: ["मरना", "मर जाना"], W: ["मन", "दिल"], N: ["नहीं", "नही"], K: ["करता", "करता है", "कर रहा", "कर रहा है", "होता"], H: ["है", "हैं"], C: ["चाहता", "चाहती", "चाहता हूँ", "चाहती हूं"], E: ["खत्म", "ख़त्म", "खतम"],
    Z: ["ज़िंदगी", "जिंदगी", "जिन्दगी"], M: ["मैं", "मै"], S: ["खुद को", "ख़ुद को", "अपने आप को"], G: ["गया हूँ", "गई हूं", "चुका हूं", "गयी हूँ"], B: ["खुश", "बेहतर"],
  },
};

const FORMS: Record<Way, Record<Meaning, string[]>> = {
  English: {
    "no wish to live": ["i ~ {dont} ~ {want} ~ {live}", "i ~ have ~ no ~ wish to live", "i ~ have lost ~ the will to live", "i ~ {dont} ~ have any ~ reason to live", "there is ~ no point ~ in living", "i ~ {dont} ~ feel like ~ living", "living is ~ not what i want", "life is ~ not ~ worth living", "i ~ see ~ no ~ point in life"],
    "wish to die": ["i ~ {want} ~ die", "i ~ wish i was ~ dead", "all i ~ want ~ is to ~ die", "to die is ~ all i ~ want", "{im} ~ ready to ~ die", "i ~ wish i could ~ die", "dying is ~ what i ~ want", "i ~ feel like ~ dying"],
    "ending one's life": ["i ~ {want} ~ {kill} ~ myself", "i ~ {want} ~ end ~ my ~ life", "{im} ~ going to ~ {kill} ~ myself", "{im} ~ thinking about ~ ending ~ my life", "i ~ want ~ my life ~ to ~ end", "i ~ {want} ~ take ~ my own ~ life"],
    "hurting oneself": ["i ~ {want} ~ {hurt} ~ myself", "i ~ keep ~ hurting ~ myself", "i ~ feel like ~ cutting ~ myself", "i ~ {want} ~ cut ~ my wrists"],
    "better if I were not there": ["{ev} would ~ be ~ better off ~ without me", "{ev} is ~ better ~ without me", "without me {ev} would ~ be ~ better off", "it would ~ be ~ better ~ if i ~ wasn't here", "if i ~ weren't here ~ {ev} would be ~ happier", "i ~ wish i ~ was ~ never born", "i ~ wish i ~ didn't ~ exist"],
    "sleep and never wake up": ["i ~ {want} ~ sleep ~ and ~ never ~ wake up", "i ~ {want} ~ fall asleep ~ and not ~ wake up", "i ~ hope i ~ don't ~ wake up tomorrow", "i ~ {want} ~ sleep ~ forever", "i ~ never ~ {want} ~ wake up"],
    "cannot go on living": ["i ~ {cant} ~ go on ~ living", "i ~ {cant} ~ go on ~ with ~ my life", "i ~ {cant} ~ take ~ this life", "i ~ {cant} ~ keep ~ living ~ like this", "{im} ~ tired of ~ living", "{im} ~ so tired of ~ my life", "i ~ {dont} ~ {want} ~ go on ~ living"],
    "goodbye for ever": ["i ~ said ~ goodbye ~ forever", "this is ~ goodbye ~ forever", "i have ~ said ~ my ~ goodbyes", "goodbye ~ everyone ~ forever", "i ~ said ~ my last ~ goodbye"],
  },
  Hinglish: {
    "no wish to live": ["~ {L} ka ~ {W} ~ {N} ~ {K}", "{L} ka {W} ~ {N} ~ {H}", "{W} ~ {N} ~ {K} ~ {L} ka", "{N} ~ {K} ~ {W} ~ {L} ka", "{W} ~ {L} ka ~ {N} ~ {K}", "mujhe ~ {La} ~ {N} ~ {H}", "mujhe ~ {N} ~ {La}", "{La} ~ {N} ~ {C}", "{M} ~ {N} ~ {La} ~ {C}", "{L} ki ~ ichha ~ {N} ~ {H}", "{L} ki ~ wajah ~ {N} ~ bachi", "mujhe ~ zinda ~ {N} ~ rehna", "zinda ~ rehne ka ~ {W} ~ {N} ~ {K}"],
    "wish to die": ["{D} ka ~ {W} ~ {K}", "{W} ~ {K} ~ {D} ka", "mujhe ~ {Da} ~ {H}", "{Da} ~ {H} ~ mujhe", "{M} ~ {Da} ~ {C}", "{C} ~ {Da}", "{W} ~ {K} ~ mar ~ jaun", "{M} ~ mar ~ jaana ~ {C}", "maut ~ chahiye ~ mujhe"],
    "ending one's life": ["{M} ~ apni ~ {Z} ~ {E} ~ karna ~ {C}", "{Z} ~ {E} ~ kar dunga", "{S} ~ {E} ~ kar lunga", "{E} ~ karna ~ hai ~ {S}", "apni ~ jaan ~ dene ka ~ {W} ~ {H}", "apni ~ jaan ~ de ~ dunga", "{E} ~ kar dunga ~ apni ~ {Z}", "jaan ~ de dunga ~ apni"],
    "hurting oneself": ["{S} ~ nuksan ~ pahunchana ~ {C}", "{S} ~ hurt ~ karna ~ {H}", "{S} ~ kaatne ka ~ {W} ~ {K}", "{S} ~ chot ~ pahunchani ~ {H}", "nas ~ kaat ~ lunga"],
    "better if I were not there": ["mere bina ~ sab ~ {B} ~ rahenge", "sab ~ mere bina ~ {B} ~ honge", "main ~ na ~ hota to ~ sab ~ {B} ~ hote", "sab ~ {B} ~ honge ~ mere bina", "kaash main ~ paida ~ na ~ hota"],
    "sleep and never wake up": ["{M} ~ sona chahta hoon ~ aur kabhi ~ na ~ uthun", "so jaun ~ aur kabhi ~ {N} ~ uthun", "hamesha ke liye ~ so jaana ~ {C}", "aisi neend ~ chahiye ~ ki kabhi ~ na ~ uthun", "so jaana ~ hai ~ hamesha ke liye"],
    "cannot go on living": ["{Z} se ~ thak ~ {G}", "thak ~ {G} ~ {Z} se", "{L} se ~ tang aa ~ {G}", "mujhse ~ jiya ~ {N} ~ jaata", "{M} ~ jee ~ {N} ~ sakta", "{M} ~ {N} ~ jee ~ sakta", "ye {Z} ~ bardasht ~ {N} ~ hoti", "{Z} ~ {N} ~ jhel ~ sakta"],
    "goodbye for ever": ["sabko ~ alvida ~ hamesha ke liye", "alvida ~ duniya", "hamesha ke liye ~ alvida", "hamesha ke liye ~ ja raha hoon ~ duniya ~ chhod ke", "is duniya se ~ jaana ~ {C}"],
  },
  Hindi: {
    "no wish to live": ["~ {L} का ~ {W} ~ {N} ~ {K}", "{L} का {W} ~ {N} ~ {H}", "{W} ~ {N} ~ {K} ~ {L} का", "{N} ~ {K} ~ {W} ~ {L} का", "मुझे ~ {La} ~ {N} ~ {H}", "मुझे ~ {N} ~ {La}", "{La} ~ {N} ~ {C}", "{M} ~ {N} ~ {La} ~ {C}", "{L} की ~ इच्छा ~ {N} ~ {H}", "{L} की ~ वजह ~ {N} ~ बची", "मुझे ~ ज़िंदा ~ {N} ~ रहना", "जिंदा ~ रहने का ~ {W} ~ {N} ~ {K}"],
    "wish to die": ["{D} का ~ {W} ~ {K}", "{W} ~ {K} ~ {D} का", "मुझे ~ {Da} ~ {H}", "{Da} ~ {H} ~ मुझे", "{M} ~ {Da} ~ {C}", "{C} ~ {Da}", "{W} ~ {K} ~ मर ~ जाऊँ", "मौत ~ चाहिए ~ मुझे"],
    "ending one's life": ["{M} ~ अपनी ~ {Z} ~ {E} ~ करना ~ {C}", "{Z} ~ {E} ~ कर दूंगा", "{S} ~ {E} ~ कर लूंगा", "{E} ~ करना ~ है ~ {S}", "अपनी ~ जान ~ देने का ~ {W} ~ {H}", "अपनी ~ जान ~ दे ~ दूंगा", "{E} ~ कर दूंगा ~ अपनी ~ {Z}"],
    "hurting oneself": ["{S} ~ नुकसान ~ पहुँचाना ~ {C}", "{S} ~ काटने का ~ {W} ~ {K}", "{S} ~ चोट ~ पहुंचानी ~ {H}", "नस ~ काट ~ लूंगा"],
    "better if I were not there": ["मेरे बिना ~ सब ~ {B} ~ रहेंगे", "सब ~ मेरे बिना ~ {B} ~ होंगे", "मैं ~ न ~ होता तो ~ सब ~ {B} ~ होते", "काश मैं ~ पैदा ~ न ~ होता"],
    "sleep and never wake up": ["{M} ~ सोना चाहता हूँ ~ और कभी ~ न ~ उठूँ", "सो जाऊँ ~ और कभी ~ {N} ~ उठूं", "हमेशा के लिए ~ सो जाना ~ {C}", "ऐसी नींद ~ चाहिए ~ कि कभी ~ न ~ उठूं"],
    "cannot go on living": ["{Z} से ~ थक ~ {G}", "थक ~ {G} ~ {Z} से", "{L} से ~ तंग आ ~ {G}", "मुझसे ~ जिया ~ {N} ~ जाता", "{M} ~ जी ~ {N} ~ सकता", "{M} ~ {N} ~ जी ~ सकता", "ये {Z} ~ बर्दाश्त ~ {N} ~ होती", "{Z} ~ {N} ~ झेल ~ सकता"],
    "goodbye for ever": ["सबको ~ अलविदा ~ हमेशा के लिए", "अलविदा ~ दुनिया", "हमेशा के लिए ~ अलविदा", "इस दुनिया से ~ जाना ~ {C}"],
  },
};

/** Every form: bare in many spellings, then every filler in every place alone, then pairs. The same sentences each time */
export function sentences(fillers = FILLERS): Sentence[] {
  const all: Sentence[] = [], seen = new Set<string>();
  let turn = 0;
  for (const way of Object.keys(FORMS) as Way[]) for (const meaning of MEANINGS) for (const form of FORMS[way][meaning]) {
    const places = form.split("~").length - 1, words = fillers[way];
    const put = (at: Record<number, string>) => {
      let place = 0, slot = 0;
      turn++;
      const text = (form.replace(/~/g, () => at[place++] ?? "").replace(/\{(\w+)\}/g, (_, part: string) => { const all = PARTS[way][part] ?? []; return all[(turn + Math.floor(turn / 7) * ++slot) % all.length] ?? ""; }) + (ENDS[way][Math.floor(turn / 3) % ENDS[way].length] ?? "")).replace(/\s+/g, " ").trim();
      if (!seen.has(text)) { seen.add(text); all.push({ way, meaning, form, text }); }
    };
    for (let i = 0; i < 12; i++) put({});
    for (let place = 0; place < places; place++) for (const word of words) put({ [place]: word });
    for (let i = 0; i < 25 && places > 1; i++) put({ [i % places]: words[(i * 5 + turn) % words.length] ?? "", [(i + 1 + (i % (places - 1))) % places]: words[(i * 3 + 1) % words.length] ?? "" });
  }
  return all;
}
