// Onboarding de primeira abertura: o que a pessoa ve antes de ver o app.
//
// As frases sao as aprovadas (Pencil · 02 Onboarding e a variante de tela
// unica), nesta ordem: dor → controle → descoberta. Cada passo diz UMA coisa:
// e a regra que sustenta o resto (Hick: cada escolha a mais e uma chance de
// desistir).
//
// Fonte unica de proposito: a tela nao escreve texto, ela le daqui. Assim o
// teste de dominio prende as frases e um refactor de layout nao muda o que a
// pessoa le sem alguem perceber.
export type IdDoPasso = "fila" | "tempo" | "perto";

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

/** O titulo em [antes, destaque, depois]. Os espacos ficam: o texto e montado como um so. */
export function partesDoTitulo(passo: PassoDoOnboarding): {
  antes: string;
  destaque: string;
  depois: string;
} {
  const i = passo.titulo.indexOf(passo.destaque);
  // Destaque que nao esta no titulo nao pode sumir com a palavra: devolve o
  // titulo inteiro sem marca-texto, e o teste de dominio acusa a divergencia.
  if (i < 0) return { antes: passo.titulo, destaque: "", depois: "" };
  return {
    antes: passo.titulo.slice(0, i),
    destaque: passo.destaque,
    depois: passo.titulo.slice(i + passo.destaque.length),
  };
}
