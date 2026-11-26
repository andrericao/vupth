import { readFileSync } from 'fs';
import { join } from 'path';

// O passo 3 do onboarding pergunta a categoria e o Inicio abre ja filtrado. Sem
// esta ligacao, a pergunta seria so decoracao — e personalizacao que nao chega
// e pior que nao perguntar. Montar a Home exigiria mockar meia aplicacao; a
// varredura trava a ligacao.

const HOME = readFileSync(join(__dirname, '../../screens/Home.tsx'), 'utf8');
const ONBOARDING = readFileSync(join(__dirname, '../../screens/Onboarding.tsx'), 'utf8');

describe('a escolha do onboarding chega ao primeiro Início', () => {
  it('o onboarding guarda a escolha ao sair, pelos dois caminhos', () => {
    expect(ONBOARDING).toMatch(/guardarGostoDoInicio\(gosto\)/);
    // "Pular" e o botao do ultimo passo passam pelo mesmo `sair` — a saida e
    // unica desde a entrada-um-botao (24/11).
    expect(ONBOARDING).toMatch(/onPular=\{\(\) => void sair\(\)\}/);
    expect(ONBOARDING).toMatch(/else void sair\(\)/);
  });

  it('a Home consome a escolha uma vez, no primeiro monte, e liga o filtro', () => {
    expect(HOME).toMatch(/consumirGostoDoInicio\(\)/);
    expect(HOME).toMatch(/if \(gosto !== "ALL"\) setSelectedFilter\(gosto\)/);
    // Consumo de mao unica: o efeito nao depende de nada (roda no monte).
    expect(HOME).toMatch(/\}, \[\]\);/);
  });

  it('a escolha nao vira preferencia salva (nao persiste)', () => {
    const STORE = readFileSync(join(__dirname, '../../stores/gostoDoInicio.ts'), 'utf8');
    // Nenhum import de armazenamento: o recado vive na memoria do processo.
    expect(STORE).not.toMatch(/from ["']expo-secure-store["']/);
    expect(STORE).not.toMatch(/from ["']@react-native-async-storage\/async-storage["']/);
  });
});
