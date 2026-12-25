import * as SecureStore from "expo-secure-store";

import { useAuthStore } from "@stores/authStore";
import { useModoSeguroStore } from "@stores/modoSeguroStore";

// posthog-no-app (DEC-490, 493, 495 e 501): os 12 passos aprovados, por HTTP e sem biblioteca, no mesmo formato do
// Partner. Nada nativo, nada de captura automatica nem de gravacao de tela.
// - So sai o que esta em EVENTOS: opcoes fechadas; nunca texto digitado, valor exato, nome ou id do servidor.
// - Desligada ate a Privacidade estar no ar: exige a chave geral E a chave do projeto.
// - Sem fila de envio: sem rede o evento se perde, e desligar no Perfil nao deixa nada pendente.
const SERVIDOR = "https://us.i.posthog.com/i/v0/e/";
export const CHAVE_DO_ID = "vupth_medicao_id";
export const CHAVE_DESLIGADA = "vupth_medicao_desligada";

const SIM_NAO = ["sim", "nao"] as const;

export const EVENTOS = {
  abriu_o_app: {},
  viu_a_loja: { origem: ["busca", "recentes", "promocao", "link", "outra"], aberta: SIM_NAO },
  escolheu_servicos: { quantos: ["1", "2", "3_ou_mais"], preco: ["ate_30", "30_a_60", "60_a_100", "mais_de_100"] },
  entrou_na_fila: { espera: ["ate_30", "30_a_60", "mais_de_60", "sem_previsao"], cupom: SIM_NAO },
  agendou: { antecedencia: ["hoje", "amanha", "2_a_7", "mais_de_7"], cupom: SIM_NAO },
  solicitou: { tipo: ["atendimento", "agendamento"] },
  // O servidor nao separa a recusa do pedido que venceu sem resposta: os dois sao "nao_aceita".
  recebeu_resposta: { resposta: ["aceita", "nao_aceita"] },
  foi_recusado: {
    motivo: ["loja_fechada", "ja_na_fila", "horario_ocupado", "fora_do_horario", "pagamento_pendente", "multas", "cupom", "outro"],
  },
  desistiu: { de: ["fila", "agendamento"], multa: SIM_NAO },
  foi_atendido: { avisou_atraso: SIM_NAO },
  informou_pagamento: {},
  concluiu_cadastro: {},
} as const;

type Eventos = typeof EVENTOS;
export type NomeDoEvento = keyof Eventos;
export type DadosDoEvento<N extends NomeDoEvento> = {
  [C in keyof Eventos[N]]: Eventos[N][C] extends readonly (infer O)[] ? O : never;
};

export const simNao = (v: unknown): "sim" | "nao" => (v ? "sim" : "nao");

export function faixaDeServicos(n: number): DadosDoEvento<"escolheu_servicos">["quantos"] {
  if (n <= 1) return "1";
  return n === 2 ? "2" : "3_ou_mais";
}

export function faixaDePreco(reais: number): DadosDoEvento<"escolheu_servicos">["preco"] {
  if (reais <= 30) return "ate_30";
  if (reais <= 60) return "30_a_60";
  return reais <= 100 ? "60_a_100" : "mais_de_100";
}

export function faixaDeEspera(minutos: number | null | undefined): DadosDoEvento<"entrou_na_fila">["espera"] {
  if (minutos == null) return "sem_previsao";
  if (minutos <= 30) return "ate_30";
  return minutos <= 60 ? "30_a_60" : "mais_de_60";
}

/** Dias de calendario, no fuso do aparelho. */
export function faixaDeAntecedencia(quando: Date, agora: Date): DadosDoEvento<"agendou">["antecedencia"] {
  const dia = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const dias = Math.round((dia(quando) - dia(agora)) / 86_400_000);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "amanha";
  return dias <= 7 ? "2_a_7" : "mais_de_7";
}

const MOTIVOS: Record<string, DadosDoEvento<"foi_recusado">["motivo"]> = {
  ESTABLISHMENT_NOT_OPEN: "loja_fechada",
  PROFESSIONAL_NOT_ACCEPTING_NEW: "loja_fechada",
  CLIENT_ALREADY_IN_QUEUE: "ja_na_fila",
  AGENDA_SLOT_TAKEN: "horario_ocupado",
  PROFESSIONAL_AGENDA_FULL: "horario_ocupado",
  INTENTION_BEFORE_QUEUE_END: "horario_ocupado",
  INTENTION_OUTSIDE_BUSINESS_HOURS: "fora_do_horario",
  INTENTION_OUTSIDE_PROFESSIONAL_HOURS: "fora_do_horario",
  PAYMENT_PENDING: "pagamento_pendente",
  PENALTY_LIMIT_REACHED: "multas",
  COUPON_NOT_ACTIVE: "cupom",
};

/** O codigo do servidor vira uma opcao fechada; o que nao se conhece e "outro", sem enviar o codigo. */
export function motivoDaRecusa(codigo: string | null | undefined): DadosDoEvento<"foi_recusado">["motivo"] {
  return (codigo != null && Object.prototype.hasOwnProperty.call(MOTIVOS, codigo) && MOTIVOS[codigo]) || "outro";
}

/** De onde a pessoa chegou a loja. O parametro tambem pode vir de um link, com qualquer texto: fora da lista e "outra". */
export function origemDaLoja(p: { origem?: string; ref?: string; profissional?: string }): DadosDoEvento<"viu_a_loja">["origem"] {
  const daLista = EVENTOS.viu_a_loja.origem.find((o) => o === p.origem);
  return daLista ?? (p.ref || p.profissional ? "link" : "outra");
}

type Config = { ligada?: string; chave?: string };
const configDoBundle = (): Config => ({
  ligada: process.env.EXPO_PUBLIC_MEDICAO,
  chave: process.env.EXPO_PUBLIC_POSTHOG_KEY,
});

/** A chave geral. A phx_ e segredo e nunca vale aqui: so a do projeto, phc_. */
export function medicaoDisponivel(c: Config = configDoBundle()): boolean {
  return c.ligada === "true" && !!c.chave?.startsWith("phc_");
}

/** O evento esta na lista, com exatamente os campos e as opcoes dela? */
export function eventoPermitido(nome: string, dados: Record<string, unknown>): boolean {
  if (!Object.prototype.hasOwnProperty.call(EVENTOS, nome)) return false;
  const campos: Record<string, readonly string[]> = EVENTOS[nome as NomeDoEvento];
  const enviados = Object.keys(dados);
  return (
    enviados.length === Object.keys(campos).length &&
    enviados.every((c) => Object.prototype.hasOwnProperty.call(campos, c) && campos[c].includes(dados[c] as string))
  );
}

async function ler(chave: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(chave);
  } catch {
    return null;
  }
}

async function gravar(chave: string, valor: string): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(chave, valor);
    return true;
  } catch {
    return false;
  }
}

// Aleatorio e so da medicao: nao vem do servidor nem do aparelho. Nao e segredo.
function novoId(): string {
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

let idAtual: Promise<string> | null = null;
let troca: Promise<void> = Promise.resolve();

function identificador(): Promise<string> {
  idAtual ??= (async () => {
    await troca;
    const guardado = await ler(CHAVE_DO_ID);
    if (guardado) return guardado;
    const id = novoId();
    await gravar(CHAVE_DO_ID, id);
    return id;
  })();
  return idAtual;
}

/**
 * Ao sair da conta e ao exclui-la: o que vier depois nao se liga ao que veio antes. O codigo antigo sai do aparelho; o
 * novo nasce no proximo evento, para nada ser gravado com a medicao desligada.
 */
export function trocarIdentificador(): Promise<void> {
  idAtual = null;
  troca = (async () => {
    try {
      await SecureStore.deleteItemAsync(CHAVE_DO_ID);
    } catch {
      // Nao apagou: grava outro por cima; se nem isso, o novo vale so nesta abertura.
      const id = novoId();
      if (!(await gravar(CHAVE_DO_ID, id))) idAtual = Promise.resolve(id);
    }
  })();
  return troca;
}

// A escolha desta sessao; null = ainda nao lida do aparelho.
let desligadaAgora: boolean | null = null;

/** O botao "Medicao de uso" do Perfil: vem ligado (DEC-493). */
export async function medicaoLigadaPelaPessoa(): Promise<boolean> {
  if (desligadaAgora === null) {
    const guardado = (await ler(CHAVE_DESLIGADA)) === "1";
    // O toque no botao durante a leitura vale mais que o guardado.
    desligadaAgora ??= guardado;
  }
  return !desligadaAgora;
}

/** Devolve se a escolha ficou guardada. */
export async function ligarMedicao(ligada: boolean): Promise<boolean> {
  desligadaAgora = !ligada;
  return gravar(CHAVE_DESLIGADA, ligada ? "0" : "1");
}

/** O modo seguro (o app caiu na abertura) desliga o opcional; a resposta vem do aparelho logo na abertura. */
async function emModoSeguro(): Promise<boolean> {
  const { lido, seguro } = useModoSeguroStore.getState();
  if (lido) return seguro;
  return new Promise((resolve) => {
    const sair = useModoSeguroStore.subscribe((s) => {
      if (!s.lido) return;
      sair();
      resolve(s.seguro);
    });
  });
}

/** Chamar DEPOIS de o servidor aceitar a acao. Nunca lanca nem segura a tela. */
export async function medir<N extends NomeDoEvento>(
  nome: N,
  dados: DadosDoEvento<N>,
  config: Config = configDoBundle(),
): Promise<void> {
  try {
    if (!medicaoDisponivel(config) || !eventoPermitido(nome, dados)) return;
    // DEC-510: quem usa sem conta nao e medido (nao aceitou a Privacidade nem tem onde desligar).
    if (!useAuthStore.getState().isAuthenticated) return;
    const quando = new Date().toISOString();
    if (await emModoSeguro()) return;
    const id = await identificador();
    if (!(await medicaoLigadaPelaPessoa())) return;
    await fetch(SERVIDOR, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: config.chave,
        event: nome,
        distinct_id: id,
        timestamp: quando,
        // Cada evento diz de qual app veio (os projetos do PostHog sao separados por app, DEC-529). Fora do EVENTOS: vale
        // para todos.
        // Sem perfil de pessoa e sem procurar a cidade pelo IP.
        properties: { ...dados, app: "client", $process_person_profile: false, $geoip_disable: true },
      }),
    });
  } catch {
    // medir nunca atrapalha o uso
  }
}

/** Fila, agendamento ou solicitacao que o servidor recusou. Sem rede e erro do servidor (5xx) nao sao recusa. */
export function medirRecusa(erro: unknown): void {
  const r = (erro as { response?: { status?: number; data?: { code?: string } } } | null)?.response;
  if (!r?.status || r.status < 400 || r.status >= 500) return;
  void medir("foi_recusado", { motivo: motivoDaRecusa(r.data?.code) });
}
