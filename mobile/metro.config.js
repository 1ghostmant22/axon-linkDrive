const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.resolver.resolverMainFields = ['react-native', 'browser', 'main'];

// Désactiver les "exports" ESM des packages — force les builds CJS
config.resolver.unstable_enablePackageExports = false;

// Modules natifs à remplacer par des stubs sur le web
const WEB_STUBS = {
  'react-native-maps': path.resolve(__dirname, 'src/components/MapViewCompat.jsx'),
  'socket.io-client':  path.resolve(__dirname, 'src/services/socket.web.js'),
};

const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_STUBS[moduleName]) {
    return { filePath: WEB_STUBS[moduleName], type: 'sourceFile' };
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
