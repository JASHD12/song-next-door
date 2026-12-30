// The keyboard and what can be tapped while it is open.
import { screen } from "@testing-library/react-native";

/**
 * What everything that scrolls around this text field does with a tap while the keyboard is open. All have to say "handled": a page keeps the
 * first tap for itself otherwise, also when the field stands on a panel above it, and only puts the keyboard away.
 */
export function tapsAround(label: string): unknown[] {
  const found: unknown[] = [];
  for (let at = screen.getByLabelText(label).parent; at; at = at.parent) if (at.type === "RCTScrollView") found.push(at.props["keyboardShouldPersistTaps"]);
  return found;
}
