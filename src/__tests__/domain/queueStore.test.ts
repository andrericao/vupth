import { useQueueStore } from '@stores/queueStore';
import * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store');

const mockSecureStore = SecureStore as jest.Mocked<typeof SecureStore>;

const QUEUE_KEY = 'vupth_active_queue';

const sampleQueue = {
  attendanceId: 'att-1',
  professionalId: 'prof-1',
  professionalName: 'Carlos',
  establishmentId: 'est-1',
  establishmentName: 'Barbearia Top',
  enteredAt: Date.now(),
  estimatedMinutes: 30,
  status: 'SCHEDULED' as const,
};

describe('QueueStore', () => {
  beforeEach(() => {
    useQueueStore.setState({ activeQueue: null });
    jest.clearAllMocks();
  });

  it('deve iniciar sem fila ativa', () => {
    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue).toBeNull();
  });

  it('joinQueue deve salvar fila ativa no state e SecureStore', async () => {
    await useQueueStore.getState().joinQueue(sampleQueue);

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue).toEqual(sampleQueue);
    expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith(
      QUEUE_KEY,
      JSON.stringify(sampleQueue)
    );
  });

  it('leaveQueue deve limpar fila ativa e SecureStore', async () => {
    await useQueueStore.getState().joinQueue(sampleQueue);
    await useQueueStore.getState().leaveQueue();

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue).toBeNull();
    expect(mockSecureStore.deleteItemAsync).toHaveBeenCalledWith(QUEUE_KEY);
  });

  it('restoreQueue deve restaurar fila do SecureStore', async () => {
    mockSecureStore.getItemAsync.mockResolvedValueOnce(JSON.stringify(sampleQueue));

    await useQueueStore.getState().restoreQueue();

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue).toEqual(sampleQueue);
  });

  // fila-sem-atendimento (varredura 13): o app fechou no meio do "Entrando na fila...".
  it('restoreQueue com a fila sem o id do atendimento: apaga e não restaura', async () => {
    mockSecureStore.getItemAsync.mockResolvedValueOnce(JSON.stringify({ ...sampleQueue, attendanceId: undefined }));

    await useQueueStore.getState().restoreQueue();

    expect(useQueueStore.getState().activeQueue).toBeNull();
    expect(mockSecureStore.deleteItemAsync).toHaveBeenCalledWith(QUEUE_KEY);
  });

  it('restoreQueue sem dados deve manter null', async () => {
    mockSecureStore.getItemAsync.mockResolvedValueOnce(null);

    await useQueueStore.getState().restoreQueue();

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue).toBeNull();
  });

  it('restoreQueue com erro deve manter null', async () => {
    mockSecureStore.getItemAsync.mockRejectedValueOnce(new Error('fail'));

    await useQueueStore.getState().restoreQueue();

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue).toBeNull();
  });

  it('updateQueue deve atualizar campos parcialmente', async () => {
    await useQueueStore.getState().joinQueue(sampleQueue);
    await useQueueStore.getState().updateQueue({ estimatedMinutes: 15 });

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue?.estimatedMinutes).toBe(15);
    expect(activeQueue?.professionalName).toBe('Carlos');
  });

  it('updateQueue sem fila ativa nao deve fazer nada', async () => {
    await useQueueStore.getState().updateQueue({ estimatedMinutes: 15 });
    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue).toBeNull();
  });

  it('joinQueue deve sobrescrever fila anterior', async () => {
    await useQueueStore.getState().joinQueue(sampleQueue);

    const newQueue = { ...sampleQueue, professionalName: 'Pedro' };
    await useQueueStore.getState().joinQueue(newQueue);

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue?.professionalName).toBe('Pedro');
  });

  it('reanchorQueue re-ancora enteredAt no agora + nova estimativa e persiste', async () => {
    await useQueueStore.getState().joinQueue({ ...sampleQueue, enteredAt: 1000, estimatedMinutes: 30 });
    jest.clearAllMocks();
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(999999);

    await useQueueStore.getState().reanchorQueue(45);

    const { activeQueue } = useQueueStore.getState();
    expect(activeQueue?.enteredAt).toBe(999999);
    expect(activeQueue?.estimatedMinutes).toBe(45);
    expect(activeQueue?.professionalName).toBe('Carlos'); // demais campos preservados
    expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith(
      QUEUE_KEY,
      JSON.stringify({ ...sampleQueue, enteredAt: 999999, estimatedMinutes: 45 }),
    );
    nowSpy.mockRestore();
  });

  it('reanchorQueue sem fila ativa nao deve fazer nada', async () => {
    await useQueueStore.getState().reanchorQueue(45);

    expect(useQueueStore.getState().activeQueue).toBeNull();
    expect(mockSecureStore.setItemAsync).not.toHaveBeenCalled();
  });
});
