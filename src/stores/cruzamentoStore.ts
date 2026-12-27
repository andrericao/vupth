import { create } from 'zustand';

import type { ParQueCruza } from '@services/cruzamentoService';

/** O par de horários que cruza, aberto na tela (DEC-599). Vive fora das telas: o aviso chega de qualquer lugar. */
type Estado = {
  par: ParQueCruza | null;
  abrir: (par: ParQueCruza) => void;
  fechar: () => void;
};

export const useCruzamentoStore = create<Estado>((set) => ({
  par: null,
  abrir: (par) => set({ par }),
  fechar: () => set({ par: null }),
}));
