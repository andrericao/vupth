import { formatClockTime } from '@domain/queue/types';
import type { ConferenciaDeCruzamento } from '@services/cruzamentoService';

export const CRUZA_TITULO = 'Você já tem um horário perto deste';
export const CRUZA_OUTRO_HORARIO = 'Escolher outro horário';
export const CRUZA_MARCAR = 'Marcar mesmo assim';
export const CRUZA_ENTRAR = 'Entrar mesmo assim';
export const CRUZA_FECHAR = 'Fechar';

const hora = (iso: string) => formatClockTime(new Date(iso));

/**
 * O aviso ① do mockup (DEC-599), ao agendar e ao entrar na fila (DEC-600): qual é o outro atendimento, por que cruza e o que acontece com quem mantém os dois
 * (DEC-551). `null` quando nada cruza. O gênero do serviço não se sabe ("Manicure", "Corte"): o texto não o usa.
 */
export function mensagemDoCruzamento(
  conferencia: ConferenciaDeCruzamento | null | undefined,
  novo: { servicos?: string; horario: Date; fila?: boolean },
): string | null {
  const outro = conferencia?.overlaps?.[0];
  if (!outro) return null;
  const inicio = conferencia?.expectedStart ?? novo.horario.toISOString();
  const servicosDoOutro = (outro.services ?? []).map((s) => s.customName).join(', ') || outro.professionalName;
  const oNovo = novo.servicos || 'O novo atendimento';
  const comecaAntes = Date.parse(inicio) < Date.parse(outro.expectedStart);
  const motivo =
    comecaAntes && conferencia?.expectedEnd
      ? `${oNovo} às ${hora(inicio)} só termina às ${hora(conferencia.expectedEnd)}, depois que esse atendimento começa.`
      : `${oNovo} às ${hora(inicio)} começa antes de esse atendimento terminar.`;
  return (
    `${servicosDoOutro} em ${outro.establishmentName}, das ${hora(outro.expectedStart)} às ${hora(outro.expectedEnd)}. ` +
    `${motivo} Se você ${novo.fila ? 'entrar' : 'marcar'} e chegar atrasado, pode pagar multa.`
  );
}
