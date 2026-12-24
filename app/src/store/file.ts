// Stand-in in this worktree only, never committed: the two signatures that `save` has announced.
export async function saveToPhone(_text: string, _name: string): Promise<void> {}
export async function pickFile(): Promise<string | null> { return null; }
