import { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useClientAttendances } from '@hooks/useAttendances';
import { attendanceService } from '@services/attendanceService';
import { useAuthStore } from '@stores/authStore';

// teto-de-busca-12-meses (CLI-18): o historico vem de 25 em 25; os mais antigos, a pedido.

jest.mock('expo-secure-store');
jest.mock('@hooks/useTelaEmFoco', () => ({ useTelaEmFoco: () => false }));
jest.mock('@services/attendanceService', () => ({
  attendanceService: { listClientHistoryPage: jest.fn() },
}));

const mockPage = attendanceService.listClientHistoryPage as jest.Mock;
let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const pagina = (page: number, ids: string[], hasNext: boolean) => ({
  data: { items: ids.map((id) => ({ id })), page, size: 25, totalItems: 3, totalPages: 2, hasNext },
});

describe('useClientAttendances', () => {
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    mockPage.mockReset();
    useAuthStore.setState({ accessToken: 'tk' } as never);
  });

  afterEach(() => client.clear());

  it('pede a página 0 com 25 e, a pedido, a 1 — juntando as duas', async () => {
    mockPage.mockImplementation((_tk: string, page: number) =>
      Promise.resolve(page === 0 ? pagina(0, ['a', 'b'], true) : pagina(1, ['c'], false)),
    );
    const { result } = renderHook(() => useClientAttendances(), { wrapper });

    await waitFor(() => expect(result.current.data?.map((a) => a.id)).toEqual(['a', 'b']));
    expect(mockPage).toHaveBeenCalledWith('tk', 0, 25, undefined);
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });
    expect(mockPage).toHaveBeenCalledWith('tk', 1, 25, undefined);
    await waitFor(() => expect(result.current.data?.map((a) => a.id)).toEqual(['a', 'b', 'c']));
    expect(result.current.hasNextPage).toBe(false);
  });

  it('a Home pede só o último concluído: página de 1, com o filtro', async () => {
    mockPage.mockResolvedValue(pagina(0, ['a'], true));
    const { result } = renderHook(() => useClientAttendances({ status: 'FINISHED' }, 1), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(mockPage).toHaveBeenCalledWith('tk', 0, 1, { status: 'FINISHED' });
  });

  it('o servidor sem o contrato devolve o array: uma página, sem próxima', async () => {
    mockPage.mockResolvedValue({ data: [{ id: 'a' }] });
    const { result } = renderHook(() => useClientAttendances(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(result.current.hasNextPage).toBe(false);
  });

  it('sem sessão não busca', () => {
    useAuthStore.setState({ accessToken: null } as never);
    const { result } = renderHook(() => useClientAttendances(), { wrapper });
    expect(result.current.data).toBeUndefined();
    expect(mockPage).not.toHaveBeenCalled();
  });
});
