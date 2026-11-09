import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { PedirEncaixeModal } from '@components/PedirEncaixeModal';

// pedir-encaixe (CLI-25, mockup ②b, DEC-143): sugestoes, campo livre e o minimo de R$ 3.
jest.mock('expo-secure-store');
jest.setTimeout(30000);

function montar(over: Partial<Parameters<typeof PedirEncaixeModal>[0]> = {}) {
  const onEnviar = jest.fn();
  const t = renderWithProviders(
    <PedirEncaixeModal
      visivel
      titulo="Solicitar encaixe"
      loja="Barbearia do Ricardo"
      detalhe="Corte · hoje, 16:00"
      textoDoBotao="Enviar pedido"
      onEnviar={onEnviar}
      onFechar={jest.fn()}
      {...over}
    />,
  );
  return { t, onEnviar };
}

describe('PedirEncaixeModal', () => {
  it('mostra a loja, o serviço, as sugestões e a regra', () => {
    const { t } = montar();
    expect(t.getByText('Solicitar encaixe')).toBeTruthy();
    expect(t.getByTestId('encaixe-loja').props.children).toBe('Barbearia do Ricardo');
    expect(t.getByTestId('encaixe-detalhe').props.children).toBe('Corte · hoje, 16:00');
    for (const v of [5, 10, 15]) expect(t.getByTestId(`encaixe-sugestao-${v}`)).toBeTruthy();
    expect(t.getByText('Quanto você oferece a mais?')).toBeTruthy();
  });

  it('a sugestão preenche o valor e envia', () => {
    const { t, onEnviar } = montar();
    fireEvent.press(t.getByTestId('encaixe-sugestao-10'));
    expect(t.getByTestId('encaixe-valor').props.value).toBe('10');
    fireEvent.press(t.getByTestId('encaixe-enviar'));
    expect(onEnviar).toHaveBeenCalledWith(10);
  });

  it('abaixo do mínimo não envia e diz o porquê', () => {
    const { t, onEnviar } = montar();
    fireEvent.changeText(t.getByTestId('encaixe-valor'), '2,50');
    fireEvent.press(t.getByTestId('encaixe-enviar'));
    expect(onEnviar).not.toHaveBeenCalled();
    expect(t.getByTestId('encaixe-erro').props.children).toBe('O mínimo é R$ 3,00.');
    fireEvent.changeText(t.getByTestId('encaixe-valor'), '22,50');
    fireEvent.press(t.getByTestId('encaixe-enviar'));
    expect(onEnviar).toHaveBeenCalledWith(22.5);
  });

  it('a contraproposta abre com o valor na mesa', () => {
    const { t } = montar({ titulo: 'Contrapor', valorInicial: 15 });
    expect(t.getByTestId('encaixe-valor').props.value).toBe('15,00');
  });
});
