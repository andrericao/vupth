import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Box, HStack, Text, VStack } from "@gluestack-ui/themed";
import { Camera, Image as ImageIcon, Trash2 } from "lucide-react-native";

import { PlaceAvatar } from "@components/PlaceAvatar";
import { EnquadrarFoto } from "@components/EnquadrarFoto";
import { useTema } from "@hooks/useTema";
import type { Enquadrar, FotoEscolhida, OrigemDaFoto, Recorte } from "@services/fotoDePerfil";

export type AcaoDaFoto = OrigemDaFoto | "remover";

type Props = {
  nome: string;
  uri?: string | null;
  /** `enquadrar` abre o "Ajuste a foto"; a promessa devolvida mostra "Enviando…". */
  onEscolher: (acao: AcaoDaFoto, enquadrar: Enquadrar) => void | Promise<void>;
  tamanho?: number;
  /** "Trocar foto de perfil", "Pôr foto de perfil"… */
  rotulo: string;
  /** O título da folha: "Foto de perfil". */
  titulo?: string;
  /** Quem vê a foto (DEC-218): a linha de aviso embaixo do título da folha. */
  aviso?: string;
  testID?: string;
};

type Pendente = { foto: FotoEscolhida; responder: (r: { recorte?: Recorte } | null) => void };

// foto-de-perfil (CLI-2, André 15/11): a foto editável do Client, igual à do Partner: a foto tocável com o selo
// de câmera, "Editar foto" escrito embaixo e uma folha de baixo com Tirar foto · Escolher da galeria · Remover foto.
// O recorte é o "Ajuste a foto" (EnquadrarFoto); "Enviando…" até a foto subir.
export function FotoEditavel({ nome, uri, onEscolher, tamanho = 96, rotulo, titulo = "Foto", aviso, testID = "foto-editavel" }: Props) {
  const { cores, veu } = useTema();
  const insets = useSafeAreaInsets();
  const [aberta, setAberta] = useState(false);
  const [pendente, setPendente] = useState<Pendente | null>(null);
  const [enviando, setEnviando] = useState(false);
  const selo = Math.round(tamanho * 0.32);

  const enquadrar: Enquadrar = (foto) => new Promise((responder) => setPendente({ foto, responder }));
  const fecharAjuste = (r: { recorte?: Recorte } | null) => {
    pendente?.responder(r);
    setPendente(null);
    if (r) setEnviando(true);
  };

  const escolher = async (acao: AcaoDaFoto) => {
    setAberta(false);
    const enviado = onEscolher(acao, enquadrar);
    if (!enviado) return;
    if (acao === "remover") setEnviando(true);
    try {
      await enviado;
    } finally {
      setEnviando(false);
    }
  };

  const opcoes: { acao: AcaoDaFoto; texto: string; Icone: typeof Camera; destrutiva?: boolean }[] = [
    { acao: "camera", texto: "Tirar foto", Icone: Camera },
    { acao: "galeria", texto: "Escolher da galeria", Icone: ImageIcon },
    ...(uri ? [{ acao: "remover" as const, texto: "Remover foto", Icone: Trash2, destrutiva: true }] : []),
  ];

  return (
    <VStack alignItems="center">
      <TouchableOpacity
        onPress={() => setAberta(true)}
        disabled={enviando}
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        testID={testID}
      >
        <PlaceAvatar name={nome} size={tamanho} photoUrl={uri} />
        <Box
          testID={`${testID}-selo`}
          position="absolute"
          right={0}
          bottom={0}
          width={selo}
          height={selo}
          borderRadius={selo / 2}
          bg="$brandSurface"
          borderWidth="$2"
          borderColor="$brandBackground"
          alignItems="center"
          justifyContent="center"
        >
          <Camera size={Math.round(selo * 0.5)} color={cores.textPrimary} />
        </Box>
        {enviando && (
          <Box
            testID={`${testID}-enviando`}
            position="absolute"
            width={tamanho}
            height={tamanho}
            borderRadius={tamanho / 2}
            alignItems="center"
            justifyContent="center"
            style={{ backgroundColor: veu }}
          >
            <ActivityIndicator color={cores.textPrimary} />
          </Box>
        )}
      </TouchableOpacity>
      {enviando ? (
        <Text mt="$2" fontFamily="$heading" size="sm" color="$brandTextSecondary">
          Enviando…
        </Text>
      ) : (
        <TouchableOpacity onPress={() => setAberta(true)} hitSlop={8} testID={`${testID}-editar`} style={{ marginTop: 8 }}>
          <Text fontFamily="$heading" size="sm" color="$brandTextPrimary">
            {uri ? "Editar foto" : "Pôr foto"}
          </Text>
        </TouchableOpacity>
      )}

      <Modal visible={aberta} transparent animationType="slide" onRequestClose={() => setAberta(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: veu }}
            onPress={() => setAberta(false)}
            accessibilityLabel="Fechar opções da foto"
          />
          <Box bg="$brandBackground" borderTopLeftRadius="$3xl" borderTopRightRadius="$3xl" p="$4" style={{ paddingBottom: insets.bottom + 24 }}>
            <Text fontFamily="$heading" size="xs" color="$brandTextSecondary" mb="$1">
              {titulo}
            </Text>
            {aviso && (
              <Text size="xs" color="$brandTextSecondary" mb="$2" testID={`${testID}-aviso`}>
                {aviso}
              </Text>
            )}
            {opcoes.map(({ acao, texto, Icone, destrutiva }) => (
              <TouchableOpacity key={acao} testID={`${testID}-${acao}`} accessibilityRole="button" onPress={() => escolher(acao)}>
                <HStack alignItems="center" gap="$3" py="$3.5" px="$3">
                  <Icone size={20} color={destrutiva ? cores.danger : cores.textPrimary} />
                  <Text flex={1} size="md" color={destrutiva ? "$brandDanger" : "$brandTextPrimary"}>
                    {texto}
                  </Text>
                </HStack>
              </TouchableOpacity>
            ))}
            <TouchableOpacity accessibilityRole="button" onPress={() => setAberta(false)} testID={`${testID}-cancelar`}>
              <Box alignItems="center" py="$3.5" mt="$1">
                <Text fontFamily="$heading" size="md" color="$brandTextSecondary">
                  Cancelar
                </Text>
              </Box>
            </TouchableOpacity>
          </Box>
        </View>
      </Modal>

      <EnquadrarFoto
        foto={pendente?.foto ?? null}
        onUsar={(recorte) => fecharAjuste({ recorte })}
        onCancelar={() => fecharAjuste(null)}
        testID={testID}
      />
    </VStack>
  );
}
