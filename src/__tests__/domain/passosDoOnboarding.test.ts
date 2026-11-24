import {
  PASSOS_DO_ONBOARDING,
  PRIMEIRO_PASSO,
  ULTIMO_PASSO,
  fraseDoUltimoPasso,
  partesDoTitulo,
  passoDoOnboarding,
  tituloDoUltimoPasso,
} from '@domain/passosDoOnboarding';
import { TEMA_PROIBIDO_NA_ABERTURA } from '@domain/frasesDaAbertura';

// A copy do onboarding e a aprovada (Pencil · 02/03/04 + variante de tela
// unica). Estes testes existem para o texto nao mudar de carona num refactor de
// layout: quem mexer numa frase vai ter de mexer aqui e ver o diff.

describe('passos do onboarding', () => {
  it('sao quatro passos, um assunto por tela', () => {
    expect(PASSOS_DO_ONBOARDING).toHaveLength(4);
    expect(PASSOS_DO_ONBOARDING.map((p) => p.id)).toEqual(['fila', 'tempo', 'gosto', 'perto']);
  });

  it('as frases sao as aprovadas, na ordem dor -> controle -> escolha -> descoberta', () => {
    expect(PASSOS_DO_ONBOARDING.map((p) => p.frase)).toEqual([
      'Entre na fila pelo celular e acompanhe sua posição em tempo real.',
      'Saiba exatamente quando é sua vez. Chegue na hora certa, sem esperar na porta.',
      'Escolha o que aparece no seu início. Dá pra mudar quando quiser.',
      'Encontre barbearias e salões com vaga agora.',
    ]);
  });

  it('cada titulo tem a palavra do marca-texto dentro de si', () => {
    for (const passo of PASSOS_DO_ONBOARDING) {
      expect(passo.titulo).toContain(passo.destaque);
      // Uma palavra por titulo: duas marcadas anulam o destaque.
      expect(passo.destaque.split(' ')).toHaveLength(1);
    }
  });

  it('o ultimo passo diz o que acontece ao tocar; os do meio so seguem', () => {
    expect(PASSOS_DO_ONBOARDING.map((p) => p.acao)).toEqual([
      'Continuar',
      'Continuar',
      'Continuar',
      'Ver filas perto de mim',
    ]);
  });

  it('so o passo da pergunta tem opcoes, e sao quatro (Spa e Clinica ficam no Inicio)', () => {
    const comOpcoes = PASSOS_DO_ONBOARDING.filter((p) => p.opcoes);
    expect(comOpcoes).toHaveLength(1);
    expect(comOpcoes[0].id).toBe('gosto');
    expect(comOpcoes[0].opcoes?.map((o) => o.id)).toEqual([
      'BARBER',
      'BEAUTY_SALON',
      'NAIL_SALON',
      'EYEBROW',
    ]);
    expect(comOpcoes[0].opcoes?.map((o) => o.rotulo)).toEqual([
      'Barbearia',
      'Salão',
      'Manicure',
      'Sobrancelha',
    ]);
  });

  it('nenhum passo fala de multa, bloqueio, cobranca ou punicao (DEC-235)', () => {
    for (const passo of PASSOS_DO_ONBOARDING) {
      expect(`${passo.titulo} ${passo.frase}`).not.toMatch(TEMA_PROIBIDO_NA_ABERTURA);
    }
  });

  it('partesDoTitulo devolve os espacos, para o titulo ser um texto so', () => {
    expect(partesDoTitulo('Chega de fila', 'fila')).toEqual({
      antes: 'Chega de ',
      destaque: 'fila',
      depois: '',
    });
    expect(partesDoTitulo('Perto de você', 'você')).toEqual({
      antes: 'Perto de ',
      destaque: 'você',
      depois: '',
    });
  });

  it('destaque fora do titulo nao come a palavra: devolve o titulo inteiro', () => {
    expect(partesDoTitulo('Chega de fila', 'inexistente')).toEqual({
      antes: 'Chega de fila',
      destaque: '',
      depois: '',
    });
  });

  it('indice fora da faixa cai na ponta, nunca em undefined', () => {
    expect(passoDoOnboarding(-3).id).toBe(PASSOS_DO_ONBOARDING[PRIMEIRO_PASSO].id);
    expect(passoDoOnboarding(99).id).toBe(PASSOS_DO_ONBOARDING[ULTIMO_PASSO].id);
    expect(passoDoOnboarding(1.7).id).toBe('tempo');
  });

  describe('o ultimo passo fala a lingua da escolha', () => {
    it('sem escolha, o titulo e a frase genericos', () => {
      expect(tituloDoUltimoPasso('ALL')).toEqual({ titulo: 'Perto de você', destaque: 'você' });
      expect(fraseDoUltimoPasso('ALL')).toBe('Encontre barbearias e salões com vaga agora.');
    });

    it('com escolha, o plural da categoria entra no titulo e na frase', () => {
      expect(tituloDoUltimoPasso('BARBER').titulo).toBe('Barbearias\nperto de você');
      expect(fraseDoUltimoPasso('BARBER')).toBe('Encontre barbearias com vaga agora.');

      expect(tituloDoUltimoPasso('BEAUTY_SALON').titulo).toBe('Salões\nperto de você');
      expect(fraseDoUltimoPasso('BEAUTY_SALON')).toBe('Encontre salões com vaga agora.');

      expect(tituloDoUltimoPasso('NAIL_SALON').titulo).toBe('Manicures\nperto de você');
      expect(tituloDoUltimoPasso('EYEBROW').titulo).toBe('Sobrancelhas\nperto de você');
    });

    it('o marca-texto do titulo personalizado continua sendo uma palavra que existe nele', () => {
      for (const categoria of ['BARBER', 'BEAUTY_SALON', 'NAIL_SALON', 'EYEBROW'] as const) {
        const { titulo, destaque } = tituloDoUltimoPasso(categoria);
        expect(titulo).toContain(destaque);
      }
    });
  });
});
