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
    expect(getByText('Arraste para enquadrar no círculo')).toBeTruthy();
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
});
