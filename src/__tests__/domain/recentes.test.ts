import {
  atividadesRecentes,
  resumoDosRecentes,
  rotuloDaAtividade,
  textoDasFaltas,
  textoDasMultas,
} from '@domain/perfil/recentes';
import type { ClientAttendance } from '@services/attendanceService';

const faltas = (n: number, prepay = false) => ({ absence_count: n, absence_limit: 3, prepay_required: prepay });
const multas = (total: number) => ({
  total,
  penalties: total > 0 ? [{ penaltyId: 'p1', type: 'LATE_CANCEL', amount: total }] : [],
});

describe('Recentes (CLI-12)', () => {
  it('faltas: nenhuma, uma, várias; sem dado', () => {
    expect(textoDasFaltas(faltas(0))).toBe('Nenhuma falta nos últimos 90 dias.');
    expect(textoDasFaltas(faltas(1))).toBe('1 de 3 faltas nos últimos 90 dias.');
    expect(textoDasFaltas(faltas(2))).toBe('2 de 3 faltas nos últimos 90 dias.');
    expect(textoDasFaltas(null)).toBe('Não foi possível ver as faltas agora.');
  });

  it('multas: o total, ou null sem multa', () => {
    expect(textoDasMultas(multas(3))).toBe('R$ 3,00 em multa, cobrada no próximo atendimento.');
    expect(textoDasMultas(multas(0))).toBeNull();
    expect(textoDasMultas(null)).toBeNull();
  });

  it('o resumo do Perfil: a multa antes das faltas; nada sem nenhuma', () => {
    expect(resumoDosRecentes(faltas(2), multas(5))).toBe('R$ 5,00 em multa');
    expect(resumoDosRecentes(faltas(2), multas(0))).toBe('2 de 3 faltas');
    expect(resumoDosRecentes(faltas(0), null)).toBeUndefined();
  });

  it('as atividades: as 5 mais novas, e o rótulo de cada status', () => {
    const a = (id: string, dia: number) => ({ id, status: 'FINISHED', scheduledTime: new Date(2026, 11, dia).toISOString(), startTime: null, endTime: null }) as unknown as ClientAttendance;
    const lista = [a('a', 1), a('b', 7), a('c', 3), a('d', 5), a('e', 2), a('f', 6)];
    expect(atividadesRecentes(lista).map((x) => x.id)).toEqual(['b', 'f', 'd', 'c', 'e']);
    expect(rotuloDaAtividade('FINISHED')).toBe('Concluído');
    expect(rotuloDaAtividade('XYZ')).not.toBe('Concluído');
  });
});
