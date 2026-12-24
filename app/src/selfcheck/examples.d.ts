// "npm run data" writes examples.json, and it stays out of git. With these lines the types can be checked without it too.
declare module "*/examples.json" {
  const examples: { fold: unknown; search: unknown; chart: unknown; cases: unknown; next: unknown };
  export default examples;
}
