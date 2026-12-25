import { api } from './api';

/** `required`: o Asaas esta ligado agora. `informed`: ja ha CPF guardado. O numero nunca volta (DEC-134). */
export interface SituacaoDoCpf {
  required: boolean;
  informed: boolean;
}

const cabecalho = (accessToken: string) => ({ headers: { Authorization: `Bearer ${accessToken}` } });

export const cpfService = {
  consultar(accessToken: string) {
    return api.get<SituacaoDoCpf>('/clients/me/cpf', cabecalho(accessToken));
  },

  /** Guarda ou troca. 422 CPF_INVALID quando os digitos nao fecham. */
  guardar(cpf: string, accessToken: string) {
    return api.put<SituacaoDoCpf>('/clients/me/cpf', { cpf }, cabecalho(accessToken));
  },
};
