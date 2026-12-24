// Placeholder until the real part arrives. Its owner replaces the whole file.
import { View } from "react-native";
import { useTheme } from "./theme.ts";

export function Tile({ wall, size = 48 }: { title: string; wall: number; size?: number | undefined }) { return <View style={{ width: size, height: size, backgroundColor: useTheme().wall(wall) }} />; }
