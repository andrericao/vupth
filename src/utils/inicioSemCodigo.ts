import { Alert } from 'react-native';

import { codigoDeInicioService } from '@services/codigoDeInicioService';
import { useAuthStore } from '@stores/authStore';

// codigo-de-inicio (DEC-303): o profissional iniciou sem o codigo (sem celular ou
// bateria do cliente). O cliente confirma (valem cupom, bonificacao e premio) ou
// contesta. Chega pelo WebSocket e pelo push START_WITHOUT_CODE.

const MENSAGEM = 'O atendimento começou sem o seu código. Foi você? Confirme para valerem cupom e prêmio.';

/** Ids ja perguntados nesta sessao: o WS e o push do mesmo aviso abrem uma pergunta so. */
const perguntados = new Set<string>();

export function esquecerPerguntados() {
  perguntados.clear();
}

async function responder(attendanceId: string, confirmado: boolean) {
  const token = useAuthStore.getState().accessToken;
  if (!token) return;
  try {
    await codigoDeInicioService.responderInicio(attendanceId, confirmado, token);
    if (!confirmado) Alert.alert('Contestação enviada', 'Avisamos o VUPTH de que não foi você.');
  } catch (erro) {
    const code = (erro as { response?: { data?: { code?: string } } })?.response?.data?.code;
    // Ja respondido (em outro aparelho, ou o toque repetido): nada a fazer.
    if (code === 'START_CONFIRMATION_NOT_PENDING') return;
    perguntados.delete(attendanceId);
    Alert.alert('Erro', 'Não foi possível enviar a sua resposta. Tente de novo pelo aviso.');
  }
}

/** Pergunta "Foi você?" uma vez por atendimento. */
export function perguntarInicioSemCodigo(attendanceId: string | null | undefined) {
  if (!attendanceId || perguntados.has(attendanceId)) return;
  perguntados.add(attendanceId);
  Alert.alert(
    'Foi você?',
    MENSAGEM,
    [
      { text: 'Não fui eu', style: 'destructive', onPress: () => void responder(attendanceId, false) },
      { text: 'Fui eu', onPress: () => void responder(attendanceId, true) },
    ],
    { cancelable: false },
  );
}
