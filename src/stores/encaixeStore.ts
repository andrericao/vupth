import { create } from 'zustand';

// pedir-encaixe (CLI-25): o que o app sabe do pedido e o servidor nao manda (o nome da loja e a ultima oferta do
// cliente, para "você ofereceu R$ 10,00"). So em memoria: sem isso, o card mostra so o horario e o valor na mesa.
interface Lembranca {
  loja?: string | null;
  ofertaDoCliente?: number | null;
}

interface EncaixeState {
  lembrancas: Record<string, Lembranca>;
  lembrar: (id: string, l: Lembranca) => void;
}

export const useEncaixeStore = create<EncaixeState>((set, get) => ({
  lembrancas: {},
  lembrar: (id, l) => set({ lembrancas: { ...get().lembrancas, [id]: { ...get().lembrancas[id], ...l } } }),
}));
