import { cutRequestService } from '@services/cutRequestService';
import { api } from '@services/api';

jest.mock('@services/api', () => ({ api: { get: jest.fn(), post: jest.fn(), patch: jest.fn() } }));
const auth = { headers: { Authorization: 'Bearer tk' } };

// agenda-liberada-e-solicitacao (DEC-302, contrato BAK-1 de 10/12).
describe('cutRequestService', () => {
  it('pedir, listar os que aguardam e cancelar, com o token', () => {
    const corpo = { professionalId: 'p1', establishmentId: 'e1', serviceItemIds: ['s1'] };
    cutRequestService.create(corpo, 'tk');
    cutRequestService.listarMeus('tk');
    cutRequestService.cancelar('c1', 'tk');
    expect(api.post).toHaveBeenCalledWith('/attendances/cut-requests', corpo, auth);
    expect(api.get).toHaveBeenCalledWith('/attendances/cut-requests/mine', auth);
    expect(api.patch).toHaveBeenCalledWith('/attendances/cut-requests/c1/cancel', undefined, auth);
  });
});
