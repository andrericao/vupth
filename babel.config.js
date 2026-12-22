module.exports = function(api) {
  // No jest (NODE_ENV=test) fica o JSX padrao: com o jsxImportSource do NativeWind, o JSX dentro de um
  // jest.mock(() => ...) vira import de fora do escopo e o babel-plugin-jest-hoist recusa (os *NoEscuro.test).
  // No jest o global.css e mockado, entao o className nao teria efeito de qualquer jeito.
  const teste = api.env('test');
  api.cache.never();
  return {
    // nativewind-no-app-de-teste (DEC-454): jsxImportSource "nativewind" habilita a prop `className` em qualquer
    // componente e o preset processa as classes. NAO afeta as telas que seguem no Gluestack v1 (props $token).
    presets: teste
      ? ['babel-preset-expo']
      : [
          ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
          'nativewind/babel',
        ],
    plugins: [
      [
        'module-resolver',
        {
          root: ['./src'],
          alias: {
            '@assets': './src/assets',
            '@components': './src/components',
            '@routes': './src/routes',
            '@screens': './src/screens',
            '@storage': './src/storage',
            '@theme': './src/theme',
            '@utils': './src/utils',
            '@domain': './src/domain',
            '@services': './src/services',
            '@stores': './src/stores',
            '@hooks': './src/hooks',
          }
        }
      ]
    ]
  };
};