import { api } from './api';

// vagas-e-monitoramento (CLI-1, DEC-191; Backend f2cf7c1, sem chave). Quando a fila cai e abre tempo livre, a vaga
// vai a quem cabe; quem aceitar primeiro leva (aceite atomico no servidor). Quem nao esta na fila monitora:
// "Avisar se abrir vaga" (profissional ou qualquer da loja, com o tipo do servico), ate o fim do expediente.
//   Aviso: WS VACANCY_OPEN com o app aberto; push {type: VACANCY_OPEN, vacancyId, establishmentId, startsAt}.
//   Quem perde: WS e push VACANCY_FILLED {vacancyId}.
//   Aceite: na fila, corpo vazio; monitorando, {service_item_id} (servico daquele profissional).
//   Erros: 409 VACANCY_FILLED, 409 VACANCY_TIME_CONFLICT, 422 VACANCY_DOES_NOT_FIT, 422 VACANCY_INVALID,
//   404 VACANCY_NOT_FOUND.

export type EstadoDaVaga = 'OPEN' | 'FILLED' | 'CLOSED' | string;

export interface Vaga {
  id: string;
  professionalId: string;
  establishmentId: string;
  startsAt: string;
  endsAt: string;
  freeMinutes: number;
  status: EstadoDaVaga;
  /** A vaga ja e minha (aceitei). */
  mine: boolean;
}

export interface MonitoramentoDeVaga {
  id: string;
  establishmentId: string;
  /** null = qualquer profissional da loja. */
  professionalId: string | null;
  /** O ServiceItemType do catalogo (ex.: CORTE_TESOURA). */
  serviceType: string;
  until: string | null;
  status: 'ACTIVE' | string;
  groupId?: string | null;
  groupMode?: ModoDoGrupo | null;
}

/** 2+ servicos (DEC-191, Backend 3213ece): ANY = "o que vier primeiro" (aceitar um cancela os outros); ALL = "os dois". */
export type ModoDoGrupo = 'ANY' | 'ALL';

export interface PedidoDeGrupo {
  establishment_id: string;
  professional_id?: string;
  service_types: string[];
  mode: ModoDoGrupo;
}

export interface PedidoDeMonitoramento {
  establishment_id: string;
  professional_id?: string;
  service_type: string;
}

const auth = (accessToken: string) => ({ headers: { Authorization: `Bearer ${accessToken}` } });

export const vagaService = {
  minhas(accessToken: string) {
    return api.get<Vaga[]>('/vacancies/me', auth(accessToken));
  },
  uma(id: string, accessToken: string) {
    return api.get<Vaga>(`/vacancies/${id}`, auth(accessToken));
  },
  aceitar(id: string, accessToken: string, serviceItemId?: string) {
    return api.post<Vaga>(`/vacancies/${id}/accept`, serviceItemId ? { service_item_id: serviceItemId } : {}, auth(accessToken));
  },
  monitorar(pedido: PedidoDeMonitoramento, accessToken: string) {
    return api.post<MonitoramentoDeVaga>('/vacancy-watches', pedido, auth(accessToken));
  },
  /** 201 com a lista (cada um com groupId e groupMode); 2+ sem mode = 422 VACANCY_INVALID. */
  monitorarGrupo(pedido: PedidoDeGrupo, accessToken: string) {
    return api.post<MonitoramentoDeVaga[]>('/vacancy-watches/group', pedido, auth(accessToken));
  },
  monitoramentos(accessToken: string) {
    return api.get<MonitoramentoDeVaga[]>('/vacancy-watches/me', auth(accessToken));
  },
  pararDeMonitorar(id: string, accessToken: string) {
    return api.delete(`/vacancy-watches/${id}`, auth(accessToken));
  },
};
