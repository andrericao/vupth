import { StyleSheet } from 'react-native';
import { ReactNode } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GluestackUIProvider } from '@gluestack-ui/themed';

import { config } from '../../../config/gluestack-ui.config';

import { ModalDePagamento } from '@components/ModalDePagamento';
import { paymentService } from '@services/paymentService';
import { useAuthStore } from '@stores/authStore';
import { usePendenciaStore } from '@stores/pendenciaStore';

// pendencia-de-pagamento (CLI-30): o aviso do 409 com o "Pagar" e o Pix.

jest.mock('expo-secure-store');
// posthog-no-app (DEC-501): o que a tela manda medir; o envio tem teste próprio (medicao.test.ts).
const mockMedir = jest.fn();
jest.mock('@services/medicao', () => ({
  ...jest.requireActual('@services/medicao'),
  medir: (...a: unknown[]) => mockMedir(...a),
}));
jest.mock('react-native-qrcode-svg', () => () => null);
const mockCopiar = jest.fn(async (_texto: string) => true);
jest.mock('@utils/copiar', () => ({ copiarTexto: (texto: string) => mockCopiar(texto) }));
jest.mock('@services/comprovante', () => ({ escolherComprovante: jest.fn(), escolherArquivo: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@services/paymentService', () => ({
  paymentService: { get: jest.fn(), claim: jest.fn(), acknowledge: jest.fn(), contest: jest.fn(), contestarNaoRecebi: jest.fn() },
}));

const get = paymentService.get as jest.Mock;
const claim = paymentService.claim as jest.Mock;
const acknowledge = paymentService.acknowledge as jest.Mock;
const contest = paymentService.contest as jest.Mock;
const contestarNaoRecebi = paymentService.contestarNaoRecebi as jest.Mock;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const comprovanteMock = require('@services/comprovante');
const escolherComprovante = comprovanteMock.escolherComprovante as jest.Mock;
const escolherArquivo = comprovanteMock.escolherArquivo as jest.Mock;

const PIX = {
  status: 'PENDING',
  services_value: 40,
  penalties_value: 5,
  amount: 45,
  pix_copy_paste: '000201pix',
  holder_name: 'Carlos Lima',
};

let client: QueryClient;
function montar() {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <GluestackUIProvider config={config}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </GluestackUIProvider>
  );
  return render(<ModalDePagamento />, { wrapper: Wrapper });
}

beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.setState({ accessToken: 'tk' });
  usePendenciaStore.getState().fechar();
  get.mockResolvedValue({ data: PIX });
  claim.mockResolvedValue({ data: { status: 'AWAITING_CONFIRMATION' } });
});

describe('ModalDePagamento', () => {
  it('fechado: nada', () => {
    expect(montar().toJSON()).toBeNull();
  });

  it('o aviso do 409: o total, com quem, e o "Pagar" abre o Pix dele', async () => {
    act(() => usePendenciaStore.getState().avisar([{ attendance_id: 'a1', status: 'PENDING', amount: 45, professional_name: 'Carlos' }]));
    const tela = montar();
    expect(tela.getByText('R$ 45,00 com Carlos.')).toBeTruthy();
    fireEvent.press(tela.getByTestId('pendencia-pagar'));
    expect(usePendenciaStore.getState().pagando).toBe('a1');
    expect(await tela.findByText('R$ 45,00', {}, { timeout: 15000 })).toBeTruthy();
  });

  // Aviso de pendencia = dinheiro: a faixa e o selo dizem isso antes do texto. O Pix
  // em si e a tela de pagar, nao um aviso, e nao ganha selo.
  it('o aviso de pendência é dinheiro: faixa forte e selo "Pagamento"; o Pix não tem selo', async () => {
    act(() => usePendenciaStore.getState().avisar([{ attendance_id: 'a1', status: 'PENDING', amount: 45, professional_name: 'Carlos' }]));
    const aviso = montar();
    expect(aviso.getByTestId('selo-do-tipo')).toBeTruthy();
    expect(aviso.getByText('Pagamento')).toBeTruthy();
    expect(StyleSheet.flatten(aviso.getByTestId('faixa-do-tipo').props.style).backgroundColor).toBe('#B3261E');
    aviso.unmount();

    act(() => usePendenciaStore.getState().pagar('a1'));
    const pix = montar();
    expect(await pix.findByText('R$ 40,00')).toBeTruthy();
    expect(pix.queryByTestId('selo-do-tipo')).toBeNull();
    expect(pix.queryByTestId('faixa-do-tipo')).toBeNull();
  });

  it('o aviso sem itens só tem o "Agora não", que fecha', () => {
    act(() => usePendenciaStore.getState().avisar([]));
    const tela = montar();
    expect(tela.queryByTestId('pendencia-pagar')).toBeNull();
    fireEvent.press(tela.getByTestId('pendencia-agora-nao'));
    expect(usePendenciaStore.getState().aviso).toBeNull();
  });

  // modal-mostra-pix-do-profissional (DEC-438): com a chave cadastrada, o QR, a chave e o "Copiar Pix" do profissional.
  it('com a chave do profissional: serviço, multa, total, para quem, QR, chave, "Copiar Pix", "Já paguei" e "Fechar"', async () => {
    get.mockResolvedValue({ data: { ...PIX, pix_key: '+5511111111111', key_type: 'PHONE' } });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    expect(tela.getByText('Carregando...')).toBeTruthy();
    expect(await tela.findByText('R$ 40,00')).toBeTruthy();
    expect(tela.getByText('R$ 5,00')).toBeTruthy();
    expect(tela.getByText('Para: Carlos Lima')).toBeTruthy();
    expect(tela.getByTestId('pix-ja-paguei')).toBeTruthy();
    expect(tela.getByTestId('pix-ok')).toBeTruthy();
    expect(tela.getByTestId('pix-do-profissional')).toBeTruthy();
    expect(tela.queryByTestId('pix-do-gateway')).toBeNull();
    expect(tela.queryByText('A confirmação é automática.')).toBeNull();
    expect(tela.getByText('Chave Pix: (11) 11111-1111')).toBeTruthy();
    await act(async () => {
      fireEvent.press(tela.getByTestId('pix-copiar'));
    });
    expect(mockCopiar).toHaveBeenCalledWith('000201pix');
    expect(tela.getByText('Copiado')).toBeTruthy();
    // politica-de-preco-saiba-mais (DEC-91): o total leva ao artigo do Suporte.
    expect(tela.getByTestId('preco-saiba-mais')).toBeTruthy();

    const invalidar = jest.spyOn(client, 'invalidateQueries');
    await act(async () => {
      fireEvent.press(tela.getByTestId('pix-ja-paguei'));
    });
    expect(claim).toHaveBeenCalledWith('a1', 'tk');
    expect(mockMedir.mock.calls).toEqual([['informou_pagamento', {}]]);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['pagamentos-pendentes'] });
    expect(tela.getByTestId('pix-status').props.children).toBe('Aguardando o profissional confirmar');
    expect(tela.queryByTestId('pix-ja-paguei')).toBeNull();
    // avisou que pagou: o QR sai da tela, para ninguém pagar duas vezes
    expect(tela.queryByTestId('pix-do-profissional')).toBeNull();
    fireEvent.press(tela.getByTestId('pix-ok'));
    expect(usePendenciaStore.getState().pagando).toBeNull();
  });

  it('sem nenhum Pix (gateway fora e profissional sem chave): o modal FICA e mantém o Já paguei', async () => {
    get.mockResolvedValue({ data: { status: 'PENDING', amount: 10, pix_copy_paste: null } });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    expect(await tela.findByTestId('pix-ja-paguei')).toBeTruthy();
    expect(tela.getByTestId('pix-ok')).toBeTruthy();
    expect(tela.queryByTestId('pix-do-profissional')).toBeNull();
    expect(tela.queryByTestId('pix-copiar')).toBeNull();
    expect(usePendenciaStore.getState().pagando).toBe('a1');
  });

  it('já pago ou contestado: sem o QR do profissional', async () => {
    for (const extra of [{ status: 'PAID' }, { status: 'PENDING', contested: true }]) {
      get.mockResolvedValue({ data: { ...PIX, pix_key: 'carlos@barbearia.com', key_type: 'EMAIL', ...extra } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      expect(await tela.findByTestId('pix-status')).toBeTruthy();
      expect(tela.queryByTestId('pix-do-profissional')).toBeNull();
      tela.unmount();
    }
  });

  it('sem serviço, multa e quem: só o total', async () => {
    get.mockResolvedValue({ data: { status: 'PENDING', amount: 10, pix_copy_paste: 'p' } });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    expect(await tela.findByText('R$ 10,00')).toBeTruthy();
    expect(tela.queryByText(/^Para:/)).toBeNull();
    expect(tela.queryByTestId('pix-dropdown')).toBeNull();
  });

  it('o "Já paguei" sem status na resposta fica aguardando', async () => {
    claim.mockResolvedValue({ data: {} });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    await tela.findByTestId('pix-ja-paguei');
    await act(async () => {
      fireEvent.press(tela.getByTestId('pix-ja-paguei'));
    });
    expect(tela.getByTestId('pix-status').props.children).toBe('Aguardando o profissional confirmar');
  });

  it('o "Já paguei" falhando ou o pagamento sem carregar: avisa', async () => {
    claim.mockRejectedValue(new Error('x'));
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    await tela.findByTestId('pix-ja-paguei');
    await act(async () => {
      fireEvent.press(tela.getByTestId('pix-ja-paguei'));
    });
    expect(tela.getByText('Não foi possível carregar o pagamento. Tente de novo.')).toBeTruthy();
    expect(mockMedir).not.toHaveBeenCalled();
  });

  it('erro ao carregar; o X fecha', async () => {
    get.mockRejectedValue(new Error('x'));
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    await waitFor(() => expect(tela.getByText('Não foi possível carregar o pagamento. Tente de novo.')).toBeTruthy());
    fireEvent.press(tela.getByTestId('pagamento-fechar'));
    expect(usePendenciaStore.getState().pagando).toBeNull();
  });

  it('já aguardando ou sem sessão: sem "Já paguei" e sem busca', async () => {
    get.mockResolvedValue({ data: { ...PIX, status: 'AWAITING_CONFIRMATION' } });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    expect(await tela.findByTestId('pix-ok')).toBeTruthy();
    expect(tela.queryByTestId('pix-codigo')).toBeNull();
    tela.unmount();

    get.mockClear();
    useAuthStore.setState({ accessToken: null });
    act(() => usePendenciaStore.getState().pagar('a2'));
    montar();
    expect(get).not.toHaveBeenCalled();
  });
});

// pagamento-pelo-asaas (DEC-119, Backend dea2d00): com `gateway` o Pix e o do Asaas; sem ele, o de hoje.
describe('ModalDePagamento — pelo Asaas', () => {
  const ASAAS = {
    ...PIX,
    pix_key: 'chave@prof.com',
    gateway: { provider: 'ASAAS', mode: 'SANDBOX', status: 'PENDING', pix_copy_paste: '000201asaas' },
  };

  // modal-com-gateway (DEC-337): com o gateway, o QR e o "Copiar Pix" da cobranca; o Pix do profissional nao aparece.
  it('com gateway: o QR e o Copiar Pix do gateway, sem a chave do profissional, com o "Já paguei" e a confirmação automática', async () => {
    get.mockResolvedValue({ data: ASAAS });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    expect(await tela.findByTestId('pix-ja-paguei')).toBeTruthy();
    expect(tela.getByTestId('pix-do-gateway')).toBeTruthy();
    expect(tela.getByText('Copiar Pix')).toBeTruthy();
    expect(tela.queryByTestId('pix-dropdown')).toBeNull();
    expect(tela.queryByTestId('pix-chave')).toBeNull();
    expect(tela.queryByText('chave@prof.com')).toBeNull();
    expect(tela.getByText('A confirmação é automática.')).toBeTruthy();
    expect(tela.getByTestId('pix-ok')).toBeTruthy();
  });

  it('Copiar Pix copia o código do gateway e diz Copiado', async () => {
    mockCopiar.mockClear();
    get.mockResolvedValue({ data: ASAAS });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    fireEvent.press(await tela.findByTestId('pix-copiar'));
    await waitFor(() => expect(tela.getByText('Copiado')).toBeTruthy());
    expect(mockCopiar).toHaveBeenCalledWith('000201asaas');
  });

  // varredura-de-qa (DEC-488): dizer "Copiado" sem ter copiado faria a pessoa colar outra coisa no banco.
  it('Copiar Pix falhou: avisa e não diz Copiado; tocar de novo copia e o aviso sai (DEC-512)', async () => {
    mockCopiar.mockClear();
    mockCopiar.mockResolvedValueOnce(false);
    get.mockResolvedValue({ data: ASAAS });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    const copiar = await tela.findByTestId('pix-copiar');
    await act(async () => {
      fireEvent.press(copiar);
    });
    expect(mockCopiar).toHaveBeenCalledTimes(1);
    expect(tela.queryByText('Copiado')).toBeNull();
    expect(tela.getByText('Copiar Pix')).toBeTruthy();
    expect(tela.getByText('Não foi possível copiar. Tente de novo.')).toBeTruthy();
    fireEvent.press(tela.getByTestId('pix-copiar'));
    expect(await tela.findByText('Copiado')).toBeTruthy();
    expect(tela.queryByTestId('pix-copiar-erro')).toBeNull();
    expect(mockCopiar).toHaveBeenLastCalledWith('000201asaas');
  });

  it('com gateway sem código (ou já pago): sem QR', async () => {
    get.mockResolvedValue({ data: { ...ASAAS, gateway: { ...ASAAS.gateway, pix_copy_paste: null } } });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    expect(await tela.findByTestId('pix-ja-paguei')).toBeTruthy();
    expect(tela.queryByTestId('pix-do-gateway')).toBeNull();
  });

  it('sandbox: a faixa "Pagamento de teste" e "Sem dinheiro real."; no modo real, nada disso', async () => {
    get.mockResolvedValue({ data: ASAAS });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const teste = montar();
    expect(await teste.findByTestId('pagamento-de-teste')).toBeTruthy();
    expect(teste.getByText('Pagamento de teste')).toBeTruthy();
    expect(teste.getByText('Sem dinheiro real.')).toBeTruthy();
    teste.unmount();

    get.mockResolvedValue({ data: { ...ASAAS, gateway: { ...ASAAS.gateway, mode: 'REAL' } } });
    const real = montar();
    expect(await real.findByTestId('pix-ja-paguei')).toBeTruthy();
    expect(real.queryByTestId('pagamento-de-teste')).toBeNull();
  });

  it('o webhook quita sozinho: o modal confere de 5 em 5 s e mostra "Pago"', async () => {
    jest.useFakeTimers();
    try {
      get.mockResolvedValueOnce({ data: ASAAS }).mockResolvedValue({ data: { ...ASAAS, status: 'PAID' } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      await act(async () => {});
      expect(tela.getByTestId('pix-status').props.children).toBe('Pagamento pendente');
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      expect(tela.getByTestId('pix-status').props.children).toBe('Pago');
      expect(tela.queryByText('A confirmação é automática.')).toBeNull();
      // o Asaas quitou: o "Já paguei" some
      expect(tela.queryByTestId('pix-ja-paguei')).toBeNull();
      get.mockClear();
      await act(async () => {
        jest.advanceTimersByTime(15000);
      });
      expect(get).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('o profissional recusa o "Já paguei": o modal confere, volta a pendente e avisa para conferir o pagamento', async () => {
    jest.useFakeTimers();
    try {
      get.mockResolvedValueOnce({ data: PIX }).mockResolvedValue({ data: { ...PIX, status: 'PENDING' } });
      claim.mockResolvedValue({ data: { status: 'AWAITING_CONFIRMATION' } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      await act(async () => {});
      await act(async () => {
        fireEvent.press(tela.getByTestId('pix-ja-paguei'));
      });
      expect(tela.queryByTestId('pix-ja-paguei')).toBeNull();
      expect(tela.queryByTestId('pix-recusado')).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      expect(tela.getByTestId('pix-recusado')).toBeTruthy();
      expect(tela.getByText('O profissional não confirmou o pagamento. Confira se ele saiu da sua conta.')).toBeTruthy();
      expect(tela.getByTestId('pix-ja-paguei')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('aberto pelo push PAYMENT_REFUSED: já mostra o aviso e o "Já paguei"', async () => {
    get.mockResolvedValue({ data: { ...PIX, status: 'PENDING' } });
    act(() => usePendenciaStore.getState().pagar('a1', true));
    const tela = montar();
    expect(await tela.findByTestId('pix-recusado')).toBeTruthy();
    expect(tela.getByTestId('pix-ja-paguei')).toBeTruthy();
  });

  it('sem gateway: o Pix do profissional e o "Já paguei", sem faixa de teste', async () => {
    get.mockResolvedValue({ data: { ...PIX, pix_key: 'chave@prof.com', key_type: 'EMAIL' } });
    act(() => usePendenciaStore.getState().pagar('a1'));
    const tela = montar();
    expect(await tela.findByTestId('pix-ja-paguei')).toBeTruthy();
    expect(tela.getByText('Chave Pix: chave@prof.com')).toBeTruthy();
    expect(tela.queryByTestId('pagamento-de-teste')).toBeNull();
  });

  // confirmar-ou-contestar-recebi (F4, BAK-16): o "Recebi" do profissional espera o cliente.
  describe('o Recebi do profissional (declarado)', () => {
    const DECLARADO = { ...PIX, status: 'PAID', declared: true, contested: false };

    it('pergunta se foi isso mesmo e "Confirmar" manda o acknowledge', async () => {
      get.mockResolvedValue({ data: DECLARADO });
      acknowledge.mockResolvedValue({ data: { ...DECLARADO, declared: false } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      expect(await tela.findByText(/Foi isso mesmo/, {}, { timeout: 15000 })).toBeTruthy();
      expect(tela.queryByTestId('pix-ja-paguei')).toBeNull();
      fireEvent.press(tela.getByTestId('pix-confirmar-recebi'));
      await waitFor(() => expect(acknowledge).toHaveBeenCalledWith('a1', 'tk'));
      await waitFor(() => expect(tela.queryByTestId('pix-recebi')).toBeNull());
    });

    it('"Contestar" abre o motivo opcional e manda o contest; depois mostra que foi contestado', async () => {
      get.mockResolvedValue({ data: DECLARADO });
      contest.mockResolvedValue({ data: { ...DECLARADO, contested: true } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      fireEvent.press(await tela.findByTestId('pix-contestar', {}, { timeout: 15000 }));
      expect(tela.queryByTestId('pix-confirmar-recebi')).toBeNull();
      fireEvent.changeText(tela.getByTestId('pix-contestar-motivo'), 'não recebi nada');
      fireEvent.press(tela.getByTestId('pix-contestar-enviar'));
      await waitFor(() => expect(contest).toHaveBeenCalledWith('a1', 'tk', 'não recebi nada'));
      expect(await tela.findByText(/Você contestou/)).toBeTruthy();
      expect(tela.queryByTestId('pix-contestar')).toBeNull();
      expect(tela.getByTestId('pix-confirmar-recebi')).toBeTruthy();
    });

    it('"Voltar" desfaz a contestação sem mandar nada; falha avisa e deixa tentar de novo', async () => {
      get.mockResolvedValue({ data: DECLARADO });
      acknowledge.mockRejectedValue(new Error('x'));
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      fireEvent.press(await tela.findByTestId('pix-contestar', {}, { timeout: 15000 }));
      fireEvent.press(tela.getByTestId('pix-contestar-voltar'));
      expect(contest).not.toHaveBeenCalled();
      fireEvent.press(tela.getByTestId('pix-confirmar-recebi'));
      expect(await tela.findByTestId('pix-recebi-erro')).toBeTruthy();
      expect(tela.getByTestId('pix-confirmar-recebi')).toBeTruthy();
    });

    it('pago pelo Asaas (sem declared): não pergunta nada', async () => {
      get.mockResolvedValue({ data: { ...PIX, status: 'PAID', declared: false } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      expect(await tela.findByText('Pago', {}, { timeout: 15000 })).toBeTruthy();
      expect(tela.queryByTestId('pix-recebi')).toBeNull();
    });
  });

  describe('contestar-nao-recebi (DEC-304)', () => {
    it('o profissional disse que não recebeu: contesta com motivo e comprovante, e o "Já paguei" sai', async () => {
      escolherComprovante.mockResolvedValue({ uri: 'file:///print.jpg', nome: 'comprovante.jpg', tipo: 'image/jpeg' });
      contestarNaoRecebi.mockResolvedValue({ data: { ...PIX, contested: true } });
      act(() => usePendenciaStore.getState().pagar('a1', true));
      const tela = montar();
      fireEvent.press(await tela.findByTestId('contestar-nao-recebi'));
      fireEvent.changeText(tela.getByTestId('contestar-nao-recebi-motivo'), 'Paguei às 14h');
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-anexar'));
      expect(await tela.findByText('Anexado: comprovante.jpg')).toBeTruthy();
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-enviar'));
      expect(await tela.findByTestId('contestacao-enviada')).toBeTruthy();
      expect(contestarNaoRecebi).toHaveBeenCalledWith('a1', 'tk', { motivo: 'Paguei às 14h', comprovante: { uri: 'file:///print.jpg', nome: 'comprovante.jpg', tipo: 'image/jpeg' } });
      expect(tela.queryByTestId('pix-ja-paguei')).toBeNull();
      expect(tela.queryByTestId('contestar-nao-recebi')).toBeNull();
    });

    it('anexa um arquivo (PDF) e ele vai no envio; o erro do arquivo aparece', async () => {
      const pdf = { uri: 'file:///extrato.pdf', nome: 'extrato.pdf', tipo: 'application/pdf' };
      escolherArquivo.mockRejectedValueOnce(new Error('O arquivo passa de 10 MB. Escolha um menor.')).mockResolvedValueOnce(pdf);
      contestarNaoRecebi.mockResolvedValue({ data: { ...PIX, contested: true } });
      act(() => usePendenciaStore.getState().pagar('a1', true));
      const tela = montar();
      fireEvent.press(await tela.findByTestId('contestar-nao-recebi'));
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-arquivo'));
      expect(await tela.findByText('O arquivo passa de 10 MB. Escolha um menor.')).toBeTruthy();
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-arquivo'));
      expect(await tela.findByText('Anexado: extrato.pdf')).toBeTruthy();
      expect(tela.getByText('Trocar por uma foto')).toBeTruthy();
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-enviar'));
      expect(await tela.findByTestId('contestacao-enviada')).toBeTruthy();
      expect(contestarNaoRecebi).toHaveBeenCalledWith('a1', 'tk', { motivo: '', comprovante: pdf });
    });

    it('o erro do envio aparece no formulário; Voltar fecha o formulário', async () => {
      contestarNaoRecebi.mockRejectedValue({ response: { status: 422, data: { code: 'PAYMENT_RECEIPT_INVALID' } } });
      escolherComprovante.mockRejectedValue(new Error('Permita o acesso à galeria para escolher o comprovante.'));
      act(() => usePendenciaStore.getState().pagar('a1', true));
      const tela = montar();
      fireEvent.press(await tela.findByTestId('contestar-nao-recebi'));
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-anexar'));
      expect(await tela.findByText('Permita o acesso à galeria para escolher o comprovante.')).toBeTruthy();
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-enviar'));
      expect(await tela.findByText(/não foi aceito/)).toBeTruthy();
      fireEvent.press(tela.getByTestId('contestar-nao-recebi-voltar'));
      expect(tela.queryByTestId('contestar-nao-recebi-form')).toBeNull();
    });

    // contestar-some-ao-fechar: o refused_at do servidor vale mesmo sem o push e sem ter visto a recusa ao vivo.
    it('recusado com o app fechado: ao voltar por Atendimentos, vê o aviso e ainda pode contestar', async () => {
      get.mockResolvedValue({ data: { ...PIX, status: 'PENDING', claimed_at: null, refused_at: '2026-12-25T10:00:00Z', contested: false } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      expect(await tela.findByTestId('contestar-nao-recebi')).toBeTruthy();
      expect(tela.getByTestId('pix-recusado')).toBeTruthy();
    });

    it('já contestado: o refused_at continua vindo, mas o botão não volta', async () => {
      get.mockResolvedValue({ data: { ...PIX, status: 'PENDING', refused_at: '2026-12-25T10:00:00Z', contested: true } });
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      expect(await tela.findByTestId('contestacao-enviada')).toBeTruthy();
      expect(tela.queryByTestId('contestar-nao-recebi')).toBeNull();
    });

    it('sem a recusa e sem "Já paguei" antes, não há o que contestar', async () => {
      act(() => usePendenciaStore.getState().pagar('a1'));
      const tela = montar();
      expect(await tela.findByTestId('pix-ja-paguei')).toBeTruthy();
      expect(tela.queryByTestId('contestar-nao-recebi')).toBeNull();
    });
  });
});
