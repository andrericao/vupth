import { Box, Center, HStack, Text, VStack } from "@gluestack-ui/themed";

import { BrandMark } from "@components/BrandMark";
import type { IdDoPasso } from "@domain/passosDoOnboarding";
import { fs } from "@stores/fonteStore";

// As tres vinhetas do onboarding. Cada uma mostra o PRODUTO num momento
// concreto, em vez de um icone generico: a pessoa reconhece a tela que vai
// encontrar depois (superioridade da imagem — o que se ve se lembra, o que se
// le se esquece). Tudo desenhado com as pecas do app: nenhuma foto de banco de
// imagem escolhendo a cara da marca no lugar de nos.
//
// Os numeros ("3º", "≈ 25 min") sao de uma loja de mentira, como no cartao de
// um folheto. A prova social da tela NAO usa esses numeros: usa a contagem
// real de lojas abertas agora.

const LARGURA_DO_CARTAO = 300;

/** Bolinha de "aberto agora". Sem pulso: aqui e ilustracao, nao status ao vivo. */
function PontoDeAberto() {
  return <Box w={6} h={6} borderRadius={3} bg="$brandSuccess" />;
}

function Cartao({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <VStack
      testID={testID}
      width={LARGURA_DO_CARTAO}
      bg="$brandBackground"
      borderRadius={22}
      p={16}
      gap={12}
    >
      {children}
    </VStack>
  );
}

/** Linha fina de separacao dentro do cartao. */
function Divisor() {
  return <Box height={1} bg="$brandBorder" opacity={0.55} />;
}

/**
 * Passo 1 — a fila no bolso. O que a pessoa perde ao ficar na porta: a posicao
 * e a espera. A ancora e o tempo, nao o preco (ancoragem no custo atual).
 */
export function VinhetaDaFila() {
  return (
    <Cartao testID="vinheta-fila">
      <HStack gap={10} alignItems="center">
        <Center w={34} h={34} borderRadius={17} bg="$greenTint">
          <Text fontFamily="$display" fontSize={fs(15)} color="$onGreenTint">
            Z
          </Text>
        </Center>
        <VStack flex={1} gap={1}>
          <Text
            fontFamily="$heading"
            fontSize={fs(14)}
            color="$brandTextPrimary"
            numberOfLines={1}
          >
            Barbearia do Zé
          </Text>
          <HStack gap={5} alignItems="center">
            <PontoDeAberto />
            <Text fontSize={fs(11)} color="$brandTextSecondary">
              Aberto agora · 0,8 km
            </Text>
          </HStack>
        </VStack>
      </HStack>

      <Divisor />

      <VStack gap={2}>
        <Text
          fontFamily="$mono"
          fontSize={fs(10)}
          letterSpacing={1}
          color="$brandTextSecondary"
        >
          SUA POSIÇÃO
        </Text>
        <HStack gap={6} alignItems="flex-end">
          <Text
            fontFamily="$mono"
            fontSize={fs(40)}
            lineHeight={fs(46)}
            color="$brandTextPrimary"
          >
            3º
          </Text>
          <Text fontSize={fs(13)} color="$brandTextSecondary" mb={6}>
            na fila
          </Text>
        </HStack>
      </VStack>

      {/* A fila como barra: as preenchidas sao as pessoas na frente. */}
      <HStack gap={4} alignItems="center">
        {Array.from({ length: 7 }, (_, i) => (
          <Box
            key={i}
            flex={1}
            height={5}
            borderRadius={3}
            bg={i < 3 ? "$brandGreen" : "$brandBorder"}
          />
        ))}
      </HStack>

      <HStack justifyContent="space-between" alignItems="center">
        <Text fontFamily="$mono" fontSize={fs(13)} color="$brandTextPrimary">
          ≈ 25 min
        </Text>
        <Text fontSize={fs(11)} color="$brandTextSecondary">
          tempo estimado
        </Text>
      </HStack>
    </Cartao>
  );
}

/**
 * Passo 2 — o aviso. O valor do passo anterior (esperar menos) vira um fato
 * concreto: o celular avisa. E o par do titulo ("No seu tempo").
 */
export function VinhetaDaVez() {
  return (
    <VStack width={LARGURA_DO_CARTAO} gap={10}>
      <VStack bg="$brandBackground" borderRadius={20} p={14} gap={10} testID="vinheta-vez">
        <HStack gap={8} alignItems="center">
          <BrandMark size={24} />
          <Text
            fontFamily="$heading"
            fontSize={fs(10)}
            letterSpacing={0.8}
            color="$brandTextSecondary"
          >
            VUPTH · AGORA
          </Text>
        </HStack>
        <Text
          fontFamily="$display"
          fontSize={fs(19)}
          lineHeight={fs(23)}
          color="$brandTextPrimary"
        >
          É a sua vez
        </Text>
        <Text fontSize={fs(12)} lineHeight={fs(17)} color="$brandTextSecondary">
          Sua vez está chegando. A gente avisa aqui, no celular.
        </Text>
      </VStack>

      {/* O relogio fechando o par: o "tempo" do titulo, escrito. */}
      <HStack alignSelf="center" gap={8} alignItems="center">
        <HStack
          bg="$brandBackground"
          borderRadius={12}
          px={12}
          py={6}
          gap={6}
          alignItems="center"
        >
          <Text fontFamily="$mono" fontSize={fs(13)} color="$brandTextPrimary">
            16:40
          </Text>
          <Text fontSize={fs(11)} color="$brandTextSecondary">
            faltam 10 min
          </Text>
        </HStack>
      </HStack>
    </VStack>
  );
}

const LOJAS_PERTO = [
  { nome: "Navalha de Ouro", detalhe: "Aberto agora", distancia: "0,8 km" },
  { nome: "Studio Aurora", detalhe: "Aberto agora", distancia: "1,2 km" },
  { nome: "Espaço Sereia", detalhe: "Sem espera", distancia: "1,9 km" },
] as const;

/**
 * Passo 3 — a lista. A primeira linha vem realcada: e a loja que a pessoa vai
 * escolher, e a unica coisa colorida do cartao (isolamento).
 */
export function VinhetaDePerto() {
  return (
    <VStack
      width={LARGURA_DO_CARTAO}
      bg="$brandBackground"
      borderRadius={22}
      p={12}
      gap={2}
      testID="vinheta-perto"
    >
      {LOJAS_PERTO.map((loja, i) => (
        <HStack
          key={loja.nome}
          p={12}
          gap={10}
          alignItems="center"
          borderRadius={14}
          bg={i === 0 ? "$greenTint" : "transparent"}
        >
          <PontoDeAberto />
          <VStack flex={1} gap={1}>
            <Text
              fontFamily="$heading"
              fontSize={fs(13)}
              color="$brandTextPrimary"
              numberOfLines={1}
            >
              {loja.nome}
            </Text>
            <Text fontSize={fs(11)} color="$brandTextSecondary">
              {loja.detalhe}
            </Text>
          </VStack>
          <Text fontFamily="$mono" fontSize={fs(11)} color="$brandTextSecondary">
            {loja.distancia}
          </Text>
        </HStack>
      ))}
    </VStack>
  );
}

/**
 * A vinheta do passo `id`. O passo da pergunta nao tem arte — o painel dele e o
 * proprio controle (ver EscolhaDoOnboarding) —, entao `gosto` nao desenha nada.
 */
export function Vinheta({ id }: { id: IdDoPasso }) {
  if (id === "fila") return <VinhetaDaFila />;
  if (id === "tempo") return <VinhetaDaVez />;
  if (id === "perto") return <VinhetaDePerto />;
  return null;
}
