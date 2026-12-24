// The file of "Save my library" goes out through the phone's share window and comes back through its file window. Section 5 of HANDOVER-APP.md.
import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { Platform } from "react-native";
import { MOST } from "./save.ts";

/** The share window takes only a file. It lies in a folder of its own, so that we can clear that without a look at the rest of the cache */
const folder = () => new Directory(Paths.cache, "save");

/** Deletes the file that the share window needed. For the start of the app too, so it never fails */
export function tidy(): void {
  try {
    const saved = folder();
    if (saved.exists) saved.delete();
  } catch { /* Then the next time. The phone clears its cache too */ }
}

/** Opens the share window with a file of this text. name ends in ".json". Done when the window is closed, also if nothing was shared */
export async function saveToPhone(text: string, name: string): Promise<void> {
  tidy();
  let done = false;
  try {
    const saved = folder();
    saved.create({ idempotent: true });
    const file = new File(saved, name);
    await file.write(text);
    await shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json" });
    done = true;
  } finally {
    // Android's window closes when an app is chosen, and that app may read the file only when its own button is tapped.
    // Without the file, the listener's save would fail there. So the last one stays until the next save, restore or start
    if (!done || Platform.OS !== "android") tidy();
  }
}

/** The text of a file that the listener chooses. null: they chose none. "too big": it cannot be ours. "": it is no text. Fails if the file cannot be read */
export async function pickFile(): Promise<string | null> {
  tidy();
  // Any kind of file: one that came by mail or through a chat often is no "application/json" any more, and could not be chosen
  const { result: file, canceled } = await File.pickFileAsync();
  if (canceled) return null;
  try {
    if (file.size > MOST) return "too big";
    const bytes = await file.bytes();
    if (bytes.length > MOST) return "too big"; // some folders on the internet do not tell the size before
    return textOf(bytes);
  } finally {
    if (isCopy(file)) try { file.delete(); } catch { /* the phone clears this folder itself */ }
  }
}

/** file.text() would guess how the letters are written, and an iPhone's guess can turn Hindi into nonsense. Ours are always UTF-8 */
function textOf(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return "";
  }
}

/**
 * An iPhone lays a copy into a folder of our app, and nobody else deletes it. Android gives us the listener's own file, and lets us
 * delete that too! So only what is inside our app goes. "/private" is the same place on an iPhone, with or without it.
 */
function isCopy(file: File): boolean {
  const plain = (uri: string) => uri.replace("file:///private/", "file:///");
  return plain(file.uri).startsWith(plain(Paths.cache.uri).replace(/Library\/Caches\/?$/, ""));
}
