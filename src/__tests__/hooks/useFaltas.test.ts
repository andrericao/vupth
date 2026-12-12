import { renderHook, waitFor } from '@testing-library/react-native';

import { useFaltas } from '@hooks/useFaltas';
import { penaltyService } from '@services/penaltyService';

let mockToken: string | null = 'tk';
jest.mock('@stores/authStore', () => ({ useAuthStore: (sel: (s: { accessToken: string | null }) => unknown) => sel({ accessToken: mockToken }) }));
jest.mock('@services/penaltyService', () => ({ penaltyService: { absences: jest.fn() } }));
const absences = penaltyService.absences as jest.Mock;

describe('useFaltas (CLI-12)', () => {
  it('lê as faltas com o token', async () => {
    absences.mockResolvedValue({ data: { absence_count: 1, absence_limit: 3, prepay_required: false } });
    const { result } = renderHook(() => useFaltas());
    await waitFor(() => expect(result.current.data?.absence_count).toBe(1));
    expect(absences).toHaveBeenCalledWith('tk');
  });

  it('falha de rede deixa null; sem conta, não lê', async () => {
    absences.mockRejectedValueOnce(new Error('x'));
    const { result } = renderHook(() => useFaltas());
    await waitFor(() => expect(absences).toHaveBeenCalled());
    expect(result.current.data).toBeNull();
    absences.mockClear();
    mockToken = null;
    renderHook(() => useFaltas());
    expect(absences).not.toHaveBeenCalled();
  });
});
