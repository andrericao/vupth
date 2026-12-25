import { create } from 'zustand';

import { cpfService, SituacaoDoCpf } from '@services/cpfService';

/**
 * cpf-do-cliente (DEC-522): se o CPF e exigido agora e se o cliente ja informou. `situacao` null = nao se sabe
 * (visitante, sem rede ou Backend sem a rota): o app nao mostra a linha nem a bolinha, e quem decide e o 409.
 * So na memoria: nada do CPF fica no aparelho.
 */
type Estado = {
  situacao: SituacaoDoCpf | null;
  carregar: (accessToken: string) => Promise<void>;
  definir: (situacao: SituacaoDoCpf | null) => void;
  /** O "Informar CPF" do aviso, que vive fora das telas: quem navega e o useSituacaoDoCpf (AuthRoutes). */
  abrindo: boolean;
  abrir: () => void;
  abriu: () => void;
};

// Uma leitura que comecou antes (outra conta, ou antes de guardar) nao vale por cima da mais nova.
let vez = 0;

export const useCpfStore = create<Estado>((set) => ({
  situacao: null,
  abrindo: false,
  abrir: () => set({ abrindo: true }),
  abriu: () => set({ abrindo: false }),
  carregar: async (accessToken) => {
    const minha = ++vez;
    try {
      const { data } = await cpfService.consultar(accessToken);
      if (minha === vez) set({ situacao: { required: data?.required === true, informed: data?.informed === true } });
    } catch {
      // Sem resposta, fica o que se sabia.
    }
  },
  definir: (situacao) => {
    vez++;
    set({ situacao });
  },
}));

/** A bolinha e o aviso: exigido e ainda nao informado. */
export const faltaCpf = (s: { situacao: SituacaoDoCpf | null }) => !!s.situacao?.required && !s.situacao.informed;
