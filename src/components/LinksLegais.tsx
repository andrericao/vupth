import { useState } from "react";
import { Modal, TouchableOpacity } from "react-native";
import { Box, HStack, Text } from "@gluestack-ui/themed";

import { TermosEPrivacidade, type Aba } from "@screens/Terms";

// termos-no-rodape (CLI-5, Andre 15/10): o par de links no rodape das telas de entrada e do Perfil.
// termos-telas-no-app (CLI-2, DEC-205, André 14/11): os links abrem a tela PROPRIA do app (abas Termos de Uso
// e Privacidade, com o texto de suporte.vupth.com), por cima da tela, sem sair do app nem da web. Em modal, e
// nao numa rota: assim vale igual na entrada (fora das abas), no Entrar, no Criar conta e no Perfil.

/** A tela de Termos e Privacidade por cima da tela atual (fora das rotas: vale tambem na entrada). */
export function ModalDosTermos({ aba, onFechar }: { aba: Aba | null; onFechar: () => void }) {
  return (
    <Modal visible={aba !== null} animationType="slide" onRequestClose={onFechar}>
      {aba && (
        <Box flex={1} bg="$brandBackground" testID="termos-no-app">
          <TermosEPrivacidade abaInicial={aba} onBack={onFechar} />
        </Box>
      )}
    </Modal>
  );
}

/**
 * O botao "Termos e Privacidade" da entrada (CLI-2, DEC-205, André 14/11: "um botão de acesso fácil"), logo
 * abaixo do "Entrar", alem da linha do rodape. Abre a tela com as abas, nos Termos de Uso.
 */
export function BotaoTermos() {
  const [aba, setAba] = useState<Aba | null>(null);
  return (
    <>
      <TouchableOpacity
        onPress={() => setAba("uso")}
        hitSlop={8}
        accessibilityRole="button"
        testID="botao-termos"
      >
        <Text size="sm" fontFamily="$heading" color="$brandTextPrimary">
          Termos e Privacidade
        </Text>
      </TouchableOpacity>
      <ModalDosTermos aba={aba} onFechar={() => setAba(null)} />
    </>
  );
}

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
      <ModalDosTermos aba={aberta} onFechar={fechar} />
    </>
  );
}
