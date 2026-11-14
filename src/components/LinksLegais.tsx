import { Linking, TouchableOpacity } from "react-native";
import { HStack, Text } from "@gluestack-ui/themed";

// termos-no-rodape (CLI-5, Andre 15/10): o par de links no rodape das telas de entrada e do Perfil.
// termos-vem-do-suporte (CLI-26, André 14/11): os textos moram no site do Suporte (fonte unica para o Client,
// o Partner e o Painel). O app nao guarda mais o texto: os dois links abrem suporte.vupth.com, dentro ou fora
// do app, e a tela antiga (/termos e /privacidade no web) so redireciona para la.

export type PaginaLegal = "termos" | "privacidade";

export const SITE_LEGAL = "https://suporte.vupth.com";

export function linkLegal(pagina: PaginaLegal): string {
  return `${SITE_LEGAL}/${pagina}`;
}

export async function abrirPaginaLegal(pagina: PaginaLegal) {
  try {
    await Linking.openURL(linkLegal(pagina));
  } catch {
    // sem navegador: nada a fazer na tela
  }
}

export function LinksLegais() {
  return (
    <HStack justifyContent="center" alignItems="center" gap="$2" testID="links-legais">
      <TouchableOpacity
        onPress={() => abrirPaginaLegal("termos")}
        hitSlop={8}
        accessibilityRole="link"
        testID="link-termos"
      >
        <Text size="xs" color="$brandTextSecondary" underline>
          Termos de uso
        </Text>
      </TouchableOpacity>
      <Text size="xs" color="$brandTextSecondary">
        ·
      </Text>
      <TouchableOpacity
        onPress={() => abrirPaginaLegal("privacidade")}
        hitSlop={8}
        accessibilityRole="link"
        testID="link-privacidade"
      >
        <Text size="xs" color="$brandTextSecondary" underline>
          Política de privacidade
        </Text>
      </TouchableOpacity>
    </HStack>
  );
}
