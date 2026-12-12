import { TouchableOpacity } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { VStack, Text, Box, ScrollView } from "@gluestack-ui/themed";

import { ScreenHeader } from "@components/ScreenHeader";
import { ExcluirPorLink } from "@components/ExcluirPorLink";
import { fs } from "@stores/fonteStore";
import type { AppNavigatorRoutesProps } from "@routes/auth.routes";

type Secao = { titulo: string; corpo: string };

/**
 * /excluir-conta na web (paginas-legais, Evolucao Degrau 1, 08/10): a Play
 * Store pede uma URL onde o titular pede a exclusao SEM o app instalado. Vale
 * para os dois apps. A exclusao em si continua a do Perfil (senha atual,
 * DeleteAccountModal) — que na web ja funciona.
 *
 * Ninguem recebe pedido por e-mail (Andre, 08/10): o titular exclui sozinho.
 * Sem a senha, o "Esqueci a senha" (codigo no e-mail cadastrado) devolve o
 * acesso. excluir-pela-web (CLI-16): a pagina tambem exclui pelo link do
 * e-mail (?token=), sem entrar na conta.
 *
 * ⚠️ RASCUNHO juridico, como a tela de Termos.
 */
export const COMO_EXCLUIR: Secao[] = [
  {
    titulo: "No app do cliente",
    corpo: "Perfil → Dados cadastrais → Excluir conta. Para confirmar que é você, digite a sua senha atual.",
  },
  {
    titulo: "No app do profissional (VUPTH Parceiros)",
    corpo: "Conta → Excluir, também com a senha atual.",
  },
  {
    titulo: "Pela web, sem o app",
    corpo:
      "Digite abaixo o e-mail da conta: mandamos um link e, nele, você confirma com a senha. Vale para as contas dos dois apps.",
  },
  {
    titulo: "Esqueceu a senha",
    corpo:
      "No Entrar, toque em \"Esqueci a senha\": o código chega no e-mail cadastrado. Com a senha nova, exclua pelo Perfil.",
  },
  {
    titulo: "O que é apagado",
    corpo:
      "Seus dados pessoais: nome, e-mail, telefone, endereço e foto. Os atendimentos que você já fez continuam no histórico do profissional, sem identificar você (no lugar do seu nome fica um texto aleatório, parecido com um código), porque são também dele e do estabelecimento.",
  },
];

export function ExcluirConta() {
  const navigation = useNavigation<AppNavigatorRoutesProps>();
  const token = (useRoute().params as { token?: string } | undefined)?.token;

  return (
    <ScrollView
      flex={1}
      bg="$brandBackground"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <Box px={16}>
        <ScreenHeader title="Excluir conta" />
      </Box>

      <VStack px={16} pt={8} gap="$4.5">
        {COMO_EXCLUIR.map((s) => (
          <VStack key={s.titulo} gap="$1.5">
            <Text fontFamily="$heading" fontSize={fs(15)} color="$brandTextPrimary">
              {s.titulo}
            </Text>
            <Text size="xs" color="$brandTextSecondary" lineHeight={fs(20)}>
              {s.corpo}
            </Text>
          </VStack>
        ))}

        <ExcluirPorLink token={token} />

        {/* O Perfil mostra "Entrar" a quem nao esta logado, e "Excluir conta" a
            quem esta: um botao so serve os dois. */}
        <TouchableOpacity
          onPress={() => navigation.navigate("settings", undefined, { pop: true })}
          accessibilityRole="button"
          testID="ir-para-o-perfil"
        >
          <Box
            // tema-fixo: o botao e a pilula forest com texto verde, igual nos dois temas.
            bg="$forest"
            borderRadius="$full"
            py={14}
            alignItems="center"
          >
            <Text fontFamily="$heading" fontSize={fs(14)} color="$brandGreen">
              Ir para o Perfil
            </Text>
          </Box>
        </TouchableOpacity>

        <Text fontFamily="$mono" fontSize={fs(11)} color="$brandTextSecondary" mt="$2">
          Rascunho de 8 de outubro de 2026
        </Text>
      </VStack>
    </ScrollView>
  );
}
