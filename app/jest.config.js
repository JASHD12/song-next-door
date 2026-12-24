// modulePaths: the website's files lie outside app/, and need the packages of app/ all the same
module.exports = { preset: "jest-expo", roots: ["<rootDir>/src"], modulePaths: ["<rootDir>/node_modules"] };
