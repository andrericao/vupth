/**
 * Minutos de um servico como o cliente ve: o tempo que o profissional
 * configurou (estimatedMinutes, Backend d1165a2). A media medida na semana
 * so entra quando a resposta nao traz o configurado; 30 e o default do Backend.
 */
export function duracaoDoServico(s: {
  estimatedMinutes?: number | null;
  weeklyAverageDurationInMinutes?: number | null;
}): number {
  return s.estimatedMinutes ?? s.weeklyAverageDurationInMinutes ?? 30;
}

/**
 * Atualiza o tempo dos servicos com o snapshot da loja (WS/refetch do
 * professionals-with-queue): o profissional editou e o cliente com a tela
 * aberta ve o tempo novo na hora. Servico fora do snapshot fica como estava.
 */
export function comTempoAtual<T extends { id: string; estimatedMinutes?: number | null }>(
  servicos: T[],
  doSnapshot: { id: string; estimatedMinutes?: number | null }[] | undefined,
): T[] {
  if (!doSnapshot?.length) return servicos;
  const tempo = new Map(doSnapshot.map((s) => [s.id, s.estimatedMinutes]));
  return servicos.map((s) => {
    const novo = tempo.get(s.id);
    return novo == null || novo === s.estimatedMinutes ? s : { ...s, estimatedMinutes: novo };
  });
}

/**
 * A assinatura dos precos que o snapshot da loja traz e que DIFEREM dos lidos ao abrir a tela — ou `null` quando
 * esta tudo igual. O profissional mudou o preco com o cliente na escolha do servico (bateria conjunta 18, 14/11:
 * o Client seguia oferecendo "Entrar na fila · R$ 42,90" com o servico ja a R$ 48,90): a tela rele os servicos,
 * uma vez por assinatura.
 */
export function precosMudados(
  servicos: { id: string; price?: number | null }[],
  doSnapshot: { id: string; price?: number | null }[] | undefined,
): string | null {
  if (!doSnapshot?.length || !servicos.length) return null;
  const lido = new Map(servicos.map((s) => [s.id, s.price]));
  const mudados = doSnapshot
    .filter((s) => s.price != null && lido.has(s.id) && lido.get(s.id) !== s.price)
    .map((s) => `${s.id}:${s.price}`)
    .sort();
  return mudados.length ? mudados.join('|') : null;
}
