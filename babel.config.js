module.exports = function(api) {
  api.cache(true);
  return {
    // nativewind-no-app-de-teste (DEC-454): jsxImportSource "nativewind" habilita a prop `className` em qualquer
    // componente e o preset processa as classes. NAO afeta as telas que seguem no Gluestack v1 (props $token).
    presets: [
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