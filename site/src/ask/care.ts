// What stands in the place of songs when a wish sounds as if somebody were in danger: danger.ts decides when, ask-page.tsx draws it.
// All of its words and numbers are here and nowhere else, for the owner to change. Look at the numbers again at least once a year.
import type { Spoken, Tongue } from "./danger.ts";

/** Reads: before, the link, after */
export interface Help { before: string; link: string; to: string; after: string }
export interface Care { says: string; helps: Help[]; /** The button that goes on with the wish */ meant: string; /** The button that shows the other language */ other: string; /** The quiet line when nobody could look, and the words in it that open the card */ quiet: string; here: string }

const LIST = "https://www.iasp.info/crisis-centres-helplines/";
export const CARE: Record<Tongue, Care> = {
  en: {
    says: "It sounds as if you are going through something very hard. You don't have to go through it alone. Please talk to somebody now: a person you trust, or a helpline.",
    helps: [
      { before: "India: Tele-MANAS ", link: "14416", to: "tel:14416", after: ", free, day and night" },
      { before: "In danger right now: ", link: "112", to: "tel:112", after: " in India, or the emergency number where you are" },
      { before: "Other countries: ", link: "list of helplines", to: LIST, after: "" },
    ],
    meant: "I meant a song", other: "हिन्दी में", quiet: "If you are not doing well:", here: "there is help here",
  },
  // The owner chose this Hindi text on 30 December 2026, in both scripts, word for word
  hi: {
    says: "लगता है यह वक़्त आपके लिए बहुत मुश्किल है। आप अकेले नहीं हैं। अभी किसी से बात कीजिए: किसी अपने से या हेल्पलाइन पर।",
    helps: [
      { before: "भारत: Tele-MANAS ", link: "14416", to: "tel:14416", after: ", मुफ़्त, दिन-रात" },
      { before: "तुरंत ख़तरा हो तो: भारत में ", link: "112", to: "tel:112", after: ", या जहाँ आप हैं वहाँ का इमरजेंसी नंबर" },
      { before: "दूसरे देश: ", link: "हेल्पलाइन की सूची", to: LIST, after: "" },
    ],
    meant: "मुझे गाना ही चाहिए", other: "In English", quiet: "अगर मन बहुत भारी है:", here: "मदद यहाँ है",
  },
  "hi-Latn": {
    says: "Lagta hai yeh waqt aapke liye bahut mushkil hai. Aap akele nahi hain. Abhi kisi se baat kijiye: kisi apne se ya helpline par.",
    helps: [
      { before: "India: Tele-MANAS ", link: "14416", to: "tel:14416", after: ", free, din-raat" },
      { before: "Turant khatra ho to: India mein ", link: "112", to: "tel:112", after: ", ya jahan aap hain wahan ka emergency number" },
      { before: "Doosre desh: ", link: "helpline ki list", to: LIST, after: "" },
    ],
    meant: "Mujhe gaana hi chahiye", other: "In English", quiet: "Agar mann bahut bhaari hai:", here: "madad yahan hai",
  },
};
/** Above the songs, when a wish speaks of stopping a treatment or of songs that heal an illness */
export const HEALTH: Record<Spoken, string> = {
  en: "Songs can do you good, but they replace no treatment. Please talk to your doctor before you change anything.",
  hi: "गाने अच्छे लग सकते हैं, पर वे इलाज की जगह नहीं लेते। कुछ भी बदलने से पहले अपने डॉक्टर से बात कीजिए।",
};
