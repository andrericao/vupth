import { handleQueueNotification } from '../../domain/queue/notifications';
import { esquecerTrocaFeita } from '../../domain/queue/trocaFeita';
import { QueueNotification } from '../../domain/queue/types';

function notif(type: QueueNotification['type'], attendanceId = 'att-1'): QueueNotification {
  return { type, attendanceId, establishmentId: 'est-1', message: 'msg', timestamp: 't' };
}

describe('handleQueueNotification', () => {
  const fx = () => ({
    updateQueue: jest.fn(),
    leaveQueue: jest.fn(),
    alert: jest.fn(),
    activeAttendanceId: 'att-1' as string | null,
  });

  it('ATTENDANCE_STARTED → status IN_PROGRESS + alerta "é a sua vez"', () => {
    const f = fx();
    handleQueueNotification(notif('ATTENDANCE_STARTED'), f);
    expect(f.updateQueue).toHaveBeenCalledWith({ status: 'IN_PROGRESS' });
    expect(f.alert).toHaveBeenCalledWith('É a sua vez', 'msg');
  });

  it('ATTENDANCE_FINISHED → status FINISHED + alerta', () => {
    const f = fx();
    handleQueueNotification(notif('ATTENDANCE_FINISHED'), f);
    expect(f.updateQueue).toHaveBeenCalledWith({ status: 'FINISHED' });
    expect(f.alert).toHaveBeenCalledWith('Atendimento concluído', 'msg');
  });

  // aviso-de-outro-atendimento: com servico em duas lojas, o inicio ou o fim em uma mudava a fila da outra.
  it.each([
    ['ATTENDANCE_STARTED', 'É a sua vez'],
    ['ATTENDANCE_FINISHED', 'Atendimento concluído'],
  ] as const)('%s de OUTRO attendance → alerta sem mexer na fila', (tipo, titulo) => {
    const f = fx();
    handleQueueNotification(notif(tipo, 'att-OUTRO'), f);
    expect(f.updateQueue).not.toHaveBeenCalled();
    expect(f.alert).toHaveBeenCalledWith(titulo, 'msg');
  });

  it('sem o id da fila (acabou de entrar) ou do aviso, vale como antes', () => {
    const semFila = { ...fx(), activeAttendanceId: null };
    handleQueueNotification(notif('ATTENDANCE_STARTED'), semFila);
    expect(semFila.updateQueue).toHaveBeenCalledWith({ status: 'IN_PROGRESS' });
    const semId = fx();
    handleQueueNotification(notif('ATTENDANCE_FINISHED', ''), semId);
    expect(semId.updateQueue).toHaveBeenCalledWith({ status: 'FINISHED' });
  });

  it('ATTENDANCE_PROMOTED → só alerta (intenção virou fila; sem fila ativa local)', () => {
    const f = fx();
    handleQueueNotification(notif('ATTENDANCE_PROMOTED'), f);
    expect(f.alert).toHaveBeenCalledWith('Você entrou na fila', 'msg');
    expect(f.updateQueue).not.toHaveBeenCalled();
    expect(f.leaveQueue).not.toHaveBeenCalled();
  });

  it('ATTENDANCE_CANCELLED do attendance ativo → leaveQueue + alerta', () => {
    const f = fx();
    handleQueueNotification(notif('ATTENDANCE_CANCELLED', 'att-1'), f);
    expect(f.leaveQueue).toHaveBeenCalledTimes(1);
    expect(f.alert).toHaveBeenCalledWith('Atendimento cancelado', 'msg');
  });

  it('ATTENDANCE_CANCELLED de OUTRO attendance → alerta sem limpar a fila', () => {
    const f = fx();
    handleQueueNotification(notif('ATTENDANCE_CANCELLED', 'att-OUTRO'), f);
    expect(f.leaveQueue).not.toHaveBeenCalled();
    expect(f.alert).toHaveBeenCalled();
  });

  it('ATTENDANCE_CANCELLED sem fila ativa → não chama leaveQueue', () => {
    const f = { ...fx(), activeAttendanceId: null };
    handleQueueNotification(notif('ATTENDANCE_CANCELLED'), f);
    expect(f.leaveQueue).not.toHaveBeenCalled();
  });

  it.each([
    ['CUT_ACCEPTED', 'Pedido aceito'],
    ['CUT_REFUSED', 'Pedido recusado'],
    ['CUT_EXPIRED', 'Pedido expirou'],
  ] as const)('%s → só alerta, sem mexer na fila', (type, title) => {
    const f = fx();
    handleQueueNotification(notif(type), f);
    expect(f.alert).toHaveBeenCalledWith(title, 'msg');
    expect(f.updateQueue).not.toHaveBeenCalled();
    expect(f.leaveQueue).not.toHaveBeenCalled();
  });

  // troca-um-modal-so (André, 08/11): um aviso só, com o texto do app (o do Backend vinha sem acento).
  it('SWAP_OFFER_ACCEPTED → "Troca feita" com o texto do app, uma vez só', () => {
    esquecerTrocaFeita();
    const f = fx();
    handleQueueNotification(notif('SWAP_OFFER_ACCEPTED'), f);
    handleQueueNotification(notif('SWAP_OFFER_ACCEPTED'), f);
    expect(f.alert).toHaveBeenCalledTimes(1);
    expect(f.alert).toHaveBeenCalledWith('Troca feita', 'Sua posição na fila foi atualizada.');
    expect(f.updateQueue).not.toHaveBeenCalled();
  });

  // adiar-corte-so-popup / troca-de-vez-pedido-nao-aparece (Backend 29b3a89): a lista busca na hora, sem aviso.
  it('SWAP_OFFER_CREATED → pede a busca da lista de trocas, sem alerta', () => {
    const f = { ...fx(), novoPedidoDeTroca: jest.fn() };
    handleQueueNotification(notif('SWAP_OFFER_CREATED'), f);
    expect(f.novoPedidoDeTroca).toHaveBeenCalledTimes(1);
    expect(f.alert).not.toHaveBeenCalled();
    // sem o efeito injetado, nada quebra
    expect(() => handleQueueNotification(notif('SWAP_OFFER_CREATED'), fx())).not.toThrow();
  });

  // pedido-unico-de-troca (DEC-294, 7): a recusa do meu pedido chama o efeito com o id; sem id, nada.
  it('SWAP_OFFER_REFUSED → avisa a recusa pelo id do pedido', () => {
    const f = { ...fx(), pedidoDeTrocaRecusado: jest.fn() };
    handleQueueNotification({ ...notif('SWAP_OFFER_REFUSED'), swapId: 'of1' }, f);
    handleQueueNotification(notif('SWAP_OFFER_REFUSED'), f);
    expect(f.pedidoDeTrocaRecusado).toHaveBeenCalledTimes(1);
    expect(f.pedidoDeTrocaRecusado).toHaveBeenCalledWith('of1');
    expect(f.alert).not.toHaveBeenCalled();
  });

  // vagas-e-monitoramento (CLI-1, DEC-191): o WS da vaga abre o convite ou marca "preenchida", sem alerta.
  it('VACANCY_OPEN e VACANCY_FILLED chamam os efeitos da vaga', () => {
    const f = { ...fx(), vagaAberta: jest.fn(), vagaPreenchida: jest.fn() };
    handleQueueNotification(notif('VACANCY_OPEN'), f);
    handleQueueNotification(notif('VACANCY_FILLED'), f);
    expect(f.vagaAberta).toHaveBeenCalledTimes(1);
    expect(f.vagaPreenchida).toHaveBeenCalledTimes(1);
    expect(f.alert).not.toHaveBeenCalled();
    expect(() => handleQueueNotification(notif('VACANCY_OPEN'), fx())).not.toThrow();
    expect(() => handleQueueNotification(notif('VACANCY_FILLED'), fx())).not.toThrow();
  });

  // codigo-de-inicio (DEC-303): o inicio sem codigo pergunta "Foi você?", sem alerta com OK.
  it('START_WITHOUT_CODE → pergunta pelo atendimento; sem o efeito, não quebra', () => {
    const f = { ...fx(), inicioSemCodigo: jest.fn() };
    handleQueueNotification(notif('START_WITHOUT_CODE'), f);
    expect(f.inicioSemCodigo).toHaveBeenCalledWith(notif('START_WITHOUT_CODE').attendanceId);
    expect(f.alert).not.toHaveBeenCalled();
    expect(() => handleQueueNotification(notif('START_WITHOUT_CODE'), fx())).not.toThrow();
  });

  // aceite-agendado: a resposta tira o pedido do aparelho (o de outro dia ficava para sempre).
  it('CUT_* com o id do pedido tira o pedido do aparelho e avisa; sem o id, só avisa', () => {
    for (const type of ['CUT_ACCEPTED', 'CUT_REFUSED', 'CUT_EXPIRED'] as const) {
      const f = { ...fx(), pedidoDeCorteRespondido: jest.fn() };
      handleQueueNotification({ ...notif(type), cutRequestId: 'c1' }, f);
      expect(f.pedidoDeCorteRespondido).toHaveBeenCalledWith('c1', type === 'CUT_ACCEPTED' ? 'aceita' : 'nao_aceita');
      expect(f.alert).toHaveBeenCalledTimes(1);
      const g = { ...fx(), pedidoDeCorteRespondido: jest.fn() };
      handleQueueNotification(notif(type), g);
      expect(g.pedidoDeCorteRespondido).not.toHaveBeenCalled();
    }
  });

  // aviso-de-horario-ocupado (DEC-515): SLOT_TAKEN tem aviso próprio; sem o motivo, segue "Pedido expirou".
  it('CUT_EXPIRED com SLOT_TAKEN → o aviso do horário ocupado, no lugar de "Pedido expirou"', () => {
    const f = { ...fx(), horarioDoPedidoOcupado: jest.fn() };
    handleQueueNotification({ ...notif('CUT_EXPIRED'), cutRequestId: 'c1', reason: 'SLOT_TAKEN' }, f);
    expect(f.horarioDoPedidoOcupado).toHaveBeenCalledWith(
      { cutRequestId: 'c1', establishmentId: 'est-1', professionalId: null },
      'msg',
    );
    expect(f.alert).not.toHaveBeenCalled();

    handleQueueNotification({ ...notif('CUT_EXPIRED'), cutRequestId: 'c2' }, f);
    expect(f.horarioDoPedidoOcupado).toHaveBeenCalledTimes(1);
    expect(f.alert).toHaveBeenCalledWith('Pedido expirou', 'msg');
  });
});
