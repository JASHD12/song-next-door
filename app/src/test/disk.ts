// Stands in for the cache folder in tests: the files are in a Map, by their whole path. See Disk in contracts.ts.
import type { Disk } from "../contracts.ts";

export class PretendDisk implements Disk {
  constructor(readonly files = new Map<string, string>()) {}

  async read(path: string): Promise<string | null> { return this.files.get(path) ?? null; }
  async write(path: string, text: string): Promise<void> { this.files.set(path, text); }

  /** A file, or a folder with everything in it. What was at the new place is gone */
  async move(from: string, to: string): Promise<void> {
    const moved = this.under(from);
    if (!moved.length) throw new Error(`no such file: ${from}`);
    await this.remove(to);
    for (const path of moved) {
      this.files.set(to + path.slice(from.length), this.files.get(path) ?? "");
      this.files.delete(path);
    }
  }

  /** A file, or a folder with everything in it. Nothing happens if there is none */
  async remove(path: string): Promise<void> { for (const file of this.under(path)) this.files.delete(file); }

  /** The names of the files and folders that lie right in this folder, without the way to them. None if there is no such folder */
  async list(folder: string): Promise<string[]> {
    const start = folder ? `${folder}/` : "";
    return [...new Set([...this.files.keys()].filter((path) => path.startsWith(start)).map((path) => path.slice(start.length).split("/")[0] ?? ""))].sort();
  }

  private under(path: string): string[] { return [...this.files.keys()].filter((file) => file === path || file.startsWith(`${path}/`)); }
}
