import { horarioDeHoje, HorariosDaLoja } from '@domain/establishment/horarios';
import { AgendaPublica, horariosDoDia } from '@domain/schedule/encaixe';
import { QueueMember } from '@services/queueService';

// pedir-encaixe (CLI-25, mockup ②, DEC-143): o encaixe vale so para HOJE, num horario ja ocupado ou cruzado pela
// fila. Os horarios livres seguem no Agendar; os ocupados aparecem ao lado, e o toque oferece "Solicitar encaixe".

const PASSO_MS = 30 * 60_000;

function naHora(dia: Date, hhmm: string | null | undefined, diasDepois = 0): number | null {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  return new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + diasDepois, h, m, 0, 0).getTime();
}

function arredondaParaCima(ms: number): number {
  const d = new Date(ms);
  const meiaNoite = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return meiaNoite + Math.ceil((ms - meiaNoite) / PASSO_MS) * PASSO_MS;
}

/** Os horarios de hoje (grade de 30 min, do agora ao fechamento) que o Agendar NAO oferece: ocupados ou na fila. */
export function horariosOcupadosDeHoje(p: {
  agoraMs: number;
  horarios: HorariosDaLoja | null | undefined;
  agenda: AgendaPublica | null | undefined;
  minutosDoServico: number;
}): Date[] {
  const hoje = new Date(p.agoraMs);
  const faixa = horarioDeHoje(p.horarios, hoje);
  if (!faixa || faixa.closed) return [];
  const abre = naHora(hoje, faixa.opens);
  let fecha = naHora(hoje, faixa.closes);
  if (abre == null || fecha == null) return [];
  if (fecha <= abre) fecha = naHora(hoje, faixa.closes, 1) as number;
  const servicoMs = Math.max(1, p.minutosDoServico) * 60_000;

  const doDia = horariosDoDia({ dia: hoje, agoraMs: p.agoraMs, horarios: p.horarios, agenda: p.agenda, minutosDoServico: p.minutosDoServico });
  const livres = new Set(doDia.tipo === 'livres' ? doDia.horarios.map((h) => h.getTime()) : []);

  const ocupados: Date[] = [];
  for (let t = arredondaParaCima(Math.max(abre, p.agoraMs)); t + servicoMs <= fecha; t += PASSO_MS) {
    if (!livres.has(t)) ocupados.push(new Date(t));
  }
  return ocupados;
}

/**
 * Depois de quantos clientes o pedido entra (`ahead_count`): quem espera na fila de hoje e comeca antes do horario
 * pedido. Quem ja esta sendo atendido nao conta. O profissional decide ao aceitar (DEC-140).
 */
export function clientesAntesDe(fila: QueueMember[] | null | undefined, desejadoMs: number): number {
  return (fila ?? []).filter((m) => {
    if (m.status === 'IN_PROGRESS') return false;
    const inicio = Date.parse(m.targetTime ?? m.scheduledTime);
    return !Number.isNaN(inicio) && inicio < desejadoMs;
  }).length;
}
