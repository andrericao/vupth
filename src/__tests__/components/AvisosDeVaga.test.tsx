/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { Alert } from 'react-native';
import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { AvisosDeVaga } from '@components/AvisosDeVaga';

// vagas-e-monitoramento (CLI-1, DEC-191): no Perfil, os avisos de vaga que valem, com o Cancelar.
const mockLista = jest.fn();
const mockParar = jest.fn();
jest.mock('@hooks/useVagas', () => ({
  useMonitoramentosDeVaga: () => ({ data: mockLista() }),
  useMudarMonitoramentoDeVaga: () => ({ parar: { mutate: mockParar } }),
}));
jest.mock('@hooks/useEstablishments', () => ({ useEstablishment: () => ({ data: { name: 'Barbearia do Ricardo' } }) }));

const ativo = { id: 'w1', establishmentId: 'e1', professionalId: null, serviceType: 'CORTE_TESOURA', until: new Date(2099, 0, 1, 19, 0).toISOString(), status: 'ACTIVE' };

beforeEach(() => jest.clearAllMocks());

describe('AvisosDeVaga', () => {
  it('sem aviso ativo, o grupo não aparece', () => {
    mockLista.mockReturnValue([{ ...ativo, status: 'FULFILLED' }]);
    const t = renderWithProviders(<AvisosDeVaga />);
    expect(t.queryByTestId('avisos-de-vaga')).toBeNull();
  });

  it('mostra a loja e até quando vale; Cancelar para o aviso e a falha vira frase', () => {
    mockLista.mockReturnValue([ativo, { ...ativo, id: 'w2', until: null }]);
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const t = renderWithProviders(<AvisosDeVaga />);
    expect(t.getByTestId('aviso-de-vaga-w1')).toHaveTextContent(/Barbearia do Ricardo.*até 19:00/);
    expect(t.getByTestId('aviso-de-vaga-w2')).toHaveTextContent(/só hoje/);
    fireEvent.press(t.getByTestId('aviso-de-vaga-cancelar-w1'));
    expect(mockParar).toHaveBeenCalledWith('w1', expect.any(Object));
    mockParar.mock.calls[0][1].onError(new Error('x'));
    expect(alerta).toHaveBeenCalledWith('Aviso de vaga', expect.stringContaining('Tente de novo'));
    alerta.mockRestore();
  });
});
