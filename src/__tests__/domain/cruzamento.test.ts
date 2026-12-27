import {
  cruzamentoDoAviso, horariosDepoisDoPrimeiro, mensagemDoCruzamento, marcaDoSegundo, mensagemDoPar, parParaAvisar, parDoAviso, saidaDoSegundo,
} from '@domain/attendance/cruzamento';
import type { AtendimentoQueCruza, ParQueCruza } from '@services/cruzamentoService';

jest.mock('@services/api', () => ({ api: {} }));

// cliente-em-duas-lojas (DEC-599, mockup ①).
const as = (h: number, m: number) => new Date(2026, 11, 30, h, m);
const manicure = {
  establishmentName: 'Studio Bella',
  professionalName: 'Ana',
  services: [{ id: 's', customName: 'Manicure', estimatedMinutes: 80 }],
  expectedStart: as(14, 0).toISOString(),
  expectedEnd: as(15, 20).toISOString(),
} as unknown as AtendimentoQueCruza;

describe('mensagemDoCruzamento', () => {
  it('o novo começa antes de o outro terminar', () => {
    const conferencia = { overlaps: [manicure], expectedStart: as(15, 0).toISOString(), expectedEnd: as(15, 30).toISOString() };
    expect(mensagemDoCruzamento(conferencia, { servicos: 'Corte', horario: as(15, 0) })).toBe(
      'Manicure em Studio Bella, das 14:00 às 15:20. Corte às 15:00 começa antes de esse atendimento terminar. Se você marcar e chegar atrasado, pode pagar multa.',
    );
  });

  it('o novo começa antes e termina depois que o outro começa', () => {
    const conferencia = { overlaps: [manicure], expectedStart: as(13, 40).toISOString(), expectedEnd: as(14, 10).toISOString() };
    expect(mensagemDoCruzamento(conferencia, { servicos: 'Corte', horario: as(13, 40) })).toContain(
      'Corte às 13:40 só termina às 14:10, depois que esse atendimento começa.',
    );
  });

  it('sem os campos opcionais: o horário escolhido, o profissional e um nome neutro', () => {
    const texto = mensagemDoCruzamento({ overlaps: [{ ...manicure, services: [] }] }, { horario: as(15, 0) });
    expect(texto).toContain('Ana em Studio Bella');
    expect(texto).toContain('O novo atendimento às 15:00 começa antes');
  });

  it('ao entrar na fila (DEC-600), o texto fala em entrar', () => {
    const texto = mensagemDoCruzamento({ overlaps: [manicure] }, { servicos: 'Corte', horario: as(15, 0), fila: true });
    expect(texto).toMatch(/Se você entrar e chegar atrasado, pode pagar multa\.$/);
  });

  it('nada cruza, ou resposta sem a lista: sem aviso', () => {
    expect(mensagemDoCruzamento({ overlaps: [] }, { horario: as(15, 0) })).toBeNull();
    expect(mensagemDoCruzamento({} as never, { horario: as(15, 0) })).toBeNull();
    expect(mensagemDoCruzamento(null, { horario: as(15, 0) })).toBeNull();
  });
});

// O aviso ③: a previsão mudou durante o dia.
describe('horários que passaram a cruzar', () => {
  const corte = {
    attendanceId: 'b', establishmentName: 'Barbearia', professionalName: 'Ricardo', status: 'INTENTION',
    services: [{ id: 'c', customName: 'Corte', estimatedMinutes: 30 }],
    expectedStart: as(15, 0).toISOString(), expectedEnd: as(15, 30).toISOString(),
  } as unknown as AtendimentoQueCruza;
  const par: ParQueCruza = { first: { ...manicure, attendanceId: 'a' }, second: corte, kept: false, canRequestSwap: false };

  it('o texto diz quem termina, quem começa e quando há multa', () => {
    expect(mensagemDoPar(par)).toBe(
      'Manicure deve terminar às 15:20, e Corte é às 15:00. Se desistir de Corte agora, você não paga multa. Se mantiver os dois, paga multa ao chegar atrasado ou desistir depois.',
    );
  });

  it('o aviso traz os ids em lista (ao vivo) ou em texto (push)', () => {
    expect(cruzamentoDoAviso({ type: 'ATTENDANCES_OVERLAP', attendanceIds: ['a', 'b'] })).toEqual(['a', 'b']);
    expect(cruzamentoDoAviso({ type: 'ATTENDANCES_OVERLAP', attendanceIds: '["a-1","b-2"]' })).toEqual(['a-1', 'b-2']);
    expect(cruzamentoDoAviso({ type: 'ATTENDANCES_OVERLAP', attendanceIds: 'a-1,b-2' })).toEqual(['a-1', 'b-2']);
    expect(cruzamentoDoAviso({ type: 'ATTENDANCES_OVERLAP' })).toEqual([]);
    expect(cruzamentoDoAviso({ type: 'SUDDEN_DROP' })).toBeNull();
    expect(cruzamentoDoAviso(null)).toBeNull();
  });

  it('mostra o par do aviso; sem ele, o primeiro ainda não decidido', () => {
    const outro = { ...par, first: { ...par.first, attendanceId: 'x' } };
    expect(parDoAviso([outro, par], ['b', 'a'])).toBe(par);
    expect(parDoAviso([outro, par], [])).toBe(outro);
    expect(parDoAviso([{ ...par, kept: true }], ['a', 'b'])).toBeNull();
    expect(parDoAviso(undefined, [])).toBeNull();
  });

  it('agendamento muda de horário; na fila vai para o final; chamado, nenhum dos dois', () => {
    expect(['INTENTION', 'SCHEDULED', 'LATE'].map(saidaDoSegundo)).toEqual(['horario', 'final', null]);
  });

  it('só os horários livres depois de o primeiro terminar', () => {
    const loja = { configured: true, weekly: [], exceptions: [], upcoming: [{ date: '2026-12-30', closed: false, opens: '09:00', closes: '17:00' }] };
    const livre = { agoraMs: as(13, 0).getTime(), agenda: null, horarios: loja as never };
    const horas = horariosDepoisDoPrimeiro(par, livre).map((h) => h.getTime());
    expect(horas[0]).toBeGreaterThanOrEqual(as(15, 20).getTime());
    expect(horas).toContain(as(16, 30).getTime());
    expect(horariosDepoisDoPrimeiro(par, { ...livre, horarios: null })).toEqual([]);
  });

  it('na cadeira, o texto manda pedir a troca (mockup ⑦)', () => {
    expect(mensagemDoPar({ ...par, canRequestSwap: true })).toContain('Corte é às 15:00. Peça para trocar de lugar com alguém depois de você. Se desistir');
  });

  it('o segundo diz Mantido ou Troca pedida; o primeiro, o chamado e quem não escolheu, nada', () => {
    const pedido = { status: 'OPEN' as const, requesterAttendanceId: 'b' };
    const mantido = { ...par, kept: true };
    expect(marcaDoSegundo([mantido], [], 'b')).toEqual({ estado: 'Mantido', linha: 'atraso ou desistência têm multa', semHorario: false });
    expect(marcaDoSegundo([par], [pedido], 'b')?.estado).toBe('Troca pedida');
    expect(marcaDoSegundo([par], [{ ...pedido, status: 'EXPIRED' }], 'b')).toBeNull();
    expect(marcaDoSegundo([mantido], undefined, 'a')).toBeNull();
    expect(marcaDoSegundo([{ ...mantido, second: { ...corte, status: 'LATE' } }], [], 'b')).toBeNull();
    expect(marcaDoSegundo(undefined, [pedido], 'b')).toBeNull();
  });

  it('avisa só o par sem escolha: nem mantido, nem com a troca pedida', () => {
    const aEscolher = { ...par, needsChoice: true };
    expect(parParaAvisar([{ ...aEscolher, kept: true }, aEscolher], [])).toBe(aEscolher);
    // Marcou já sabendo que cruzava, ou o servidor ainda não manda o campo.
    expect(parParaAvisar([{ ...par, needsChoice: false }, par], [])).toBeNull();
    expect(parParaAvisar([aEscolher], [{ status: 'OPEN', requesterAttendanceId: 'b' }])).toBeNull();
    expect(parParaAvisar(undefined, [])).toBeNull();
  });
});
