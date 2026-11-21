import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DICAS_ADIADAS,
  DICAS_DA_ABERTURA,
  TEMA_PROIBIDO_NA_ABERTURA,
  dicaDaAbertura,   partesDoTitulo,
  sortearDicaDaAbertura,
} from '@domain/frasesDaAbertura';

describe('dicas da abertura', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('são as dicas do mockup aprovado que sobraram sem a de multa (DEC-232, DEC-235), curtas', () => {
    expect(DICAS_DA_ABERTURA.map((d) => d.titulo)).toEqual([
      'Entre na fila de casa',
      'Avise e troque o turno',
      'Peça a vez no balcão',
    ]);
    DICAS_DA_ABERTURA.forEach((d) => expect(d.titulo.length + d.corpo.length).toBeLessThanOrEqual(80));
  });

  it('nenhuma dica ativa fala de multa, bloqueio, cobrança ou punição; a de multa fica adiada para religar (DEC-235)', () => {
    DICAS_DA_ABERTURA.forEach((d) => expect(`${d.titulo} ${d.corpo}`).not.toMatch(TEMA_PROIBIDO_NA_ABERTURA));
    expect(DICAS_ADIADAS.map((d) => d.titulo)).toEqual(['Pagou a multa?']);
    DICAS_ADIADAS.forEach((d) => expect(`${d.titulo} ${d.corpo}`).toMatch(TEMA_PROIBIDO_NA_ABERTURA));
    DICAS_ADIADAS.forEach((d) => expect(DICAS_DA_ABERTURA).not.toContain(d));
  });

  it('o marca-texto fica na última palavra do título', () => {
    expect(partesDoTitulo('Entre na fila de casa')).toEqual(['Entre na fila de ', 'casa']);
    expect(partesDoTitulo('Pagou a multa?')).toEqual(['Pagou a ', 'multa?']); // a dica adiada também
    expect(partesDoTitulo('Oi')).toEqual(['', 'Oi']);
  });

  it('gira pela lista e dá a volta, inclusive com índice negativo', () => {
    const n = DICAS_DA_ABERTURA.length;
    expect(dicaDaAbertura(n)).toBe(DICAS_DA_ABERTURA[0]);
    expect(dicaDaAbertura(-1)).toBe(DICAS_DA_ABERTURA[n - 1]);
  });

  it('cada abertura mostra a dica seguinte (a troca de dicas)', async () => {
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[1]);
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[2]);
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
  });

  it('valor salvo estragado ou armazenamento quebrado cai na primeira dica, sem rejeitar', async () => {
    await AsyncStorage.setItem('vupth:abertura:frase', 'xyz');
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
  });
});
