// Which YouTube video belongs to which song. The list is made by "npm run videos" and is not in the repo. Section 5 of HANDOVER.md.

/** The file /data/videos.json. It stands outside the folders of the versions, because it is made anew every month. */
export interface VideoFile {
  /** The version of songs.json whose rows it follows */
  version: string;
  /** The day on which YouTube answered, such as 2026-12-24 */
  made: string;
  /** For each row of songs.json the video's number at YouTube, "" for none */
  videos: string[];
}

/** YouTube's rule: what its data service told us may be kept for 30 days, then it must go or be asked for again. */
export const KEEP = 30;

/** How many days ago YouTube answered. NaN if the list does not say. */
export const age = (file: Pick<VideoFile, "made">, now: number = Date.now()): number => (now - Date.parse(file.made)) / 86_400_000;

/** May the list still be used, and is it about this version of the songs? The build and the page both ask. */
export const fresh = (file: Pick<VideoFile, "version" | "made">, version: string, now?: number): boolean => file.version === version && age(file, now) < KEEP;
