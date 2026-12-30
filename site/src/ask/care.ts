// What stands in the place of songs when a wish sounds as if somebody were in danger: danger.ts decides when, ask-page.tsx draws it.
// All of its words and numbers are here and nowhere else, for the owner to change. Look at the numbers again at least once a year.
import type { Tongue } from "./danger.ts";

/** Reads: before, the link, after */
export interface Help { before: string; link: string; to: string; after: string }
export interface Care { says: string; helps: Help[]; /** The button that goes on with the wish */ meant: string; /** The button that shows the other language */ other: string }

const LIST = "https://www.iasp.info/crisis-centres-helplines/";
export const CARE: Record<Tongue, Care> = {
  en: {
    says: "It sounds as if you are going through something very hard. You don't have to go through it alone. Please talk to somebody now: a person you trust, or a helpline.",
    helps: [
      { before: "India: Tele-MANAS ", link: "14416", to: "tel:14416", after: ", free, day and night" },
      { before: "In danger right now: ", link: "112", to: "tel:112", after: " in India, or the emergency number where you are" },
      { before: "Other countries: ", link: "list of helplines", to: LIST, after: "" },
    ],
    meant: "I meant a song", other: "हिन्दी में",
  },
  // Nobody whose first language is Hindi has read this yet
  hi: {
    says: "लगता है कि आप बहुत मुश्किल दौर से गुज़र रहे हैं। आपको यह सब अकेले नहीं सहना है। कृपया अभी किसी से बात कीजिए: किसी अपने से, जिस पर आपको भरोसा हो, या किसी हेल्पलाइन से।",
    helps: [
      { before: "भारत: Tele-MANAS ", link: "14416", to: "tel:14416", after: ", मुफ़्त, दिन और रात" },
      { before: "अभी ख़तरा है: भारत में ", link: "112", to: "tel:112", after: ", या आप जहाँ हैं वहाँ का इमरजेंसी नंबर" },
      { before: "दूसरे देश: ", link: "हेल्पलाइन की सूची", to: LIST, after: "" },
    ],
    meant: "मुझे गाना ही चाहिए था", other: "In English",
  },
};
/** Above the songs, when a wish speaks of stopping a treatment or of songs that heal an illness */
export const HEALTH: Record<Tongue, string> = {
  en: "Songs can do you good, but they replace no treatment. Please talk to your doctor before you change anything.",
  hi: "गाने अच्छे लग सकते हैं, पर वे इलाज की जगह नहीं लेते। कुछ भी बदलने से पहले अपने डॉक्टर से बात कीजिए।",
};
