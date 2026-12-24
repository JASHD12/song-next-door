import { useEffect, useState } from "react";
import { Platform, ScrollView, Text } from "react-native";
import { selfCheck } from "./run.ts";

export default function SelfCheck() {
  const [lines, setLines] = useState([`Self-check on ${Platform.OS} ${Platform.Version}`]);
  useEffect(() => {
    const tell = (line: string) => setLines((before) => [...before, line]);
    selfCheck(tell).catch((e: unknown) => tell(`Stopped: ${String(e)}`));
  }, []);
  return <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>{lines.map((line) => <Text key={line} selectable>{line}</Text>)}</ScrollView>;
}
