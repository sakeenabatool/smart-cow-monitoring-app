const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('tflite');

// tfjs-tflite's ESM entry imports a file that isn't published; on web use its
// self-contained flat bundle instead.
const tfliteWeb = require.resolve('@tensorflow/tfjs-tflite/dist/tf-tflite.fesm.js');
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === '@tensorflow/tfjs-tflite') {
    return { type: 'sourceFile', filePath: tfliteWeb };
  }
  return (defaultResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
