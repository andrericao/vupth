import {
  desfechoDoPedido,
  pedidoDaResposta,
  avisoDoPedidoAgendado,
  precisaDoVigia,
  avisoDoPedidoEnviado,
  avisoDoPedidoNaoAceito,
  HORARIO_ESTIMADO,
  horarioDoPedido,
  textoDoAguardando,
  mensagemDoCancelamentoDoPedido,
  pedidoJaEncerrado,
  FOLGA_DO_PRAZO_MS,
  PedidoDeCorte,
} from '@domain/queue/pedidoDeCorte';
import { ClientAttendance } from '@services/attendanceService';

// Teste do Andre de 25/09: "o cliente não sabe se a solicitação de corte foi
// aceita ou não, nem por notificação e nem por aviso no app — o atendimento
// nem aparece na fila".

const CRIADO = Date.parse('2026-09-25T20:00:00Z');
const pedido: PedidoDeCorte = {
  id: 'cr1',
  professionalId: 'p1',
  professionalName: 'Carlos',
  establishmentId: 'e1',
  establishmentName: 'Barbearia',
  criadoEm: CRIADO,
  expiraEm: CRIADO + 5 * 60_000,
};

const att = (over: Partial<ClientAttendance>) =>
  ({ id: 'a1', professionalId: 'p1', status: 'SCHEDULED', scheduledTime: '2026-09-25T20:02:00Z', ...over }) as ClientAttendance;

// solicitar-nos-dois-modos (DEC-484): em quem só usa agenda, o aceite vira agendamento, até para hoje.
describe('o pedido com dia e hora que vira agendamento', () => {
  const QUANDO = CRIADO + 2 * 3600_000;
  const comHora: PedidoDeCorte = { ...pedido, desejadoEm: QUANDO, expiraEm: QUANDO };
  const marcado = (over = {}) => ({ professionalId: 'p1', desiredTime: new Date(QUANDO).toISOString(), ...over });
  const vencido = QUANDO + FOLGA_DO_PRAZO_MS + 1;

  it('o agendamento do mesmo profissional e horário = aceito, mesmo depois do prazo', () => {
    expect(desfechoDoPedido(comHora, [], CRIADO, [marcado()])).toEqual({ tipo: 'agendado', quando: QUANDO });
    expect(desfechoDoPedido(comHora, [], vencido, [marcado()]).tipo).toBe('agendado');
  });

  it('o mesmo instante escrito com outro fuso também vale', () => {
    expect(desfechoDoPedido(comHora, [], CRIADO, [marcado({ desiredTime: '2026-09-25T19:00:00-03:00' })]).tipo).toBe('agendado');
  });

  it('agendamento de outro profissional ou de outro horário não responde este pedido', () => {
    const outros = [marcado({ professionalId: 'p2' }), marcado({ desiredTime: new Date(QUANDO + 1800_000).toISOString() })];
    expect(desfechoDoPedido(comHora, [], CRIADO, outros).tipo).toBe('aguardando');
    expect(desfechoDoPedido(comHora, [], vencido, outros).tipo).toBe('sem_resposta');
  });

  it('sem saber dos agendamentos (leitura falhou), não diz que ninguém respondeu', () => {
    expect(desfechoDoPedido(comHora, [], vencido, undefined).tipo).toBe('aguardando');
    expect(desfechoDoPedido(comHora, [], vencido, []).tipo).toBe('sem_resposta');
  });

  it('já promovido para a fila = aceito', () => {
    expect(desfechoDoPedido(comHora, [att({})], vencido, []).tipo).toBe('aceito');
  });

  it('guarda o horário que o servidor devolveu; "assim que abrir" fica sem', () => {
    const ctx = { professionalId: 'p1', professionalName: 'Carlos', establishmentId: 'e1', establishmentName: 'B' };
    const iso = new Date(QUANDO).toISOString();
    expect(pedidoDaResposta({ id: 'x', desired_time: iso, expires_at: iso }, ctx, CRIADO)).toMatchObject({ desejadoEm: QUANDO, expiraEm: QUANDO });
    expect(pedidoDaResposta({ id: 'x', desired_time: null }, ctx, CRIADO)).not.toHaveProperty('desejadoEm');
  });

  it('o aviso diz quem aceitou, para quando ficou e onde ver', () => {
    const amanha = new Date(2026, 8, 26, 9, 30).getTime();
    const hoje = new Date(2026, 8, 25, 10, 0).getTime();
    expect(avisoDoPedidoAgendado(pedido, amanha, hoje)).toEqual({
      titulo: 'Pedido aceito',
      mensagem: 'Carlos aceitou. Seu horário ficou para amanhã às 09:30. Ele aparece em Atendimentos.',
    });
    expect(avisoDoPedidoAgendado({ professionalName: '' }, amanha, hoje).mensagem).toMatch(/^O profissional aceitou\./);
  });
});

describe('o desfecho do pedido de corte', () => {
  it('atendimento vivo com o profissional do pedido = aceito', () => {
    const d = desfechoDoPedido(pedido, [att({})], CRIADO + 60_000);
    expect(d.tipo).toBe('aceito');
  });

  it('atendimento ENCERRADO com o mesmo profissional não conta como aceite', () => {
    const hist = [att({ status: 'FINISHED' }), att({ id: 'a2', status: 'CANCELLED' })];
    expect(desfechoDoPedido(pedido, hist, CRIADO + 60_000).tipo).toBe('aguardando');
  });

  it('atendimento vivo com OUTRO profissional não conta', () => {
    expect(desfechoDoPedido(pedido, [att({ professionalId: 'p2' })], CRIADO + 60_000).tipo).toBe('aguardando');
  });

  it('passado o prazo e a folga sem atendimento: sem resposta', () => {
    expect(desfechoDoPedido(pedido, [], pedido.expiraEm! + FOLGA_DO_PRAZO_MS - 1).tipo).toBe('aguardando');
    expect(desfechoDoPedido(pedido, [], pedido.expiraEm! + FOLGA_DO_PRAZO_MS + 1).tipo).toBe('sem_resposta');
  });

  it('o aceite ganha do prazo: chegou tarde, ainda é aceito', () => {
    expect(desfechoDoPedido(pedido, [att({})], pedido.expiraEm! + 10 * 60_000).tipo).toBe('aceito');
  });

  it('pedido de outro dia: estar hoje na fila do mesmo profissional não é o aceite', () => {
    // O servidor manda o proprio horario pedido como prazo (Xiaomi, 26/12, 49.22): o prazo nao diz de que dia e.
    const amanha = CRIADO + 24 * 3_600_000;
    for (const deOutroDia of [{ ...pedido, expiraEm: null }, { ...pedido, expiraEm: amanha, paraOutroDia: true }])
      for (const status of ['SCHEDULED', 'LATE', 'IN_PROGRESS', 'PAUSED'] as const)
        expect(desfechoDoPedido(deOutroDia, [att({ status })], CRIADO + 60_000).tipo).toBe('aguardando');
  });

  it('pedido de outro dia vencido: encerra, sem dizer que foi aceito nem que ficou sem resposta', () => {
    const deOutroDia = { ...pedido, expiraEm: CRIADO + 24 * 3_600_000, paraOutroDia: true };
    const depois = deOutroDia.expiraEm + FOLGA_DO_PRAZO_MS + 1;
    expect(precisaDoVigia(deOutroDia, CRIADO)).toBe(false);
    expect(precisaDoVigia(deOutroDia, depois)).toBe(true);
    expect(desfechoDoPedido(deOutroDia, [att({})], depois).tipo).toBe('encerrado');
  });
});

describe('o pedido a partir da resposta do servidor', () => {
  const ctx = { professionalId: 'p1', professionalName: 'Carlos', establishmentId: 'e1', establishmentName: 'Barbearia' };

  it('usa o created_at e o expires_at do servidor', () => {
    const p = pedidoDaResposta(
      { id: 'cr1', created_at: '2026-09-25T20:00:00Z', expires_at: '2026-09-25T20:05:00Z' },
      ctx,
      0,
    );
    expect(p.criadoEm).toBe(CRIADO);
    expect(p.expiraEm).toBe(CRIADO + 5 * 60_000);
  });

  it('sem expires_at (backend anterior), vale o contrato antigo: 5 minutos a partir de agora', () => {
    const p = pedidoDaResposta({ id: 'cr1', created_at: null }, ctx, CRIADO);
    expect(p.expiraEm).toBe(CRIADO + 5 * 60_000);
  });

  it('o horário pedido diz se é de outro dia, mesmo com prazo; o de hoje e o "assim que abrir" não são', () => {
    const resposta = (desired_time: string | null) =>
      pedidoDaResposta({ id: 'cr1', created_at: '2026-09-25T15:00:00Z', expires_at: desired_time ?? '2026-09-25T15:05:00Z', desired_time }, ctx, 0);
    expect(resposta('2026-09-26T15:00:00Z').paraOutroDia).toBe(true);
    expect(resposta('2026-09-25T17:00:00Z').paraOutroDia).toBeUndefined();
    expect(resposta(null).paraOutroDia).toBeUndefined();
  });

  it('expires_at nulo (DEC-27, pedido para outro dia): sem prazo, nunca vira "sem resposta"', () => {
    const p = pedidoDaResposta({ id: 'cr1', created_at: null, expires_at: null }, ctx, CRIADO);
    expect(p.expiraEm).toBeNull();
    expect(desfechoDoPedido(p, [], CRIADO + 3 * 24 * 3_600_000).tipo).toBe('aguardando');
  });
});

// GUIA_DE_TEXTO.md §4.6: o aviso do pedido enviado e o do pedido que venceu.
describe('avisoDoPedidoEnviado', () => {
  const hhmm = (ms: number) => {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  it('diz quem responde e ATÉ QUANDO (a hora, não "5 minutos")', () => {
    const expiraEm = new Date(2026, 9, 18, 14, 35).getTime();
    const aviso = avisoDoPedidoEnviado({ professionalName: 'Ana', expiraEm });
    expect(aviso).toEqual({ titulo: 'Pedido enviado', mensagem: `Ana responde até ${hhmm(expiraEm)}.` });
    expect(aviso.mensagem).toBe('Ana responde até 14:35.');
    expect(aviso.mensagem.length).toBeLessThanOrEqual(70);
  });

  it('sem o nome do profissional, diz "O profissional"', () => {
    const expiraEm = new Date(2026, 9, 18, 9, 5).getTime();
    expect(avisoDoPedidoEnviado({ professionalName: '', expiraEm }).mensagem).toBe('O profissional responde até 09:05.');
  });

  it('pedido para outro dia não tem prazo: o profissional decide quando abrir a agenda', () => {
    expect(avisoDoPedidoEnviado({ professionalName: 'Ana', expiraEm: null }).mensagem).toBe(
      'Ana responde quando abrir a agenda desse dia.',
    );
  });

  it('com o horário escolhido, repete o que a pessoa pediu', () => {
    const expiraEm = new Date(2026, 9, 18, 14, 35).getTime();
    expect(avisoDoPedidoEnviado({ professionalName: 'Ana', expiraEm }, 'amanhã às 09:30').mensagem).toBe(
      'Você pediu para amanhã às 09:30. Ana responde até 14:35.',
    );
  });
});

describe('avisoDoPedidoNaoAceito', () => {
  it('título que diz o fato, uma linha de corpo e os dois caminhos', () => {
    expect(avisoDoPedidoNaoAceito({ professionalName: 'Ana' })).toEqual({
      titulo: 'Pedido não aceito',
      mensagem: 'Ana não respondeu a tempo.',
      escolherOutro: 'Escolher outro',
      agendar: 'Agendar',
    });
    expect(avisoDoPedidoNaoAceito({ professionalName: '' }).mensagem).toBe('O profissional não respondeu a tempo.');
  });
});

// agenda-liberada-e-solicitacao (DEC-302, contrato BAK-1 de 10/12).
describe('pedido em dia sem agenda', () => {
  it('o aviso diz que o horário é estimado só quando há horário e o dia não está liberado', () => {
    const p = { professionalName: 'Ana', expiraEm: null };
    expect(avisoDoPedidoEnviado(p, 'amanhã às 09:40', true).mensagem).toBe(
      `Você pediu para amanhã às 09:40. Ana responde quando abrir a agenda desse dia. ${HORARIO_ESTIMADO}`,
    );
    expect(avisoDoPedidoEnviado(p, undefined, true).mensagem).toBe('Ana responde quando abrir a agenda desse dia.');
    expect(avisoDoPedidoEnviado(p, 'amanhã às 09:40').mensagem).not.toContain('estimado');
  });

  it('vale o horário da resposta (ajustado pelo servidor); sem ele, o escolhido', () => {
    const escolhido = new Date('2030-01-10T12:30:00Z');
    expect(horarioDoPedido({ desired_time: '2030-01-10T12:40:00Z' }, escolhido)?.toISOString()).toBe(
      '2030-01-10T12:40:00.000Z',
    );
    expect(horarioDoPedido({ desired_time: null }, escolhido)).toBe(escolhido);
    expect(horarioDoPedido({}, null)).toBeNull();
  });

  it('a linha do aguardando: quando, com "(estimado)" no dia sem agenda; sem horário, "assim que abrir"', () => {
    const agora = new Date(2030, 0, 9, 10, 0).getTime();
    const amanha = new Date(2030, 0, 10, 9, 40).toISOString();
    expect(textoDoAguardando({ desired_time: amanha, agenda_requested: true }, agora)).toBe(
      'Aguardando resposta · amanhã às 09:40 (estimado)',
    );
    expect(textoDoAguardando({ desired_time: amanha, agenda_requested: false }, agora)).toBe(
      'Aguardando resposta · amanhã às 09:40',
    );
    expect(textoDoAguardando({ desired_time: null }, agora)).toBe('Aguardando resposta · assim que abrir');
  });

  it('o erro do cancelamento', () => {
    const naoPendente = { response: { status: 409, data: { code: 'CUT_REQUEST_NOT_PENDING' } } };
    expect(mensagemDoCancelamentoDoPedido(naoPendente)).toBe('Este pedido já foi respondido ou venceu.');
    expect(mensagemDoCancelamentoDoPedido(new Error('rede'))).toBe('Não foi possível cancelar o pedido. Tente de novo.');
    expect(pedidoJaEncerrado(naoPendente)).toBe(true);
    expect(pedidoJaEncerrado({ response: { status: 404 } })).toBe(true);
    expect(pedidoJaEncerrado({ response: { status: 500 } })).toBe(false);
    expect(pedidoJaEncerrado(undefined)).toBe(false);
  });
});
