import type { Recorte } from "@services/fotoDePerfil";

// foto-de-perfil (CLI-2, André 15/11): a conta do "Ajuste a foto". A foto cobre o quadrado do visor (o lado
// menor dela = o lado do visor); a pessoa arrasta; o recorte sai em pixels da original. Sem zoom por pinça: o
// Partner usa o react-native-gesture-handler para isso, que o Client não tem (outra lib nativa, sem pedido).

export type Posicao = { x: number; y: number };
export type Tamanho = { largura: number; altura: number };

/** A foto desenhada para cobrir o visor quadrado (o lado menor vira o lado do visor). */
export function tamanhoCobrindo(larguraOriginal: number, alturaOriginal: number, visor: number): Tamanho {
  const escala = visor / Math.min(larguraOriginal, alturaOriginal);
  return { largura: larguraOriginal * escala, altura: alturaOriginal * escala };
}

/** A foto no meio do visor. */
export function posicaoCentral(tamanho: Tamanho, visor: number): Posicao {
  return { x: (visor - tamanho.largura) / 2, y: (visor - tamanho.altura) / 2 };
}

/** Mantém o visor sempre coberto: x e y entre (visor - tamanho) e 0. */
export function limitar(posicao: Posicao, tamanho: Tamanho, visor: number): Posicao {
  const entre = (v: number, menor: number) => Math.min(0, Math.max(menor, v));
  return { x: entre(posicao.x, visor - tamanho.largura), y: entre(posicao.y, visor - tamanho.altura) };
}

/** O quadrado escolhido, em pixels da foto original. */
export function recorteDaPosicao(
  posicao: Posicao,
  larguraOriginal: number,
  alturaOriginal: number,
  visor: number
): Recorte {
  const escala = visor / Math.min(larguraOriginal, alturaOriginal);
  const lado = Math.round(visor / escala);
  const ate = (v: number, max: number) => Math.max(0, Math.min(Math.round(v), max - lado));
  return {
    originX: ate(-posicao.x / escala, larguraOriginal),
    originY: ate(-posicao.y / escala, alturaOriginal),
    width: lado,
    height: lado,
  };
}
