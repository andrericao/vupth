import { useState } from "react";
import { Modal, TouchableOpacity } from "react-native";
import { Box, HStack, Text } from "@gluestack-ui/themed";

import { TermosEPrivacidade, type Aba } from "@screens/Terms";

// termos-no-rodape (CLI-5, Andre 15/10): o par de links no rodape das telas de entrada e do Perfil.
// termos-telas-no-app (CLI-2, DEC-205, André 14/11): os links abrem a tela PROPRIA do app (abas Termos de Uso
// e Privacidade, com o texto de suporte.vupth.com), por cima da tela, sem sair do app nem da web. Em modal, e
// nao numa rota: assim vale igual na entrada (fora das abas), no Entrar, no Criar conta e no Perfil.

export function LinksLegais() {
  const [aberta, setAberta] = useState<Aba | null>(null);
  const fechar = () => setAberta(null);
  return (
    <>
      <HStack justifyContent="center" alignItems="center" gap="$2" testID="links-legais">
        <TouchableOpacity
          onPress={() => setAberta("uso")}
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
          onPress={() => setAberta("privacidade")}
          hitSlop={8}
          accessibilityRole="link"
          testID="link-privacidade"
        >
          <Text size="xs" color="$brandTextSecondary" underline>
            Política de privacidade
          </Text>
        </TouchableOpacity>
      </HStack>
      <Modal visible={aberta !== null} animationType="slide" onRequestClose={fechar}>
        {aberta && (
          <Box flex={1} bg="$brandBackground" testID="termos-no-app">
            <TermosEPrivacidade abaInicial={aberta} onBack={fechar} />
          </Box>
        )}
      </Modal>
    </>
  );
}
