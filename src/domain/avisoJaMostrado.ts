// modal-antes-de-push (DEC-305, BAK-17): o aviso ao vivo e o push podem trazer o mesmo aviso (o recibo atrasou na
// rede). O app guarda o que ja mostrou e ignora o repetido por 2 minutos. O `data` dos dois e o mesmo (o type, o
// atendimento, a vaga...): o aviso repetido e o de `data` igual, e dois avisos diferentes do mesmo tipo passam.
const JANELA_MS = 2 * 60 * 1000;
const mostrados = new Map<string, number>();

function chave(data: Record<string, unknown>): string {
  return JSON.stringify(Object.keys(data).sort().map((k) => [k, data[k]]));
}

const dadosDe = (data: unknown): Record<string, unknown> | null => {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  return typeof d.type === "string" && d.type ? d : null;
};

/** Sem type nao ha como saber se repete: nunca conta como ja mostrado. */
export function jaMostrado(data: unknown, agora: number = Date.now()): boolean {
  const d = dadosDe(data);
  if (!d) return false;
  const quando = mostrados.get(chave(d));
  return quando != null && agora - quando < JANELA_MS;
}

export function marcarMostrado(data: unknown, agora: number = Date.now()): void {
  const d = dadosDe(data);
  if (!d) return;
  for (const [k, t] of mostrados) if (agora - t >= JANELA_MS) mostrados.delete(k);
  mostrados.set(chave(d), agora);
}

/** So para testes. */
export function esquecerMostrados(): void {
  mostrados.clear();
}
