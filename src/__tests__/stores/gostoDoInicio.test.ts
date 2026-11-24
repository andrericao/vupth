import {
  consumirGostoDoInicio,
  esquecerGostoDoInicio,
  guardarGostoDoInicio,
} from '@stores/gostoDoInicio';

// O recado do onboarding para o primeiro Inicio e de mao unica: guarda, o Inicio
// pega UMA vez e esquece. Se ele sobrevivesse, a pessoa abriria o app amanha com
// um filtro ligado que nao pediu de novo.

describe('gosto do início (onboarding -> Home)', () => {
  beforeEach(() => esquecerGostoDoInicio());

  it('devolve a categoria guardada', () => {
    guardarGostoDoInicio('BARBER');
    expect(consumirGostoDoInicio()).toBe('BARBER');
  });

  it('entrega uma vez so: depois volta para "tudo"', () => {
    guardarGostoDoInicio('NAIL_SALON');
    expect(consumirGostoDoInicio()).toBe('NAIL_SALON');
    expect(consumirGostoDoInicio()).toBe('ALL');
  });

  it('sem escolha, o Inicio recebe "tudo"', () => {
    expect(consumirGostoDoInicio()).toBe('ALL');
    guardarGostoDoInicio('ALL');
    expect(consumirGostoDoInicio()).toBe('ALL');
  });

  it('guardar de novo substitui a escolha anterior', () => {
    guardarGostoDoInicio('BARBER');
    guardarGostoDoInicio('EYEBROW');
    expect(consumirGostoDoInicio()).toBe('EYEBROW');
  });
});
