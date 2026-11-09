import * as Notifications from 'expo-notifications';

import { limparAvisoDaVaga, vagaPreenchidaDoPayload } from '@utils/limparAvisoDaVaga';

// vaga-preenchida-limpa-bandeja (DEC-191): sem collapseId no Expo, o app tira da bandeja o "Abriu uma vaga".
jest.mock('expo-notifications', () => ({
  getPresentedNotificationsAsync: jest.fn(),
  dismissNotificationAsync: jest.fn(),
}));

const presentes = Notifications.getPresentedNotificationsAsync as jest.Mock;
const tirar = Notifications.dismissNotificationAsync as jest.Mock;
const aviso = (id: string, data: object) => ({ request: { identifier: id, content: { data } } });

beforeEach(() => {
  jest.clearAllMocks();
  tirar.mockResolvedValue(undefined);
  presentes.mockResolvedValue([
    aviso('n1', { type: 'VACANCY_OPEN', vacancyId: 'v1' }),
    aviso('n2', { type: 'VACANCY_OPEN', vacancyId: 'v2' }),
    aviso('n3', { type: 'QUEUE_NEXT_IN_LINE' }),
    { request: { identifier: 'n4', content: {} } },
  ]);
});

describe('limparAvisoDaVaga', () => {
  it('tira só o aviso da mesma vaga', async () => {
    await limparAvisoDaVaga('v1');
    expect(tirar).toHaveBeenCalledTimes(1);
    expect(tirar).toHaveBeenCalledWith('n1');
  });

  it('sem id (WS), tira os avisos de vaga todos e deixa o resto', async () => {
    await limparAvisoDaVaga(null);
    expect(tirar.mock.calls.map((c) => c[0])).toEqual(['n1', 'n2']);
  });

  it('sem o módulo nativo, não quebra', async () => {
    presentes.mockRejectedValue(new Error('sem modulo'));
    await expect(limparAvisoDaVaga('v1')).resolves.toBeUndefined();
  });
});

describe('vagaPreenchidaDoPayload', () => {
  it('lê o data do iOS, o dataString e o body do Android', () => {
    expect(vagaPreenchidaDoPayload({ notification: { request: { content: { data: { type: 'VACANCY_FILLED', vacancyId: 'v1' } } } } })).toEqual({ vacancyId: 'v1' });
    expect(vagaPreenchidaDoPayload({ data: { dataString: JSON.stringify({ type: 'VACANCY_FILLED', vacancyId: 'v2' }) } })).toEqual({ vacancyId: 'v2' });
    expect(vagaPreenchidaDoPayload({ data: { body: JSON.stringify({ type: 'VACANCY_FILLED' }) } })).toEqual({ vacancyId: null });
  });

  it('outro tipo, texto quebrado ou vazio: null', () => {
    expect(vagaPreenchidaDoPayload({ data: { type: 'VACANCY_OPEN' } })).toBeNull();
    expect(vagaPreenchidaDoPayload({ data: { dataString: '{x' } })).toBeNull();
    expect(vagaPreenchidaDoPayload(null)).toBeNull();
  });
});
