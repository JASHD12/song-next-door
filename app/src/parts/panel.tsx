// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { ReactNode } from "react";
import { Modal, ScrollView } from "react-native";
import { WORDS } from "../texts.ts";
import { Button } from "./button.tsx";
import { Heading } from "./words.tsx";

/** Covers the whole screen. Android's Back closes it */
export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children?: ReactNode }) {
  return <Modal onRequestClose={onClose}><ScrollView><Heading level={2}>{title}</Heading>{children}<Button label={WORDS.close} onPress={onClose} /></ScrollView></Modal>;
}
