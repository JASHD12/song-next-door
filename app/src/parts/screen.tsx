// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useTheme } from "./theme.ts";
import { Heading } from "./words.tsx";

export interface ScreenProps {
  title: string;
  /** Shows a button that leads back */
  back?: boolean | undefined;
  head?: "yellow" | "plain" | undefined;
  /** false: the page brings its own list that scrolls. Otherwise the frame scrolls */
  scroll?: boolean | undefined;
  children?: ReactNode;
}

/** The frame of a page, with the safe areas of the phone */
export function Screen({ title, scroll = true, children }: ScreenProps) {
  const page = { flex: 1, backgroundColor: useTheme().page };
  const inside = <><Heading>{title}</Heading>{children}</>;
  return scroll ? <ScrollView style={page}>{inside}</ScrollView> : <View style={page}>{inside}</View>;
}
