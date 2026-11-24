import {
  PASSOS_DO_ONBOARDING,
  PRIMEIRO_PASSO,
  ULTIMO_PASSO,
  partesDoTitulo,
  passoDoOnboarding,
} from '@domain/passosDoOnboarding';
import { TEMA_PROIBIDO_NA_ABERTURA } from '@domain/frasesDaAbertura';

// A copy do onboarding e a aprovada (Pencil · 02/03/04 + variante de tela
// unica). Estes testes existem para o texto nao mudar de carona num refactor de
// layout: quem mexer numa frase vai ter de mexer aqui e ver o diff.

describe('passos do onboarding', () => {
  it('sao tres passos, um assunto por tela', () => {
    expect(PASSOS_DO_ONBOARDING).toHaveLength(3);
    expect(PASSOS_DO_ONBOARDING.map((p) => p.id)).toEqual(['fila', 'tempo', 'perto']);
  });

  it('as frases sao as aprovadas, na ordem dor -> controle -> descoberta', () => {
    expect(PASSOS_DO_ONBOARDING.map((p) => p.frase)).toEqual([
      'Entre na fila pelo celular e acompanhe sua posição em tempo real.',
      'Saiba exatamente quando é sua vez. Chegue na hora certa, sem esperar na porta.',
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
      'Ver filas perto de mim',
    ]);
  });

  it('nenhum passo fala de multa, bloqueio, cobranca ou punicao (DEC-235)', () => {
    for (const passo of PASSOS_DO_ONBOARDING) {
      expect(`${passo.titulo} ${passo.frase}`).not.toMatch(TEMA_PROIBIDO_NA_ABERTURA);
    }
  });

  it('partesDoTitulo devolve os espacos, para o titulo ser um texto so', () => {
    expect(partesDoTitulo(PASSOS_DO_ONBOARDING[0])).toEqual({
      antes: 'Chega de ',
      destaque: 'fila',
      depois: '',
    });
    expect(partesDoTitulo(PASSOS_DO_ONBOARDING[2])).toEqual({
      antes: 'Perto de ',
      destaque: 'você',
      depois: '',
    });
  });

  it('destaque fora do titulo nao come a palavra: devolve o titulo inteiro', () => {
    expect(partesDoTitulo({ ...PASSOS_DO_ONBOARDING[0], destaque: 'inexistente' })).toEqual({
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
});
