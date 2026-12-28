import { ActivityIndicator, Alert, StyleSheet } from 'react-native';
import { act, fireEvent, waitFor, within } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { ScheduleModal } from '@components/ScheduleModal';
import { intentionsService } from '@services/intentionsService';
import { establishmentService } from '@services/establishmentService';
import { useAuthStore } from '@stores/authStore';
import { dataISO } from '@domain/establishment/horarios';

// Barra de encaixe (Andre, 26/09): escolhe o dia, vê os horários livres, confirma.

jest.mock('expo-secure-store');
// posthog-no-app (DEC-501): o que a tela manda medir; o envio tem teste próprio (medicao.test.ts).
const mockMedir = jest.fn();
const mockMedirRecusa = jest.fn();
jest.mock('@services/medicao', () => ({
  ...jest.requireActual('@services/medicao'),
  medir: (...a: unknown[]) => mockMedir(...a),
  medirRecusa: (...a: unknown[]) => mockMedirRecusa(...a),
}));
jest.mock('@services/intentionsService', () => ({
  intentionsService: { getPublicAgenda: jest.fn(), create: jest.fn() },
}));
const mockAdiantado = jest.fn();
jest.mock('@hooks/usePagamentoAdiantado', () => ({
  ...jest.requireActual('@hooks/usePagamentoAdiantado'),
  usePagamentoAdiantado: (...a: unknown[]) => mockAdiantado(...a),
}));
jest.mock('@services/establishmentService', () => ({ establishmentService: { getHours: jest.fn() } }));
// cliente-em-duas-lojas (DEC-599): sem nada que cruze, o agendar segue como sempre.
const mockConferir = jest.fn();
jest.mock('@services/cruzamentoService', () => ({ cruzamentoService: { conferir: (...a: unknown[]) => mockConferir(...a) } }));
jest.setTimeout(90000);

const amanha = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d;
};

function abrir(over: Partial<React.ComponentProps<typeof ScheduleModal>> = {}) {
  const props: React.ComponentProps<typeof ScheduleModal> & { onClose: jest.Mock; onPrecisaLogin: jest.Mock; onAgendado: jest.Mock } = {
    visible: true,
    onClose: jest.fn(),
    professionalId: 'p1',
    establishmentId: 'e1',
    serviceItemIds: ['s1'],
    minutosDoServico: 60,
    onPrecisaLogin: jest.fn(),
    onAgendado: jest.fn(),
    ...(over as object),
  };
  return { props, ...renderWithProviders(<ScheduleModal {...props} />) };
}

describe('ScheduleModal — barra de encaixe', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConferir.mockResolvedValue({ data: { overlaps: [] } });
    mockAdiantado.mockReturnValue(false);
    useAuthStore.setState({ accessToken: 'tk' });
    (intentionsService.getPublicAgenda as jest.Mock).mockResolvedValue({ data: { frame: null, blocks: [] } });
    // Amanhã aberto das 09:00 às 11:00.
    (establishmentService.getHours as jest.Mock).mockResolvedValue({
      data: { configured: true, weekly: [], exceptions: [], upcoming: [{ date: dataISO(amanha()), day: 'MONDAY', closed: false, opens: '09:00', closes: '11:00' }] },
    });
  });

  it('o título e o botão dizem só "Agendar" — sem "Confirmar" (guia de texto 4.6)', async () => {
    const { getAllByText, queryByText } = abrir();
    await act(async () => {});
    expect(getAllByText('Agendar')).toHaveLength(2); // o título e o botão
    expect(queryByText('Confirmar')).toBeNull();
    expect(queryByText('Solicitar')).toBeNull();
  });

  // agendar-com-pagamento-adiantado (DEC-105/115): 3 faltas avisam em uma linha; agendar nao e barrado.
  it('com 3 faltas, mostra o aviso do pagamento adiantado e o Agendar segue livre; sem faltas, nada', async () => {
    mockAdiantado.mockReturnValue(true);
    const com = abrir();
    await act(async () => {});
    expect(com.getByTestId('pagamento-adiantado')).toBeTruthy();
    expect(com.getByTestId('confirmar-agendamento')).toBeTruthy();
    com.unmount();
    mockAdiantado.mockReturnValue(false);
    const sem = abrir();
    await act(async () => {});
    expect(sem.queryByTestId('pagamento-adiantado')).toBeNull();
  });

  it('pedir corte não mostra o aviso (o pagamento adiantado é do agendar)', async () => {
    mockAdiantado.mockReturnValue(true);
    const { queryByTestId } = abrir({ corte: { onEscolher: jest.fn() } });
    await act(async () => {});
    expect(queryByTestId('pagamento-adiantado')).toBeNull();
  });

  it('sem horário escolhido, "Agendar" não agenda', async () => {
    const { getByTestId } = abrir();
    await act(async () => {});
    fireEvent.press(getByTestId('confirmar-agendamento'));
    expect(intentionsService.create).not.toHaveBeenCalled();
  });

  it('escolhe amanhã, vê os horários em que o serviço cabe, escolhe e confirma', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    (intentionsService.create as jest.Mock).mockResolvedValue({ data: {} });
    const { getAllByRole, findByTestId, getByTestId, queryByTestId, props } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    expect(await findByTestId('horario-09:00')).toBeTruthy();
    expect(getByTestId('horario-10:00')).toBeTruthy();
    expect(queryByTestId('horario-10:30')).toBeNull();
    fireEvent.press(getByTestId('horario-09:30'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    const [dados, token] = (intentionsService.create as jest.Mock).mock.calls[0];
    expect(token).toBe('tk');
    expect(dados.professionalId).toBe('p1');
    expect(dados.serviceItemIds).toEqual(['s1']);
    expect(new Date(dados.desiredTime).getHours()).toBe(9);
    // tolerancia-do-agendamento (DEC-313): sem escolher, vai a padrão (30).
    expect(dados.tolerance_minutes).toBe(30);
    // aviso-agendado: a tela sai primeiro; o "Agendado" vem depois que a janela fechou.
    expect(props.onAgendado).toHaveBeenCalled();
    expect(mockMedir.mock.calls).toEqual([['agendou', { antecedencia: 'amanha', cupom: 'nao' }]]);
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Agendado', expect.stringMatching(/às 09:30/)));
    // A ordem, e nao o relogio: com o PC carregado o adiamento ja tinha passado antes da conferencia e o teste
    // falhava sem defeito (teste no PC de 22/12, 104 s nesta suite). A tela sai antes do "Agendado".
    const aviso = alerta.mock.calls.findIndex(([titulo]) => titulo === 'Agendado');
    expect(props.onAgendado.mock.invocationCallOrder[0]).toBeLessThan(alerta.mock.invocationCallOrder[aviso]);
    alerta.mockRestore();
  });

  it('tolerância: aparece com o horário escolhido e vai a escolhida (DEC-313)', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    (intentionsService.create as jest.Mock).mockResolvedValue({ data: {} });
    const { getAllByRole, findByTestId, getByTestId, queryByTestId } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    await findByTestId('horario-09:00');
    expect(queryByTestId('tolerancia')).toBeNull();
    fireEvent.press(getByTestId('horario-09:30'));
    expect(getByTestId('tolerancia')).toBeTruthy();
    fireEvent.press(getByTestId('tolerancia-60'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect((intentionsService.create as jest.Mock).mock.calls[0][0]).toHaveProperty('tolerance_minutes', 60);
    // aviso-agendado: o "Agendado" adiado sai aqui, e nao no teste seguinte (CI do #296, linha do PAYMENT_PENDING).
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Agendado', expect.any(String)));
    (Alert.alert as jest.Mock).mockRestore();
  });

  // cupom-em-configuracoes: o cupom escolhido vai na intenção; se não vale, o aviso e o cupom sai.
  it('com cupom, manda o coupon_campaign_id; 422 COUPON_NOT_ACTIVE avisa e solta o cupom', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const onCupomInvalido = jest.fn();
    (intentionsService.create as jest.Mock).mockRejectedValue({ response: { status: 422, data: { code: 'COUPON_NOT_ACTIVE' } } });
    const { getAllByRole, findByTestId, getByTestId, props } = abrir({ couponCampaignId: 'cp1', onCupomInvalido });
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    await findByTestId('horario-09:00');
    fireEvent.press(getByTestId('horario-09:30'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect((intentionsService.create as jest.Mock).mock.calls[0][0]).toHaveProperty('coupon_campaign_id', 'cp1');
    expect(onCupomInvalido).toHaveBeenCalled();
    expect(props.onClose).toHaveBeenCalled();
    expect(alerta).toHaveBeenCalledWith('Cupom', expect.stringMatching(/não está valendo/));
    alerta.mockRestore();
  });

  // aviso-de-chegada-na-entrada (André, 22/10): faltando menos de 1 h para o horário
  // agendado, o aviso diz até que horas estar na loja; Cancelar não agenda.
  it('faltando menos de 1 h para o horário: avisa; Cancelar não agenda, Confirmar agenda', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    (intentionsService.create as jest.Mock).mockResolvedValue({ data: {} });
    const { getAllByRole, findByTestId, getByTestId } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    await findByTestId('horario-09:00');
    fireEvent.press(getByTestId('horario-09:30'));
    const faltam45 = new Date(amanha());
    faltam45.setHours(8, 45, 0, 0);
    const agora = jest.spyOn(Date, 'now').mockReturnValue(faltam45.getTime());
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect(intentionsService.create).not.toHaveBeenCalled();
    const [titulo, mensagem, botoes] = alerta.mock.calls[0] as [string, string, { text: string; onPress?: () => void }[]];
    expect(titulo).toBe('Esteja na loja');
    expect(mensagem).toBe('Esteja na loja às 09:25.');
    expect(botoes.map((b) => b.text)).toEqual(['Cancelar', 'Confirmar']);
    await act(async () => {
      botoes.find((b) => b.text === 'Confirmar')!.onPress!();
    });
    expect(intentionsService.create).toHaveBeenCalledTimes(1);
    agora.mockRestore();
    // aviso-agendado: o "Agendado" adiado sai aqui, e nao no teste seguinte.
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Agendado', expect.any(String)));
    alerta.mockRestore();
  });

  // cliente-em-duas-lojas (DEC-599, mockup ①): avisa antes de marcar um horario que cruza com o da outra loja.
  describe('com serviço em outra loja no mesmo horário', () => {
    const as = (h: number, m: number) => {
      const d = amanha();
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    };
    const cruza = {
      overlaps: [{ establishmentName: 'Studio Bella', professionalName: 'Ana', services: [{ customName: 'Manicure' }], expectedStart: as(8, 30), expectedEnd: as(9, 50) }],
      expectedStart: as(9, 30),
      expectedEnd: as(10, 30),
    };
    type Botao = { text: string; onPress?: () => void };
    async function tocarEmAgendar(alerta: jest.SpyInstance) {
      const tela = abrir({ nomesDosServicos: 'Corte' });
      await act(async () => {});
      fireEvent.press(tela.getAllByRole('button')[1]);
      await tela.findByTestId('horario-09:00');
      fireEvent.press(tela.getByTestId('horario-09:30'));
      await act(async () => {
        fireEvent.press(tela.getByTestId('confirmar-agendamento'));
      });
      return { tela, chamada: alerta.mock.calls[0] as [string, string, Botao[], object] };
    }

    it('avisa e não marca; "Marcar mesmo assim" marca', async () => {
      const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      (intentionsService.create as jest.Mock).mockResolvedValue({ data: {} });
      mockConferir.mockResolvedValue({ data: cruza });
      const { chamada: [titulo, mensagem, botoes, opcoes] } = await tocarEmAgendar(alerta);
      expect(mockConferir).toHaveBeenCalledWith({ professionalId: 'p1', serviceItemIds: ['s1'], startTime: as(9, 30) }, 'tk');
      expect(intentionsService.create).not.toHaveBeenCalled();
      expect(titulo).toBe('Você já tem um horário perto deste');
      expect(mensagem).toMatch(/^Manicure em Studio Bella, das 08:30 às 09:50\. Corte às 09:30 começa antes/);
      expect(botoes.map((b) => b.text)).toEqual(['Escolher outro horário', 'Marcar mesmo assim', 'Fechar']);
      expect(opcoes).toMatchObject({ cancelarNoX: true });
      await act(async () => {
        botoes[1].onPress!();
      });
      expect(intentionsService.create).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(alerta).toHaveBeenCalledWith('Agendado', expect.any(String)));
      alerta.mockRestore();
    });

    it('"Escolher outro horário" solta o escolhido e a janela segue aberta', async () => {
      const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      mockConferir.mockResolvedValue({ data: cruza });
      const { tela, chamada } = await tocarEmAgendar(alerta);
      expect(tela.getByTestId('tolerancia')).toBeTruthy();
      await act(async () => {
        chamada[2][0].onPress!();
      });
      expect(tela.queryByTestId('tolerancia')).toBeNull();
      expect(tela.props.onClose).not.toHaveBeenCalled();
      expect(intentionsService.create).not.toHaveBeenCalled();
      alerta.mockRestore();
    });

    it('servidor sem a rota ou sem rede: marca como sempre', async () => {
      const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      (intentionsService.create as jest.Mock).mockResolvedValue({ data: {} });
      mockConferir.mockRejectedValue({ response: { status: 404 } });
      await tocarEmAgendar(alerta);
      expect(intentionsService.create).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(alerta).toHaveBeenCalledWith('Agendado', expect.any(String)));
      alerta.mockRestore();
    });
  });

  it('a recusa do servidor vira a frase dela', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    (intentionsService.create as jest.Mock).mockRejectedValue({ response: { status: 409, data: { code: 'PROFESSIONAL_AGENDA_FULL' } } });
    const { getAllByRole, findByTestId, getByTestId } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    fireEvent.press(await findByTestId('horario-09:00'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect(alerta).toHaveBeenCalledWith('Não foi possível agendar', expect.stringMatching(/ocupado/));
    expect(mockMedirRecusa).toHaveBeenCalledWith({ response: { status: 409, data: { code: 'PROFESSIONAL_AGENDA_FULL' } } });
    expect(mockMedir).not.toHaveBeenCalled();
    alerta.mockRestore();
  });

  // horario-ocupado-recusa (DEC-492)
  describe('o horário foi ocupado enquanto a pessoa escolhia (409 AGENDA_SLOT_TAKEN)', () => {
    const as = (h: number) => new Date(new Date(amanha()).setHours(h, 0, 0, 0)).toISOString();

    async function tentarAs9(alerta: jest.SpyInstance) {
      (intentionsService.create as jest.Mock).mockRejectedValueOnce({ response: { status: 409, data: { code: 'AGENDA_SLOT_TAKEN' } } });
      const tela = abrir();
      await act(async () => {});
      fireEvent.press(tela.getAllByRole('button')[1]);
      fireEvent.press(await tela.findByTestId('horario-09:00'));
      await act(async () => {
        fireEvent.press(tela.getByTestId('confirmar-agendamento'));
      });
      expect(alerta).toHaveBeenCalledWith('Não foi possível agendar', 'Este horário acabou de ser ocupado. Escolha outro.');
      return tela;
    }

    it('avisa, busca os horários de novo e agenda outro com os mesmos serviços', async () => {
      const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      (intentionsService.getPublicAgenda as jest.Mock)
        .mockResolvedValueOnce({ data: { frame: null, blocks: [] } })
        .mockResolvedValue({ data: { frame: null, blocks: [{ start: as(9), durationMinutes: 60, type: 'INTENTION' }] } });
      const tela = await tentarAs9(alerta);

      expect(tela.props.onClose).not.toHaveBeenCalled();
      await waitFor(() => expect(tela.queryByTestId('horario-09:00')).toBeNull());

      (intentionsService.create as jest.Mock).mockResolvedValueOnce({ data: {} });
      fireEvent.press(tela.getByTestId('horario-10:00'));
      await act(async () => {
        fireEvent.press(tela.getByTestId('confirmar-agendamento'));
      });
      const [dados] = (intentionsService.create as jest.Mock).mock.calls[1];
      expect(dados.serviceItemIds).toEqual(['s1']);
      expect(dados.desiredTime).toBe(as(10));
      alerta.mockRestore();
    });

    it('a busca nova falhou: ficam os horários que já apareciam, e nenhum escolhido', async () => {
      const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      (intentionsService.getPublicAgenda as jest.Mock)
        .mockResolvedValueOnce({ data: { frame: null, blocks: [{ start: as(10), durationMinutes: 60, type: 'INTENTION' }] } })
        .mockRejectedValue(new Error('Network Error'));
      const tela = await tentarAs9(alerta);

      await waitFor(() => expect(intentionsService.getPublicAgenda).toHaveBeenCalledTimes(2));
      await act(async () => {});
      expect(tela.getByTestId('horario-09:00')).toBeTruthy();
      expect(tela.queryByTestId('horario-10:00')).toBeNull();
      fireEvent.press(tela.getByTestId('confirmar-agendamento'));
      expect(intentionsService.create).toHaveBeenCalledTimes(1);
      alerta.mockRestore();
    });
  });

  it('pagamento pendente (409 PAYMENT_PENDING, CLI-30): fecha e mostra o aviso com o "Pagar"', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { usePendenciaStore } = require('@stores/pendenciaStore');
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const itens = [{ attendance_id: 'a0', status: 'PENDING', amount: 45 }];
    (intentionsService.create as jest.Mock).mockRejectedValue({ response: { status: 409, data: { code: 'PAYMENT_PENDING', items: itens } } });
    const { getAllByRole, findByTestId, getByTestId, props } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    fireEvent.press(await findByTestId('horario-09:00'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect(usePendenciaStore.getState().aviso).toEqual(itens);
    expect(props.onClose).toHaveBeenCalled();
    expect(alerta).not.toHaveBeenCalled();
    usePendenciaStore.getState().fechar();
    alerta.mockRestore();
  });

  it('duas multas pendentes (409 PENALTY_LIMIT_REACHED, DEC-83): fecha e mostra o aviso com "Pagar multa"', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    (intentionsService.create as jest.Mock).mockRejectedValue({
      response: { status: 409, data: { code: 'PENALTY_LIMIT_REACHED', limit: 2, total: 8 } },
    });
    const { getAllByRole, findByTestId, getByTestId, props } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    fireEvent.press(await findByTestId('horario-09:00'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect(props.onClose).toHaveBeenCalled();
    expect(props.onAgendado).not.toHaveBeenCalled();
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(alerta.mock.calls[0][0]).toBe('Multas pendentes');
    expect((alerta.mock.calls[0][2] as { text: string }[]).map((b) => b.text)).toEqual(['Agora não', 'Pagar multa']);
    alerta.mockRestore();
  });

  it('visitante: confirmar leva ao login, sem agendar', async () => {
    useAuthStore.setState({ accessToken: null });
    const { getAllByRole, findByTestId, getByTestId, props } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    fireEvent.press(await findByTestId('horario-09:00'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect(props.onPrecisaLogin).toHaveBeenCalled();
    expect(intentionsService.create).not.toHaveBeenCalled();
  });

  it('dia sem horário da loja: diz que a loja não informou', async () => {
    (establishmentService.getHours as jest.Mock).mockResolvedValue({ data: { configured: false, weekly: [], exceptions: [], upcoming: [] } });
    const { getAllByRole, findByTestId } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    expect((await findByTestId('sem-horario')).props.children).toMatch(/não informou/);
  });

  it('"Cancelar" só fecha', async () => {
    const { getByText, props } = abrir();
    await act(async () => {});
    fireEvent.press(getByText('Cancelar'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });
});

// Pedido de corte com dia e horário (S26): a mesma barra, mas o modal só
// devolve a escolha — quem pede o corte é a tela.
describe('ScheduleModal — modo corte', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConferir.mockResolvedValue({ data: { overlaps: [] } });
    useAuthStore.setState({ accessToken: 'tk' });
    (intentionsService.getPublicAgenda as jest.Mock).mockResolvedValue({ data: { frame: null, blocks: [] } });
    (establishmentService.getHours as jest.Mock).mockResolvedValue({
      data: { configured: true, weekly: [], exceptions: [], upcoming: [{ date: dataISO(amanha()), day: 'MONDAY', closed: false, opens: '09:00', closes: '11:00' }] },
    });
  });

  it('"Assim que abrir" devolve null e fecha, sem agendar', async () => {
    const onEscolher = jest.fn();
    const { getByTestId, getByText, props } = abrir({ corte: { onEscolher } });
    await act(async () => {});
    expect(getByText('Solicitar atendimento')).toBeTruthy();
    expect(getByText('O profissional responde em 5 min.')).toBeTruthy();
    fireEvent.press(getByTestId('corte-assim-que-abrir'));
    expect(onEscolher).toHaveBeenCalledWith(null);
    expect(props.onClose).toHaveBeenCalled();
    expect(intentionsService.create).not.toHaveBeenCalled();
  });

  it('a caixa rola dentro de si e o Cancelar fica dentro dela (cancelar-fora-da-caixa)', async () => {
    const { getByTestId, getByText } = abrir({ corte: { onEscolher: jest.fn() } });
    await act(async () => {});
    expect(getByTestId('agenda-rolagem')).toBeTruthy();
    expect(getByText('Cancelar')).toBeTruthy();
  });

  // cancelar-cortado-no-solicitar (Andre, 18/10): com a rolagem em volta de TUDO, o
  // "Cancelar" ficava abaixo da dobra, cortado na borda da caixa, sem nada que
  // avisasse que dava para rolar. Os botões saem da rolagem e ficam no rodapé da
  // caixa: o que cresce com a fonte do aparelho é o miolo, que rola; os botões
  // aparecem sempre.
  it('"Solicitar" e "Cancelar" ficam no rodapé fixo, fora da rolagem', async () => {
    const { getByTestId } = abrir({ corte: { onEscolher: jest.fn() } });
    await act(async () => {});
    const rolagem = within(getByTestId('agenda-rolagem'));
    expect(rolagem.queryByText('Cancelar')).toBeNull();
    expect(rolagem.queryByText('Solicitar')).toBeNull();
    expect(rolagem.queryByTestId('confirmar-agendamento')).toBeNull();
    const rodape = within(getByTestId('agenda-rodape'));
    expect(rodape.getByText('Cancelar')).toBeTruthy();
    expect(rodape.getByText('Solicitar')).toBeTruthy();
    expect(rodape.getByTestId('confirmar-agendamento')).toBeTruthy();
    // O miolo (título, "Assim que abrir", dias) é o que rola.
    expect(rolagem.getByText('Solicitar atendimento')).toBeTruthy();
    expect(rolagem.getByTestId('corte-assim-que-abrir')).toBeTruthy();
  });

  it('a caixa tem altura MÁXIMA relativa ao espaço da janela, nunca altura cravada (fonte ampliada)', async () => {
    const { getByTestId } = abrir({ corte: { onEscolher: jest.fn() } });
    await act(async () => {});
    const caixa = StyleSheet.flatten(getByTestId('agenda-caixa').props.style);
    expect(caixa.maxHeight).toBe('100%');
    expect(caixa.height).toBeUndefined();
    // O miolo encolhe antes de empurrar o rodapé para fora da caixa.
    const rolagem = StyleSheet.flatten(getByTestId('agenda-rolagem').props.style);
    expect(rolagem.flexShrink).toBe(1);
  });

  // dia-liberado-agenda-direto (DEC-460): o servidor recusa o pedido com horário em dia liberado.
  const agendaDeAmanha = (liberada: boolean) =>
    (intentionsService.getPublicAgenda as jest.Mock).mockResolvedValue({
      data: { frame: null, blocks: [], days: [{ date: dataISO(amanha()), closed: !liberada, store_open: true, agenda_released: liberada }] },
    });

  it('dia liberado: vira "Agendar", agenda direto e não manda o pedido; "Assim que abrir" continua', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    (intentionsService.create as jest.Mock).mockResolvedValue({ data: {} });
    mockAdiantado.mockReturnValue(true);
    agendaDeAmanha(true);
    const onEscolher = jest.fn();
    const onAgendado = jest.fn();
    const t = abrir({ corte: { onEscolher }, onAgendado, couponCampaignId: 'camp-1' });
    await act(async () => {});
    expect(t.getByText('Solicitar atendimento')).toBeTruthy(); // sem dia escolhido, ainda é o pedido
    expect(t.queryByTestId('pagamento-adiantado')).toBeNull();
    fireEvent.press(t.getByLabelText(`Dia ${amanha().getDate()}`));
    fireEvent.press(await t.findByTestId('horario-09:30'));
    expect(t.getAllByText('Agendar')).toHaveLength(2); // o título e o botão
    expect(t.queryByText('Solicitar atendimento')).toBeNull();
    expect(t.getByTestId('corte-assim-que-abrir')).toBeTruthy();
    expect(t.getByTestId('tolerancia')).toBeTruthy();
    expect(t.getByTestId('pagamento-adiantado')).toBeTruthy();
    mockAdiantado.mockReturnValue(false);
    // Perto da meia-noite, o aviso de chegada (menos de 1 h) não entra: 09:30 de amanhã está sempre a mais de 9 h.
    await act(async () => {
      fireEvent.press(t.getByTestId('confirmar-agendamento'));
    });
    expect(intentionsService.create).toHaveBeenCalledWith(
      expect.objectContaining({ coupon_campaign_id: 'camp-1' }), 'tk',
    );
    expect(onEscolher).not.toHaveBeenCalled();
    expect(onAgendado).toHaveBeenCalled();
  });

  it('dia não liberado: segue como solicitação', async () => {
    agendaDeAmanha(false);
    const onEscolher = jest.fn();
    const t = abrir({ corte: { onEscolher } });
    await act(async () => {});
    fireEvent.press(t.getByLabelText(`Dia ${amanha().getDate()}`));
    fireEvent.press(await t.findByTestId('horario-09:30'));
    expect(t.getByText('Solicitar atendimento')).toBeTruthy();
    await act(async () => {
      fireEvent.press(t.getByTestId('confirmar-agendamento'));
    });
    expect(onEscolher).toHaveBeenCalledWith(expect.any(Date));
    expect(intentionsService.create).not.toHaveBeenCalled();
  });

  it('com dia e horário escolhidos, devolve o horário — sem criar intenção', async () => {
    const onEscolher = jest.fn();
    const { getAllByRole, findByTestId, getByTestId, getByText, props } = abrir({ corte: { onEscolher } });
    await act(async () => {});
    // O 1º botão é o "Assim que abrir"; depois vêm hoje e amanhã.
    fireEvent.press(getAllByRole('button')[2]);
    fireEvent.press(await findByTestId('horario-09:30'));
    // cancelar-fora-da-caixa (CLI-7): o botão diz só "Solicitar" (DEC-459) — o horário já está escolhido acima.
    expect(getByText('Solicitar')).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    const [horario] = onEscolher.mock.calls[0] as [Date];
    expect(horario.getHours()).toBe(9);
    expect(horario.getMinutes()).toBe(30);
    expect(props.onClose).toHaveBeenCalled();
    expect(intentionsService.create).not.toHaveBeenCalled();
  });
});

describe('ScheduleModal — o que sobra (cobertura-98)', () => {
  const horas = (dia: Record<string, unknown>) =>
    (establishmentService.getHours as jest.Mock).mockResolvedValue({
      data: { configured: true, weekly: [], exceptions: [], upcoming: [{ date: dataISO(amanha()), day: 'MONDAY', ...dia }] },
    });

  beforeEach(() => {
    jest.clearAllMocks();
    mockConferir.mockResolvedValue({ data: { overlaps: [] } });
    useAuthStore.setState({ accessToken: 'tk' });
    (intentionsService.getPublicAgenda as jest.Mock).mockResolvedValue({ data: { frame: null, blocks: [] } });
  });

  // agendar-esconde-dias-fechados (André, 24/10): o dia fechado nem aparece no seletor.
  it('a loja fechada no dia: o dia some do seletor', async () => {
    horas({ closed: true, opens: null, closes: null });
    const { queryByLabelText, getByLabelText } = abrir();
    await act(async () => {});
    expect(queryByLabelText(`Dia ${amanha().getDate()}`)).toBeNull();
    expect(getByLabelText('Hoje')).toBeTruthy();
  });

  // agenda-da-semana-nao-liberada (24/10, Backend 481c56c): store_open e agenda_released decidem o dia.
  const agendaComDia = (d: object) =>
    (intentionsService.getPublicAgenda as jest.Mock).mockResolvedValue({
      data: { frame: null, blocks: [], days: [{ date: dataISO(amanha()), ...d }] },
    });

  it('store_open=false: o dia some; sem o campo, vale o horário da loja', async () => {
    horas({ closed: false, opens: '09:00', closes: '11:00' });
    agendaComDia({ closed: true, store_open: false, agenda_released: false });
    const t = abrir();
    await act(async () => {});
    expect(t.queryByLabelText(`Dia ${amanha().getDate()}`)).toBeNull();
  });

  it('folga do profissional (DEC-461): a loja abre, mas o dia some e não há Solicitar', async () => {
    horas({ closed: false, opens: '09:00', closes: '11:00' });
    agendaComDia({ closed: true, store_open: true, agenda_released: false, day_off: true });
    const t = abrir({ onSolicitar: jest.fn() });
    await act(async () => {});
    expect(t.queryByLabelText(`Dia ${amanha().getDate()}`)).toBeNull();
    expect(t.getByLabelText('Hoje')).toBeTruthy();
    expect(t.queryByText('Solicitar agendamento')).toBeNull();
  });

  it('a loja abre e o profissional não liberou: Solicitar, com o horário, e o pedido sai pelo dono da tela', async () => {
    horas({ closed: false, opens: '09:00', closes: '11:00' });
    agendaComDia({ closed: true, store_open: true, agenda_released: false });
    const onSolicitar = jest.fn();
    const t = abrir({ onSolicitar });
    await act(async () => {});
    fireEvent.press(t.getByLabelText(`Dia ${amanha().getDate()}`));
    expect(await t.findByTestId('agenda-nao-liberada')).toBeTruthy();
    expect(t.getAllByText('Solicitar agendamento').length).toBe(2); // o título e o botão (DEC-130)
    expect(t.queryByText('Agendar', { exact: true })).toBeNull(); // nem o título nem o botão dizem Agendar
    fireEvent.press(await t.findByTestId('horario-09:00'));
    await act(async () => {
      fireEvent.press(t.getByTestId('confirmar-agendamento'));
    });
    const [horario] = onSolicitar.mock.calls[0] as [Date];
    expect(horario.getHours()).toBe(9);
    expect(intentionsService.create).not.toHaveBeenCalled();
    expect(t.props.onClose).toHaveBeenCalled();
  });

  it('os dois liberados: agenda direto, sem Solicitar', async () => {
    horas({ closed: false, opens: '09:00', closes: '11:00' });
    agendaComDia({ closed: false, store_open: true, agenda_released: true });
    const t = abrir({ onSolicitar: jest.fn() });
    await act(async () => {});
    fireEvent.press(t.getByLabelText(`Dia ${amanha().getDate()}`));
    expect(await t.findByTestId('horario-09:00')).toBeTruthy();
    expect(t.queryByTestId('agenda-nao-liberada')).toBeNull();
    expect(t.queryByText('Solicitar agendamento')).toBeNull();
  });

  // agenda-desligada-leva-a-solicitar (DEC-583): o profissional desligou a agenda do dia com esta janela aberta.
  it.each([
    ['Agendar', 'onSolicitar', 'Solicitar agendamento'],
    ['pedido de corte', 'corte', 'Solicitar'],
  ])('%s, com a agenda desligada no meio: avisa, continua aberto com o horário e passa a solicitar', async (_caso, janela, botao) => {
    horas({ closed: false, opens: '09:00', closes: '11:00' });
    agendaComDia({ closed: false, store_open: true, agenda_released: true });
    (intentionsService.create as jest.Mock).mockRejectedValue({ response: { status: 409, data: { code: 'AGENDA_NOT_ACCEPTING_NEW' } } });
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const pedir = jest.fn();
    const t = abrir(janela === 'corte' ? { corte: { onEscolher: pedir } } : { onSolicitar: pedir });
    await act(async () => {});
    fireEvent.press(t.getByLabelText(`Dia ${amanha().getDate()}`));
    fireEvent.press(await t.findByTestId('horario-09:00'));
    await act(async () => {
      fireEvent.press(t.getByTestId('confirmar-agendamento'));
    });
    expect(alerta).toHaveBeenCalledWith('Não foi possível agendar', 'O profissional fechou a agenda deste dia. Você ainda pode solicitar o horário.');
    expect(t.props.onClose).not.toHaveBeenCalled();
    expect(pedir).not.toHaveBeenCalled(); // nada é pedido sozinho
    expect(within(t.getByTestId('confirmar-agendamento')).getByText(botao)).toBeTruthy();

    await act(async () => {
      fireEvent.press(t.getByTestId('confirmar-agendamento'));
    });
    expect((pedir.mock.calls[0] as [Date])[0].getHours()).toBe(9);
    expect(intentionsService.create).toHaveBeenCalledTimes(1);
    alerta.mockRestore();
  });

  it('o serviço não cabe no dia: diz que não há horário livre', async () => {
    horas({ closed: false, opens: '09:00', closes: '09:30' });
    const { getAllByRole, findByText } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    expect(await findByText('Não há horário livre para este serviço neste dia.')).toBeTruthy();
  });

  it('enquanto a agenda e o horário não chegam: "Buscando horários..."; as leituras falhando não quebram', async () => {
    let soltar: (v: unknown) => void = () => {};
    (establishmentService.getHours as jest.Mock).mockReturnValue(new Promise((r) => (soltar = r)));
    (intentionsService.getPublicAgenda as jest.Mock).mockRejectedValue(new Error('x'));
    const { getAllByRole, getByText } = abrir();
    fireEvent.press(getAllByRole('button')[1]);
    expect(getByText('Buscando horários...')).toBeTruthy();
    await act(async () => soltar(Promise.reject(new Error('y'))));
  });

  // Guia de texto, regra 6: "Agendando..." dentro do botão vira o botão
  // desabilitado com o spinner. Sem isso, o rótulo trocava de palavra a cada
  // estado e o toque repetido mandava a intenção duas vezes.
  it('enquanto o servidor responde: o botão fica desabilitado com o spinner, sem "Agendando..." e sem enviar de novo', async () => {
    horas({ closed: false, opens: '09:00', closes: '11:00' });
    (intentionsService.create as jest.Mock).mockReturnValue(new Promise(() => {}));
    const { getAllByRole, findByTestId, getByTestId, queryByText } = abrir();
    await act(async () => {});
    fireEvent.press(getAllByRole('button')[1]);
    fireEvent.press(await findByTestId('horario-09:00'));
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect(queryByText(/Agendando/)).toBeNull();
    expect(within(getByTestId('confirmar-agendamento')).UNSAFE_queryAllByType(ActivityIndicator).length).toBeGreaterThan(0);
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-agendamento'));
    });
    expect(intentionsService.create).toHaveBeenCalledTimes(1);
  });
});


// pedir-encaixe (CLI-25, mockup ②, DEC-143/144): com a chave ligada, hoje mostra os ocupados; o toque abre
// "Horário ocupado" com "Solicitar encaixe" e "Escolher outro horário".
describe('ScheduleModal — horário ocupado (encaixe)', () => {
  // Relógio fixo às 10:00: perto da meia-noite (o CI roda em UTC) não sobra horário de hoje e o teste caía.
  const hoje = new Date(2026, 10, 8, 10, 0);
  beforeAll(() => {
    jest.useFakeTimers({ advanceTimers: true });
    jest.setSystemTime(hoje);
  });
  afterAll(() => jest.useRealTimers());
  beforeEach(() => {
    jest.clearAllMocks();
    mockConferir.mockResolvedValue({ data: { overlaps: [] } });
    mockAdiantado.mockReturnValue(false);
    useAuthStore.setState({ accessToken: 'tk' });
    // A fila vai até daqui a 3 h: os horários até lá estão ocupados.
    (intentionsService.getPublicAgenda as jest.Mock).mockResolvedValue({
      data: { frame: { projectedQueueEnd: new Date(Date.now() + 3 * 3600_000).toISOString() }, blocks: [] },
    });
    (establishmentService.getHours as jest.Mock).mockResolvedValue({
      data: { configured: true, weekly: [], exceptions: [], upcoming: [{ date: dataISO(hoje), day: 'MONDAY', closed: false, opens: '00:00', closes: '00:00' }] },
    });
  });

  it('sem a chave: nenhum ocupado', async () => {
    const { getByLabelText, queryByTestId } = abrir();
    await act(async () => {});
    fireEvent.press(getByLabelText('Hoje'));
    expect(queryByTestId('horarios-ocupados')).toBeNull();
  });

  it('com a chave: o ocupado abre o aviso; Solicitar encaixe fecha a agenda e devolve o horário', async () => {
    const onPedir = jest.fn();
    const { props, getByLabelText, getAllByTestId, getByTestId, queryByTestId } = abrir({ encaixe: { onPedir } });
    await act(async () => {});
    fireEvent.press(getByLabelText('Hoje'));
    expect(getByTestId('horarios-ocupados')).toBeTruthy();
    fireEvent.press(getAllByTestId(/^ocupado-/)[0]);
    expect(getByTestId('horario-ocupado')).toBeTruthy();
    expect(queryByTestId('horario-ocupado')).toBeTruthy();
    fireEvent.press(getByTestId('encaixe-outro-horario'));
    expect(queryByTestId('horario-ocupado')).toBeNull();
    fireEvent.press(getAllByTestId(/^ocupado-/)[0]);
    fireEvent.press(getByTestId('encaixe-solicitar'));
    expect(props.onClose).toHaveBeenCalled();
    expect(onPedir).toHaveBeenCalledWith(expect.any(Date));
  });
});
