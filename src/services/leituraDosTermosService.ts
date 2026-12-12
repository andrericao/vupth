import { api } from './api';
import { ehSemRota, VERSAO_DOS_TERMOS, type LeituraDosTermos } from '@domain/termos/leituraDosTermos';

// leitura-obrigatoria-dos-termos (CLI-25, DEC-324): o mesmo contrato do Partner (DEC-323).
export const leituraDosTermosService = {
  /** Sem a rota no servidor (404) ou sem resposta útil: nada a ler. */
  async buscar(): Promise<LeituraDosTermos | null> {
    try {
      const { data } = await api.get<LeituraDosTermos>('/profile/me/terms-reading');
      return data ?? null;
    } catch (e) {
      if (ehSemRota(e)) return null;
      throw e;
    }
  },

  async registrar(version: string = VERSAO_DOS_TERMOS): Promise<void> {
    await api.post('/profile/me/terms-reading', { version });
  },
};
