import { fireEvent } from '@testing-library/react-native';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { renderWithProviders } from '../utils/renderWithProviders';
import { AvisoDaWebModal } from '@components/AvisoDaWebModal';
import {
  AVISO_DA_WEB_TEXTO,
  AVISO_DA_WEB_TITULO,
  deveMostrarAvisoDaWeb,
  ehWeb,
} from '@domain/platform/avisoDaWeb';
import { useFirstRunStore } from '@stores/firstRunStore';

// aviso-da-web (CLI-19, André 09/10): no navegador, ao entrar na fila, o modal só convida a baixar o
// app, onde funciona 100% (a notificação da vez e a fila andando ao vivo). Uma vez por aba; não impede nada.

jest.mock('expo-secure-store');
const getItem = SecureStore.getItemAsync as jest.Mock;
const setItem = SecureStore.setItemAsync as jest.Mock;

const base = { web: true, restaurado: true, jaViu: false, naFila: true, outroAvisoAberto: false };

describe('aviso-da-web: o texto', () => {
  it('só diz para baixar o app e o que ele dá: a notificação da vez e a fila ao vivo', () => {
    const texto = `${AVISO_DA_WEB_TITULO} ${AVISO_DA_WEB_TEXTO}`.toLowerCase();
    expect(texto).toContain('baixe o app');
    expect(texto).toContain('100%');
    expect(texto).toContain('notificação');
    expect(texto).toContain('ao vivo');
  });

  it('não fala de segurança de sessão nem lista limitações (decisão do André)', () => {
    const texto = `${AVISO_DA_WEB_TITULO} ${AVISO_DA_WEB_TEXTO}`.toLowerCase();
    for (const proibido of ['segur', 'protegid', 'risco', 'limitad', 'não avisamos']) {
      expect(texto).not.toContain(proibido);
    }
  });
});

describe('aviso-da-web: quando aparece', () => {
  it('no navegador, na fila, com o cofre lido e ainda não visto', () => {
    expect(deveMostrarAvisoDaWeb(base)).toBe(true);
  });

  it.each([
    ['no app (não é web)', { web: false }],
    ['antes de ler o cofre', { restaurado: false }],
    ['já visto nesta aba', { jaViu: true }],
    ['fora da fila', { naFila: false }],
    ['com o aviso da estimativa aberto (um modal de cada vez)', { outroAvisoAberto: true }],
  ])('não aparece %s', (_nome, mudanca) => {
    expect(deveMostrarAvisoDaWeb({ ...base, ...mudanca })).toBe(false);
  });

  it('ehWeb segue a plataforma', () => {
    const antes = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    expect(ehWeb()).toBe(true);
    Object.defineProperty(Platform, 'OS', { value: antes, configurable: true });
    expect(ehWeb()).toBe(false);
  });
});

describe('aviso-da-web: o modal', () => {
  it('mostra o título e o texto, e o OK fecha', () => {
    const onClose = jest.fn();
    const { getByText, getByTestId } = renderWithProviders(<AvisoDaWebModal visible onClose={onClose} />);
    expect(getByText(AVISO_DA_WEB_TITULO)).toBeTruthy();
    expect(getByText(AVISO_DA_WEB_TEXTO)).toBeTruthy();
    fireEvent.press(getByTestId('aviso-da-web-ok'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('fechado, não desenha nada', () => {
    const { queryByText } = renderWithProviders(<AvisoDaWebModal visible={false} onClose={jest.fn()} />);
    expect(queryByText(AVISO_DA_WEB_TITULO)).toBeNull();
  });
});

describe('aviso-da-web: a memória (uma vez por aba)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useFirstRunStore.setState({ webNoticeSeen: false, restored: false });
  });

  it('o OK marca como visto e grava no cofre', async () => {
    setItem.mockResolvedValue(undefined);
    await useFirstRunStore.getState().markWebNoticeSeen();
    expect(useFirstRunStore.getState().webNoticeSeen).toBe(true);
    expect(setItem).toHaveBeenCalledWith('vupth_web_notice_seen', '1');
  });

  it('cofre quebrado ao gravar: segue visto na memória', async () => {
    setItem.mockRejectedValue(new Error('cheio'));
    await useFirstRunStore.getState().markWebNoticeSeen();
    expect(useFirstRunStore.getState().webNoticeSeen).toBe(true);
  });

  it('ao abrir, lê do cofre se já viu', async () => {
    getItem.mockImplementation(async (k: string) => (k === 'vupth_web_notice_seen' ? '1' : null));
    await useFirstRunStore.getState().restoreFirstRun();
    expect(useFirstRunStore.getState().webNoticeSeen).toBe(true);
    getItem.mockResolvedValue(null);
    await useFirstRunStore.getState().restoreFirstRun();
    expect(useFirstRunStore.getState().webNoticeSeen).toBe(false);
  });

  it('cofre quebrado ao ler: não insiste no aviso', async () => {
    getItem.mockRejectedValue(new Error('quebrado'));
    await useFirstRunStore.getState().restoreFirstRun();
    expect(useFirstRunStore.getState().webNoticeSeen).toBe(true);
  });
});
