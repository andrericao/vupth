// nativewind-no-app-de-teste (DEC-454): as telas que vao para o NativeWind leem cor e tamanho de variaveis CSS.
// Este teste trava os tres lados juntos: o tailwind.config.js, as variaveis do tema (varsDoTema) e as da letra
// (varsDaFonte). Nenhum hex mora no tailwind.config.js: tudo vem do tokens.json (DEC-116).
import tokens from '../../theme/tokens.json';
import { papeis } from '../../theme/papeis.json';
import { canais, coresDoTema, nomeDaVariavel, NOMES_DE_COR, varsDoTema } from '@domain/tema';
import { ESCALA_DE_TEXTO, TAMANHOS_SOLTOS, varsDaFonte } from '@domain/fonte';
import { configComFonte } from '../../../config/gluestack-ui.config';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const tailwind = require('../../../tailwind.config.js');
const extend = tailwind.theme.extend;

describe('tailwind.config.js', () => {
  it('cada cor vupth-* e uma variavel do tema, para tokens e papeis', () => {
    const esperado = [...Object.keys(tokens.cor), ...Object.keys(papeis)];
    expect(Object.keys(extend.colors.vupth).sort()).toEqual([...esperado].sort());
    for (const nome of esperado) {
      expect(extend.colors.vupth[nome]).toBe(`rgb(var(${nomeDaVariavel(nome)}) / <alpha-value>)`);
    }
  });

  it('cobre o App.tsx e o src/', () => {
    expect(tailwind.content).toEqual(['./App.tsx', './src/**/*.{js,jsx,ts,tsx}']);
  });

  it('cada tamanho de texto le a variavel que o varsDaFonte define', () => {
    const vars = varsDaFonte(0);
    for (const nome of Object.keys(ESCALA_DE_TEXTO)) {
      const [tamanho, extra] = extend.fontSize[nome];
      expect(tamanho).toBe(`var(--text-${nome})`);
      expect(extra.lineHeight).toBe(`var(--lh-${nome})`);
      expect(vars[`--text-${nome}`]).toBeDefined();
    }
    for (const t of TAMANHOS_SOLTOS) {
      expect(extend.fontSize[`f${t}`]).toBe(`var(--f${t})`);
      expect(vars[`--f${t}`]).toBe(`${t}px`);
    }
  });
});

describe('varsDoTema', () => {
  it('o mesmo nome de variavel do tailwind.config.js', () => {
    expect(nomeDaVariavel('surfaceAlt')).toBe('--vupth-surface-alt');
    expect(nomeDaVariavel('green')).toBe('--vupth-green');
  });

  it('converte o hex nos canais do rgb()', () => {
    expect(canais('#9FE870')).toBe('159 232 112');
    expect(() => canais('verde')).toThrow('cor invalida');
  });

  it.each(['claro', 'escuro'] as const)('no %s, cada variavel e o hex do tema', (tema) => {
    const vars = varsDoTema(tema);
    const cores = coresDoTema(tema);
    expect(Object.keys(vars)).toHaveLength(NOMES_DE_COR.length);
    for (const nome of NOMES_DE_COR) expect(vars[nomeDaVariavel(nome)]).toBe(canais(cores[nome]));
  });

  it('claro e escuro mudam o fundo; o par do botao primario (onGreen sobre green) nao muda', () => {
    expect(varsDoTema('claro')['--vupth-background']).not.toBe(varsDoTema('escuro')['--vupth-background']);
    expect(varsDoTema('claro')['--vupth-green']).toBe(varsDoTema('escuro')['--vupth-green']);
    expect(varsDoTema('claro')['--vupth-on-green']).toBe(varsDoTema('escuro')['--vupth-on-green']);
  });
});

describe('varsDaFonte', () => {
  it('no Normal, a escala do desenho', () => {
    const v = varsDaFonte(0);
    expect(v['--text-md']).toBe('16px');
    expect(v['--lh-md']).toBe('22px');
    expect(v['--text-xxxl']).toBe('34px');
  });

  it('cada passo soma 1px no tamanho e na linha, como o configComFonte do Gluestack', () => {
    const v = varsDaFonte(3);
    expect(v['--text-md']).toBe('19px');
    expect(v['--lh-md']).toBe('25px');
    expect(v['--f13']).toBe('16px');
    const md0 = Number(configComFonte(0).tokens.fontSizes.md);
    const md3 = Number(configComFonte(3).tokens.fontSizes.md);
    expect(md3 - md0).toBe(3);
  });

  it('passo invalido vale o Normal', () => {
    expect(varsDaFonte(9)).toEqual(varsDaFonte(0));
    expect(varsDaFonte(-1)).toEqual(varsDaFonte(0));
  });
});
