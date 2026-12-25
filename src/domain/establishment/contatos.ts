// contatos-na-loja (DEC-405, 17/12): o telefone e o Instagram da loja aparecem na tela da loja quando preenchidos.
// Só texto, como o telefone do profissional: sem Ligar, sem abrir o Instagram. Os dois vêm em GET /establishment/id/{id}.

export type ContatosDaLoja = {
  telefone: string | null;
  /** Sempre com um @ só na frente. */
  instagram: string | null;
};

/** Aceita "@loja", "loja" e o link do perfil ("instagram.com/loja/"); devolve "@loja". */
export function arrobaDoInstagram(bruto: string | null | undefined): string | null {
  let s = (bruto ?? '').trim();
  const link = /instagram\.com\/([^/?#\s]+)/i.exec(s);
  if (link) s = link[1];
  s = s.replace(/^@+/, '').trim();
  return s ? `@${s}` : null;
}

export function contatosDaLoja(loja: { phone?: string | null; instagram?: string | null }): ContatosDaLoja {
  const telefone = (loja.phone ?? '').trim();
  return { telefone: telefone || null, instagram: arrobaDoInstagram(loja.instagram) };
}
