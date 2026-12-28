import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { attendanceService } from '@services/attendanceService';
import { intentionsService } from '@services/intentionsService';
import { desfechoDoPedido, avisoDoPedidoAgendado, avisoDoPedidoNaoAceito, precisaDoVigia, respostaVemPelaFila } from '@domain/queue/pedidoDeCorte';
import { filaDoAtendimento } from '@domain/queue/reconciliar';
import { filaEncerrada } from '@domain/queue/types';
import { useAuthStore } from '@stores/authStore';
import { useQueueStore } from '@stores/queueStore';
import { usePedidoDeCorteStore } from '@stores/pedidoDeCorteStore';
import { abrirLoja } from '@routes/navigationRef';
import { pedidoRespondido } from '@utils/pedidoRespondido';

/**
 * Vigia os pedidos de corte que esperam resposta e AVISA o desfecho — aceito
 * (e ja poe o cliente na fila) ou sem aceite no prazo. Ver `pedidoDeCorte.ts`
 * para o porque: nenhum dos dois canais de aviso chegava a quem so pediu corte.
 *
 * So roda com pedido de hoje guardado: sem ele, nenhum request (o de outro dia, quem avisa e o servidor). Vive no App (dentro
 * do QueryClientProvider), porque a resposta chega com a pessoa em qualquer tela.
 */
export function usePedidoDeCorte() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const pedidos = usePedidoDeCorteStore((s) => s.pedidos);
  const resolvendo = useRef(false);
  const [abertura] = useState(Date.now);

  const { data: historico } = useQuery({
    queryKey: ['pedido-de-corte-historico'],
    queryFn: () => attendanceService.listClientHistory(accessToken!).then((r) => r.data),
    enabled: !!accessToken && pedidos.some((p) => precisaDoVigia(p, abertura)),
    // 15 s: o pedido vale 5 min, e o cliente esta decidindo se sai de casa.
    refetchInterval: 15000,
    staleTime: 0,
  });

  // solicitar-nos-dois-modos (DEC-484): em quem só usa agenda, o pedido com hora para hoje, aceito, vira agendamento. A
  // mesma leitura de "Meus agendamentos" (mesma chave): a aba já mostra o horário novo.
  const { data: agenda } = useQuery({
    queryKey: ['client-intentions'],
    queryFn: () => intentionsService.getClientAgenda(accessToken!).then((r) => r.data),
    enabled: !!accessToken && pedidos.some((p) => p.desejadoEm != null && respostaVemPelaFila(p)),
    refetchInterval: 15000,
    staleTime: 0,
  });

  const resolver = useCallback(async () => {
    if (!historico || resolvendo.current) return;
    resolvendo.current = true;
    try {
      for (const pedido of pedidos) {
        const desfecho = desfechoDoPedido(pedido, historico, Date.now(), agenda?.intentions);
        if (desfecho.tipo === 'aguardando') continue;
        if (desfecho.tipo === 'encerrado') {
          await usePedidoDeCorteStore.getState().remover(pedido.id);
          continue;
        }

        await pedidoRespondido(pedido.id, desfecho.tipo === 'sem_resposta' ? 'nao_aceita' : 'aceita');

        if (desfecho.tipo === 'agendado') {
          const aviso = avisoDoPedidoAgendado(pedido, desfecho.quando, Date.now());
          Alert.alert(aviso.titulo, aviso.mensagem);
        } else if (desfecho.tipo === 'aceito') {
          // Ja ha fila VIVA no aparelho (entrou por outro caminho): so avisa. A encerrada nao conta
          // (aceito-com-fila-encerrada, varredura 14): o aviso dizia "Você já está na fila" e o Inicio ficava sem ela.
          const local = useQueueStore.getState().activeQueue;
          if (!local || filaEncerrada(local.status)) {
            const fila = filaDoAtendimento(desfecho.atendimento, pedido.establishmentName);
            await useQueueStore.getState().joinQueue({
              ...fila,
              professionalName: fila.professionalName || pedido.professionalName,
            });
          }
          Alert.alert(
            'Pedido aceito',
            `${pedido.professionalName || 'O profissional'} aceitou o seu pedido. Você já está na fila — acompanhe o seu tempo no Início.`,
          );
        } else {
          // O historico nao separa recusa de silencio, e o aviso diz o que vale
          // para os dois: o profissional nao respondeu a tempo. Os dois botoes sao
          // os dois caminhos que o texto antigo apontava. Sem `cancelable`, o
          // voltar do Android responderia como o primeiro botao e levaria a pessoa
          // para outra tela sem ela ter escolhido.
          const aviso = avisoDoPedidoNaoAceito(pedido);
          Alert.alert(
            aviso.titulo,
            aviso.mensagem,
            [
              { text: aviso.escolherOutro, onPress: () => abrirLoja(pedido.establishmentId) },
              { text: aviso.agendar, onPress: () => abrirLoja(pedido.establishmentId, pedido.professionalId) },
            ],
            { cancelable: false },
          );
        }
      }
    } finally {
      resolvendo.current = false;
    }
  }, [historico, agenda, pedidos]);

  useEffect(() => {
    resolver();
  }, [resolver]);
}
