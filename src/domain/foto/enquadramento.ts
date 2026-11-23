import type { Recorte } from "@services/fotoDePerfil";

// foto-de-perfil (CLI-2, André 15/11): a conta do "Ajuste a foto". A foto cobre o quadrado do visor (o lado
// menor dela = o lado do visor); a pessoa arrasta e amplia com dois dedos (pinça, de 1x a 4x); o recorte sai em
// pixels da original. A pinça é feita com o PanResponder (JS puro, vale por OTA): o Partner usa o
// react-native-gesture-handler quando o build o tem, e o Client não tem essa lib nativa (sem pedido de instalar).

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

/** Zoom da pinça: de 1x (a foto cobre o visor) a 4x, como no Partner (zoom-na-foto). */
export const ZOOM_MAX = 4;

/** Posição da foto com o zoom: x e y são o canto da foto (já ampliada); z é o zoom. */
export type Enquadre = Posicao & { z: number };

const entre = (v: number, menor: number, maior: number) => Math.min(maior, Math.max(menor, v));

/**
 * Onde a foto fica depois de um gesto, dada a partida (x, y, z), a escala da pinça (distância atual ÷ a de
 * partida) e o arraste: o ponto sob o centro do visor fica no lugar enquanto o zoom muda, e o visor segue coberto.
 */
export function reposicionar(partida: Enquadre, escala: number, dx: number, dy: number, tamanho: Tamanho, visor: number): Enquadre {
  const z = entre(partida.z * escala, 1, ZOOM_MAX);
  const c = visor / 2;
  return {
    z,
    x: entre(c - ((c - partida.x) * z) / partida.z + dx, visor - tamanho.largura * z, 0),
    y: entre(c - ((c - partida.y) * z) / partida.z + dy, visor - tamanho.altura * z, 0),
  };
}

/**
 * A partida do gesto nativo (gesture-handler): a posição em que a foto estava quando o primeiro dedo (pinça ou
 * arraste) encostou, mais a escala e o arraste de agora. Fora do React: só é lida e escrita pelos callbacks.
 */
export function criarPartida() {
  let atual: Enquadre = { x: 0, y: 0, z: 1 };
  let inicio: Enquadre = atual;
  let ativos = 0;
  let escala = 1;
  let dx = 0;
  let dy = 0;
  return {
    sincronizar: (p: Enquadre) => {
      atual = { x: p.x, y: p.y, z: p.z };
    },
    comecar: () => {
      if (ativos++ === 0) {
        inicio = atual;
        escala = 1;
        dx = 0;
        dy = 0;
      }
    },
    terminar: () => {
      ativos = Math.max(0, ativos - 1);
    },
    pinca: (e: number) => {
      escala = e;
    },
    arrastar: (x: number, y: number) => {
      dx = x;
      dy = y;
    },
    reposicionar: (tamanho: Tamanho, visor: number) => reposicionar(inicio, escala, dx, dy, tamanho, visor),
  };
}

type Toque = { pageX: number; pageY: number };

export const distancia = (t: Toque[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);

/**
 * Os dedos na tela. O `nativeEvent.touches` é o normal; se vier com um só (alguns Androids, dentro de Modal),
 * o histórico de toques do PanResponder (`touchHistory`) ainda sabe quais estão ativos.
 */
export function toquesAtivos(e: {
  nativeEvent?: { touches?: Toque[] };
  touchHistory?: { touchBank?: { touchActive?: boolean; currentPageX: number; currentPageY: number }[] };
}): Toque[] {
  const nativos = e.nativeEvent?.touches ?? [];
  if (nativos.length >= 2) return nativos;
  const ativos = (e.touchHistory?.touchBank ?? [])
    .filter((t) => t && t.touchActive)
    .map((t) => ({ pageX: t.currentPageX, pageY: t.currentPageY }));
  return ativos.length >= 2 ? ativos : nativos;
}

/** O quadrado escolhido, em pixels da foto original (com o zoom, o quadrado encolhe). */
export function recorteDaPosicao(
  posicao: Posicao,
  larguraOriginal: number,
  alturaOriginal: number,
  visor: number,
  zoom = 1
): Recorte {
  const escala = (visor / Math.min(larguraOriginal, alturaOriginal)) * zoom;
  const lado = Math.round(visor / escala);
  const ate = (v: number, max: number) => Math.max(0, Math.min(Math.round(v), max - lado));
  return {
    originX: ate(-posicao.x / escala, larguraOriginal),
    originY: ate(-posicao.y / escala, alturaOriginal),
    width: lado,
    height: lado,
  };
}
