import { SwapOfferDirection } from '@services/swapOfferService';

import { formatClockTime } from './types';

// A tela da troca (pedido-unico-de-troca, DEC-294, André 02/12; antes o popup de 5 s da D16).
//
// Quem pode aceitar um pedido de troca ve uma tela com o desenho da troca: o horario de hoje e o horario com a
// troca, com Aceitar e Recusar. Ela nao some sozinha: e uma pergunta. O X deixa para depois (o pedido segue na
// lista "Pedidos de troca", com a bolinha). Abre pelo WS com o app aberto, pelo toque no push e ao abrir o app
// com um pedido que ainda nao apareceu nesta sessao.
//
// Quem ela serve e o servidor que decide (`listAcceptable`), e ele nao diz quem pediu (DEC-294, 3).

/** As ofertas que ainda nao viraram tela nesta sessao. */
export function ofertasNovas<T extends { id: string }>(ofertas: T[], jaMostradas: string[]): T[] {
  return ofertas.filter((o) => !jaMostradas.includes(o.id));
}

/**
 * O texto diz o que ACONTECE com quem aceita — e nunca quem pediu: a oferta nao
 * traz o nome, e a troca e entre desconhecidos.
 */
export function textoDoConvite(direcao: SwapOfferDirection): { titulo: string; mensagem: string } {
  if (direcao === 'EARLIER') {
    return {
      titulo: 'Alguém quer adiantar a vez',
      mensagem: 'Uma pessoa atrás de você quer passar à frente. Aceitando, vocês trocam de lugar — você fica com a vez dela, sem custo.',
    };
  }
  return {
    titulo: 'Alguém quer adiar a vez',
    mensagem: 'Uma pessoa à sua frente quer ir para depois. Aceitando, vocês trocam de lugar — você passa à frente, sem custo.',
  };
}

/**
 * O desenho da troca (DEC-294, 5): o horario de hoje de quem recebe (a previsao da fila dele) e o horario com a
 * troca (`offeredTime`, do Backend). `null` no lado que nao se sabe; sem os dois, a tela fica so com o texto.
 */
export function desenhoDaTroca(
  minhaEsperaMin: number | null | undefined,
  offeredTime: string | null | undefined,
  agoraMs: number,
): { hoje: string | null; comATroca: string | null } {
  const hoje = typeof minhaEsperaMin === 'number' && minhaEsperaMin >= 0 ? formatClockTime(new Date(agoraMs + minhaEsperaMin * 60000)) : null;
  const d = offeredTime ? new Date(offeredTime) : null;
  const comATroca = d && !Number.isNaN(d.getTime()) ? formatClockTime(d) : null;
  return { hoje, comATroca };
}
