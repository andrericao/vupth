import { useState } from "react";
import { TouchableOpacity } from "react-native";
import { VStack, HStack, Text, Box, Center, ScrollView } from "@gluestack-ui/themed";

import { ScreenHeader } from "@components/ScreenHeader";
import { fs } from "@stores/fonteStore";

// termos-telas-no-app (CLI-2, DEC-205, André 14/11): as telas proprias do app ficam (abas Termos de Uso e
// Privacidade). O texto e o MESMO da parte do cliente (Para todos e Cliente) de suporte.vupth.com/termos e
// /privacidade (DEC-207: um texto por tipo de usuario; a fonte e o Suporte, que avisa quando mudar). Os links do rodape (LinksLegais) abrem esta tela, na entrada, no Entrar, no Criar
// conta e no Perfil; /termos e /privacidade no web (a Play Store) tambem.
//
// ⚠️ TEXTO JURIDICO — nao e copy de produto. Nao mexer no texto por estilo: so copiando o do Suporte.

export type Aba = "uso" | "privacidade";

type Secao = { titulo: string; corpo: string };
type Grupo = { grupo: string; secoes: Secao[] };

export const VERSAO_DO_TEXTO = "Versão de 14 de novembro de 2026, a mesma de suporte.vupth.com";

export const TERMOS: Grupo[] = [
  {
    grupo: "Para todos",
    secoes: [
      {
        titulo: "1. Aceitação",
        corpo: "Ao usar a Vupth você concorda com estes termos. Se não concordar, não utilize o aplicativo.",
      },
      {
        titulo: "2. O serviço",
        corpo:
          "A Vupth conecta clientes a barbearias, salões e estúdios de beleza, permitindo entrar em filas de atendimento de forma remota.",
      },
      {
        titulo: "3. Sua conta",
        corpo: "Você é responsável por manter seus dados corretos e pela segurança da sua senha.",
      },
    ],
  },
  {
    grupo: "Cliente",
    secoes: [
      {
        titulo: "4. Uso da fila",
        corpo:
          "A posição na fila é gerenciada pelo estabelecimento. A Vupth não garante horários e não se responsabiliza por atrasos ou cancelamentos.",
      },
      {
        titulo: "5. Cancelamento",
        corpo:
          "Você pode sair da fila ou excluir sua conta a qualquer momento pelo aplicativo. Sair da fila faltando menos de 1 hora para a sua vez gera multa de R$ 3,00, cobrada no seu próximo atendimento. Trocar de lugar com outro cliente não tem custo.",
      },
    ],
  },
];

export const PRIVACIDADE: Grupo[] = [
  {
    grupo: "Para todos",
    secoes: [
      {
        titulo: "1. Quem somos",
        corpo:
          "A Vupth é mantida pela empresa Os Paulo's, responsável pelos seus dados. Esta política vale para o app do cliente e para o app do profissional (Vupth Parceiros). Contato: contato@vupth.com.",
      },
      {
        titulo: "2. Com quem compartilhamos",
        corpo:
          "Só com os serviços que fazem o app funcionar: a hospedagem do servidor e do banco de dados, o envio de notificações (Google Firebase e Expo) e o envio de e-mails, como o código de recuperação de senha. Não vendemos seus dados.",
      },
      {
        titulo: "3. Notificações",
        corpo:
          "Se você autorizar, enviamos avisos sobre a fila. Você pode desligar a qualquer momento nas configurações do celular.",
      },
      {
        titulo: "4. Por quanto tempo guardamos",
        corpo:
          "Enquanto a sua conta existir. Ao excluir a conta, seus dados pessoais são apagados; os atendimentos já feitos continuam no histórico, como \"usuário removido\". As cópias de segurança são apagadas em até 30 dias, e uma restauração não traz de volta quem excluiu a conta. Os registros de acesso (data, hora e IP) ficam pelo tempo exigido em lei (Marco Civil da Internet, art. 15).",
      },
      {
        titulo: "5. Seus direitos",
        corpo:
          "Pela LGPD, você pode ver, corrigir e apagar seus dados, sem pedir a ninguém: corrija no app (Perfil) e exclua a conta quando quiser, pelo app ou pela web. Quem confirma é você, com o e-mail cadastrado na conta e a sua senha.",
      },
      {
        titulo: "6. Este site de ajuda",
        corpo:
          "Aqui não há cookies nem rastreadores. No formulário Fale com a gente, usamos o seu nome e e-mail só para responder. No \"Este artigo ajudou?\", guardamos o voto com o endereço de internet cifrado, só para contar um voto por pessoa.",
      },
    ],
  },
  {
    grupo: "Cliente",
    secoes: [
      {
        titulo: "7. O que coletamos",
        corpo:
          "E-mail e senha para a sua conta; nome, telefone e endereço quando você preenche; e sua localização, se autorizar, para mostrar os lugares mais perto.",
      },
      {
        titulo: "8. Para que usamos",
        corpo: "Para colocar você na fila, avisar quando for sua vez e mostrar seu histórico de atendimentos.",
      },
      {
        titulo: "9. O que o estabelecimento vê",
        corpo:
          "O profissional que vai te atender vê seu nome e os serviços escolhidos: é o que ele precisa para te atender.",
      },
    ],
  },
];

/** A tela com as duas abas. `onBack` troca o voltar (no modal do rodape, fecha o modal). */
export function TermosEPrivacidade({ abaInicial = "uso", onBack }: { abaInicial?: Aba; onBack?: () => void }) {
  const [aba, setAba] = useState<Aba>(abaInicial);
  const grupos = aba === "uso" ? TERMOS : PRIVACIDADE;

  return (
    <ScrollView
      flex={1}
      bg="$brandBackground"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      <Box px={16}>
        <ScreenHeader title="Termos e Privacidade" onBack={onBack} />
      </Box>

      <HStack px={16} gap="$2">
        {(
          [
            ["uso", "Termos de Uso"],
            ["privacidade", "Privacidade"],
          ] as [Aba, string][]
        ).map(([key, label]) => {
          const ativa = aba === key;
          return (
            <TouchableOpacity key={key} onPress={() => setAba(key)} style={{ flex: 1 }} testID={`tab-${key}`}>
              <Center bg={ativa ? "$forest" : "$brandSurface"} borderRadius="$full" py={11} px={16}>
                <Text
                  fontFamily="$heading"
                  fontSize={fs(14)}
                  color={ativa ? "$brandGreen" : "$brandTextSecondary"}
                >
                  {label}
                </Text>
              </Center>
            </TouchableOpacity>
          );
        })}
      </HStack>

      <VStack px={16} pt={24} gap="$4.5">
        {grupos.map((g) => (
          <VStack key={g.grupo} gap="$4.5">
            <Text fontFamily="$heading" fontSize={fs(13)} color="$brandTextSecondary">
              {g.grupo}
            </Text>
            {g.secoes.map((s) => (
              <VStack key={s.titulo} gap="$1.5">
                <Text fontFamily="$heading" fontSize={fs(15)} color="$brandTextPrimary">
                  {s.titulo}
                </Text>
                <Text size="xs" color="$brandTextSecondary" lineHeight={fs(20)}>
                  {s.corpo}
                </Text>
              </VStack>
            ))}
          </VStack>
        ))}
        <Text fontFamily="$mono" fontSize={fs(11)} color="$brandTextSecondary" mt="$2">
          {VERSAO_DO_TEXTO}
        </Text>
      </VStack>
    </ScrollView>
  );
}

/** /termos (web, deep link) e o Perfil: a tela nos Termos de Uso. */
export function Terms() {
  return <TermosEPrivacidade abaInicial="uso" />;
}

/** /privacidade na web (a URL da Play Store): a mesma tela, ja na aba Privacidade. */
export function Privacy() {
  return <TermosEPrivacidade abaInicial="privacidade" />;
}
