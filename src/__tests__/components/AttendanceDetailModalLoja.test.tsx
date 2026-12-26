/**
 * O dia e a hora sao os da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { fireEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { AttendanceDetailModal } from '@components/AttendanceDetailModal';
import { ClientAttendance } from '@services/attendanceService';

// Backend a883210: GET /attendances/client/me traz o establishmentName. Com ele,
// o detalhe diz onde foi; sem ele (backend anterior), a linha some.

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const atendimento = (establishmentName?: string | null): ClientAttendance => ({
  id: 'a1',
  clientId: 'c1',
  clientName: 'André',
  professionalId: 'p1',
  professionalName: 'Carlos',
  establishmentId: 'e1',
  establishmentName,
  services: [],
  status: 'FINISHED',
  totalValue: 40,
  scheduledTime: '2026-09-24T14:00:00',
  startTime: null,
  endTime: null,
  durationInMinutes: null,
});

describe('AttendanceDetailModal — o nome da loja', () => {
  it('com establishmentName, mostra a linha Local', () => {
    const { getByText } = renderWithProviders(
      <AttendanceDetailModal attendance={atendimento('Barbearia do Zé')} onClose={jest.fn()} onRate={jest.fn()} />,
    );
    expect(getByText('Local')).toBeTruthy();
    expect(getByText('Barbearia do Zé')).toBeTruthy();
  });

  it.each([undefined, null, ''])('sem o nome (%p), não mostra a linha', (nome) => {
    const { queryByText } = renderWithProviders(
      <AttendanceDetailModal attendance={atendimento(nome)} onClose={jest.fn()} onRate={jest.fn()} />,
    );
    expect(queryByText('Local')).toBeNull();
  });
});

// fuso-da-loja (DEC-519, 524 e 527), com o celular em São Paulo.
describe('AttendanceDetailModal — o horário da loja', () => {
  const as10 = { ...atendimento('Loja'), startTime: '2026-12-25T02:30:00Z', endTime: '2026-12-25T03:10:00Z' };
  const montar = (time_zone?: string | null) =>
    renderWithProviders(<AttendanceDetailModal attendance={{ ...as10, time_zone }} onClose={jest.fn()} onRate={jest.fn()} />);

  it('em outro fuso: o dia da loja, as duas horas e o "i"', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { getByText, getByTestId } = montar('America/Manaus');
    expect(getByText('24/12/2026')).toBeTruthy();
    expect(getByText('22:30 (horário da loja) · 23:30 no seu celular')).toBeTruthy();
    expect(getByText('23:10 (horário da loja) · 00:10 de 25/12 no seu celular')).toBeTruthy();
    fireEvent.press(getByTestId('info-do-fuso'));
    expect(alerta).toHaveBeenCalledTimes(1);
    alerta.mockRestore();
  });

  it('na mesma hora: uma só, sem o "i"', () => {
    const { getByText, queryByTestId } = montar('America/Recife');
    expect(getByText('23:30')).toBeTruthy();
    expect(getByText('00:10')).toBeTruthy();
    expect(queryByTestId('info-do-fuso')).toBeNull();
  });

  it('data ilegível: "—"', () => {
    const { getAllByText, queryByTestId } = renderWithProviders(
      <AttendanceDetailModal attendance={{ ...as10, startTime: 'x' }} onClose={jest.fn()} onRate={jest.fn()} />,
    );
    expect(getAllByText('—').length).toBeGreaterThanOrEqual(2);
    expect(queryByTestId('info-do-fuso')).toBeNull();
  });
});
