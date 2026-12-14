import { Platform } from "react-native";

/**
 * aviso-da-web (CLI-19, André 09/10): no navegador o cliente faz tudo (cadastra, entra na fila, é
 * atendido). O aviso só convida a baixar o app, onde funciona 100%: a notificação da vez e a fila
 * andando ao vivo. Não impede nada e não fala de segurança de sessão (decisão do André, 21/08).
 *
 * Aparece ao entrar na fila (é dali que perder a vez tem consequência), uma vez por aba: no web o
 * SecureStore cai no sessionStorage. Nunca junto com o aviso da estimativa: um modal de cada vez.
 */
export const AVISO_DA_WEB_TITULO = "No app funciona 100%";
export const AVISO_DA_WEB_TEXTO =
  "Baixe o app para receber a notificação quando chegar a sua vez e ver a fila andando ao vivo.";

export const ehWeb = () => Platform.OS === "web";

export function deveMostrarAvisoDaWeb(p: {
  web: boolean;
  restaurado: boolean;
  jaViu: boolean;
  naFila: boolean;
  outroAvisoAberto: boolean;
}): boolean {
  return p.web && p.restaurado && !p.jaViu && p.naFila && !p.outroAvisoAberto;
}
