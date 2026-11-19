import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EnquadrarFoto } from '@components/EnquadrarFoto';

// foto-de-perfil (CLI-2): o "Ajuste a foto" (arrastar, Cancelar, Usar foto).
describe('EnquadrarFoto', () => {
  it('sem foto, não desenha nada', () => {
    const { queryByText } = renderWithProviders(<EnquadrarFoto foto={null} onUsar={jest.fn()} onCancelar={jest.fn()} />);
    expect(queryByText('Ajuste a foto')).toBeNull();
  });

  it('com foto: título, instrução, e Usar foto devolve o quadrado do meio (em pixels da original)', () => {
    const onUsar = jest.fn();
    const { getByText, getByTestId } = renderWithProviders(
      <EnquadrarFoto foto={{ uri: 'file://a.jpg', width: 400, height: 200 }} onUsar={onUsar} onCancelar={jest.fn()} />
    );
    expect(getByText('Ajuste a foto')).toBeTruthy();
    expect(getByText('Arraste e use dois dedos para ampliar')).toBeTruthy();
    fireEvent.press(getByTestId('foto-usar'));
    expect(onUsar).toHaveBeenCalledTimes(1);
    const recorte = onUsar.mock.calls[0][0];
    expect(recorte.width).toBe(recorte.height);
    expect(recorte.width).toBe(200);
    expect(recorte.originX).toBe(100);
    expect(recorte.originY).toBe(0);
  });

  it('Cancelar chama onCancelar e não usa a foto', () => {
    const onUsar = jest.fn();
    const onCancelar = jest.fn();
    const { getByTestId } = renderWithProviders(
      <EnquadrarFoto foto={{ uri: 'file://a.jpg', width: 300, height: 300 }} onUsar={onUsar} onCancelar={onCancelar} />
    );
    fireEvent.press(getByTestId('foto-cancelar'));
    expect(onCancelar).toHaveBeenCalled();
    expect(onUsar).not.toHaveBeenCalled();
  });

  it('sem o tamanho da foto, Usar foto não inventa recorte (undefined)', () => {
    const onUsar = jest.fn();
    const { getByTestId } = renderWithProviders(<EnquadrarFoto foto={{ uri: 'file://a.jpg' }} onUsar={onUsar} onCancelar={jest.fn()} />);
    fireEvent.press(getByTestId('foto-usar'));
    expect(onUsar).toHaveBeenCalledWith(undefined);
  });
  it('a pinça com dois dedos amplia e o recorte encolhe (de 200 para 100 px a 2x)', () => {
    const onUsar = jest.fn();
    const { getByTestId } = renderWithProviders(
      <EnquadrarFoto foto={{ uri: 'file://a.jpg', width: 400, height: 200 }} onUsar={onUsar} onCancelar={jest.fn()} />
    );
    const visor = getByTestId('foto-visor');
    // O PanResponder lê o histórico de toques: n dedos ativos.
    const historico = (n: number, t: number) => ({
      numberActiveTouches: n,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: t,
      touchBank: Array.from({ length: n }, () => ({
        touchActive: true, startPageX: 0, startPageY: 0, startTimeStamp: 0, currentPageX: 0, currentPageY: 0,
        currentTimeStamp: t, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0,
      })),
    });
    const toque = (pageX: number, pageY: number) => ({ pageX, pageY });
    const mover = (toques: { pageX: number; pageY: number }[], t: number) =>
      fireEvent(visor, 'responderMove', { nativeEvent: { touches: toques, changedTouches: toques }, touchHistory: historico(toques.length, t) });
    fireEvent(visor, 'responderGrant', { nativeEvent: { touches: [{}], changedTouches: [{}] }, touchHistory: historico(1, 0) });
    mover([toque(100, 100), toque(200, 100)], 1); // o 2º dedo entra: a base recomeça
    mover([toque(50, 100), toque(250, 100)], 2); // distância 100 -> 200: 2x
    fireEvent.press(getByTestId('foto-usar'));
    const r = onUsar.mock.calls[0][0];
    expect(r.width).toBe(r.height);
    expect(r.width).toBe(100);
  });
});
