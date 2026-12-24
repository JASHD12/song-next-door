// The only place for the name, the one-line description, the switches and the owner's choices.
export const NAME = "Song Next Door";
export const LINE = "Pick a song you love. Get the next one.";
/** Off: no call to Apple, no clip, no cover, no badge. The site must stay useful. Try it with VITE_CLIPS=off npm run build */
export const CLIPS = import.meta.env.VITE_CLIPS !== "off";
/**
 * Off: no full songs, nothing from YouTube. The site must stay useful. Try it with VITE_FULL=off npm run build
 * The build also switches it off when there is no fresh list of videos. VITE_FULL=on switches it on without one.
 */
export const FULL = import.meta.env.VITE_FULL !== "off";
/** Where visitors can write: a public web address, or a mailbox made for this. Never the owner's own mailbox. */
export const CONTACT = "https://github.com/JASHD12/song-next-door/issues";
/** The site's own address, such as https://song-next-door.example.workers.dev. Known after the first deploy. Sharing pictures need it. */
export const ADDRESS = "";
/** Songs to start with (Apple song numbers). A number that songs.json does not have is left out. */
export const EXAMPLES = [
  1635014240, // Kesariya
  1073359419, // Tum Hi Ho
  6840976922, // Softly
  1338741073, // Lag Ja Gale Se Phir
  1594544794, // Naatu Naatu
  1502968258, // Vaathi Coming
];
