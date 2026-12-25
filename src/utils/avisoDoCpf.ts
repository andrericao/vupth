import { faltaCpfNoErro } from '@domain/perfil/cpf';
import { faltaCpf, useCpfStore } from '@stores/cpfStore';
import { alertaTipado } from '@utils/alertaTipado';

// cpf-do-cliente (DEC-522): o mesmo aviso antes de entrar (o app ja sabe que falta) e na recusa do servidor.
/** A caixa (cpf-termine-o-cadastro, DEC-536). */
export const TEXTO_DA_CAIXA_DO_CPF = 'Termine o cadastro para que possa realizar um atendimento.';
/** A tela do CPF, que explica para que ele serve. */
export const TEXTO_DA_TELA_DO_CPF =
  'Para entrar na fila ou agendar, informe o seu CPF. Ele é usado para gerar a cobrança por Pix do pagamento pelo app.';

function pedirCpf(): void {
  alertaTipado('Informe o seu CPF', TEXTO_DA_CAIXA_DO_CPF, [
    { text: 'Agora não', style: 'cancel' },
    { text: 'Informar CPF', onPress: () => useCpfStore.getState().abrir() },
  ], { tipo: 'atencao' });
}

/** Falta o CPF? Mostra o aviso e devolve true (quem chamou para ali). */
export function avisarSeFaltaCpf(): boolean {
  if (!faltaCpf(useCpfStore.getState())) return false;
  pedirCpf();
  return true;
}

/** Se o erro e o 409 CPF_REQUIRED, acende a bolinha, mostra o aviso e devolve true (o erro foi tratado). */
export function avisarCpfExigido(erro: unknown): boolean {
  if (!faltaCpfNoErro(erro)) return false;
  useCpfStore.getState().definir({ required: true, informed: false });
  pedirCpf();
  return true;
}
