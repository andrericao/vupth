import { formatWaitTime } from './types';

/**
 * deixar-agindo (CLI-26, DEC-559): enquanto a química age, o atendimento segue IN_PROGRESS e o servidor manda até quando
 * ela age. Fora desse tempo (aplicando, em revisão, na finalização), ou no backend anterior, não vem nada.
 */
export function fimDoAgindo(processingEndsAt?: string | null): number | null {
  const fim = processingEndsAt ? Date.parse(processingEndsAt) : NaN;
  return Number.isNaN(fim) ? null : fim;
}

/** "Faltam cerca de N min.", arredondado para cima. `null` no zero: chegar a zero só lembra o profissional, não encerra. */
export function quantoFaltaAgir(fim: number, agora: number): string | null {
  const minutos = Math.ceil((fim - agora) / 60000);
  if (minutos <= 0) return null;
  return `${minutos === 1 ? 'Falta' : 'Faltam'} cerca de ${formatWaitTime(minutos)}.`;
}
