import type * as ImagePicker from "expo-image-picker";
import type * as DocumentPicker from "expo-document-picker";
import {
  carregarDocumentPicker,
  carregarImageManipulator,
  carregarImagePicker,
  SEM_MODULO,
} from "@domain/foto/modulosNativos";

// contestar-nao-recebi (DEC-304): o comprovante e uma foto da galeria (o print do Pix), reduzida a JPEG, ou
// (emenda de 09/12) qualquer arquivo ate 10 MB que nao seja executavel: o Backend recusa o resto com
// PAYMENT_RECEIPT_INVALID; aqui a pessoa ja fica sabendo antes de enviar.
const LADO = 1600;
const QUALIDADE = 0.7;

export const ANEXO_MAX_BYTES = 10 * 1024 * 1024;
export const MENSAGEM_ANEXO_GRANDE = "O arquivo passa de 10 MB. Escolha um menor.";
export const MENSAGEM_ANEXO_BLOQUEADO = "Este tipo de arquivo não é aceito. Envie uma foto, um PDF ou um documento.";

// A mesma lista do Backend (NotReceivedContestMail.BLOCKED).
const BLOQUEADAS = new Set([
  "exe", "bat", "cmd", "com", "cpl", "dll", "msi", "msp", "scr", "pif", "lnk", "reg", "hta", "vb", "vbs", "vbe",
  "js", "jse", "ws", "wsf", "wsh", "ps1", "psm1", "sh", "jar", "apk", "app", "dmg", "bin", "run", "class", "sys", "drv",
]);

export type Anexo = { uri: string; nome: string; tipo: string };

type Picker = Pick<typeof ImagePicker, "requestMediaLibraryPermissionsAsync" | "launchImageLibraryAsync">;
type Documentos = Pick<typeof DocumentPicker, "getDocumentAsync">;

async function reduzirPadrao(uri: string): Promise<string> {
  try {
    const M = carregarImageManipulator();
    if (!M) return uri;
    const r = await M.manipulateAsync(uri, [{ resize: { width: LADO } }], { compress: QUALIDADE, format: M.SaveFormat.JPEG });
    return r.uri;
  } catch {
    return uri; // passou de 10 MB: o Backend diz (PAYMENT_RECEIPT_INVALID)
  }
}

/** Abre a galeria; null = a pessoa desistiu. */
export async function escolherComprovante(
  deps: { picker?: Picker; reduzir?: (uri: string) => Promise<string> } = {},
): Promise<Anexo | null> {
  const picker = deps.picker ?? carregarImagePicker();
  if (!picker) throw new Error(SEM_MODULO);
  const permissao = await picker.requestMediaLibraryPermissionsAsync();
  if (!permissao.granted) throw new Error("Permita o acesso à galeria para escolher o comprovante.");
  const r = await picker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 1 });
  const asset = r.canceled ? undefined : r.assets?.[0];
  if (!asset) return null;
  const uri = await (deps.reduzir ?? reduzirPadrao)(asset.uri);
  return { uri, nome: "comprovante.jpg", tipo: "image/jpeg" };
}

/** O motivo de recusar o arquivo antes de enviar, ou null se pode ir. */
export function problemaDoAnexo(nome: string, tamanho?: number | null): string | null {
  if (tamanho != null && tamanho > ANEXO_MAX_BYTES) return MENSAGEM_ANEXO_GRANDE;
  const ponto = nome.lastIndexOf(".");
  const ext = ponto < 0 ? "" : nome.slice(ponto + 1).toLowerCase();
  return BLOQUEADAS.has(ext) ? MENSAGEM_ANEXO_BLOQUEADO : null;
}

/** Abre os arquivos do aparelho (PDF ou outro); null = a pessoa desistiu. */
export async function escolherArquivo(deps: { documentos?: Documentos } = {}): Promise<Anexo | null> {
  const documentos = deps.documentos ?? carregarDocumentPicker();
  if (!documentos) throw new Error(SEM_MODULO);
  const r = await documentos.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  const asset = r.canceled ? undefined : r.assets?.[0];
  if (!asset) return null;
  const problema = problemaDoAnexo(asset.name, asset.size);
  if (problema) throw new Error(problema);
  return { uri: asset.uri, nome: asset.name, tipo: asset.mimeType || "application/octet-stream" };
}
