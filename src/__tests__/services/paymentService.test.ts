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

  // testes-de-dinheiro (varredura de QA): a rota e o corpo de cada resposta ao "Recebi", e o arquivo na web.
  it('confirmar o "Recebi": a rota, sem corpo', async () => {
    await paymentService.acknowledge('a1', 'tk');
    expect(api.post).toHaveBeenLastCalledWith('/attendances/a1/payment/acknowledge', undefined, auth);
  });

  it('contestar o "Recebi": o motivo sem espaços e com até 300 letras; sem motivo, sem corpo', async () => {
    await paymentService.contest('a1', 'tk', `  ${'x'.repeat(400)}  `);
    expect(api.post).toHaveBeenLastCalledWith('/attendances/a1/payment/contest', { reason: 'x'.repeat(300) }, auth);
    await paymentService.contest('a1', 'tk', '   ');
    expect(api.post).toHaveBeenLastCalledWith('/attendances/a1/payment/contest', undefined, auth);
    await paymentService.contest('a1', 'tk');
    expect(api.post).toHaveBeenLastCalledWith('/attendances/a1/payment/contest', undefined, auth);
  });

  it('contestar o "não recebi" na web: lê o arquivo e o envia com o nome', async () => {
    const original = global.fetch;
    const arquivo = { tamanho: 3 };
    global.fetch = jest.fn().mockResolvedValue({ blob: () => Promise.resolve(arquivo) }) as never;
    const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
    try {
      const foto = { uri: 'blob:http://local/1', nome: 'comprovante.png', tipo: 'image/png' };
      await paymentService.contestarNaoRecebi('a1', 'tk', { motivo: 'y'.repeat(1200), comprovante: foto }, 'web');
      expect(global.fetch).toHaveBeenCalledWith('blob:http://local/1');
      expect(append).toHaveBeenCalledWith('reason', 'y'.repeat(1000));
      expect(append).toHaveBeenCalledWith('file', arquivo, 'comprovante.png');
    } finally {
      append.mockRestore();
      global.fetch = original;
    }
  });

  it('contestar sem nada: o corpo vai vazio', async () => {
    await paymentService.contestarNaoRecebi('a1', 'tk', {}, 'android');
    expect((api.post as jest.Mock).mock.calls.at(-1)[0]).toBe('/attendances/a1/payment/not-received-contest');
  });
});
