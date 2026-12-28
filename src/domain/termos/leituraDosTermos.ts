// leitura-obrigatoria-dos-termos (CLI-25, DEC-324/325, André 11/12): versão nova dos termos (a do
// gateway é a primeira) e o app só segue depois da leitura: a tela dos Termos e da Privacidade, só
// "Li" ou fechar o app, sem saída. Contrato comum com o Partner (DEC-323): GET/POST
// /profile/me/terms-reading. O texto mora no app (Terms.tsx, cópia do Suporte); o Backend guarda quem
// leu qual versão e diz se a leitura é exigida.

/** A versão do texto que o app mostra. Muda junto com o texto do Suporte (VERSAO_DO_TEXTO, Terms.tsx). */
export const VERSAO_DOS_TERMOS = "2026-12-23";

/** O app ficou com o texto velho: o Backend exige outra versão (pede OTA). */
export const ERRO_VERSAO_VELHA = "TERMS_VERSION_OUTDATED";

export type LeituraDosTermos = {
  version: string;
  required: boolean;
  read_at?: string | null;
};

export const CHAVE_LEITURA = ["terms-reading"] as const;

/** A tela sem saída aparece só quando o servidor exige a leitura. */
export function precisaLer(l?: LeituraDosTermos | null): boolean {
  return !!l && l.required === true;
}

type ErroHttp = { response?: { status?: number; data?: { code?: string } } };

/** O 409 de versão: o texto do app é mais velho que o exigido. */
export function ehVersaoVelha(e: unknown): boolean {
  const r = (e as ErroHttp | null)?.response;
  return r?.status === 409 && r?.data?.code === ERRO_VERSAO_VELHA;
}

/** Sem a rota no servidor (Backend ainda sem o contrato): nada a ler. */
export function ehSemRota(e: unknown): boolean {
  return (e as ErroHttp | null)?.response?.status === 404;
}

export const MENSAGEM_VERSAO_VELHA = "Há uma versão mais nova dos termos. Feche e abra o app para atualizar.";
export const MENSAGEM_FALHA_AO_REGISTRAR = "Não foi possível registrar a leitura. Tente de novo.";
export const MOTIVO_DA_LEITURA = "Os Termos de Uso e a Privacidade mudaram. Leia para continuar usando o app.";
