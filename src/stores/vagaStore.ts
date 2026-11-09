import { create } from 'zustand';

import type { Vaga } from '@services/vagaService';

/**
 * vagas-e-monitoramento (CLI-1, DEC-191): a vaga aberta na tela. Vive fora das telas (ModalDaVaga, no App): o aviso
 * chega de qualquer lugar, pelo WS ou pelo push. `preenchida` troca o convite por "vaga preenchida".
 */
type Estado = {
  vaga: Vaga | null;
  preenchida: boolean;
  abrir: (vaga: Vaga) => void;
  /** VACANCY_FILLED: se a vaga na tela e essa (ou sem id), vira "preenchida". */
  preencher: (vacancyId: string | null) => void;
  fechar: () => void;
};

export const useVagaStore = create<Estado>((set, get) => ({
  vaga: null,
  preenchida: false,
  abrir: (vaga) => set({ vaga, preenchida: false }),
  preencher: (vacancyId) => {
    const atual = get().vaga;
    if (!atual) return;
    if (vacancyId && atual.id !== vacancyId) return;
    set({ preenchida: true });
  },
  fechar: () => set({ vaga: null, preenchida: false }),
}));
