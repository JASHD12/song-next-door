/** Opens the phone's own share window. Without one, copies the link. Returns what to tell the visitor, "" for nothing. */
export async function share(title: string, address: string): Promise<string> {
  if (navigator.share) {
    try {
      await navigator.share({ title, url: address });
      return "";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return ""; // the visitor closed the window
    }
  }
  try {
    await navigator.clipboard.writeText(address);
    return "Link copied";
  } catch {
    return `Copy this link: ${address}`;
  }
}
