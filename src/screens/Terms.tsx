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

export const VERSAO_DO_TEXTO = "Versão de 23 de dezembro de 2026 (prazos provisórios), a mesma de suporte.vupth.com";

export const TERMOS: Grupo[] = [
  {
    grupo: "Cliente (app Vupth)",
    secoes: [
      {
        titulo: "1. Aceitação",
        corpo:
          "Ao usar a Vupth você concorda com estes termos. Se não concordar, não utilize o aplicativo.",
      },
      {
        titulo: "2. O serviço",
        corpo:
          "A Vupth conecta clientes a barbearias, salões e estúdios de beleza, permitindo entrar em filas de atendimento de forma remota.",
      },
      {
        titulo: "3. Sua conta",
        corpo:
          "Você é responsável por manter seus dados corretos e pela segurança da sua senha.",
      },
      {
        titulo: "4. Uso da fila",
        corpo:
          "A posição na fila é gerenciada pelo estabelecimento. A Vupth não garante horários e não se responsabiliza por atrasos ou cancelamentos.",
      },
      {
        titulo: "5. Cancelamento",
        corpo:
          "Você pode sair da fila ou excluir sua conta a qualquer momento pelo aplicativo. Sair da fila quando falta 1 hora ou menos para o início do serviço gera multa de R$ 3,00; quando faltam 30 minutos ou menos, a multa é de R$ 5,00. Também há multa por atraso: no 1º e no 2º atraso você só troca de lugar, e o 3º atraso gera multa de R$ 5,00. A multa é cobrada no seu próximo atendimento, junto com o serviço. Trocar de lugar com outro cliente não tem custo. Veja Multas. Ao excluir a conta, seus dados pessoais são apagados, exceto o que a lei manda guardar; o atendimento continua para as outras partes, sem identificar você. Veja a Política de privacidade.",
      },
      {
        titulo: "6. Pagamento",
        corpo:
          "O preço mostrado é o total e já inclui as taxas. Enquanto o pagamento pelo app não estiver ligado, você paga direto ao profissional. Com ele ligado, você paga por Pix pelo app, pelo gateway Asaas, que divide o valor entre o profissional e o Vupth; a multa pendente entra na mesma cobrança. Veja Por que o preço muda conforme o valor.",
      },
    ],
  },
];

export const PRIVACIDADE: Grupo[] = [
  {
    grupo: "Cliente (app Vupth)",
    secoes: [
      {
        titulo: "1. Quem somos",
        corpo:
          "A Vupth é mantida por André Henrique de Oliveira Paulo, pessoa física, responsável pelos seus dados. Esta política vale para o app do cliente e para o app do profissional (Vupth Parceiros). Contato: contato@vupth.com.",
      },
      {
        titulo: "2. Com quem compartilhamos",
        corpo:
          "Só com os serviços que fazem o app funcionar: a hospedagem do servidor e do banco de dados, o envio de notificações (Google Firebase e Expo) e o envio de e-mails, como o código de recuperação de senha, e, quando o pagamento pelo app estiver ligado, o gateway de pagamento Asaas, que processa o pagamento. Também usamos a medição de uso do app (PostHog, com servidor nos Estados Unidos), sem o seu nome, contato ou documento. Por isso, esses dados são transferidos para outro país. (Ponto provisório, até a revisão de um advogado.) Não vendemos seus dados.",
      },
      {
        titulo: "3. Notificações",
        corpo:
          "Se você autorizar, enviamos avisos sobre a fila. Você pode desligar a qualquer momento nas configurações do celular.",
      },
      {
        titulo: "4. Por quanto tempo guardamos",
        corpo:
          "Prazos provisórios, até a revisão de um advogado.\n• Conta, cadastro e aparelho: enquanto a sua conta existir.\n• Atendimentos, pagamentos, multas, localização e comunicações: o que ocorrer primeiro, a vida útil da conta ou 7 anos da coleta, para impostos, exigências legais e defesa em processo. Passado o prazo, o registro é eliminado ou anonimizado.\n• Registros de acesso (data, hora e IP): 6 meses, como manda o Marco Civil da Internet (art. 15).\n• Medição de uso: 12 meses.\n• Ao excluir a conta: apagamos os seus dados pessoais em até 30 dias, exceto o necessário para segurança, prevenção de fraude, exigência legal, pendências (multa, pagamento ou contestação não resolvidos) e litígio.\n• O atendimento fica para as outras partes (a loja, o profissional e o cliente), sem identificar quem saiu: os dados pessoais de quem saiu são trocados por um texto aleatório, parecido com um código, que não leva até a pessoa. A foto é apagada.\n• Cópias de segurança: apagadas em até 30 dias, e uma restauração não traz de volta quem excluiu a conta.",
      },
      {
        titulo: "5. Seus direitos",
        corpo:
          "Pela LGPD, você pode:\n• ter acesso aos seus dados e corrigi-los;\n• pedir a eliminação ou a anonimização dos dados, e o bloqueio dos que forem desnecessários;\n• se opor a um uso dos seus dados;\n• desligar a medição de uso quando quiser, no app (Perfil, Medição de uso);\n• saber com quem compartilhamos os seus dados;\n• pedir a revisão de uma decisão tomada só por sistema automático;\n• recorrer à ANPD (Autoridade Nacional de Proteção de Dados).\n\nCorrija os dados no app (Perfil) e exclua a conta quando quiser, pelo app ou pela web; quem confirma é você, com o e-mail cadastrado na conta e a sua senha. Para os outros pedidos, escreva para contato@vupth.com; respondemos em até 15 dias. Veja Excluir a conta.",
      },
      {
        titulo: "6. O que coletamos, para que e com quem compartilhamos",
        corpo:
          "Cada dado tem uma finalidade. A base legal é a da LGPD, art. 7.\n• E-mail e senha (obrigatórios): entrar, recuperar a senha e confirmar a exclusão da conta. Só a Vupth vê o e-mail; a senha é guardada de forma que ninguém a lê. Base: execução de contrato.\n• Nome: personalizar o app e o profissional saber quem é o próximo e quem pagou. O profissional que atende vê o seu nome. Base: execução de contrato.\n• Foto de perfil (opcional, por sua escolha): o profissional reconhecer você na loja. O profissional que atende e o dono da loja veem a sua foto. Você pode trocar ou tirar quando quiser, no app, e ela é apagada ao excluir a conta. Base: consentimento.\n• Telefone, data de nascimento e gênero (opcionais): guardamos só se você preencher, para estudos estatísticos. Só a Vupth vê. Base: consentimento.\n• Endereço (opcional): mostrar as lojas mais perto quando o GPS está desligado. Só a Vupth vê. Base: consentimento.\n• Localização do aparelho (opcional, só enquanto você usa o app): ordenar as lojas por distância. Ela vai só na busca; não é guardada nem mostrada ao profissional. Base: consentimento.\n• Código de notificação do aparelho (opcional): avisar a sua vez na fila, atrasos e a avaliação. Só a Vupth o vê; o Google Firebase e o Expo entregam o aviso. Base: consentimento.\n• Serviços escolhidos, fila, histórico, multas e avaliações: atender, cobrar a multa combinada e mostrar o seu histórico. A loja vê a nota e o comentário que você dá. Base: execução de contrato.\n• Código de indicação: pagar a campanha a quem indicou. Base: execução de contrato.\n• Relato de erro (Sentry), sem IP nem dado pessoal: corrigir defeitos do app. Base: legítimo interesse.\n• Medição de uso (PostHog): quais passos você faz, como abrir uma loja, escolher um serviço e entrar na fila, para sabermos onde o app atrapalha. Vai com um código aleatório do aparelho, sem nome, e-mail, telefone, CPF, endereço, chave Pix nem o que você digita. O envio leva também o endereço IP do aparelho. Não gravamos a sua tela. Base: legítimo interesse. Você pode desligar no Perfil.\n\nEstudos estatísticos. Além da finalidade de cada dado, usamos os dados que o app pede para estudos estatísticos sobre o uso do serviço. Nesses estudos, não divulgamos dados que identifiquem você.\n\nO app não pede o seu CPF. A chave Pix que você vê para pagar é a do profissional.",
      },
      {
        titulo: "7. O que o estabelecimento vê",
        corpo:
          "O profissional que vai te atender vê seu nome, a sua foto (se você cadastrou) e os serviços escolhidos: é o que ele precisa para te atender. Ele não vê o seu e-mail, telefone, endereço nem a sua localização.",
      },
      {
        titulo: "8. Quem da Vupth acessa os seus dados",
        corpo:
          "A equipe Vupth acessa os dados só pelo painel interno, com login, segundo fator de segurança, permissão por tela e registro de cada ação.",
      },
      {
        titulo: "9. Fale com o encarregado",
        corpo:
          "Para exercer um direito ou tirar uma dúvida sobre os seus dados, escreva para contato@vupth.com.",
      },
    ],
  },
];

/**
 * A tela com as duas abas. `onBack` troca o voltar (no modal do rodape, fecha o modal). `semVoltar`
 * tira o voltar (leitura-obrigatoria-dos-termos, DEC-324: a leitura nao tem saida).
 */
export function TermosEPrivacidade({
  abaInicial = "uso",
  onBack,
  semVoltar = false,
}: {
  abaInicial?: Aba;
  onBack?: () => void;
  semVoltar?: boolean;
}) {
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
        <ScreenHeader title="Termos e Privacidade" onBack={onBack} root={semVoltar} />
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
              <Center bg={ativa ? "$selecionado" : "$brandSurface"} borderRadius="$full" py={11} px={16}>
                <Text
                  fontFamily="$heading"
                  fontSize={fs(14)}
                  color={ativa ? "$onSelecionado" : "$brandTextSecondary"}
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
