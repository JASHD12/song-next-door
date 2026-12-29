// The languages that have a chart of their own at Apple, each with Apple's number of the genre. The visitor's browser reads the chart: apple.ts.
export const GENRE_OF: ReadonlyMap<string, number> = new Map([
  ["hi", 1263], ["ta", 1264], ["te", 1265], ["ml", 100035], ["kn", 100036], ["mr", 100037], ["gu", 100038],
  ["as", 100039], ["bh", 100040], ["hr", 100041], ["or", 100042], ["ra", 100043], ["pa", 100045], ["bn", 100046],
]);
export const CHARTS: ReadonlySet<string> = new Set(GENRE_OF.keys());
