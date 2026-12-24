// iPhones keep the answers of servers in a file of the app, Apple's own answers too, and nothing of Apple's may be kept: section 2 of HANDOVER-APP.md.
// So the app gets a cache without any room, before it makes its first call. Android has no such file: React Native makes none there.
import { type ConfigPlugin, withAppDelegate } from "expo/config-plugins";

export const LINE = "URLCache.shared = URLCache(memoryCapacity: 0, diskCapacity: 0)";
/** Where the iPhone app starts, up to the bracket that opens its work */
const START = /didFinishLaunchingWithOptions launchOptions: [^{]*-> Bool \{\n/;

/** The AppDelegate.swift that Expo makes, with the line at the very start of its work */
export function withLine(swift: string): string {
  if (swift.includes(LINE)) return swift;
  if (!START.test(swift)) throw new Error("app/plugins/no-url-cache.ts does not find the start of the app in AppDelegate.swift. Has Expo changed that file?");
  return swift.replace(START, (start) => `${start}    // Nothing that a server answers is kept on the phone\n    ${LINE}\n\n`);
}

const noUrlCache: ConfigPlugin = (config) => withAppDelegate(config, (file) => {
  file.modResults.contents = withLine(file.modResults.contents);
  return file;
});
export default noUrlCache;
