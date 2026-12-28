import { SENHA_MAX, SENHA_MIN, isPasswordStrong } from '@domain/auth/validateAuth';
import { erroDeAcesso } from '@domain/auth/errosDeAcesso';
import { mensagemDoErro } from '@domain/erros/mensagemDoErro';

// Regra do servidor (Backend, PasswordPolicy; DEC-79): 6 a 64 caracteres e até 72 bytes. Estes textos são os dele.
const CURTA = { code: 'PASSWORD_TOO_SHORT', message: 'A senha precisa ter de 6 a 64 caracteres.' };
const LONGA = { code: 'PASSWORD_TOO_LONG', message: 'A senha precisa ter de 6 a 64 caracteres (acentos contam dois).' };

describe('a senha no app e no servidor', () => {
  it('o app nunca aceita uma senha com menos ou mais caracteres que o servidor', () => {
    expect([SENHA_MIN, SENHA_MAX]).toEqual([6, 64]);
    const com = (n: number) => `Aa@${'x'.repeat(n - 3)}`;
    expect([5, 6, 64, 65].map((n) => isPasswordStrong(com(n)))).toEqual([false, true, true, false]);
  });

  it('com muitos acentos só o servidor recusa; a frase dele chega inteira nas três telas', () => {
    const senha = `Aa@${'á'.repeat(61)}`;
    expect(isPasswordStrong(senha)).toBe(true);
    expect(new TextEncoder().encode(senha).length).toBeGreaterThan(72);
    for (const data of [CURTA, LONGA]) {
      const erro = { response: { status: 422, data } };
      expect(mensagemDoErro(erro, 'padrão')).toBe(data.message);
      expect(erroDeAcesso(erro, 'padrão')).toEqual({ tipo: 'outro', mensagem: data.message });
    }
  });
});
