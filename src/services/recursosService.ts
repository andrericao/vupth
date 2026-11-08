import { api } from './api';

// Recursos do Painel (DEC-190): as chaves ligadas para quem esta logado. O que nao vem na lista esta desligado.
export const recursosService = {
  meus(accessToken: string) {
    return api.get<{ enabled: string[] }>('/features/me', { headers: { Authorization: `Bearer ${accessToken}` } });
  },
};
