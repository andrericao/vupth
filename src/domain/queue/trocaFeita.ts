import { textoDaHora } from '@domain/establishment/fusoDaLoja';

// troca-um-modal-so (André, 08/11): ao aceitar a troca saiam dois avisos — o "Troca feita" do app e o do
// Backend (WS SWAP_OFFER_ACCEPTED e o push com o app aberto, texto sem acento). Fica um so, com o texto do app.
// Quem mostra primeiro marca a hora; os outros caminhos, dentro da janela, nao repetem.

export const TROCA_FEITA_TITULO = 'Troca feita';
export const TROCA_FEITA_MENSAGEM = 'Sua posição na fila foi atualizada.';
export const JANELA_DA_TROCA_MS = 2 * 60 * 1000;

let ultimaTroca: number | null = null;

type Alerta = (titulo: string, mensagem?: string) => void;

type DadosDaTroca = { offeredTime?: string | null; arrivalNoticeMinutes?: number | null; time_zone?: string | null } | null | undefined;

/**
 * pedido-unico-de-troca (DEC-294, 6 e 8): quem ganha o lugar mais cedo e esta a menos de 1 hora le
 * "Seu atendimento iniciará às HH:MM. Esteja na loja em N minutos." (N ja com a folga de 5 min, do Backend:
 * `arrivalNoticeMinutes`). N <= 0: "Esteja na loja agora." Sem N (60 min ou mais, ou fora da fila): `null`.
 */
export function avisoDeChegada(oferta: DadosDaTroca, resposta?: DadosDaTroca): string | null {
  const n = resposta?.arrivalNoticeMinutes ?? oferta?.arrivalNoticeMinutes;
  const iso = oferta?.offeredTime ?? resposta?.offeredTime;
  const ms = Date.parse(iso ?? '');
  if (typeof n !== 'number' || Number.isNaN(ms)) return null;
  const quando = n <= 0 ? 'agora' : `em ${Math.round(n)} ${Math.round(n) === 1 ? 'minuto' : 'minutos'}`;
  return `Seu atendimento iniciará às ${textoDaHora(ms, oferta?.time_zone ?? resposta?.time_zone)}. Esteja na loja ${quando}.`;
}

/**
 * Quem aceitou, no proprio app: o aviso sai sempre e marca a hora. Com o aviso de chegada (DEC-294), ele
 * substitui o texto de sempre.
 */
export function avisarTrocaAceitaAqui(
  alert: Alerta,
  agora: number = Date.now(),
  oferta?: DadosDaTroca,
  resposta?: DadosDaTroca,
): void {
  ultimaTroca = agora;
  alert(TROCA_FEITA_TITULO, avisoDeChegada(oferta, resposta) ?? TROCA_FEITA_MENSAGEM);
}

/** O aviso que chega do Backend (WS ou push): so sai se nenhum outro saiu ha pouco. */
export function avisarTrocaFeitaDoServidor(alert: Alerta, agora: number = Date.now()): boolean {
  if (ultimaTroca !== null && agora - ultimaTroca < JANELA_DA_TROCA_MS) return false;
  ultimaTroca = agora;
  alert(TROCA_FEITA_TITULO, TROCA_FEITA_MENSAGEM);
  return true;
}

/** So para os testes. */
export function esquecerTrocaFeita(): void {
  ultimaTroca = null;
}
