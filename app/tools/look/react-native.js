// What the app's own files get for "react-native" in the browser: react-native-web, which here says that it is Android and lets text grow
// as a phone does. Everything else in the page sees the plain react-native-web.
import { createContext, createElement, forwardRef, useContext, useSyncExternalStore } from "react";
import { Asset } from "expo-asset";
import * as Web from "react-native-web";

export * from "react-native-web";

const { look } = globalThis;

// What react-native-web does not know, or complains about
const nothing = () => {};
export const Image = Object.assign(forwardRef((props, ref) => createElement(Web.Image, { ...props, ref })), Web.Image, { resolveAssetSource: (file) => (file?.uri ? file : { uri: Asset.fromModule(file).uri }) });
export const AccessibilityInfo = { ...Web.AccessibilityInfo, sendAccessibilityEvent: nothing, announceForAccessibilityWithOptions: nothing, isBoldTextEnabled: async () => false };
export const BackHandler = { addEventListener: () => ({ remove: nothing }), exitApp: nothing };

/** Platform of the app's own files */
export const Phone = { ...Web.Platform, OS: "android", Version: 36, select: (of) => ("android" in of ? of.android : "native" in of ? of.native : of.default) };

/** The style with the phone's text size in it. inside: this text stands in another one, and has its size unless it names its own */
function grown(style, most, still, inside) {
  const flat = Web.StyleSheet.flatten(style) ?? {};
  const times = still === false ? 1 : most >= 1 ? Math.min(look.text, most) : look.text;
  const size = flat.fontSize ?? (inside ? undefined : 14);
  return { ...flat, ...(size && { fontSize: size * times }), ...(flat.lineHeight && { lineHeight: flat.lineHeight * times }) };
}
const Inside = createContext(false);
export const Text = forwardRef(({ style, maxFontSizeMultiplier, allowFontScaling, children, ...props }, ref) => {
  const inside = useContext(Inside);
  return createElement(Web.Text, { ...props, ref, style: grown(style, maxFontSizeMultiplier, allowFontScaling, inside) }, createElement(Inside.Provider, { value: true }, children));
});
/** minWidth: a browser's field does not become narrower than twenty letters by itself */
export const TextInput = forwardRef(({ style, maxFontSizeMultiplier, allowFontScaling, ...props }, ref) => (
  createElement(Web.TextInput, { ...props, ref, style: [grown(style, maxFontSizeMultiplier, allowFontScaling, false), { outlineStyle: "none", minWidth: 0 }] })
));

export const PixelRatio = Object.assign(Object.create(Web.PixelRatio), { get: Web.PixelRatio.get, getFontScale: () => look.text, roundToNearestPixel: Web.PixelRatio.roundToNearestPixel, getPixelSizeForLayoutSize: Web.PixelRatio.getPixelSizeForLayoutSize });
export const useWindowDimensions = () => ({ ...Web.useWindowDimensions(), fontScale: look.text });

const dark = window.matchMedia("(prefers-color-scheme: dark)");
const scheme = () => ((look.dark ?? dark.matches) ? "dark" : "light");
/** One listener for all, as on a phone. With one for each, a long list is drawn again once for each of its parts */
const tells = new Set();
dark.addEventListener("change", () => { for (const tell of [...tells]) tell(); });
const watch = (tell) => { tells.add(tell); return () => tells.delete(tell); };
export const useColorScheme = () => useSyncExternalStore(watch, scheme);
export const Appearance = { ...Web.Appearance, getColorScheme: scheme };

// Nothing leads out of the page: it says what the phone would do
export const Linking = Object.assign(Object.create(Web.Linking), { openURL: async (address) => look.say(`Opens on a phone: ${address}`), canOpenURL: async () => true, addEventListener: () => ({ remove() {} }), getInitialURL: async () => null });
export const Share = { share: async ({ message, url }) => { look.say(`The phone's share window: ${message ?? url}`); return { action: "sharedAction" }; }, sharedAction: "sharedAction", dismissedAction: "dismissedAction" };
