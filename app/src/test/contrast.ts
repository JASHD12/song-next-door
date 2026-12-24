/** How well a colour can be told from another one, 1 to 21, as WCAG 2 counts it. Words need 4.5, large ones and signs 3 */
export function contrast(one: string, other: string): number {
  const light = (colour: string) => [1, 3, 5].reduce((sum, at, i) => {
    const part = parseInt(colour.slice(at, at + 2), 16) / 255;
    return sum + (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4) * ([0.2126, 0.7152, 0.0722][i] ?? 0);
  }, 0);
  const [dark = 0, bright = 0] = [light(one), light(other)].sort((a, b) => a - b);
  return (bright + 0.05) / (dark + 0.05);
}
