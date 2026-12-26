import { IntentionResponse } from '@services/intentionsService';
import { dataNaLoja, diaNaLoja, textoDaHora, Fuso } from '@domain/establishment/fusoDaLoja';
import { isSameDay } from './days';

export interface IntentionDayGroup {
  // Rótulo do dia: "Hoje", "Amanhã" ou dd/mm.
  dayLabel: string;
  // O dia no calendário da loja, como meia-noite local (chave estável para keys/ordenação).
  day: Date;
  items: IntentionResponse[];
}

// `date` e `now` são dias do calendário da loja (DEC-519).
function dayLabelFor(date: Date, now: Date): string {
  if (isSameDay(date, now)) return 'Hoje';
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (isSameDay(date, tomorrow)) return 'Amanhã';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

/**
 * Agrupa as intenções por DIA do `desiredTime` no calendário da loja (DEC-519), preservando a ordenação
 * por horário dentro do dia e ordenando os grupos cronologicamente.
 * Intenções com `desiredTime` inválido são ignoradas (defensivo).
 */
export function groupIntentionsByDay(
  intentions: IntentionResponse[],
  now: Date = new Date(),
): IntentionDayGroup[] {
  const groups: IntentionDayGroup[] = [];

  const sorted = [...intentions].sort(
    (a, b) => Date.parse(a.desiredTime) - Date.parse(b.desiredTime),
  );

  for (const intention of sorted) {
    const ms = Date.parse(intention.desiredTime);
    if (Number.isNaN(ms)) continue;
    const day = diaNaLoja(ms, intention.time_zone);
    const dayLabel = dayLabelFor(day, diaNaLoja(now.getTime(), intention.time_zone));
    // Procura em todos, e não só no último: com lojas em fusos diferentes a ordem dos instantes não é a dos dias.
    const grupo = groups.find((g) => isSameDay(g.day, day) && g.dayLabel === dayLabel);
    if (grupo) grupo.items.push(intention);
    else groups.push({ day, dayLabel, items: [intention] });
  }

  return groups.sort((a, b) => a.day.getTime() - b.day.getTime());
}

/** "Agendado para dd/MM às HH:mm": o agendamento, marcado direto ou nascido de um pedido aceito. */
export function textoDoAgendamento(desiredTime: string, fuso?: Fuso): string {
  const ms = Date.parse(desiredTime);
  return `Agendado para ${dataNaLoja(ms, fuso)} às ${textoDaHora(ms, fuso)}`;
}
