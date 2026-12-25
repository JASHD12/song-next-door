// A link that takes songs along (along.ts) has them behind the #. As soon as our script runs, before it loads or draws anything, they leave the
// address, and with it the step of the browser's history. They wait here, in memory only, until the visitor says what should happen.
// Every visit loads this file, so it is small. Chrome's own list of visited pages keeps the whole address all the same, and the page says so.

/** What a link has brought. "" for nothing */
export const came = { code: "" };

/** Takes it out of the address. Its step remembers that something came: after a reload the page can say what has become of it. */
export function takeCode(): void {
  const { hash, pathname, search } = location;
  // Some programs write the # as %23. Then the browser has sent it to our server as a part of the address, and we cannot undo that any more.
  const [, code] = /^\?my=along[^#%]*(?:#|%23)(.+)/.exec(search + hash) ?? [];
  if (!code) return;
  came.code = code;
  history.replaceState({ came: true }, "", `${pathname}?my=along`);
}
