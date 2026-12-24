module.exports = {
  preset: "jest-expo",
  roots: ["<rootDir>/src"],
  // The website's files lie outside app/, and need the packages of app/ all the same
  modulePaths: ["<rootDir>/node_modules"],
  // The first drawing in a test file loads half of React Native. A busy machine needs more than Jest's five seconds for that
  testTimeout: 60_000,
};
