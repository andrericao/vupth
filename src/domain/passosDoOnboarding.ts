import { serviceTypePlural } from "@domain/establishment/serviceType";
import type { ServiceType } from "@domain/establishment/types";
import type { CategoriaDoInicio } from "@stores/gostoDoInicio";

// Onboarding de primeira abertura: o que a pessoa ve antes de ver o app.
//
// As frases sao as aprovadas (Pencil · 02/03/04 e a variante de tela unica),
// nesta ordem: dor → controle → escolha → descoberta. Cada passo diz UMA coisa:
// e a regra que sustenta o resto (Hick: cada escolha a mais e uma chance de
// desistir).
//
// O passo 3 pergunta o que a pessoa procura. Nao e decoracao: a escolha volta no
// ultimo passo ("Barbearias perto de voce") e no primeiro Inicio, ja filtrado —
// e a unica personalizacao do fluxo, e ela pede UM toque. Perguntar sem usar a
// resposta seria pior do que nao perguntar.
//
// Fonte unica de proposito: a tela nao escreve texto, ela le daqui. Assim o
// teste de dominio prende as frases e um refactor de layout nao muda o que a
// pessoa le sem alguem perceber.
export type IdDoPasso = "fila" | "tempo" | "gosto" | "perto";

export type OpcaoDoOnboarding = { id: ServiceType; rotulo: string };

/** Tema proibido nas mensagens de entrada: multa, bloqueio, cobranca, punicao. */
export const TEMA_PROIBIDO_NA_ABERTURA = /multa|bloque|cobran|cobrar|puni|penalidade/i;

export type PassoDoOnboarding = {
  id: IdDoPasso;
  /** Titulo inteiro, como aparece na tela. */
  titulo: string;
  /** A palavra do titulo que leva o marca-texto. Tem de estar no titulo. */
  destaque: string;
  /** Uma frase. Sem segunda ideia: o passo seguinte existe pra isso. */
  frase: string;
  /** Rotulo do botao. O ultimo passo diz o que acontece ao tocar. */
  acao: string;
  /** So no passo que pergunta: as opcoes, uma por toque. */
  opcoes?: readonly OpcaoDoOnboarding[];
};

export const PASSOS_DO_ONBOARDING: readonly PassoDoOnboarding[] = [
  {
    id: "fila",
    titulo: "Chega de fila",
    destaque: "fila",
    frase: "Entre na fila pelo celular e acompanhe sua posição em tempo real.",
    acao: "Continuar",
  },
  {
    id: "tempo",
    titulo: "No seu tempo",
    destaque: "tempo",
    frase: "Saiba exatamente quando é sua vez. Chegue na hora certa, sem esperar na porta.",
    acao: "Continuar",
  },
  {
    id: "gosto",
    titulo: "O que você procura?",
    destaque: "procura",
    // A segunda frase e o que baixa a guarda: a escolha nao e um compromisso
    // eterno, entao nao custa responder (compromisso com saida).
    frase: "Escolha o que aparece no seu início. Dá pra mudar quando quiser.",
    acao: "Continuar",
    opcoes: [
      { id: "BARBER", rotulo: "Barbearia" },
      { id: "BEAUTY_SALON", rotulo: "Salão" },
      { id: "NAIL_SALON", rotulo: "Manicure" },
      { id: "EYEBROW", rotulo: "Sobrancelha" },
    ],
  },
  {
    id: "perto",
    titulo: "Perto de você",
    destaque: "você",
    // "pertinho de você" saiu daqui e virou a linha de prova social ("N lugares
    // abertos agora perto de você"): repetido no titulo, o "voce" ecoava duas
    // vezes no mesmo cartao.
    frase: "Encontre barbearias e salões com vaga agora.",
    acao: "Ver filas perto de mim",
  },
];

export const PRIMEIRO_PASSO = 0;
export const ULTIMO_PASSO = PASSOS_DO_ONBOARDING.length - 1;

/** O passo `n`, preso entre o primeiro e o ultimo: indice fora da faixa devolve ponta, nunca `undefined`. */
export function passoDoOnboarding(n: number): PassoDoOnboarding {
  const i = Math.min(Math.max(Math.floor(n), PRIMEIRO_PASSO), ULTIMO_PASSO);
  return PASSOS_DO_ONBOARDING[i];
}

/**
 * O titulo do ultimo passo fala a lingua da escolha; sem escolha, o generico.
 *
 * A quebra depois do plural e de proposito: "Barbearias perto de voce" a 34 px
 * nao cabe em uma linha de 358 e o texto quebrava deixando "voce" sozinho na
 * segunda — a palavra do marca-texto orfa, que e o pior lugar pra ela. Com a
 * quebra fixa a primeira linha e a categoria (uma palavra, sempre) e a segunda
 * e a promessa.
 */
export function tituloDoUltimoPasso(categoria: CategoriaDoInicio): {
  titulo: string;
  destaque: string;
} {
  if (categoria === "ALL") return { titulo: "Perto de você", destaque: "você" };
  return { titulo: `${serviceTypePlural(categoria)}\nperto de você`, destaque: "você" };
}

/** A frase do ultimo passo idem: a mesma promessa, na categoria que a pessoa escolheu. */
export function fraseDoUltimoPasso(categoria: CategoriaDoInicio): string {
  if (categoria === "ALL") return "Encontre barbearias e salões com vaga agora.";
  return `Encontre ${serviceTypePlural(categoria).toLowerCase()} com vaga agora.`;
}

/** O titulo em [antes, destaque, depois]. Os espacos ficam: o texto e montado como um so. */
export function partesDoTitulo(
  titulo: string,
  destaque: string
): { antes: string; destaque: string; depois: string } {
  const i = titulo.indexOf(destaque);
  // Destaque que nao esta no titulo nao pode sumir com a palavra: devolve o
  // titulo inteiro sem marca-texto, e o teste de dominio acusa a divergencia.
  if (i < 0) return { antes: titulo, destaque: "", depois: "" };
  return {
    antes: titulo.slice(0, i),
    destaque,
    depois: titulo.slice(i + destaque.length),
  };
}
