import { useEffect } from "react";
import { Platform } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Box, Text, VStack } from "@gluestack-ui/themed";

import { Button } from "@components/Button";
import { ScreenHeader } from "@components/ScreenHeader";
import { abrirPaginaLegal, linkLegal, type PaginaLegal } from "@components/LinksLegais";

// termos-vem-do-suporte (CLI-26, André 14/11): os Termos e a Privacidade moram no site do Suporte
// (suporte.vupth.com, fonte unica). O texto saiu do app. As rotas /termos e /privacidade do web seguem vivas (a
// Play Store e links antigos apontam para elas) e so redirecionam; no app, a tela abre o navegador e volta.

const TITULO: Record<PaginaLegal, string> = {
  termos: "Termos de uso",
  privacidade: "Política de privacidade",
};

/** Na web, a pagina vira o Suporte (sem abrir outra aba); no app, abre o navegador e volta. */
export function irParaOSuporte(
  pagina: PaginaLegal,
  voltar: () => void,
  os: string = Platform.OS,
  trocarPagina: (url: string) => void = (url) => window.location.replace(url),
): Promise<void> {
  if (os === "web") {
    trocarPagina(linkLegal(pagina));
    return Promise.resolve();
  }
  return abrirPaginaLegal(pagina).then(voltar);
}

export function PaginaLegalNoSuporte({ pagina }: { pagina: PaginaLegal }) {
  const navigation = useNavigation();

  useEffect(() => {
    void irParaOSuporte(pagina, () => {
      if (navigation.canGoBack()) navigation.goBack();
    });
  }, [pagina, navigation]);

  return (
    <VStack flex={1} bg="$brandBackground" px={16} pb={32}>
      <Box>
        <ScreenHeader title={TITULO[pagina]} />
      </Box>
      <VStack gap="$4" pt="$4">
        <Text size="sm" color="$brandTextSecondary" testID="pagina-legal-aviso">
          {TITULO[pagina]} fica no site do Suporte da Vupth.
        </Text>
        <Button title="Abrir no navegador" onPress={() => abrirPaginaLegal(pagina)} testID="abrir-pagina-legal" />
      </VStack>
    </VStack>
  );
}

/** /termos (web antigo e deep link): redireciona para o Suporte. */
export function Terms() {
  return <PaginaLegalNoSuporte pagina="termos" />;
}

/** /privacidade (web antigo e deep link, a URL da Play Store): redireciona para o Suporte. */
export function Privacy() {
  return <PaginaLegalNoSuporte pagina="privacidade" />;
}
