require('../scripts/ensure-wapilot-defaults.cjs');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '..')];
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];
const expoResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const fromSharedSource = path.relative(__dirname, context.originModulePath).startsWith(`..${path.sep}`);
  const resolve = expoResolve || context.resolveRequest;
  // Shared hooks must use the mobile app's React and Firebase. Expo packages
  // inside the app can still resolve dependencies installed under their own folder.
  return resolve({ ...context, disableHierarchicalLookup: fromSharedSource }, moduleName, platform);
};

module.exports = config;
