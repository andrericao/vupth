import { atendimentoAtivo, atendimentoSemAvaliar, estaAtivo, filaDoAtendimento, podeAvaliar } from '@domain/queue/reconciliar';
import { ClientAttendance } from '@services/attendanceService';

// O defeito que isto conserta (08/09, confirmado em 09/09): o cliente entrava
// na fila por ACEITE DE PEDIDO DE CORTE e o app dele nao mostrava nada. A fila
// local so nascia quando ele mesmo entrava pela tela — quando o atendimento
// nascia do outro lado, o servidor sabia e o aparelho nunca ficava sabendo.
//
// E nao era so a tela sumir: sem `activeQueue` some o countdown, o aviso da vez
// e o botao de SAIR. O cliente ficava numa fila real, visivel pro profissional,
// sem nenhuma forma de sair dela.

function att(over: Partial<ClientAttendance> = {}): ClientAttendance {
  return {
    id: 'a1',
    clientId: 'c1',
    clientName: 'Cliente',
    professionalId: 'p1',
    professionalName: 'Ana',
    establishmentId: 'e1',
    services: [],
    status: 'SCHEDULED',
    totalValue: 0,
    scheduledTime: '2026-09-12T10:00:00Z',
    startTime: null,
    endTime: null,
    durationInMinutes: null,
    ...over,
  };
}

describe('quais atendimentos põem o cliente na fila', () => {
  it('esperando, em atendimento e pausado contam', () => {
    expect(estaAtivo('SCHEDULED')).toBe(true);
    expect(estaAtivo('IN_PROGRESS')).toBe(true);
    // Pausado conta: o cliente esta na cadeira, o corte so parou.
    expect(estaAtivo('PAUSED')).toBe(true);
  });

  it('atrasado (LATE) conta — o profissional ainda espera o corte começar', () => {
    // Teste do Andre de 25/09: fora desta lista, quem tinha a fila refeita pelo
    // servidor perdia a fila no app e, com ela, o aviso de atraso (q292).
    expect(estaAtivo('LATE')).toBe(true);
  });

  it('reconstrói a fila de quem está atrasado', () => {
    const hist = [att({ status: 'FINISHED' }), att({ id: 'atrasado', status: 'LATE' })];
    const ativo = atendimentoAtivo(hist);
    expect(ativo?.id).toBe('atrasado');
    // E a fila montada carrega o LATE — é o que o aviso de atraso lê.
    expect(filaDoAtendimento(ativo!).status).toBe('LATE');
  });

  it('encerrado e cancelado NAO contam', () => {
    expect(estaAtivo('FINISHED')).toBe(false);
    expect(estaAtivo('CANCELLED')).toBe(false);
  });

  it('histórico só com encerrados não reconstrói fila nenhuma', () => {
    // Este era o estado de quem tinha atendimentos antigos: a tela mostrava os
    // realizados e nada mais. Reconstruir fila a partir deles seria pior.
    const hist = [att({ status: 'FINISHED' }), att({ id: 'a2', status: 'CANCELLED' })];
    expect(atendimentoAtivo(hist)).toBeNull();
  });

  it('acha o ativo no meio dos encerrados', () => {
    const hist = [att({ status: 'FINISHED' }), att({ id: 'vivo', status: 'SCHEDULED' })];
    expect(atendimentoAtivo(hist)?.id).toBe('vivo');
  });

  it('com mais de um ativo, fica com o MAIS RECENTE', () => {
    // Nao deveria acontecer, mas o app nao pode quebrar por isso — e o mais
    // antigo provavelmente e residuo.
    const hist = [
      att({ id: 'velho', scheduledTime: '2026-09-12T08:00:00Z' }),
      att({ id: 'novo', scheduledTime: '2026-09-12T11:00:00Z' }),
    ];
    expect(atendimentoAtivo(hist)?.id).toBe('novo');
  });

  it('histórico vazio não quebra', () => {
    expect(atendimentoAtivo([])).toBeNull();
  });
});

describe('o estado montado a partir do servidor', () => {
  it('traz o attendanceId — sem ele não há como SAIR da fila', () => {
    // Era o pior sintoma: o cliente via (ou nao via) a fila e nao tinha botao.
    expect(filaDoAtendimento(att()).attendanceId).toBe('a1');
  });

  it('leva o valor do serviço (valor-no-em-atendimento)', () => {
    expect(filaDoAtendimento({ ...att(), totalValue: 45 }).totalValue).toBe(45);
    // deixar-agindo: quem reabre o app no meio da química vê a frase já na primeira tela.
    expect(filaDoAtendimento({ ...att(), processingEndsAt: '2026-12-25T18:00:00Z' }).processingEndsAt).toBe(Date.parse('2026-12-25T18:00:00Z'));
    expect(filaDoAtendimento(att())).not.toHaveProperty('processingEndsAt');
  });

  it('NÃO inventa estimativa nem posição — o poll busca as reais', () => {
    const fila = filaDoAtendimento(att());
    // ZERO também é um chute: na tela vira "Agora", e com o profissional em
    // almoço foi exatamente o que o cliente leu (Andre, 17/09). Sem previsão é
    // `null`, e a tela diz "Calculando...".
    expect(fila.estimatedMinutes).toBeNull();
    expect(fila.position).toBeUndefined();
    expect(fila.initialPosition).toBeUndefined();
  });

  it('em atendimento, guarda o início real para o cronômetro', () => {
    const fila = filaDoAtendimento(
      att({ status: 'IN_PROGRESS', startTime: '2026-09-12T10:30:00Z' }),
    );
    expect(fila.startedAt).toBe(Date.parse('2026-09-12T10:30:00Z'));
  });

  it('esperando, não tem início — o cronômetro não deve correr', () => {
    expect(filaDoAtendimento(att({ status: 'SCHEDULED' })).startedAt).toBeUndefined();
  });

  it('soma a duração dos serviços quando vem', () => {
    const fila = filaDoAtendimento(
      att({ services: [{ estimatedMinutes: 30 }, { estimatedMinutes: 15 }] as never }),
    );
    expect(fila.serviceMinutes).toBe(45);
  });

  it('mostra a loja que o servidor manda ao reabrir o app (nome-da-loja-na-fila)', () => {
    // Print da bateria de 17/12: a fila reconstruída dizia " · 30 min", sem a loja.
    expect(filaDoAtendimento(att({ establishmentName: 'Barbearia Y' })).establishmentName).toBe('Barbearia Y');
    // O nome de quem chama ganha; vazio não apaga o do servidor.
    expect(filaDoAtendimento(att({ establishmentName: 'Barbearia Y' }), 'Barbearia X').establishmentName).toBe('Barbearia X');
    expect(filaDoAtendimento(att({ establishmentName: 'Barbearia Y' }), '').establishmentName).toBe('Barbearia Y');
  });

  it('sem o nome da loja, monta assim mesmo — a tela sabe se virar', () => {
    // Falhar aqui deixaria o cliente sem fila por causa de um rotulo.
    expect(filaDoAtendimento(att({ establishmentName: null })).establishmentName).toBe('');
    expect(filaDoAtendimento(att(), 'Barbearia X').establishmentName).toBe('Barbearia X');
  });

  it('scheduledTime inválido não gera data quebrada', () => {
    const fila = filaDoAtendimento(att({ scheduledTime: 'nao-e-data' }));
    expect(Number.isNaN(fila.enteredAt)).toBe(false);
  });
});

// O convite para avaliar sai do caminho e vai para a aba Atendimentos: quem
// fugiu do popup uma vez não é jogado nele de novo (Andre, 19/09).
describe('atendimentoSemAvaliar', () => {
  const att = (id: string, status: string, quando: string) => ({
    id,
    professionalId: 'p1',
    professionalName: 'Carlos',
    establishmentId: 'e1',
    status,
    scheduledTime: quando,
    services: [],
    totalValue: 30,
  });

  it('acha o encerrado mais recente que ainda não foi avaliado', () => {
    const hist = [
      att('a1', 'FINISHED', '2026-09-17T10:00:00Z'),
      att('a2', 'FINISHED', '2026-09-19T10:00:00Z'),
      att('a3', 'SCHEDULED', '2026-09-20T10:00:00Z'),
    ] as never[];
    expect(atendimentoSemAvaliar(hist, [])?.id).toBe('a2');
  });

  it('o que já foi avaliado sai da frente', () => {
    const hist = [att('a1', 'FINISHED', '2026-09-17T10:00:00Z'), att('a2', 'FINISHED', '2026-09-19T10:00:00Z')] as never[];
    expect(atendimentoSemAvaliar(hist, ['a2'])?.id).toBe('a1');
    expect(atendimentoSemAvaliar(hist, ['a1', 'a2'])).toBeNull();
  });

  it('o rated do servidor (Backend 3925ec3) tira o avaliado da frente, mesmo sem a lista local', () => {
    const hist = [
      { ...att('a1', 'FINISHED', '2026-09-17T10:00:00Z'), rated: false },
      { ...att('a2', 'FINISHED', '2026-09-19T10:00:00Z'), rated: true },
    ] as never[];
    expect(atendimentoSemAvaliar(hist, [])?.id).toBe('a1');
  });

  it('fila em andamento não é convite para avaliar', () => {
    expect(atendimentoSemAvaliar([att('a3', 'SCHEDULED', '2026-09-20T10:00:00Z')] as never[], [])).toBeNull();
  });
});

describe('podeAvaliar', () => {
  const a = (status: string, rated?: boolean) => ({ id: 'a1', status, ...(rated === undefined ? {} : { rated }) }) as never;

  it('só FINISHED sem nota', () => {
    expect(podeAvaliar(a('FINISHED', false), [])).toBe(true);
    expect(podeAvaliar(a('FINISHED', true), [])).toBe(false);
    expect(podeAvaliar(a('CANCELLED', false), [])).toBe(false);
  });

  it('sem o campo (backend anterior) vale a lista local; a nota recém-enviada também', () => {
    expect(podeAvaliar(a('FINISHED'), [])).toBe(true);
    expect(podeAvaliar(a('FINISHED'), ['a1'])).toBe(false);
    expect(podeAvaliar(a('FINISHED', false), ['a1'])).toBe(false);
  });
});
