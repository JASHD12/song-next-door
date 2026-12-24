const { getDefaultConfig } = require("expo/metro-config");
const path = require("node:path");

// The website's files lie outside app/, so Metro must be told to look there
const config = getDefaultConfig(__dirname);
const root = path.resolve(__dirname, "..");
config.watchFolders = [path.join(root, "site/src"), path.join(root, "check"), path.join(root, "site/public/data")];
module.exports = config;
