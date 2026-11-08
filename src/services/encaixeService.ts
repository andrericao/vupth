import { api } from './api';

// pedir-encaixe (CLI-25, DEC-136 a 144 e DEC-190; Backend 580596e e 932d360): o cliente pede para entrar na fila de
// HOJE num horario ja ocupado e oferece um adicional; o profissional aceita, recusa ou contrapoe; o cliente aceita a
// contraproposta, contrapoe ou desiste. So o cliente e o profissional do pedido o veem (DEC-141). Tudo atras da
// chave 'encaixe' do Recursos: desligada, toda rota responde 404 FIT_IN_DISABLED e o app esconde o encaixe.

export type EstadoDoEncaixe = 'PENDING' | 'COUNTERED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'CANCELLED';

export interface PedidoDeEncaixe {
  id: string;
  status: EstadoDoEncaixe;
  /** Depois de quantos clientes da fila o pedido entra. */
  ahead_count: number;
  /** O horario em que o cliente quer chegar (ISO). O pedido vence quando ele passa. */
  desired_time: string;
  /** O valor na mesa agora. */
  current_extra: number;
  /** Quem fez a ultima proposta: CLIENT ou PROFESSIONAL. */
  last_offer_by?: 'CLIENT' | 'PROFESSIONAL';
  final_extra?: number | null;
  client_id?: string;
  professional_id?: string;
  /** O Backend inclui os nomes (resposta do orquestrador, 08/11); antes disso, o app usa o que lembrou ao pedir. */
  establishment_name?: string | null;
  professional_name?: string | null;
  attendance_id?: string | null;
  created_at?: string;
  decided_at?: string | null;
}

export interface NovoPedidoDeEncaixe {
  professional_id: string;
  service_item_ids: string[];
  ahead_count: number;
  desired_time: string;
  extra: number;
}

const comToken = (accessToken: string) => ({ headers: { Authorization: `Bearer ${accessToken}` } });

export const encaixeService = {
  // 409 FIT_IN_ALREADY_OPEN, FIT_IN_ONLY_TODAY; 422 FIT_IN_INVALID; 404 FIT_IN_DISABLED.
  criar(dados: NovoPedidoDeEncaixe, accessToken: string) {
    return api.post<PedidoDeEncaixe>('/attendances/fit-in-requests', dados, comToken(accessToken));
  },
  listar(accessToken: string) {
    return api.get<PedidoDeEncaixe[]>('/attendances/fit-in-requests', comToken(accessToken));
  },
  /** O cliente aceita a contraproposta do profissional (so com o pedido COUNTERED). */
  aceitar(id: string, accessToken: string) {
    return api.put<PedidoDeEncaixe>(`/attendances/fit-in-requests/${id}/accept`, {}, comToken(accessToken));
  },
  contrapor(id: string, extra: number, accessToken: string) {
    return api.put<PedidoDeEncaixe>(`/attendances/fit-in-requests/${id}/counter`, { extra }, comToken(accessToken));
  },
  /** Cancelar e desistir sao a mesma rota: so o cliente. */
  cancelar(id: string, accessToken: string) {
    return api.put<PedidoDeEncaixe>(`/attendances/fit-in-requests/${id}/cancel`, {}, comToken(accessToken));
  },
};
