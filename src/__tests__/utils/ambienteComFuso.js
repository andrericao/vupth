// Fuso do aparelho (faltas-de-teste, CLI-23): o PC e o CI rodam o jest num fuso so. Este ambiente troca o fuso do
// arquivo inteiro. Tem de ser aqui: dentro do teste, `process.env` e uma copia e mudar o TZ nao tem efeito.
// Uso, no topo do arquivo:
//   @jest-environment ./src/__tests__/utils/ambienteComFuso.js
//   @jest-environment-options {"tz": "America/Manaus"}
const AmbienteDoReactNative = require('react-native/jest/react-native-env.js');

module.exports = class AmbienteComFuso extends AmbienteDoReactNative {
  constructor(config, contexto) {
    super(config, contexto);
    this.fuso = config.projectConfig.testEnvironmentOptions.tz;
    if (!this.fuso) throw new Error('ambienteComFuso: falta {"tz": "..."} em @jest-environment-options');
    this.anterior = process.env.TZ;
  }

  async setup() {
    process.env.TZ = this.fuso;
    await super.setup();
  }

  // O mesmo processo do jest roda outros arquivos depois: o fuso volta ao que era.
  async teardown() {
    if (this.anterior === undefined) delete process.env.TZ;
    else process.env.TZ = this.anterior;
    await super.teardown();
  }
};
