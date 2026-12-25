import { Alert, Platform } from "react-native";

import { abrirDialogo, useDialogoStore } from "@stores/dialogo.store";
import type { TipoDeDialogo } from "@domain/tipoDeDialogo";

// O mesmo truque do shim da web, do lado de cá.
//
// 🔴 "o modal de aviso na versão web tá melhor que o modal do apk, quero que
// também acompanhe o design do app" (08/09). O `Alert` nativo é do sistema
// operacional e não aceita tema — seguir o desenho exige um modal nosso. Mas são
// ~100 chamadas em 29 arquivos: trocar uma a uma seria refazer o trabalho que o
// shim da web evitou, e a próxima chamada escrita voltaria ao Alert do sistema.
//
// Então: substituir o método no objeto que o `react-native` exporta. As 100
// chamadas continuam iguais e passam a desenhar a caixa da marca.
//
// ⚠️ REDE OBRIGATÓRIA: se o host (`DialogoVupth`) não estiver montado, cai no
// Alert ORIGINAL. Um app que trocou o diálogo por um modal que ninguém desenha
// fica MUDO — que é exatamente o defeito que estávamos consertando na web. Feio
// e visível é melhor que bonito e invisível.
//
// O TIPO (faixa + selo, design-modais 17/10) viaja no 4o argumento, ao lado do
// `cancelable`: `alertaTipado()` e o jeito de pedir. A rede de emergencia o tira
// antes de repassar ao Alert do sistema — ele nao conhece o campo.
type OpcoesDoAlert = { cancelable?: boolean; tipo?: TipoDeDialogo; selo?: string; cancelarNoX?: boolean };

type Alvo = {
  alert: typeof Alert.alert;
  __vupthDialogo?: boolean;
  __vupthAlertOriginal?: typeof Alert.alert;
};

/** Quanto o aviso pedido na abertura espera a nossa caixa antes de cair no Alert do sistema. */
export const ESPERA_DO_HOST_MS = 3000;

/** Chama `pronto(true)` quando o host montar, ou `pronto(false)` se ele nao vier no prazo. Uma vez so. */
function esperarHost(pronto: (montou: boolean) => void) {
  const fim = (montou: boolean) => {
    clearTimeout(prazo);
    parar();
    pronto(montou);
  };
  const parar = useDialogoStore.subscribe((s) => {
    if (s.hostMontado) fim(true);
  });
  const prazo = setTimeout(() => fim(false), ESPERA_DO_HOST_MS);
}

export function dialogoNativoInstalado(alvo: Alvo = Alert as unknown as Alvo): boolean {
  return alvo.__vupthDialogo === true;
}

export function instalarDialogoNativo(deps: {
  plataforma?: typeof Platform.OS;
  alvo?: Alvo;
  hostMontado?: () => boolean;
} = {}): boolean {
  const plataforma = deps.plataforma ?? Platform.OS;
  // Na web quem desenha é o shim (`web-shims/alert.js`), com o MESMO desenho.
  if (plataforma === "web") return false;

  const alvo = deps.alvo ?? (Alert as unknown as Alvo);
  if (alvo.__vupthDialogo) return true;

  const original = alvo.alert;
  const hostMontado = deps.hostMontado ?? (() => useDialogoStore.getState().hostMontado);

  alvo.__vupthAlertOriginal = original;
  const abrirNoSistema = (titulo: string, mensagem?: string, botoes?: any[], opcoes?: OpcoesDoAlert) => {
    // Repassa exatamente o que veio: sem opcoes, a mesma chamada de antes. So o
    // tipo, o selo e o X ficam de fora — o Alert do sistema nao os conhece (la o cancelar segue como botao).
    if (opcoes === undefined) original(titulo, mensagem, botoes);
    else {
      const { tipo, selo, cancelarNoX, ...doSistema } = opcoes;
      original(titulo, mensagem, botoes, doSistema);
    }
  };
  const abrirNoApp = (titulo: string, mensagem?: string, botoes?: any[], opcoes?: OpcoesDoAlert) => {
    const lista = botoes && botoes.length > 0 ? botoes : [{ text: "OK" }];
    abrirDialogo({
      titulo,
      mensagem,
      botoes: lista.map((b) => ({ texto: b?.text ?? "OK", estilo: b?.style ?? "default" })),
      // Ate 25/09 o 4o argumento era ignorado: o aviso de atraso, que pede
      // `cancelable: false`, era dado como lido pelo voltar do Android.
      cancelavel: opcoes?.cancelable !== false,
      tipo: opcoes?.tipo,
      selo: opcoes?.selo,
      cancelarNoX: opcoes?.cancelarNoX,
    }).then((indice) => lista[indice]?.onPress?.());
  };
  alvo.alert = ((titulo: string, mensagem?: string, botoes?: any[], opcoes?: OpcoesDoAlert) => {
    if (!hostMontado()) {
      // pergunta-na-caixa-do-app (20/12): o toque no push com o app fechado pede "Foi você?" ANTES de o host montar, e a
      // pergunta saia na caixa do Android. Espera o host; se ele nao vier, o Alert do sistema, para nunca ficar mudo.
      esperarHost((montou) => {
        if (montou) abrirNoApp(titulo, mensagem, botoes, opcoes);
        else abrirNoSistema(titulo, mensagem, botoes, opcoes);
      });
      return;
    }
    abrirNoApp(titulo, mensagem, botoes, opcoes);
  }) as typeof Alert.alert;
  alvo.__vupthDialogo = true;
  return true;
}
