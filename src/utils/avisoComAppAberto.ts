import { Alert } from "react-native";

import { avisaQuaseASuaVez, avisoDoPush, inicioSemCodigoDoPush, pagamentoDoPush } from "@domain/push";
import { jaMostrado, marcarMostrado } from "@domain/avisoJaMostrado";
import { oferecerVezAdiantada } from "@utils/vezAdiantada";
import { perguntarInicioSemCodigo } from "@utils/inicioSemCodigo";
import { usePendenciaStore } from "@stores/pendenciaStore";
import { useQueueStore } from "@stores/queueStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";
import { useVagaStore } from "@stores/vagaStore";
import { avisoDaVaga } from "@domain/vaga/vaga";
import { mostrarVaga } from "@utils/mostrarVaga";
import { limparAvisoDaVaga } from "@utils/limparAvisoDaVaga";
import { useQuedaBruscaStore } from "@stores/quedaBruscaStore";
import { quedaBruscaDoPush } from "@domain/queda/quedaBrusca";
import { cruzamentoDoAviso } from "@domain/attendance/cruzamento";
import { mostrarCruzamento } from "@utils/mostrarCruzamento";
import { avisarTrocaFeitaDoServidor } from "@domain/queue/trocaFeita";
import { avisarRecusaDoPedido, recusaDoPedido } from "@domain/queue/recusaDoPedido";
import { horarioOcupado } from "@domain/queue/horarioOcupado";
import { avisarHorarioOcupado } from "@utils/horarioOcupado";

/** O que o push e o aviso ao vivo trazem: o mesmo title, body e data (com o type). */
export type ConteudoDoAviso = { title?: string | null; body?: string | null; data?: unknown };

/**
 * Um aviso com o app ABERTO vira modal (Andre, 26/09). Vale para o push que chega com o app na frente e para o
 * aviso ao vivo do /user/queue/alerts (modal-antes-de-push, DEC-305): o mesmo tratamento do push.
 */
export function mostrarAvisoComAppAberto(conteudo: ConteudoDoAviso): void {
  const dados = (conteudo.data ?? {}) as { type?: string; attendanceId?: string };
  // modal-antes-de-push (DEC-305, BAK-17): sem recibo em 10 s, o mesmo aviso sai tambem por push. Ja mostrado
  // (o mesmo data), o segundo nao abre de novo.
  if (jaMostrado(conteudo.data)) return;
  marcarMostrado(conteudo.data);
  // A vez adiantou: a pergunta com "Topo", e nao um aviso com OK.
  if (dados.type === "EARLIER_TURN_OFFERED" && dados.attendanceId) {
    oferecerVezAdiantada(dados.attendanceId, conteudo.body ?? "");
    return;
  }
  // codigo-de-inicio (DEC-303): iniciou sem o codigo; a pergunta "Foi você?", no lugar do aviso com OK.
  const semCodigo = inicioSemCodigoDoPush(dados);
  if (semCodigo) {
    perguntarInicioSemCodigo(semCodigo);
    return;
  }
  // queda-brusca-aviso-popup-e-opcoes (DEC-128): o aviso "sua vez adiantou" abre o popup do horário, sem aviso com OK.
  const queda = quedaBruscaDoPush(dados);
  if (queda) {
    useQuedaBruscaStore.getState().abrir(queda);
    return;
  }
  // cliente-em-duas-lojas (DEC-599): os horarios passaram a cruzar; abre o aviso com as saidas, sem aviso com OK.
  const cruzamento = cruzamentoDoAviso(dados);
  if (cruzamento) {
    void mostrarCruzamento(cruzamento);
    return;
  }
  // quase-a-sua-vez-so-em-1h-e-30min: sozinho na fila e a poucos minutos da vez, o aviso nao abre.
  if (dados.type === "QUEUE_NEXT_IN_LINE" && !avisaQuaseASuaVez(useQueueStore.getState().activeQueue?.estimatedMinutes)) return;
  // troca-um-modal-so: a troca aceita vira um aviso so, com o texto do app (o WS e o aceite local tambem avisam).
  if (dados.type === "SWAP_OFFER_ACCEPTED") {
    avisarTrocaFeitaDoServidor(Alert.alert);
    return;
  }
  // adiar-corte-so-popup / troca-de-vez-pedido-nao-aparece (Backend 29b3a89): alguem pediu para trocar com voce.
  // Com o app aberto, a lista busca na hora e o convite de troca abre (um popup so, sem o aviso com OK).
  // pedido-unico-de-troca (DEC-294, 7): recusaram o meu pedido. Um aviso so, com o do WS.
  const recusado = recusaDoPedido(dados);
  if (recusado) {
    avisarRecusaDoPedido(Alert.alert, recusado);
    return;
  }
  // aviso-de-horario-ocupado (DEC-515): o pedido se encerrou; o aviso leva a escolher outro horario.
  const ocupado = horarioOcupado(dados);
  if (ocupado) {
    avisarHorarioOcupado(ocupado, conteudo.body);
    return;
  }
  if (dados.type === "SWAP_OFFER_CREATED") {
    useConviteDeTrocaStore.getState().pedirBusca();
    return;
  }
  // vagas-e-monitoramento (DEC-191): a vaga abre o convite (sem aviso com OK); quem perdeu ve "preenchida".
  const avisoDeVaga = avisoDaVaga(dados);
  if (avisoDeVaga) {
    if (avisoDeVaga.tipo === "aberta") void mostrarVaga(avisoDeVaga.vacancyId);
    else {
      useVagaStore.getState().preencher(avisoDeVaga.vacancyId);
      void limparAvisoDaVaga(avisoDeVaga.vacancyId);
    }
    return;
  }
  const aviso = avisoDoPush(conteudo);
  // pagamento-ja-paguei: o profissional recusou o "Já paguei"; o aviso leva ao pagamento.
  const pagamento = pagamentoDoPush(dados);
  // pagar-ao-finalizar-corte: o corte foi finalizado com pagamento pendente (PAYMENT_PENDING, categoria
  // PAGAR) e o app esta aberto: o modal de pagar abre sozinho, sem aviso com OK.
  if (pagamento && !pagamento.recusado) {
    usePendenciaStore.getState().pagar(pagamento.attendanceId);
    return;
  }
  if (aviso && pagamento?.recusado) {
    Alert.alert(aviso.titulo, aviso.mensagem, [
      { text: "Agora não", style: "cancel" },
      { text: "Pagar", onPress: () => usePendenciaStore.getState().pagar(pagamento.attendanceId, true) },
    ]);
    return;
  }
  if (aviso) Alert.alert(aviso.titulo, aviso.mensagem, [{ text: "OK" }]);
}
