// Link de divulgacao (Andre, 05/10): o Compartilhar manda um texto curto com o
// link da loja (ou do profissional). Quem abre cai no VUPTH web, que oferece
// baixar o app ou seguir na web. O mesmo texto vale no Partner
// (PAR · compartilhar-no-topo). O telefone nao vai.

export function textoDeDivulgacao(p: { loja: string; profissional?: string; link: string }): string {
  return p.profissional
    ? `Conheça o ${p.profissional} na ${p.loja} — veja a fila e os serviços no VUPTH: ${p.link}`
    : `Conheça a ${p.loja} no VUPTH: ${p.link}`;
}

/** iPhone/iPad: nao ha app para iOS, entao a faixa "Baixar o app" nao aparece. */
export function ehIOS(userAgent: string | undefined | null): boolean {
  return /iPhone|iPad|iPod/i.test(userAgent ?? "");
}

/**
 * O `/baixar` ja aponta para o APK (bucket R2 de producao, `public/_redirects`).
 * Desligar aqui esconde a faixa sem mexer no resto.
 */
export const APK_NO_AR = true;

/**
 * O endereco fixo do APK: o site redireciona `/baixar` para o APK mais novo
 * (bucket R2). Quando houver Play Store, so o destino do `/baixar` muda.
 */
export function linkDeBaixar(raiz: string): string {
  return `${raiz.replace(/\/+$/, "")}/baixar`;
}

// link-ao-baixar (Andre, 09/10): quem recebe o link e ja tem o app abre nele; quem
// escolhe baixar leva o link na area de transferencia e o app, recem-instalado,
// abre na loja e no profissional dele.

/** So no Android existe o intent. */
export function ehAndroid(userAgent: string | undefined | null): boolean {
  return /Android/i.test(userAgent ?? "");
}

/**
 * "Abrir no app": o intent do Android para a pagina atual no app de producao;
 * sem o app, o navegador vai para o `/baixar`.
 */
export function linkDeAbrirNoApp(pagina: string, raiz: string): string {
  const base = raiz.replace(/\/+$/, "");
  const caminho = pagina.replace(/^https?:\/\/[^/?#]+/i, "").split("#")[0] || "/";
  const host = base.replace(/^https?:\/\//i, "");
  const reserva = encodeURIComponent(linkDeBaixar(base));
  return `intent://${host}${caminho}#Intent;scheme=https;package=com.vupth.client;S.browser_fallback_url=${reserva};end`;
}

/** A loja (e o profissional) de um link do VUPTH; `null` para qualquer outro texto. */
export function lojaDoLink(
  texto: string | undefined | null,
  raiz: string,
): { establishmentId: string; profissionalId?: string } | null {
  const base = `${raiz.replace(/\/+$/, "")}/loja/`;
  const link = (texto ?? "").trim();
  if (!link.startsWith(base)) return null;
  const [id, query = ""] = link.slice(base.length).split("#")[0].split("?");
  if (!/^[\w-]+$/.test(id)) return null;
  const profissional = /(?:^|&)profissional=([\w-]+)(?:&|$)/.exec(query)?.[1];
  return { establishmentId: id, ...(profissional ? { profissionalId: profissional } : {}) };
}
