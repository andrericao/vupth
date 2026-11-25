import { Check } from "lucide-react-native";
import { HStack, Pressable, Text, VStack } from "@gluestack-ui/themed";

import { fs } from "@stores/fonteStore";
import { useTema } from "@hooks/useTema";
import type { OpcaoDoOnboarding } from "@domain/passosDoOnboarding";
import type { ServiceType } from "@domain/establishment/types";

/**
 * As opcoes do passo da pergunta: uma por linha, uma por toque.
 *
 * Quatro e o teto de proposito (Spa e Clinica ficam no "ver tudo" do Inicio):
 * uma lista de seis vira menu, e menu no onboarding e o que faz a pessoa
 * fechar. A bolinha de marcado e o unico verde da tela nesse passo — o mesmo
 * lugar onde o olho ja procura a acao.
 */
export function EscolhaDoOnboarding({
  opcoes,
  escolhida,
  onEscolher,
}: {
  opcoes: readonly OpcaoDoOnboarding[];
  escolhida: ServiceType | null;
  onEscolher: (id: ServiceType) => void;
}) {
  const { cores } = useTema();

  return (
    <VStack gap={8} testID="onboarding-opcoes" accessibilityRole="radiogroup">
      {opcoes.map((opcao) => {
        const ativa = escolhida === opcao.id;
        return (
          <Pressable
            key={opcao.id}
            onPress={() => onEscolher(opcao.id)}
            testID={`onboarding-opcao-${opcao.id}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: ativa }}
            accessibilityLabel={opcao.rotulo}
            $active-opacity={0.75}
          >
            <HStack
              minHeight={46}
              borderRadius="$full"
              px={18}
              alignItems="center"
              justifyContent="space-between"
              // Marcado usa o par do tema (`selecionado`/`onSelecionado`): forest
              // com texto green no claro, green com texto onGreen no escuro —
              // `$forest` fixo sumiria no escuro, onde forest e a surface.
              // Fundo do campo nao marcado = `background` (o mesmo do cartao das
              // vinhetas), e nao `surface`: no escuro a surface (#163300) e quase
              // a cor do painel verde (#223D0D) e as opcoes sumiam.
              style={{ backgroundColor: ativa ? cores.selecionado : cores.background }}
            >
              <Text
                fontFamily="$heading"
                fontSize={fs(14)}
                style={{ color: ativa ? cores.onSelecionado : cores.textPrimary }}
              >
                {opcao.rotulo}
              </Text>
              {ativa && <Check size={16} strokeWidth={3} color={cores.onSelecionado} />}
            </HStack>
          </Pressable>
        );
      })}
    </VStack>
  );
}
