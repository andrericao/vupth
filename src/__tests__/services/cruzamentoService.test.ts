import { api } from '@services/api';
import { cruzamentoService, ESPERA_DA_CONFERENCIA_MS } from '@services/cruzamentoService';

jest.mock('@services/api', () => ({ api: { get: jest.fn(), post: jest.fn() } }));

it('confere o cruzamento com o profissional, os serviços e o horário, sem segurar o agendar', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: { overlaps: [] } });
  await cruzamentoService.conferir({ professionalId: 'p1', serviceItemIds: ['s1', 's2'], startTime: '2026-12-30T18:00:00.000Z' }, 'tk');
  expect(api.get).toHaveBeenCalledWith('/attendances/client/me/overlaps/check', {
    headers: { Authorization: 'Bearer tk' },
    params: { professionalId: 'p1', serviceItemIds: 's1,s2', startTime: '2026-12-30T18:00:00.000Z' },
    timeout: ESPERA_DA_CONFERENCIA_MS,
  });
  expect(ESPERA_DA_CONFERENCIA_MS).toBeLessThanOrEqual(10000);
});

it('busca os pares e guarda o "Manter os dois" com os dois atendimentos', async () => {
  const headers = { Authorization: 'Bearer tk' };
  await cruzamentoService.pares('tk');
  expect(api.get).toHaveBeenLastCalledWith('/attendances/client/me/overlaps', { headers });
  await cruzamentoService.manter({ first: { attendanceId: 'a' }, second: { attendanceId: 'b' } } as never, 'tk');
  expect(api.post).toHaveBeenCalledWith('/attendances/client/me/overlaps/keep', { attendanceIds: ['a', 'b'] }, { headers });
});
