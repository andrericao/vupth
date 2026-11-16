// Historico em paginas (teto-de-busca-12-meses, CLI-18; contrato do Backend 39461dc): com `page`/`size`, o
// GET /attendances/client/me devolve o envelope de uma pagina; sem eles, o array de sempre. A ordem e do
// servidor, do mais novo para o mais antigo.

/** Atendimentos por pagina — o padrao do servidor (Andre, 13/11: "o historico ganha pagina de 25"). */
export const HISTORICO_POR_PAGINA = 25;

export type PaginaDoHistorico<T> = {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
};

/** O servidor sem o contrato ignora `page`/`size` e devolve o array: vira uma pagina so, sem proxima. */
export function comoPaginaDoHistorico<T>(resposta: PaginaDoHistorico<T> | T[], page: number): PaginaDoHistorico<T> {
  if (Array.isArray(resposta)) {
    return { items: resposta, page, size: resposta.length, totalItems: resposta.length, totalPages: 1, hasNext: false };
  }
  return { ...resposta, items: resposta.items ?? [] };
}

/** A proxima pagina a pedir, ou `undefined` quando acabou. */
export function proximaPaginaDoHistorico<T>(ultima: PaginaDoHistorico<T>): number | undefined {
  return ultima.hasNext ? ultima.page + 1 : undefined;
}

/**
 * As paginas numa lista so. Um atendimento novo empurra os outros entre uma pagina e a seguinte, e o mesmo
 * apareceria duas vezes: fica o primeiro.
 */
export function juntarHistorico<T extends { id: string }>(paginas: PaginaDoHistorico<T>[]): T[] {
  const vistos = new Set<string>();
  const todos: T[] = [];
  for (const p of paginas) {
    for (const a of p.items) {
      if (vistos.has(a.id)) continue;
      vistos.add(a.id);
      todos.push(a);
    }
  }
  return todos;
}
