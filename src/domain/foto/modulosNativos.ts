/* eslint-disable @typescript-eslint/no-require-imports */
// foto-de-perfil (CLI-2, André 15/11): as bibliotecas NATIVAS da foto carregadas so na hora do uso, como no Partner.
// Um aparelho com o app instalado ANTES do build que traz o modulo (o OTA chega, o nativo nao) nao pode perder a
// tela inteira por um "Cannot find native module": a tela abre e so a funcao avisa.
// `null` = o binario instalado nao tem o modulo (precisa do build novo).

type ImagePicker = typeof import('expo-image-picker');
type ImageManipulator = typeof import('expo-image-manipulator');
type DocumentPicker = typeof import('expo-document-picker');

function tentar<T>(carregar: () => T): T | null {
  try {
    return carregar();
  } catch {
    return null;
  }
}

export const carregarImagePicker = (): ImagePicker | null => tentar(() => require('expo-image-picker'));
export const carregarImageManipulator = (): ImageManipulator | null =>
  tentar(() => require('expo-image-manipulator'));
// anexo-livre-contestacao (DEC-304, emenda de 09/12): chega no build novo; ate la, SEM_MODULO.
export const carregarDocumentPicker = (): DocumentPicker | null => tentar(() => require('expo-document-picker'));

/** A frase quando o aparelho ainda nao tem o modulo. */
export const SEM_MODULO = 'Esta função precisa da versão nova do app. Atualize o app para usá-la.';
