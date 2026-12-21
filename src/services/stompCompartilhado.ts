import { AppState, type NativeEventSubscription } from "react-native";
import { Client, type IMessage, type StompSubscription } from "@stomp/stompjs";
import * as SecureStore from "expo-secure-store";

import { WS_URL } from "@services/api";
import { useWsDiagnosticsStore } from "@stores/wsDiagnosticsStore";
import type { WsChannel } from "@domain/ws/diagnostics";
import { shouldReconnectOnForeground } from "@domain/ws/diagnostics";
import { precisaRenovar, tokenRecusado } from "@domain/ws/socketAuth";
import { useAuthStore } from "@stores/authStore";

const TOKEN_KEY = "vupth_access_token";

// ws-com-teto (13/12, Xiaomi preso em "Conectando…" com 0 conexões e 0 falhas): duas esperas sem fim.
// (1) O refresh do beforeConnect esperava o axios (até 90 s) e, preso, o socket nem era criado.
// (2) Sem `connectionTimeout`, um socket aberto sem o CONNECTED do servidor ficava esperando para sempre.
// Com os tetos, a tentativa desiste, conta como falha no painel e o `reconnectDelay` tenta de novo.
export const TETO_DO_REFRESH_MS = 10_000;
export const TETO_DO_CONNECTED_MS = 20_000;

function comTeto<T>(promessa: Promise<T> | T, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`sem resposta em ${ms} ms`)), ms);
    Promise.resolve(promessa).then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

// UMA conexao STOMP para o app inteiro (C17, reportado pelo Partner): ate 26/09
// o Client abria DUAS — uma do topico da loja (`useQueueSocket`) e outra do
// canal pessoal (`useQueueNotifications`) —, o dobro de sockets no servidor para
// o mesmo usuario. O Partner ja usava uma com duas assinaturas.
//
// Quem precisa de um destino chama `assinar()` e recebe a funcao de sair. A
// conexao nasce com a primeira assinatura e fecha com a ultima; ao (re)conectar,
// todas as assinaturas vivas sao refeitas.
//
// O que ja valia nos dois hooks continua valendo aqui, uma vez so:
// - token lido a CADA tentativa (partner C16): o access token dura 1h e o
//   `reconnectDelay` reconecta sozinho — capturado no mount, a reconexao levava
//   o header vencido e o canal autenticado morria calado. E RENOVADO antes de
//   conectar quando vence em ate 2 min, ou depois de um ERROR INVALID_TOKEN
//   (renovar-token-no-ws, 03/10 — pre-requisito para o Backend recusar o
//   CONNECT invalido);
// - COM `forceBinaryWSFrames`/`appendMissingNULLonIncoming` (13/12, ws-ainda-conectando: sem eles o
//   CONNECTED nunca era lido no Android; a retirada de 01/08 deixou o canal em "Conectando…");
// - C18: o Android suspende o processo e o socket morre sem evento — ao voltar
//   ao primeiro plano desconectado, reconecta.

type Assinatura = {
  destino: string;
  canal: WsChannel;
  aoReceber: (mensagem: IMessage) => void;
  stomp: StompSubscription | null;
};

let cliente: Client | null = null;
let aoVoltar: NativeEventSubscription | null = null;
// O servidor recusou o ultimo CONNECT pelo token: a proxima tentativa renova.
let renovarNaProxima = false;
const assinaturas = new Set<Assinatura>();

const diag = () => useWsDiagnosticsStore.getState();
const canaisVivos = () => new Set([...assinaturas].map((a) => a.canal));

function assinarNoStomp(a: Assinatura) {
  if (!cliente?.connected) return;
  a.stomp = cliente.subscribe(a.destino, (m) => {
    diag().markMessage(a.canal);
    a.aoReceber(m);
  });
}

function conectar() {
  canaisVivos().forEach((c) => diag().markConnecting(c));
  const c = new Client({
    webSocketFactory: () => new WebSocket(WS_URL),
    reconnectDelay: 5000,
    connectionTimeout: TETO_DO_CONNECTED_MS,
    // ws-ainda-conectando (13/12, logcat do Xiaomi com o #267): o socket abria e fechava com 1000 a cada ~26 s
    // (o teto de 20 s + o reconnectDelay): o CONNECTED nunca era lido. O WebSocket do React Native corta o NULL
    // do fim do frame, e o stompjs fica esperando o fim. O Partner (mesmo RN 0.81 e stompjs 7) liga os dois.
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
    beforeConnect: async () => {
      let token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (token && (renovarNaProxima || precisaRenovar(token))) {
        renovarNaProxima = false;
        // Best-effort: se o refresh falhar (offline, refresh vencido), conecta
        // com o que houver — o interceptor do axios trata a sessao morta no
        // proximo request HTTP.
        try {
          await comTeto(useAuthStore.getState().refreshTokens(), TETO_DO_REFRESH_MS);
          token = await SecureStore.getItemAsync(TOKEN_KEY);
        } catch {
          // segue com o token atual
        }
      }
      c.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
    },
    // O frame CONNECTED traz `heart-beat` e `user-name` — o que decide qualquer
    // teste de WS (anonimo = canal pessoal mudo). Vai para o painel de cada canal.
    onConnect: (frame) => {
      canaisVivos().forEach((canal) => diag().markConnected(canal, frame?.headers ?? {}));
      assinaturas.forEach(assinarNoStomp);
    },
    // ws-ainda-conectando (DEC-364): o fechamento limpo (sem onWebSocketError) deixava o painel em "Conectando…"
    // sem pista. O código e o motivo vão SÓ ao logcat (tag ReactNativeJS), para ler no aparelho pelo cabo.
    onWebSocketClose: (event: any) => {
      console.warn(`[vupth-ws] fechou · código ${event?.code ?? "?"} · motivo ${event?.reason || "(vazio)"} · ${WS_URL}`);
    },
    onWebSocketError: (event: any) => {
      const motivo = event?.message ?? event?.reason ?? event?.type ?? "erro sem descricao";
      canaisVivos().forEach((canal) => diag().markError(canal, `${motivo} · ${WS_URL}`));
    },
    onStompError: (frame) => {
      if (tokenRecusado(frame?.headers?.message)) renovarNaProxima = true;
      canaisVivos().forEach((canal) => diag().markError(canal, `STOMP: ${frame?.headers?.message ?? "erro"}`));
    },
  });
  cliente = c;
  aoVoltar = AppState.addEventListener("change", (proximo) => {
    if (!shouldReconnectOnForeground(proximo, c.connected)) return;
    c.deactivate().then(() => {
      if (cliente === c) c.activate();
    });
  });
  c.activate();
}

function desconectar() {
  aoVoltar?.remove();
  aoVoltar = null;
  const c = cliente;
  cliente = null;
  c?.deactivate();
}

/**
 * Assina um destino na conexao unica. Devolve a funcao que desfaz a assinatura
 * (e fecha a conexao, se era a ultima).
 */
export function assinar(destino: string, canal: WsChannel, aoReceber: (m: IMessage) => void): () => void {
  const a: Assinatura = { destino, canal, aoReceber, stomp: null };
  const canalNovo = !canaisVivos().has(canal);
  assinaturas.add(a);
  if (!cliente) {
    conectar();
  } else if (cliente.connected) {
    if (canalNovo) diag().markConnected(canal, {});
    assinarNoStomp(a);
  } else if (canalNovo) {
    diag().markConnecting(canal);
  }

  return () => {
    if (!assinaturas.delete(a)) return;
    try {
      a.stomp?.unsubscribe();
    } catch {
      // Conexao ja caiu: nao ha o que desfazer no servidor.
    }
    if (!canaisVivos().has(canal)) diag().markClosed(canal);
    if (assinaturas.size === 0) desconectar();
  };
}

/**
 * Envia um frame SEND (o recibo do aviso ao vivo, DEC-305). Sem conexao, nao envia: sem o recibo, o servidor
 * manda o push em 10 s e o aviso nao se perde.
 */
export function publicar(destino: string, corpo: unknown): boolean {
  if (!cliente?.connected) return false;
  try {
    cliente.publish({ destination: destino, body: JSON.stringify(corpo) });
    return true;
  } catch {
    return false;
  }
}

/** So para testes: quantas conexoes existem (0 ou 1) e quantas assinaturas. */
export function estadoDaConexao() {
  return { conexoes: cliente ? 1 : 0, assinaturas: assinaturas.size };
}
