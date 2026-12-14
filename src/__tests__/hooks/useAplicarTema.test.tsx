import { Appearance, Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';

import {
  esquemaDoSistema,
  espelharNaWeb,
  manterTemaNoCorpo,
  pedirEsquemaAoSistema,
  useAplicarTema,
} from '@hooks/useAplicarTema';
import { useTemaStore } from '@stores/temaStore';
import { temaDeNavegacao } from '@utils/temaDeNavegacao';
import { coresDoTema } from '@domain/tema';
import { DarkTheme, DefaultTheme } from '@react-navigation/native';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
}));
let mockLiberado = true;
jest.mock('@theme/liberacao', () => ({
  get ESCURO_LIBERADO() {
    return mockLiberado;
  },
}));

describe('esquemaDoSistema / pedirEsquemaAoSistema', () => {
  afterEach(() => jest.restoreAllMocks());

  it('claro e escuro fixam; automatico devolve ao aparelho (null)', () => {
    expect(esquemaDoSistema('claro')).toBe('light');
    expect(esquemaDoSistema('escuro')).toBe('dark');
    expect(esquemaDoSistema('automatico')).toBeNull();
  });

  it('pede ao sistema o esquema da preferencia; aparelho que recusa nao derruba o app', () => {
    const pedir = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
    pedirEsquemaAoSistema('escuro');
    expect(pedir).toHaveBeenCalledWith('dark');
    pedirEsquemaAoSistema('automatico');
    expect(pedir).toHaveBeenLastCalledWith(null);
    pedir.mockImplementation(() => {
      throw new Error('recusado');
    });
    expect(() => pedirEsquemaAoSistema('claro')).not.toThrow();
  });

  it('onde nao existe setColorScheme (web) nao faz nada', () => {
    const original = Appearance.setColorScheme;
    // @ts-expect-error simula o react-native-web, que nao tem o metodo
    Appearance.setColorScheme = undefined;
    try {
      expect(() => pedirEsquemaAoSistema('escuro')).not.toThrow();
    } finally {
      Appearance.setColorScheme = original;
    }
  });
});

describe('espelharNaWeb', () => {
  function raizFalsa() {
    const props: Record<string, string> = {};
    const attrs: Record<string, string> = {};
    const raiz = {
      style: { setProperty: (k: string, v: string) => (props[k] = v) },
      setAttribute: (k: string, v: string) => (attrs[k] = v),
      removeAttribute: (k: string) => delete attrs[k],
    } as unknown as HTMLElement;
    return { props, attrs, raiz };
  }

  it('escuro: o <html> ganha o atributo do tema (o portal do Modal herda), o color-scheme e o fundo', () => {
    const { props, attrs, raiz } = raizFalsa();
    const fundo = coresDoTema('escuro').background;
    espelharNaWeb('escuro', fundo, raiz);
    expect(attrs['data-theme-id']).toBe('escuro');
    expect(props['color-scheme']).toBe('dark');
    expect(props['background-color']).toBe(fundo);
  });

  it('voltar ao claro tira o atributo', () => {
    const { props, attrs, raiz } = raizFalsa();
    espelharNaWeb('escuro', coresDoTema('escuro').background, raiz);
    espelharNaWeb('claro', '#FFFFFF', raiz);
    expect(attrs['data-theme-id']).toBeUndefined();
    expect(props['color-scheme']).toBe('light');
    expect(props['background-color']).toBe('#FFFFFF');
  });

  it('sem <html> (nativo, jest) e um no-op', () => {
    expect(() => espelharNaWeb('claro', '#FFFFFF', undefined)).not.toThrow();
  });
});

// O portal do Modal da web vive dentro do <body>, e o Gluestack grava `data-theme-id="light"` nele a cada
// montagem do provider: sem manter o `escuro` no <body>, todo dialogo abria branco no app escuro.
describe('manterTemaNoCorpo', () => {
  function corpoFalso(inicial: string | null) {
    const attrs: Record<string, string> = inicial === null ? {} : { 'data-theme-id': inicial };
    const corpo = {
      getAttribute: (k: string) => (k in attrs ? attrs[k] : null),
      setAttribute: (k: string, v: string) => {
        attrs[k] = v;
      },
      removeAttribute: (k: string) => {
        delete attrs[k];
      },
    } as unknown as HTMLElement;
    return { attrs, corpo };
  }
  function observadorFalso() {
    const estado = { aoMudar: undefined as undefined | (() => void), desligado: false };
    const criar = (aoMudar: () => void) => {
      estado.aoMudar = aoMudar;
      return {
        disconnect: () => {
          estado.desligado = true;
        },
      };
    };
    return { estado, criar };
  }

  it('escuro: o <body> passa a ter o tema, vencendo o "light" que o Gluestack gravou', () => {
    const { attrs, corpo } = corpoFalso('light');
    manterTemaNoCorpo('escuro', corpo, observadorFalso().criar);
    expect(attrs['data-theme-id']).toBe('escuro');
  });

  it('o Gluestack regrava "light" (provider remontou ao trocar o tamanho da letra): o tema volta sozinho', () => {
    const { attrs, corpo } = corpoFalso('light');
    const { estado, criar } = observadorFalso();
    manterTemaNoCorpo('escuro', corpo, criar);
    attrs['data-theme-id'] = 'light';
    estado.aoMudar?.();
    expect(attrs['data-theme-id']).toBe('escuro');
  });

  it('a limpeza para de vigiar e devolve o valor que era do Gluestack', () => {
    const { attrs, corpo } = corpoFalso('light');
    const { estado, criar } = observadorFalso();
    const limpar = manterTemaNoCorpo('escuro', corpo, criar);
    limpar();
    expect(estado.desligado).toBe(true);
    expect(attrs['data-theme-id']).toBe('light');
  });

  it('sem valor anterior, a limpeza tira o atributo', () => {
    const { attrs, corpo } = corpoFalso(null);
    const limpar = manterTemaNoCorpo('escuro', corpo, observadorFalso().criar);
    expect(attrs['data-theme-id']).toBe('escuro');
    limpar();
    expect(attrs['data-theme-id']).toBeUndefined();
  });

  it('claro nao mexe no <body>: o "light" do Gluestack ja e o certo', () => {
    const { attrs, corpo } = corpoFalso('light');
    const { estado, criar } = observadorFalso();
    const limpar = manterTemaNoCorpo('claro', corpo, criar);
    limpar();
    expect(attrs['data-theme-id']).toBe('light');
    expect(estado.aoMudar).toBeUndefined();
  });

  it('sem <body> (nativo, jest) e um no-op', () => {
    expect(() => manterTemaNoCorpo('escuro', undefined)()).not.toThrow();
  });

  it('navegador sem MutationObserver ainda aplica uma vez e nao quebra', () => {
    const { attrs, corpo } = corpoFalso('light');
    const limpar = manterTemaNoCorpo('escuro', corpo);
    expect(attrs['data-theme-id']).toBe('escuro');
    expect(() => limpar()).not.toThrow();
    expect(attrs['data-theme-id']).toBe('light');
  });

  it('com MutationObserver de verdade, observa so o atributo do tema e desliga na limpeza', () => {
    const observe = jest.fn();
    const disconnect = jest.fn();
    let aoMudar: (() => void) | undefined;
    const original = (global as { MutationObserver?: unknown }).MutationObserver;
    (global as { MutationObserver?: unknown }).MutationObserver = class {
      constructor(cb: () => void) {
        aoMudar = cb;
      }
      observe = observe;
      disconnect = disconnect;
    };
    try {
      const { attrs, corpo } = corpoFalso('light');
      const limpar = manterTemaNoCorpo('escuro', corpo);
      expect(observe).toHaveBeenCalledWith(corpo, { attributes: true, attributeFilter: ['data-theme-id'] });
      attrs['data-theme-id'] = 'light';
      aoMudar?.();
      expect(attrs['data-theme-id']).toBe('escuro');
      limpar();
      expect(disconnect).toHaveBeenCalled();
    } finally {
      (global as { MutationObserver?: unknown }).MutationObserver = original;
    }
  });
});

describe('useAplicarTema', () => {
  const plataforma = Platform.OS;
  beforeEach(() => {
    jest.restoreAllMocks();
    mockLiberado = true;
    useTemaStore.setState({ preferencia: 'escuro' });
  });
  afterEach(() => {
    Platform.OS = plataforma;
  });

  it('leva a preferencia ao sistema', () => {
    const pedir = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
    renderHook(() => useAplicarTema());
    expect(pedir).toHaveBeenCalledWith('dark');
  });

  it('sem a liberacao do escuro nao toca no sistema: o app fica como era', () => {
    mockLiberado = false;
    const pedir = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
    renderHook(() => useAplicarTema());
    expect(pedir).not.toHaveBeenCalled();
  });

  describe('na web', () => {
    const docOriginal = (global as { document?: unknown }).document;
    let htmlAttrs: Record<string, string>;
    let corpoAttrs: Record<string, string>;
    beforeEach(() => {
      Platform.OS = 'web';
      jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
      htmlAttrs = {};
      corpoAttrs = { 'data-theme-id': 'light' };
      (global as { document?: unknown }).document = {
        documentElement: {
          style: { setProperty: jest.fn() },
          setAttribute: (k: string, v: string) => (htmlAttrs[k] = v),
          removeAttribute: (k: string) => delete htmlAttrs[k],
        },
        body: {
          getAttribute: (k: string) => (k in corpoAttrs ? corpoAttrs[k] : null),
          setAttribute: (k: string, v: string) => (corpoAttrs[k] = v),
          removeAttribute: (k: string) => delete corpoAttrs[k],
        },
      };
    });
    afterEach(() => {
      (global as { document?: unknown }).document = docOriginal;
    });

    it('no escuro o tema vai ao <html> e ao <body> (o portal do dialogo vive no body); ao desmontar o body volta ao do Gluestack', () => {
      const { unmount } = renderHook(() => useAplicarTema());
      expect(htmlAttrs['data-theme-id']).toBe('escuro');
      expect(corpoAttrs['data-theme-id']).toBe('escuro');
      unmount();
      expect(corpoAttrs['data-theme-id']).toBe('light');
    });

    it('no claro o <body> fica como o Gluestack deixou', () => {
      useTemaStore.setState({ preferencia: 'claro' });
      renderHook(() => useAplicarTema());
      expect(htmlAttrs['data-theme-id']).toBeUndefined();
      expect(corpoAttrs['data-theme-id']).toBe('light');
    });

    it('sem a liberacao do escuro nao mexe em nada', () => {
      mockLiberado = false;
      renderHook(() => useAplicarTema());
      expect(htmlAttrs['data-theme-id']).toBeUndefined();
      expect(corpoAttrs['data-theme-id']).toBe('light');
    });
  });
});

describe('temaDeNavegacao', () => {
  it('no CLARO e exatamente o tema de antes (o padrao do React Navigation + o fundo da marca)', () => {
    const antes = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: '#FFFFFF' } };
    expect(temaDeNavegacao(false, coresDoTema('claro'))).toEqual(antes);
  });

  it('no escuro parte do DarkTheme e pinta fundo, cartao, texto e borda com os tokens', () => {
    const cores = coresDoTema('escuro');
    expect(temaDeNavegacao(true, cores).colors).toMatchObject({
      background: cores.background,
      card: cores.surface,
      text: cores.textPrimary,
      border: cores.border,
      primary: DarkTheme.colors.primary,
    });
  });
});
