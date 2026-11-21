import AsyncStorage from '@react-native-async-storage/async-storage';

import { DICAS_DA_ABERTURA, dicaDaAbertura, partesDoTitulo, sortearDicaDaAbertura } from '@domain/frasesDaAbertura';

describe('dicas da abertura', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('são as 4 dicas do mockup aprovado (DEC-232), curtas', () => {
    expect(DICAS_DA_ABERTURA.map((d) => d.titulo)).toEqual([
      'Entre na fila de casa',
      'Avise e troque o turno',
      'Pagou a multa?',
      'Peça a vez no balcão',
    ]);
    DICAS_DA_ABERTURA.forEach((d) => expect(d.titulo.length + d.corpo.length).toBeLessThanOrEqual(80));
  });

  it('o marca-texto fica na última palavra do título', () => {
    expect(partesDoTitulo('Entre na fila de casa')).toEqual(['Entre na fila de ', 'casa']);
    expect(partesDoTitulo('Pagou a multa?')).toEqual(['Pagou a ', 'multa?']);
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
  });

  it('valor salvo estragado ou armazenamento quebrado cai na primeira dica, sem rejeitar', async () => {
    await AsyncStorage.setItem('vupth:abertura:frase', 'xyz');
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
  });
});
