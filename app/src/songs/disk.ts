// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Disk } from "../contracts.ts";

/** The cache folder of the phone */
export class PhoneDisk implements Disk {
  async read(_path: string): Promise<string | null> { return null; }
  async write(_path: string, _text: string): Promise<void> {}
  async move(_from: string, _to: string): Promise<void> {}
  async remove(_path: string): Promise<void> {}
  async list(_folder: string): Promise<string[]> { return []; }
}
