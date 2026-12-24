// A panel over the page: a menu, a choice, a name to type in. It covers everything, because nothing of Apple's may be seen beside another service.
import type { ReactNode } from "react";
import { Modal, View } from "react-native";
import { WORDS } from "../texts.ts";
import { IconButton } from "./button.tsx";
import { Screen } from "./screen.tsx";
import { useTheme } from "./theme.ts";

export interface PanelProps {
  title: string;
  onClose: () => void;
  /** The wall of the song that it is about, 0 to 5 */
  wall?: number | undefined;
  children?: ReactNode;
}

/** Covers the whole screen. Android's Back closes it */
export function Panel({ title, onClose, wall, children }: PanelProps) {
  const theme = useTheme();
  const close = <IconButton icon="close" label={WORDS.close} colour={wall === undefined ? theme.text : theme.onWall} onPress={onClose} />;
  return (
    <Modal onRequestClose={onClose} presentationStyle="fullScreen" statusBarTranslucent navigationBarTranslucent>
      <View accessibilityViewIsModal style={{ flex: 1 }}>
        <Screen title={title} head={wall === undefined ? "plain" : "wall"} wall={wall} right={close}>{children}</Screen>
      </View>
    </Modal>
  );
}
