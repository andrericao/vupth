import { useEffect } from 'react';
import { Appearance, Platform } from 'react-native';

import { useTema } from '@hooks/useTema';
import { ESCURO_LIBERADO } from '@theme/liberacao';
import type { Preferencia } from '@domain/tema';

/**
 * O que pedir ao sistema: `light`/`dark` fixam, `null` devolve ao aparelho. Sem
 * isso quem escolheu "Claro" e tem o celular no escuro veria o teclado e as
 * caixas nativas escuras sobre um app claro (e o inverso para "Escuro").
 */
export function esquemaDoSistema(preferencia: Preferencia): 'light' | 'dark' | null {
  if (preferencia === 'claro') return 'light';
  if (preferencia === 'escuro') return 'dark';
  return null;
}

/** `Appearance.setColorScheme` nao existe no react-native-web: la nao ha o que avisar. */
export function pedirEsquemaAoSistema(preferencia: Preferencia): void {
  if (typeof Appearance.setColorScheme !== 'function') return;
  try {
    Appearance.setColorScheme(esquemaDoSistema(preferencia));
  } catch {
    // Um aparelho que recusa o pedido continua com o esquema dele: o app ja
    // pinta o proprio tema por conta.
  }
}

type RaizDaWeb = Pick<HTMLElement, 'style' | 'setAttribute' | 'removeAttribute'>;

/**
 * Na web o Gluestack escreve os tokens como variaveis CSS e o tema escuro vive em
 * `[data-theme-id=escuro]`, que o <Theme> poe so na View dele. O `Modal` do
 * react-native-web vai para um portal em `document.body`, FORA dela: sem o
 * atributo tambem no <html> o dialogo abriria com as cores do claro. O fundo e o
 * `color-scheme` acompanham (barra de rolagem, campo nativo, sobra de rolagem).
 */
export function espelharNaWeb(
  tema: 'claro' | 'escuro',
  fundo: string,
  raiz: RaizDaWeb | undefined = typeof document === 'undefined' ? undefined : document.documentElement,
): void {
  if (!raiz) return;
  if (tema === 'escuro') raiz.setAttribute('data-theme-id', 'escuro');
  else raiz.removeAttribute('data-theme-id');
  raiz.style.setProperty('color-scheme', tema === 'escuro' ? 'dark' : 'light');
  raiz.style.setProperty('background-color', fundo);
}

const ATRIBUTO_DO_TEMA = 'data-theme-id';

type CorpoDaWeb = Pick<HTMLElement, 'getAttribute' | 'setAttribute' | 'removeAttribute'>;
type Observador = { disconnect: () => void };
type CriarObservador = (aoMudar: () => void, corpo: CorpoDaWeb) => Observador | undefined;

const observadorDoNavegador: CriarObservador = (aoMudar, corpo) => {
  if (typeof MutationObserver === 'undefined') return undefined;
  const observador = new MutationObserver(aoMudar);
  observador.observe(corpo as unknown as Node, { attributes: true, attributeFilter: [ATRIBUTO_DO_TEMA] });
  return observador;
};

/**
 * O portal do `Modal` do react-native-web fica DENTRO do <body>, e o Gluestack grava
 * `data-theme-id="light"` nele quando o provider monta — de novo a cada remontagem,
 * como ao trocar o tamanho da letra (`key={passoDaFonte}` no App). Esse "light", mais
 * perto do portal que o `escuro` do <html>, fazia todo dialogo abrir BRANCO no app
 * escuro (aviso de atraso, "E-mail sem conta", confirmacoes). Espelhar so uma vez nao
 * basta: o Gluestack regrava depois, entao o atributo e vigiado e devolvido a `escuro`.
 * No claro nao ha o que fazer: o "light" do Gluestack ja e o certo. Devolve a limpeza,
 * que repoe o valor que era do Gluestack.
 */
export function manterTemaNoCorpo(
  tema: 'claro' | 'escuro',
  corpo: CorpoDaWeb | undefined,
  criarObservador: CriarObservador = observadorDoNavegador,
): () => void {
  if (!corpo || tema !== 'escuro') return () => undefined;
  let doGluestack = corpo.getAttribute(ATRIBUTO_DO_TEMA);
  const aplicar = () => {
    const atual = corpo.getAttribute(ATRIBUTO_DO_TEMA);
    if (atual === 'escuro') return;
    doGluestack = atual;
    corpo.setAttribute(ATRIBUTO_DO_TEMA, 'escuro');
  };
  aplicar();
  const observador = criarObservador(aplicar, corpo);
  return () => {
    observador?.disconnect();
    if (doGluestack === null) corpo.removeAttribute(ATRIBUTO_DO_TEMA);
    else corpo.setAttribute(ATRIBUTO_DO_TEMA, doGluestack);
  };
}

/**
 * Chamado UMA vez, no App: leva o tema escolhido ao sistema e, na web, ao <html> e ao
 * <body>. Sem a liberacao do escuro nao faz nada — o app fica exatamente como era
 * (claro, e o sistema segue o aparelho).
 */
export function useAplicarTema(): void {
  const { tema, preferencia, cores } = useTema();

  useEffect(() => {
    if (ESCURO_LIBERADO) pedirEsquemaAoSistema(preferencia);
  }, [preferencia]);

  useEffect(() => {
    if (!ESCURO_LIBERADO || Platform.OS !== 'web') return undefined;
    espelharNaWeb(tema, cores.background);
    return manterTemaNoCorpo(tema, typeof document === 'undefined' ? undefined : document.body);
  }, [tema, cores.background]);
}
