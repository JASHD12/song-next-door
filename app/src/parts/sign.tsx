// Placeholder until the real part arrives. Its owner replaces the whole file.
import { Text } from "react-native";

/** A painted title. room: how high it may be, as a part of the width that it has */
export function Sign({ title, colour }: { title: string; room: number; colour: string; width?: number | undefined }) { return <Text accessibilityRole="header" style={{ color: colour, fontSize: 28 }}>{title}</Text>; }
