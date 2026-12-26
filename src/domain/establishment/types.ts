export type ServiceType = 'BARBER' | 'BEAUTY_SALON' | 'EYEBROW' | 'NAIL_SALON' | 'SPA' | 'CLINIC';

export type OpenStatus = 'OPEN' | 'CLOSED' | 'TEMPORARILY_CLOSED';

export type EstablishmentStatus = 'ACTIVE' | 'INACTIVE' | 'TEMPORARY_CLOSED';

export type ServiceItemType =
  | 'CORTE_MAQUINA'
  | 'CORTE_TESOURA'
  | 'BARBA'
  | 'SOBRANCELHA'
  | 'PINTURA'
  | 'HENNA_SOBRANCELHA'
  | 'MICROPIGMENTACAO_SOBRANCELHA'
  | 'BROW_LAMINATION'
  | 'TINTURA_SOBRANCELHA'
  | 'RECORTE_PONTAS'
  | 'ESCOVA'
  | 'HIDRATACAO'
  | 'PROGRESSIVA'
  | 'MANICURE'
  | 'PEDICURE'
  | 'UNHAS_GEL'
  | 'NAIL_ART'
  | 'MASSAGEM_RELAXANTE'
  | 'MASSAGEM_MODELADORA'
  | 'LIMPEZA_PELE'
  | 'DEPILACAO'
  | 'DRENAGEM'
  | 'PEELING'
  | 'BOTOX'
  | 'MICROAGULHAMENTO';

export interface ServiceItem {
  id: string;
  serviceItemType: ServiceItemType;
  customName: string;
  price: number;
  estimatedMinutes?: number;
  weeklyAverageDurationInMinutes?: number | null;
}

export interface Address {
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  reference?: string;
  latitude?: number;
  longitude?: number;
}

export interface Establishment {
  id: string;
  name: string;
  ownerId: string;
  urlImage: string | null;
  serviceType?: ServiceType;
  open_status: OpenStatus;
  // contatos-na-loja (DEC-405): o que a loja preencheu no Partner; null ou vazio = nao mostrar.
  phone?: string | null;
  instagram?: string | null;
  // "Aberta AGORA" efetiva (backend BUG5 parte B): open_status == OPEN E o
  // horario atual dentro de [opening_time, closing_time). Uma loja OPEN fora
  // do horario vem is_open=false — exibir como FECHADA (feedback Andre
  // 2026-07-22: loja que fecha 20:00 aparecia aberta de noite).
  is_open?: boolean;
  // loja-e-profissional-indisponivel (DEC-273, Backend 94ba79d6): o link direto (GET /establishment/id/{id}) da loja
  // travada (dono sem CPF depois do prazo) vem 200 com available=false. Ausente = disponível (contrato antigo).
  available?: boolean;
  // horario-na-listagem (BAK-19, CLI-24, DEC-159): a proxima abertura do horario publicado ({date: "YYYY-MM-DD",
  // opens: "HH:mm[:ss]"}), ate 14 dias; null sem horario. So informacao: quem diz se esta aberta e is_open.
  // O horario de hoje vem em opening_time/closing_time (null se hoje fecha).
  next_open?: { date: string; opens: string } | null;
  // fuso-da-loja (DEC-519, BAK-29): "America/Manaus". Ausente (Backend antigo) = America/Sao_Paulo.
  time_zone?: string | null;
  status: EstablishmentStatus;
  services: string[];
  address?: Address;
  // Menor tempo de espera (min) entre os profissionais com servico — so vem na
  // listagem GET /establishment. null = sem profissional disponivel (esconder).
  estimated_wait_minutes?: number | null;
  // Qtd de profissionais AFILIADOS com >=1 servico (agendaveis) — usado para
  // decidir se uma loja FECHADA vale aparecer (da pra agendar pra reabertura).
  // AGUARDA BACKEND expor na listagem (HANDOFF secao 11); ausente => fechada
  // fica escondida.
  available_professionals?: number | null;
  // Distancia ate o cliente, em km, arredondada em 2 casas — vem do BACKEND
  // quando a busca manda `lat`/`lng` (fatia B do GPS, 2026-08-01). O front NAO
  // recalcula: se cada app fizesse a propria conta, client e partner mostrariam
  // numeros diferentes para a mesma loja. `null`/ausente tem DOIS significados
  // (a busca nao mandou coordenada, ou esta loja ainda nao foi geocodificada) —
  // os dois se exibem igual: sem distancia.
  distance_km?: number | null;
  // Avaliacao da loja — Item 6 backend. Opcional ate implementar; ausente =>
  // placeholder (pseudoRating). O card mostra a MAIOR estrela (rating_best =
  // melhor profissional) quando presente; senao a media agregada.
  rating_average?: number | null;
  rating_best?: number | null;
  rating_count?: number;
}

export interface EstablishmentDetail extends Omit<Establishment, 'services'> {
  services: string[];
  total_in_queue?: number;
  available_professionals?: number;
}

/**
 * A loja está aberta AGORA para exibição/entrada na fila?
 * Usa o `is_open` efetivo do backend (open_status OPEN **E** dentro do horário
 * de funcionamento — BUG5 parte B); fallback para `open_status` quando o campo
 * não vier (mocks/payload legado). Loja OPEN fora do horário => FECHADA.
 */
export function isEffectivelyOpen(e: { open_status: OpenStatus; is_open?: boolean }): boolean {
  return e.is_open ?? e.open_status === 'OPEN';
}
