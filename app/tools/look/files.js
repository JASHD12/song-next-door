// Stands in for expo-file-system in the browser: the files are in the page's memory, and gone after a reload, as when a phone empties its cache.
const files = new Map();
const place = (parts) => parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/").replace(/([^:/])\/+/g, "$1/").replace(/\/$/, "");
const under = (uri) => [...files.keys()].filter((file) => file === uri || file.startsWith(`${uri}/`));
const move = (from, to) => { for (const file of under(from)) { files.set(to + file.slice(from.length), files.get(file)); files.delete(file); } };
const letters = (content) => (typeof content === "string" ? content : new TextDecoder().decode(content));

class Entry {
  constructor(...parts) { this.uri = place(parts); }
  get name() { return this.uri.split("/").at(-1); }
  get parentDirectory() { return new Directory(this.uri.slice(0, this.uri.lastIndexOf("/"))); }
  delete() { for (const file of under(this.uri)) files.delete(file); }
  rename(name) { const to = `${this.parentDirectory.uri}/${name}`; move(this.uri, to); this.uri = to; }
  move(to) { const uri = to instanceof Directory && this instanceof File ? `${to.uri}/${this.name}` : to.uri; new Entry(uri).delete(); move(this.uri, uri); this.uri = uri; }
  moveSync(to) { this.move(to); }
  copy(to) { files.set(to instanceof Directory ? `${to.uri}/${this.name}` : to.uri, files.get(this.uri)); }
}
export class File extends Entry {
  static async pickFileAsync() {
    const field = Object.assign(document.createElement("input"), { type: "file" });
    const chosen = await new Promise((done) => { field.onchange = () => done(field.files[0]); field.oncancel = () => done(null); field.click(); });
    if (!chosen) return { canceled: true, result: null };
    const file = new File("file:///picked", chosen.name);
    files.set(file.uri, new Uint8Array(await chosen.arrayBuffer()));
    return { canceled: false, result: file };
  }
  static async downloadFileAsync(address, to) {
    const reply = await fetch(address);
    if (!reply.ok) throw new Error(`${address}: ${reply.status}`);
    const file = to instanceof Directory ? new File(to, address.split("/").at(-1)) : to;
    files.set(file.uri, new Uint8Array(await reply.arrayBuffer()));
    return file;
  }
  get exists() { return files.has(this.uri); }
  get extension() { return /\.\w+$/.exec(this.name)?.[0] ?? ""; }
  get size() { return files.get(this.uri)?.length ?? null; }
  get modificationTime() { return Date.now(); }
  create() { if (!this.exists) files.set(this.uri, ""); }
  write(content) { files.set(this.uri, content); }
  textSync() { if (!this.exists) throw new Error(`no such file: ${this.uri}`); return letters(files.get(this.uri)); }
  async text() { return this.textSync(); }
  bytesSync() { return new TextEncoder().encode(this.textSync()); }
  async bytes() { return this.bytesSync(); }
  /** For the share window: a browser cannot open a file that is only in this Map */
  blob() { return new Blob([files.get(this.uri) ?? ""]); }
}
export class Directory extends Entry {
  static made = new Set();
  get exists() { return Directory.made.has(this.uri) || under(this.uri).length > 0; }
  create() { Directory.made.add(this.uri); }
  delete() { Directory.made.delete(this.uri); super.delete(); }
  list() {
    const names = [...new Set(under(this.uri).map((file) => file.slice(this.uri.length + 1).split("/")[0]))].sort();
    return names.map((name) => (files.has(`${this.uri}/${name}`) ? new File(this, name) : new Directory(this, name)));
  }
}
export const Paths = {
  cache: new Directory("file:///cache"), document: new Directory("file:///document"), availableDiskSpace: 8e9, totalDiskSpace: 64e9,
  join: (...parts) => place(parts), basename: (path) => path.split("/").at(-1), dirname: (path) => path.slice(0, path.lastIndexOf("/")), extname: (path) => /\.\w+$/.exec(path)?.[0] ?? "",
};

/** Stands in for expo-sharing */
export const isAvailableAsync = async () => true;
export async function shareAsync(uri) {
  globalThis.look.say(`The phone's share window: ${uri.split("/").at(-1)}`);
}
