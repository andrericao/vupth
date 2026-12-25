import { faltaCpf, useCpfStore } from '@stores/cpfStore';
import { cpfService } from '@services/cpfService';
import { avisarCpfExigido, avisarSeFaltaCpf } from '@utils/avisoDoCpf';
import { alertaTipado } from '@utils/alertaTipado';

jest.mock('@services/cpfService', () => ({ cpfService: { consultar: jest.fn() } }));
jest.mock('@utils/alertaTipado', () => ({ alertaTipado: jest.fn() }));
const consultar = cpfService.consultar as jest.Mock;
const alerta = alertaTipado as jest.Mock;

// cpf-do-cliente (DEC-522).
describe('cpfStore e o aviso', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCpfStore.getState().definir(null);
    useCpfStore.getState().abriu();
  });

  it('lê a situação; sem a rota ou sem rede, fica o que se sabia', async () => {
    consultar.mockResolvedValueOnce({ data: { required: true, informed: false } });
    await useCpfStore.getState().carregar('tk');
    expect(faltaCpf(useCpfStore.getState())).toBe(true);
    consultar.mockRejectedValueOnce({ response: { status: 404 } });
    await useCpfStore.getState().carregar('tk');
    expect(useCpfStore.getState().situacao).toEqual({ required: true, informed: false });
  });

  it('a leitura que começou antes de guardar não apaga o "informado"', async () => {
    let responder: (v: unknown) => void = () => {};
    consultar.mockReturnValueOnce(new Promise((r) => { responder = r; }));
    const lendo = useCpfStore.getState().carregar('tk');
    useCpfStore.getState().definir({ required: true, informed: true });
    responder({ data: { required: true, informed: false } });
    await lendo;
    expect(useCpfStore.getState().situacao?.informed).toBe(true);
  });

  it('antes de entrar: avisa só quando é exigido e falta', () => {
    for (const s of [null, { required: false, informed: false }, { required: true, informed: true }]) {
      useCpfStore.getState().definir(s);
      expect(avisarSeFaltaCpf()).toBe(false);
    }
    expect(alerta).not.toHaveBeenCalled();
    useCpfStore.getState().definir({ required: true, informed: false });
    expect(avisarSeFaltaCpf()).toBe(true);
    const [titulo, texto, botoes] = alerta.mock.calls[0];
    // cpf-termine-o-cadastro (DEC-536)
    expect(texto).toBe('Termine o cadastro para que possa realizar um atendimento.');
    expect(titulo).toBe('Informe o seu CPF');
    expect(botoes.map((b: { text: string }) => b.text)).toEqual(['Agora não', 'Informar CPF']);
    botoes[1].onPress();
    expect(useCpfStore.getState().abrindo).toBe(true);
  });

  it('409 CPF_REQUIRED: avisa e acende a bolinha; outro erro segue', () => {
    expect(avisarCpfExigido({ response: { status: 409, data: { code: 'PAYMENT_PENDING' } } })).toBe(false);
    expect(alerta).not.toHaveBeenCalled();
    expect(avisarCpfExigido({ response: { status: 409, data: { code: 'CPF_REQUIRED' } } })).toBe(true);
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(faltaCpf(useCpfStore.getState())).toBe(true);
  });
});
