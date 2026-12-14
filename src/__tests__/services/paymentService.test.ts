import { paymentService } from '@services/paymentService';
import { api } from '@services/api';

jest.mock('@services/api', () => ({ api: { get: jest.fn(), post: jest.fn() } }));
const auth = { headers: { Authorization: 'Bearer tk' } };

describe('paymentService', () => {
  it('o pagamento, o "Já paguei" e as pendências, com o token', () => {
    paymentService.get('a1', 'tk');
    paymentService.claim('a1', 'tk');
    paymentService.pendentes('tk');
    expect(api.get).toHaveBeenCalledWith('/attendances/a1/payment', auth);
    expect(api.post).toHaveBeenCalledWith('/attendances/a1/payment/claim', undefined, auth);
    expect(api.get).toHaveBeenCalledWith('/clients/me/pending-payments', auth);
  });

  it('contestar o "não recebi": multipart com o motivo e o arquivo, com o nome e o tipo dele', async () => {
    const append = jest.spyOn(FormData.prototype, 'append');
    const pdf = { uri: 'file:///c.pdf', nome: 'extrato.pdf', tipo: 'application/pdf' };
    await paymentService.contestarNaoRecebi('a1', 'tk', { motivo: '  paguei  ', comprovante: pdf }, 'android');
    const [rota, corpo, opcoes] = (api.post as jest.Mock).mock.calls.at(-1);
    expect(rota).toBe('/attendances/a1/payment/not-received-contest');
    expect(corpo).toBeInstanceOf(FormData);
    expect(append).toHaveBeenCalledWith('reason', 'paguei');
    expect(append).toHaveBeenCalledWith('file', { uri: 'file:///c.pdf', name: 'extrato.pdf', type: 'application/pdf' });
    append.mockRestore();
    expect(opcoes.headers).toEqual({ Authorization: 'Bearer tk', 'Content-Type': 'multipart/form-data' });
  });

  it('contestar sem nada: o corpo vai vazio', async () => {
    await paymentService.contestarNaoRecebi('a1', 'tk', {}, 'android');
    expect((api.post as jest.Mock).mock.calls.at(-1)[0]).toBe('/attendances/a1/payment/not-received-contest');
  });
});
