import { useEffect, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { assinar, publicar } from "@services/stompCompartilhado";
import { useAuthStore } from "@stores/authStore";
import { mostrarAvisoComAppAberto } from "@utils/avisoComAppAberto";

// modal-antes-de-push (DEC-305, BAK-17): com o app aberto, o aviso chega por /user/queue/alerts, vira modal e
// nao gasta push. So assina com o app na frente e com login; ao ir para o fundo, desassina (o servidor volta ao
// push). Ao mostrar, o recibo: sem ele em 10 s, o servidor manda o push (e o app ignora o repetido).
export const DESTINO_DOS_AVISOS = "/user/queue/alerts";
export const DESTINO_DO_RECIBO = "/app/alerts/ack";

type AvisoAoVivo = { id?: string; title?: string | null; body?: string | null; data?: unknown };

export function tratarAvisoAoVivo(corpo: string): void {
  let aviso: AvisoAoVivo;
  try {
    aviso = JSON.parse(corpo) as AvisoAoVivo;
  } catch {
    return;
  }
  mostrarAvisoComAppAberto(aviso);
  if (aviso.id) publicar(DESTINO_DO_RECIBO, { id: aviso.id });
}

export function useAvisosAoVivo(): void {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [estado, setEstado] = useState<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const sub = AppState.addEventListener("change", setEstado);
    return () => sub.remove();
  }, []);

  const naFrente = estado === "active";
  useEffect(() => {
    if (!accessToken || !naFrente) return;
    return assinar(DESTINO_DOS_AVISOS, "personal", (m) => tratarAvisoAoVivo(m.body));
  }, [accessToken, naFrente]);
}
