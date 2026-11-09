import { useState } from "react";
import { Modal, TextInput, TouchableOpacity } from "react-native";
import { Box, HStack, Heading, Text, VStack } from "@gluestack-ui/themed";

import { Button } from "@components/Button";
import { CaixaDeModal } from "@components/CaixaDeModal";
import { lerValor, problemaDoValor, SUGESTOES_DO_ENCAIXE, VALOR_MINIMO_DO_ENCAIXE } from "@domain/encaixe/pedido";
import { useTema } from "@hooks/useTema";
import { formatarReais } from "@utils/formatarReais";

type Props = {
  visivel: boolean;
  /** "Solicitar encaixe" no pedido; "Contrapor" na contraproposta. */
  titulo: string;
  /** "Barbearia do Ricardo". */
  loja?: string | null;
  /** "Corte · hoje, 16:00". */
  detalhe?: string | null;
  textoDoBotao: string;
  valorInicial?: number | null;
  enviando?: boolean;
  onEnviar: (valor: number) => void;
  onFechar: () => void;
};

/**
 * pedir-encaixe (CLI-25, mockup ②b aprovado, DEC-143/144): "Quanto você oferece a mais?" com as sugestões R$ 5, 10
 * e 15 e o campo livre; mínimo R$ 3, sem teto. O mesmo modal serve à contraproposta do cliente.
 */
export function PedirEncaixeModal({ visivel, titulo, loja, detalhe, textoDoBotao, valorInicial, enviando, onEnviar, onFechar }: Props) {
  const { cores } = useTema();
  const textoInicial = valorInicial != null ? formatarReais(valorInicial).replace("R$ ", "") : "";
  const [texto, setTexto] = useState(textoInicial);
  const [tocado, setTocado] = useState(false);

  // Cada abertura recomeça do valor inicial (ajuste durante o render, sem efeito: react-hooks/set-state-in-effect).
  const abertura = visivel ? `aberto:${valorInicial ?? ""}` : "fechado";
  const [aberturaAnterior, setAberturaAnterior] = useState(abertura);
  if (abertura !== aberturaAnterior) {
    setAberturaAnterior(abertura);
    if (visivel) {
      setTexto(textoInicial);
      setTocado(false);
    }
  }

  const valor = lerValor(texto);
  const problema = problemaDoValor(valor);

  const enviar = () => {
    setTocado(true);
    if (problema || valor == null || enviando) return;
    onEnviar(valor);
  };

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <CaixaDeModal
        gap={12}
        testID="encaixe-caixa"
        rodape={
          <VStack gap="$3">
            <Button title={textoDoBotao} onPress={enviar} isLoading={enviando} isDisabled={enviando} testID="encaixe-enviar" />
            <Button title="Voltar" variant="outline" onPress={onFechar} isDisabled={enviando} testID="encaixe-voltar" />
          </VStack>
        }
      >
        <Heading fontFamily="$heading" fontSize="$lg">
          {titulo}
        </Heading>
        {loja ? (
          <Text fontFamily="$heading" size="sm" testID="encaixe-loja">
            {loja}
          </Text>
        ) : null}
        {detalhe ? (
          <Text size="sm" color="$brandTextSecondary" testID="encaixe-detalhe">
            {detalhe}
          </Text>
        ) : null}
        <Text fontFamily="$heading" size="sm" mt="$2">
          Quanto você oferece a mais?
        </Text>
        <HStack gap="$2" flexWrap="wrap">
          {SUGESTOES_DO_ENCAIXE.map((s) => {
            const escolhida = valor === s;
            return (
              <TouchableOpacity
                key={s}
                onPress={() => setTexto(String(s))}
                accessibilityRole="button"
                accessibilityState={{ selected: escolhida }}
                testID={`encaixe-sugestao-${s}`}
              >
                <Box
                  px="$4"
                  py="$2"
                  borderRadius="$full"
                  borderWidth="$1"
                  borderColor={escolhida ? "$brandGreen" : "$brandBorder"}
                  bg={escolhida ? "$greenTint" : "transparent"}
                >
                  <Text size="sm" fontFamily="$heading">
                    {formatarReais(s)}
                  </Text>
                </Box>
              </TouchableOpacity>
            );
          })}
        </HStack>
        <HStack borderWidth="$1" borderColor="$brandBorder" borderRadius="$xl" px="$3" py="$2" alignItems="center" gap="$2">
          <Text size="md" color="$brandTextSecondary">
            R$
          </Text>
          <TextInput
            value={texto}
            onChangeText={setTexto}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={cores.textPlaceholder}
            style={{ flex: 1, color: cores.textPrimary, fontSize: 16, paddingVertical: 4 }}
            testID="encaixe-valor"
          />
        </HStack>
        {tocado && problema ? (
          <Text size="sm" color="$brandDanger" testID="encaixe-erro">
            {problema}
          </Text>
        ) : null}
        <Text size="xs" color="$brandTextSecondary" testID="encaixe-regra">
          Mínimo {formatarReais(VALOR_MINIMO_DO_ENCAIXE)}. Esse valor é separado do preço do serviço e só é cobrado se o
          profissional aceitar.
        </Text>
      </CaixaDeModal>
    </Modal>
  );
}
