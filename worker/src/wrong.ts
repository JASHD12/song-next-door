// POST /api/wrong: a visitor says that the video in the dock is not the song. Section 8.5 of HANDOVER.md.
import type { Env } from "./env.ts";
import { isLike, isSong, saveTap } from "./tap.ts";

const VIDEO = /^[\w-]{11}$/; // the number of a video at YouTube

const check = ({ song, video }: Record<string, unknown>) => (isSong(song) && isLike(video, VIDEO) ? { song, video } : null);

export const saveWrong = (request: Request, env: Env): Promise<Response> => saveTap(request, env, "wrong", check, (w) =>
  env.DB.prepare("INSERT OR IGNORE INTO wrong_videos (sid, song_id, video, at) VALUES (?, ?, ?, ?)").bind(w.sid, w.song, w.video, Date.now()));
