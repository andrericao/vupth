import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

// codigo-de-inicio (DEC-303): o codigo fica guardado no aparelho — sem rede na
// loja, o cliente ainda o mostra ao profissional. Guarda so os ultimos.
const CHAVE = 'vupth_codigos_de_inicio';
const MAXIMO = 10;

interface CodigoDeInicioState {
  codigos: Record<string, string>;
  guardar: (attendanceId: string, codigo: string) => Promise<void>;
  restaurar: () => Promise<void>;
}

export const useCodigoDeInicioStore = create<CodigoDeInicioState>((set, get) => ({
  codigos: {},

  guardar: async (attendanceId, codigo) => {
    if (get().codigos[attendanceId] === codigo) return;
    const entradas = Object.entries({ ...get().codigos, [attendanceId]: codigo }).slice(-MAXIMO);
    const codigos = Object.fromEntries(entradas);
    set({ codigos });
    try {
      await SecureStore.setItemAsync(CHAVE, JSON.stringify(codigos));
    } catch {
      // Sem disco o codigo segue na memoria desta sessao.
    }
  },

  restaurar: async () => {
    try {
      const json = await SecureStore.getItemAsync(CHAVE);
      if (json) set({ codigos: { ...JSON.parse(json), ...get().codigos } });
    } catch {}
  },
}));
