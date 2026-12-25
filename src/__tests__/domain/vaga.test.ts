/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import {
  avisoDaVaga,
  detalheDaVaga,
  mensagemDaVaga,
  monitoramentosAtivos,
  tiposParaMonitorar,
  servicoParaAVaga,
  tituloDaVaga,
  vagaFoiPreenchida,
  vagaParaMostrar,
} from '@domain/vaga/vaga';
import type { MonitoramentoDeVaga, Vaga } from '@services/vagaService';

// vagas-e-monitoramento (CLI-1, DEC-191; Backend f2cf7c1).
const as = (h: number, m = 0) => new Date(2026, 10, 8, h, m).toISOString();
const vaga = (id: string, startsAt: string, extra: Partial<Vaga> = {}): Vaga => ({
  id,
  professionalId: 'p1',
  establishmentId: 'e1',
  startsAt,
  endsAt: startsAt,
  freeMinutes: 40,
  status: 'OPEN',
  mine: false,
  ...extra,
});
const monitor = (extra: Partial<MonitoramentoDeVaga> = {}): MonitoramentoDeVaga => ({
  id: 'w1',
  establishmentId: 'e1',
  professionalId: null,
  serviceType: 'CORTE_TESOURA',
  until: null,
  status: 'ACTIVE',
  ...extra,
});
const servico = (id: string, tipo: string, minutos: number) =>
  ({ id, serviceItemType: tipo, customName: id, price: 30, estimatedMinutes: minutos, weeklyAverageDurationInMinutes: null }) as never;

describe('textos da vaga', () => {
  it('título com o horário e o detalhe com os minutos livres', () => {
    expect(tituloDaVaga({ startsAt: as(14, 30) })).toBe('Abriu uma vaga às 14:30');
    expect(tituloDaVaga({ startsAt: 'x' })).toBe('Abriu uma vaga');
    expect(detalheDaVaga({ freeMinutes: 39.6 })).toBe('40 min livres · quem aceitar primeiro leva.');
    expect(detalheDaVaga({ freeMinutes: -3 })).toBe('0 min livres · quem aceitar primeiro leva.');
  });

  it('o erro do aceite vira frase; o VACANCY_INVALID usa o texto do servidor', () => {
    const erro = (code: string, message?: string) => ({ response: { data: { code, message } } });
    expect(mensagemDaVaga(erro('VACANCY_FILLED'))).toContain('preenchida');
    expect(mensagemDaVaga(erro('VACANCY_TIME_CONFLICT'))).toBe('Você já tem um atendimento nesse horário.');
    expect(mensagemDaVaga(erro('VACANCY_INVALID', 'Escolha o serviço.'))).toBe('Escolha o serviço.');
    expect(mensagemDaVaga(new Error('x'))).toContain('Tente de novo');
    expect(vagaFoiPreenchida(erro('VACANCY_FILLED'))).toBe(true);
    expect(vagaFoiPreenchida(erro('VACANCY_NOT_FOUND'))).toBe(false);
  });
});

describe('avisoDaVaga', () => {
  it('lê o VACANCY_OPEN e o VACANCY_FILLED; o resto é null', () => {
    expect(avisoDaVaga({ type: 'VACANCY_OPEN', vacancyId: 'v1' })).toEqual({ tipo: 'aberta', vacancyId: 'v1' });
    expect(avisoDaVaga({ type: 'VACANCY_FILLED' })).toEqual({ tipo: 'preenchida', vacancyId: null });
    expect(avisoDaVaga({ type: 'SWAP_OFFER_CREATED' })).toBeNull();
    expect(avisoDaVaga(null)).toBeNull();
  });
});

describe('vagaParaMostrar', () => {
  const lista = [vaga('b', as(15)), vaga('a', as(14)), vaga('c', as(13), { status: 'FILLED' }), vaga('d', as(12), { mine: true })];
  it('a do aviso, se veio o id; senão a aberta que começa primeiro', () => {
    expect(vagaParaMostrar(lista, 'b')?.id).toBe('b');
    expect(vagaParaMostrar(lista, null)?.id).toBe('a');
    expect(vagaParaMostrar(lista, 'c')).toBeNull();
    expect(vagaParaMostrar(null, null)).toBeNull();
  });
});

describe('servicoParaAVaga', () => {
  const servicos = [servico('s1', 'BARBA', 20), servico('s2', 'CORTE_TESOURA', 60), servico('s3', 'CORTE_TESOURA', 30)];
  it('o serviço do tipo monitorado que cabe na vaga', () => {
    expect(servicoParaAVaga(vaga('v', as(14)), servicos, [monitor()])?.id).toBe('s3');
  });
  it('outro profissional, outra loja ou monitoramento inativo não valem', () => {
    expect(servicoParaAVaga(vaga('v', as(14)), servicos, [monitor({ professionalId: 'p2' })])).toBeNull();
    expect(servicoParaAVaga(vaga('v', as(14)), servicos, [monitor({ establishmentId: 'e2' })])).toBeNull();
    expect(servicoParaAVaga(vaga('v', as(14)), servicos, [monitor({ status: 'CANCELLED' })])).toBeNull();
    expect(servicoParaAVaga(vaga('v', as(14), { freeMinutes: 10 }), servicos, [monitor()])).toBeNull();
    expect(servicoParaAVaga(vaga('v', as(14)), null, null)).toBeNull();
  });
});

describe('monitoramentosAtivos', () => {
  it('só os ativos e dentro do prazo', () => {
    const agora = Date.parse(as(14));
    const lista = [monitor({ id: 'a' }), monitor({ id: 'b', until: as(13) }), monitor({ id: 'c', until: as(18) }), monitor({ id: 'd', status: 'FULFILLED' })];
    expect(monitoramentosAtivos(lista, agora).map((m) => m.id)).toEqual(['a', 'c']);
    expect(monitoramentosAtivos(undefined)).toEqual([]);
  });
});

describe('tiposParaMonitorar (DEC-191: um monitoramento por serviço, sem pacote)', () => {
  it('os tipos, sem repetir nem vazio', () => {
    expect(tiposParaMonitorar(['CORTE_TESOURA', 'BARBA', 'BARBA', ''])).toEqual(['CORTE_TESOURA', 'BARBA']);
    expect(tiposParaMonitorar([])).toEqual([]);
  });
});
