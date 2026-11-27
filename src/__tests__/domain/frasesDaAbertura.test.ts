import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DICAS_ADIADAS,
  DICAS_DA_ABERTURA,
  TEMA_PROIBIDO_NA_ABERTURA,
  dicaDaAbertura,
  partesDaDica,
  sortearDicaDaAbertura,
} from '@domain/frasesDaAbertura';

describe('frases da abertura', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  afterEach(() => jest.restoreAllMocks());

  it('são as 6 frases do André (DEC-248: claras e fiéis ao app), nesta ordem', () => {
    expect(DICAS_DA_ABERTURA.map((d) => d.texto)).toEqual([
      'Garanta sua vez na loja, de casa ou do trabalho',
      'Tempo sem fila. Tempo pra vida',
      'Vai atrasar? Peça troca em Opções e os outros clientes recebem o aviso',
      'Enquanto espera, veja em Opções quem quer trocar de lugar com você',
      'Mande seu feedback em Perfil e ajude a melhorar o app',
      'Veja suas promoções em Perfil',
    ]);
  });

  it('cada frase tem uma palavra marcada, que está na frase', () => {
    DICAS_DA_ABERTURA.forEach((d) => {
      expect(d.marca.length).toBeGreaterThan(0);
      expect(d.texto).toContain(d.marca);
    });
    expect(DICAS_DA_ABERTURA.map((d) => d.marca)).toEqual(['vez', 'vida', 'Opções', 'trocar', 'feedback', 'promoções']);
  });

  it('só a frase de efeito fala em fila (DEC-249)', () => {
    expect(DICAS_DA_ABERTURA.filter((d) => /fila/i.test(d.texto)).map((d) => d.texto)).toEqual([
      'Tempo sem fila. Tempo pra vida',
    ]);
  });

  it('nenhuma frase ativa fala de multa, bloqueio, cobrança ou punição; a de multa fica adiada para religar (DEC-235)', () => {
    DICAS_DA_ABERTURA.forEach((d) => expect(d.texto).not.toMatch(TEMA_PROIBIDO_NA_ABERTURA));
    expect(DICAS_ADIADAS.map((d) => d.marca)).toEqual(['multa']);
    DICAS_ADIADAS.forEach((d) => expect(d.texto).toMatch(TEMA_PROIBIDO_NA_ABERTURA));
    DICAS_ADIADAS.forEach((d) => expect(DICAS_DA_ABERTURA).not.toContain(d));
  });

  it('separa a frase em antes, palavra marcada e depois; a folga do marca-texto toma o espaço vizinho', () => {
    // O slogan (DEC-246): "vida" no fim, sem folga depois.
    expect(partesDaDica(DICAS_DA_ABERTURA[1])).toEqual({
      antes: 'Tempo sem fila. Tempo pra',
      marca: 'vida',
      depois: '',
      folgaAntes: true,
      folgaDepois: false,
    });
    expect(partesDaDica(DICAS_DA_ABERTURA[3])).toEqual({
      antes: 'Enquanto espera, veja em Opções quem quer',
      marca: 'trocar',
      depois: 'de lugar com você',
      folgaAntes: true,
      folgaDepois: true,
    });
    expect(partesDaDica(DICAS_DA_ABERTURA[4])).toMatchObject({
      antes: 'Mande seu',
      marca: 'feedback',
      depois: 'em Perfil e ajude a melhorar o app',
      folgaAntes: true,
      folgaDepois: true,
    });
    // Palavra com acento e cedilha.
    expect(partesDaDica(DICAS_DA_ABERTURA[5])).toMatchObject({ marca: 'promoções', antes: 'Veja suas', folgaAntes: true });
    // Palavra seguida de pontuação: sem folga depois, a pontuação fica colada.
    const comPontuacao = partesDaDica({ texto: 'Olá, vagas! Vai.', marca: 'vagas' });
    expect(comPontuacao).toMatchObject({ antes: 'Olá,', depois: '! Vai.', folgaAntes: true, folgaDepois: false });
    // Palavra no começo e no fim: sem folga do lado que não tem espaço.
    expect(partesDaDica({ texto: 'Fila agora', marca: 'Fila' })).toMatchObject({ antes: '', folgaAntes: false, folgaDepois: true, depois: 'agora' });
    expect(partesDaDica({ texto: 'Fila agora', marca: 'agora' })).toMatchObject({ depois: '', folgaDepois: false });
  });

  it('marca que não está na frase cai na última palavra, sem quebrar', () => {
    expect(partesDaDica({ texto: 'Entre na fila', marca: 'xyz' })).toMatchObject({ marca: 'fila', antes: 'Entre na' });
    expect(partesDaDica({ texto: 'Entre', marca: '' })).toMatchObject({ marca: 'Entre', antes: '' });
  });

  it('gira pela lista e dá a volta, inclusive com índice negativo', () => {
    const n = DICAS_DA_ABERTURA.length;
    expect(dicaDaAbertura(n)).toBe(DICAS_DA_ABERTURA[0]);
    expect(dicaDaAbertura(-1)).toBe(DICAS_DA_ABERTURA[n - 1]);
  });

  it('cada abertura mostra a frase seguinte (a troca de frases), na ordem do André', async () => {
    for (let i = 0; i < DICAS_DA_ABERTURA.length; i++) {
      expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[i]);
    }
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
  });

  it('valor salvo estragado ou armazenamento quebrado cai na primeira frase, sem rejeitar', async () => {
    await AsyncStorage.setItem('vupth:abertura:frase', 'xyz');
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('x'));
    expect(await sortearDicaDaAbertura()).toBe(DICAS_DA_ABERTURA[0]);
  });
});
