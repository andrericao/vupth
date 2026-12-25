import { mensagemDoErro } from '@domain/erros/mensagemDoErro';

// excluir-pela-web (CLI-16): as frases da exclusao pelo link do e-mail, na pagina /excluir-conta.

export const AVISO_DO_LINK_ENVIADO =
  'Se houver uma conta com esse e-mail, mandamos um link para excluí-la. Ele vale por 30 minutos.';
export const LINK_INVALIDO = 'Este link não vale mais. Peça outro abaixo.';
export const LINK_NAO_CONFERIDO = 'Não foi possível conferir o link agora. Confira a internet e tente de novo.';
export const CONTA_EXCLUIDA = 'Conta excluída. Seus dados pessoais são apagados como descrito acima.';

type ErroDeApi = { response?: { status?: number } };

/** Só o 410 diz que o link não serve mais; sem rede ou com o servidor fora, ele pode estar valendo. */
export function linkNaoValeMais(error: unknown): boolean {
  return (error as ErroDeApi | null)?.response?.status === 410;
}

/** A mensagem de cada recusa ao confirmar a exclusão pelo link. */
export function mensagemDaExclusaoPorLink(error: unknown): string {
  const status = (error as ErroDeApi | null)?.response?.status;
  if (linkNaoValeMais(error)) return LINK_INVALIDO;
  if (status === 401) return 'Senha incorreta. Tente de novo.';
  return mensagemDoErro(error, 'Não foi possível excluir a conta. Tente de novo.');
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
