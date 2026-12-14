import { codigoDeInicioService } from '@services/codigoDeInicioService';
import { api } from '@services/api';

jest.mock('@services/api', () => ({ api: { get: jest.fn(), post: jest.fn() } }));
const auth = { headers: { Authorization: 'Bearer tk' } };

// codigo-de-inicio (DEC-303, contrato BAK-2 de 10/12).
describe('codigoDeInicioService', () => {
  it('busca o código e responde ao início sem código, com o token', () => {
    codigoDeInicioService.buscar('a1', 'tk');
    codigoDeInicioService.responderInicio('a1', true, 'tk');
    codigoDeInicioService.responderInicio('a1', false, 'tk');
    expect(api.get).toHaveBeenCalledWith('/attendances/a1/start-code', auth);
    expect(api.post).toHaveBeenCalledWith('/attendances/a1/start-confirmation', { confirmed: true }, auth);
    expect(api.post).toHaveBeenCalledWith('/attendances/a1/start-confirmation', { confirmed: false }, auth);
  });
});
