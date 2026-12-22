// sentry-sourcemaps-ota (DEC-277): o serializer do Sentry grava o Debug ID em cada bundle e mapa, que e o
// que o upload do OTA (sentry-expo-upload-sourcemaps no ci.yml) usa para casar o erro com o arquivo e a linha.
// E o getDefaultConfig do Expo com o serializer do Sentry por cima; o resto (SVG, web) segue igual.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativeWind } = require("nativewind/metro");

const config = getSentryExpoConfig(__dirname);

config.transformer.babelTransformerPath = require.resolve(
  "react-native-svg-transformer/expo"
);
config.resolver.assetExts = config.resolver.assetExts.filter(
  (ext) => ext !== "svg"
);
config.resolver.sourceExts.push("svg");

// expo-secure-store nao tem implementacao web (o modulo nativo e um objeto
// vazio), e sem ele o app nao autentica no navegador. So no bundle web, resolve
// para o substituto em web-shims/. iOS e Android seguem usando o pacote real, e
// o codigo-fonte nao muda — os testes continuam mockando "expo-secure-store".
// nativewind-no-app-de-teste (DEC-454): o withNativeWind processa o global.css (css-interop) sem tocar no
// babelTransformerPath do SVG; o resolver abaixo encadeia DEPOIS dele para nao perder o dele. Igual ao Partner.
const nativeWindConfig = withNativeWind(config, { input: "./global.css" });
const path = require("path");
const defaultResolveRequest = nativeWindConfig.resolver.resolveRequest;

nativeWindConfig.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "expo-secure-store") {
    return {
      type: "sourceFile",
      filePath: path.resolve(__dirname, "web-shims/expo-secure-store.js"),
    };
  }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = nativeWindConfig;
