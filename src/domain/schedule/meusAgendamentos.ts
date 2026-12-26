import type { IntentionResponse } from '@services/intentionsService';
import { diaNaLoja, textoDaHora } from '@domain/establishment/fusoDaLoja';
import { reais } from '@domain/pagamento/pendencia';

// ver-meus-agendamentos (CLI-30, André 01/12; DEC-306): os agendamentos do cliente com os filtros Hoje, 7 dias e
// 30 dias, e o Cancelar avisando a multa antes, com o valor do servidor (DEC-314, BAK-20).

export type FiltroDeAgendamentos = 'HOJE' | 'SEMANA' | 'MES';

export const FILTROS_DE_AGENDAMENTOS: { key: FiltroDeAgendamentos; rotulo: string; dias: number }[] = [
  { key: 'HOJE', rotulo: 'Hoje', dias: 1 },
  { key: 'SEMANA', rotulo: '7 dias', dias: 7 },
  { key: 'MES', rotulo: '30 dias', dias: 30 },
];

/** O padrão mostra todos os próximos (o horizonte do agendamento é de 30 dias). */
export const FILTRO_PADRAO: FiltroDeAgendamentos = 'MES';

/** Os agendamentos de hoje até o fim do período (dias contados com hoje, no calendário de cada loja: DEC-519). */
export function filtrarAgendamentos(
  agendamentos: IntentionResponse[],
  filtro: FiltroDeAgendamentos,
  agora: Date = new Date(),
): IntentionResponse[] {
  const dias = FILTROS_DE_AGENDAMENTOS.find((f) => f.key === filtro)?.dias ?? 30;
  return agendamentos.filter((a) => {
    const t = Date.parse(a.desiredTime);
    if (Number.isNaN(t)) return false;
    const hoje = diaNaLoja(agora.getTime(), a.time_zone);
    const fim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias);
    const dia = diaNaLoja(t, a.time_zone);
    return dia >= hoje && dia < fim;
  });
}

/** A multa de cancelar agora, como o servidor manda (DEC-314: o app não calcula); 0 = sem multa. */
export function multaDoCancelamento(agendamento: Pick<IntentionResponse, 'exitPenaltyValue'>): number {
  const v = Number(agendamento.exitPenaltyValue ?? 0);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** "Cancele grátis até HH:MM" enquanto vale a tolerância (D15: sem preço); null fora dela. */
export function faixaDaTolerancia(
  agendamento: Pick<IntentionResponse, 'toleranceUntil' | 'time_zone'>,
  agora: Date = new Date(),
): string | null {
  const t = agendamento.toleranceUntil ? Date.parse(agendamento.toleranceUntil) : NaN;
  if (Number.isNaN(t) || t <= agora.getTime()) return null;
  return `Cancele grátis até ${textoDaHora(t, agendamento.time_zone)}`;
}

/** A pergunta do Cancelar, com a multa quando houver. */
export function perguntaDoCancelamento(profissional: string, multa: number): string {
  const base = `Cancelar o agendamento com ${profissional}?`;
  return multa > 0 ? `${base}\n\nFalta pouco para o horário: gera multa de ${reais(multa)} no próximo atendimento.` : base;
}

export function vazioDoFiltro(filtro: FiltroDeAgendamentos): string {
  if (filtro === 'HOJE') return 'Nenhum agendamento para hoje.';
  if (filtro === 'SEMANA') return 'Nenhum agendamento nos próximos 7 dias.';
  return 'Nenhum agendamento nos próximos 30 dias.';
}
