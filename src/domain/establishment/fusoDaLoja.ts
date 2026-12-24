// DEC-518 (André, 24/12): o app mostra cada horario no fuso de onde o cliente esta. Os instantes ja chegam com fuso;
// o horario da loja ("09:00", sem fuso) e a hora de Brasilia, o fuso do servidor (America/Sao_Paulo). Loja em outro
// fuso fica para depois.
//
// Deslocamento fixo, e nao Intl: o Brasil nao tem horario de verao desde 2019. Um teste (fusoDaLoja) compara com o
// America/Sao_Paulo do sistema e falha se ele voltar.
export const MINUTOS_DE_BRASILIA = -180;

/**
 * O instante (ms) de "09:00" da loja no dia do calendario de `dia` (ou `diasDepois` adiante). `null` se a hora nao
 * for legivel. Com o aparelho em Brasilia, e o mesmo que montar a data no relogio dele.
 */
export function instanteDaLoja(dia: Date, hhmm: string | null | undefined, diasDepois = 0): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  return Date.UTC(dia.getFullYear(), dia.getMonth(), dia.getDate() + diasDepois, h, m) - MINUTOS_DE_BRASILIA * 60_000;
}

/** "09:00" da loja no relogio do aparelho ("08:00" em Manaus). Hora ilegivel volta como veio. */
export function horaDaLojaNoAparelho(dia: Date, hhmm: string): string {
  const ms = instanteDaLoja(dia, hhmm);
  if (ms == null) return hhmm;
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
