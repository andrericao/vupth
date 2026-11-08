import type { MonitoramentoDeVaga, Vaga } from '@services/vagaService';
import type { ServiceItemResponse } from '@domain/professional/types';

// vagas-e-monitoramento (CLI-1, DEC-191): as regras puras da vaga no app.

function hhmm(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function tituloDaVaga(v: Pick<Vaga, 'startsAt'>): string {
  const h = hhmm(v.startsAt);
  return h ? `Abriu uma vaga às ${h}` : 'Abriu uma vaga';
}

export function detalheDaVaga(v: Pick<Vaga, 'freeMinutes'>): string {
  const livres = Math.max(0, Math.round(v.freeMinutes));
  return `${livres} min livres · quem aceitar primeiro leva.`;
}

export const MENSAGEM_DA_VAGA: Record<string, string> = {
  VACANCY_FILLED: 'Outra pessoa aceitou antes. A vaga foi preenchida.',
  VACANCY_TIME_CONFLICT: 'Você já tem um atendimento nesse horário.',
  VACANCY_DOES_NOT_FIT: 'O seu serviço não cabe nessa vaga.',
  VACANCY_NOT_FOUND: 'Esta vaga já não existe.',
};

/** O que a pessoa le quando o aceite falha; o VACANCY_INVALID ja vem em portugues do servidor. */
export function mensagemDaVaga(erro: unknown): string {
  const dados = (erro as { response?: { data?: { code?: string; message?: string } } })?.response?.data;
  const codigo = dados?.code;
  if (codigo && MENSAGEM_DA_VAGA[codigo]) return MENSAGEM_DA_VAGA[codigo];
  if (codigo === 'VACANCY_INVALID' && dados?.message) return dados.message;
  return 'Não foi possível aceitar a vaga agora. Tente de novo.';
}

export function vagaFoiPreenchida(erro: unknown): boolean {
  return (erro as { response?: { data?: { code?: string } } })?.response?.data?.code === 'VACANCY_FILLED';
}

export type AvisoDaVaga = { tipo: 'aberta'; vacancyId: string | null } | { tipo: 'preenchida'; vacancyId: string | null };

/** O push ou o WS da vaga; null para os outros tipos. */
export function avisoDaVaga(dados: unknown): AvisoDaVaga | null {
  const d = (dados ?? {}) as { type?: unknown; vacancyId?: unknown };
  const id = typeof d.vacancyId === 'string' && d.vacancyId ? d.vacancyId : null;
  if (d.type === 'VACANCY_OPEN') return { tipo: 'aberta', vacancyId: id };
  if (d.type === 'VACANCY_FILLED') return { tipo: 'preenchida', vacancyId: id };
  return null;
}

/** A vaga a mostrar: a do aviso, se veio o id; senao a aberta que comeca primeiro. */
export function vagaParaMostrar(vagas: Vaga[] | null | undefined, vacancyId: string | null): Vaga | null {
  const abertas = (vagas ?? []).filter((v) => v.status === 'OPEN' && !v.mine);
  if (vacancyId) return abertas.find((v) => v.id === vacancyId) ?? null;
  return [...abertas].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0] ?? null;
}

/**
 * Quem monitora manda o servico daquele profissional no aceite: o do tipo que esta monitorando e que cabe na vaga.
 * null quando nenhum serve (a tela pede para escolher, ou avisa que nao cabe).
 */
export function servicoParaAVaga(
  vaga: Pick<Vaga, 'freeMinutes' | 'establishmentId' | 'professionalId'>,
  servicos: ServiceItemResponse[] | null | undefined,
  monitoramentos: MonitoramentoDeVaga[] | null | undefined,
): ServiceItemResponse | null {
  const tipos = new Set(
    (monitoramentos ?? [])
      .filter((m) => m.status === 'ACTIVE' && m.establishmentId === vaga.establishmentId)
      .filter((m) => !m.professionalId || m.professionalId === vaga.professionalId)
      .map((m) => m.serviceType),
  );
  const cabe = (s: ServiceItemResponse) => (s.estimatedMinutes ?? s.weeklyAverageDurationInMinutes ?? 0) <= vaga.freeMinutes;
  return (servicos ?? []).find((s) => tipos.has(s.serviceItemType) && cabe(s)) ?? null;
}

/** Os monitoramentos que ainda valem (ativos e dentro do prazo). */
export function monitoramentosAtivos(lista: MonitoramentoDeVaga[] | null | undefined, agoraMs = Date.now()): MonitoramentoDeVaga[] {
  return (lista ?? []).filter((m) => m.status === 'ACTIVE' && (!m.until || Date.parse(m.until) > agoraMs));
}

/**
 * DEC-191 (08/11): com 2+ servicos, o app pergunta "Pretende fazer os dois ou o que vier primeiro?". Cada servico vira
 * um monitoramento separado (sem pacote). O modo do grupo (ALL = os dois, independentes; ANY = o que vier primeiro,
 * aceitar um cancela os outros) segue no pedido quando o contrato do grupo chegar do Backend; ate la, so os separados.
 */
export type ModoDoGrupo = 'ALL' | 'ANY';

export const PERGUNTA_DO_GRUPO = 'Pretende fazer os dois ou o que vier primeiro?';

export function pedidosDeMonitoramento(
  base: { establishment_id: string; professional_id?: string },
  tiposDosServicos: string[],
): { establishment_id: string; professional_id?: string; service_type: string }[] {
  const tipos = [...new Set(tiposDosServicos.filter(Boolean))];
  return tipos.map((service_type) => ({ ...base, service_type }));
}
