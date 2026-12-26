import { mensagemDoCruzamento } from '@domain/attendance/cruzamento';
import type { AtendimentoQueCruza } from '@services/cruzamentoService';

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
