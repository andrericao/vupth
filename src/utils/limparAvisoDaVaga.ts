import * as Notifications from "expo-notifications";

/**
 * vaga-preenchida-limpa-bandeja (DEC-191): o Expo nao documenta collapseId nem tag, entao a notificacao "Abriu uma
 * vaga" ficava na bandeja depois de preenchida. Ao saber do VACANCY_FILLED, tira da bandeja a VACANCY_OPEN da mesma
 * vaga (sem id, as de vaga todas: o WS nao traz o id). Melhor esforco: sem o modulo nativo, nada.
 */
export async function limparAvisoDaVaga(vacancyId: string | null): Promise<void> {
  try {
    const presentes = await Notifications.getPresentedNotificationsAsync();
    for (const n of presentes) {
      const d = (n.request.content.data ?? {}) as { type?: unknown; vacancyId?: unknown };
      if (d.type !== "VACANCY_OPEN") continue;
      if (vacancyId && d.vacancyId !== vacancyId) continue;
      await Notifications.dismissNotificationAsync(n.request.identifier);
    }
  } catch {
    // binario sem o modulo nativo de push.
  }
}

/** O VACANCY_FILLED dentro do payload da tarefa em segundo plano (o formato muda entre Android e iOS). */
export function vagaPreenchidaDoPayload(payload: unknown): { vacancyId: string | null } | null {
  const p = (payload ?? {}) as {
    notification?: { request?: { content?: { data?: unknown } } };
    data?: unknown;
  };
  let dados: unknown = p.notification?.request?.content?.data ?? p.data;
  // Android: o data vem em texto (dataString, ou body nas versoes antigas).
  const texto = dados as { dataString?: unknown; body?: unknown } | undefined;
  const corpo = typeof texto?.dataString === "string" ? texto.dataString : texto?.body;
  if (typeof corpo === "string") {
    try {
      dados = JSON.parse(corpo);
    } catch {
      return null;
    }
  }
  const d = (dados ?? {}) as { type?: unknown; vacancyId?: unknown };
  if (d.type !== "VACANCY_FILLED") return null;
  return { vacancyId: typeof d.vacancyId === "string" && d.vacancyId ? d.vacancyId : null };
}
