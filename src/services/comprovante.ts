import type * as ImagePicker from "expo-image-picker";
import { carregarImageManipulator, carregarImagePicker, SEM_MODULO } from "@domain/foto/modulosNativos";

// contestar-nao-recebi (DEC-304): o comprovante e uma foto da galeria (o print do Pix). Sem recorte; reduzida a
// JPEG para caber nos 3 MB do Backend. O PDF precisa de um modulo novo (expo-document-picker), fora deste item.
const LADO = 1600;
const QUALIDADE = 0.7;

type Picker = Pick<typeof ImagePicker, "requestMediaLibraryPermissionsAsync" | "launchImageLibraryAsync">;

async function reduzirPadrao(uri: string): Promise<string> {
  try {
    const M = carregarImageManipulator();
    if (!M) return uri;
    const r = await M.manipulateAsync(uri, [{ resize: { width: LADO } }], { compress: QUALIDADE, format: M.SaveFormat.JPEG });
    return r.uri;
  } catch {
    return uri; // passou de 3 MB: o Backend diz (PAYMENT_RECEIPT_INVALID)
  }
}

/** Abre a galeria; null = a pessoa desistiu. */
export async function escolherComprovante(
  deps: { picker?: Picker; reduzir?: (uri: string) => Promise<string> } = {},
): Promise<string | null> {
  const picker = deps.picker ?? carregarImagePicker();
  if (!picker) throw new Error(SEM_MODULO);
  const permissao = await picker.requestMediaLibraryPermissionsAsync();
  if (!permissao.granted) throw new Error("Permita o acesso à galeria para escolher o comprovante.");
  const r = await picker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 1 });
  const asset = r.canceled ? undefined : r.assets?.[0];
  if (!asset) return null;
  return (deps.reduzir ?? reduzirPadrao)(asset.uri);
}
