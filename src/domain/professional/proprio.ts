/**
 * sem-agendar-consigo-mesmo (André, 01/12): quem também é profissional não marca
 * com ele mesmo. No Backend o profissional e a conta são o mesmo id (Professional
 * usa o id do BaseUser), então o id basta; o e-mail entra como redundância quando
 * o profissional o trouxer. Agendar com outro profissional (até da mesma loja) segue.
 */
interface QuemEsta {
  id?: string | null;
  email?: string | null;
}

interface ProfissionalComId {
  id: string;
  email?: string | null;
}

const mesmoEmail = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

export function ehOProprioProfissional(
  usuario: QuemEsta | null | undefined,
  profissional: ProfissionalComId | string | null | undefined,
): boolean {
  if (!usuario || !profissional) return false;
  const prof = typeof profissional === "string" ? { id: profissional } : profissional;
  if (!!usuario.id && usuario.id === prof.id) return true;
  return mesmoEmail(usuario.email, prof.email);
}

/** A lista da loja sem o próprio usuário (só ele: os outros da loja ficam). */
export function semOProprio<T extends ProfissionalComId>(lista: T[], usuario: QuemEsta | null | undefined): T[] {
  if (!usuario) return lista;
  return lista.filter((p) => !ehOProprioProfissional(usuario, p));
}

export const AVISO_CONSIGO_MESMO = {
  titulo: "Este profissional é você",
  mensagem: "Não dá para marcar um atendimento com você mesmo. Escolha outro profissional.",
} as const;
