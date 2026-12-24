// The way out into another app. The phone picks the app or the browser, and we never ask which apps are installed.
import { Linking } from "react-native";

export async function leave(address: string): Promise<void> {
  try {
    await Linking.openURL(address);
  } catch {
    // Neither an app nor a browser for it. The listener stays here
  }
}
