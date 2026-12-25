import { cpfValido, digitosDoCpf, faltaCpfNoErro, formatarCpf } from '@domain/perfil/cpf';

// cpf-do-cliente (DEC-520 e 522).
describe('cpf', () => {
  it('põe os pontos durante a digitação e ignora o que não é número', () => {
    expect(['', '5', '529', '5299', '529982', '5299822', '529982247', '5299822472', '52998224725', '529982247251'].map(formatarCpf)).toEqual([
      '', '5', '529', '529.9', '529.982', '529.982.2', '529.982.247', '529.982.247-2', '529.982.247-25', '529.982.247-25',
    ]);
    expect(digitosDoCpf('529.982.247-25 abc')).toBe('52998224725');
  });

  it('confere os dois dígitos verificadores', () => {
    for (const ok of ['529.982.247-25', '11144477735', '168.995.350-09']) expect(cpfValido(ok)).toBe(true);
    for (const ruim of ['', '529.982.247-2', '529.982.247-24', '529.982.247-15', '111.111.111-11', '000.000.000-00']) {
      expect(cpfValido(ruim)).toBe(false);
    }
  });

  it('só o 409 CPF_REQUIRED conta como falta do CPF', () => {
    const erro = (status: number, code?: string) => ({ response: { status, data: { code } } });
    expect(faltaCpfNoErro(erro(409, 'CPF_REQUIRED'))).toBe(true);
    for (const e of [erro(409, 'PAYMENT_PENDING'), erro(422, 'CPF_REQUIRED'), new Error('rede'), null, undefined]) {
      expect(faltaCpfNoErro(e)).toBe(false);
    }
  });
});
