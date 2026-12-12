import { Modal } from "react-native";
import { Text } from "@gluestack-ui/themed";

import { Button } from "@components/Button";
import { CaixaDeModal } from "@components/CaixaDeModal";
import { AVISO_DA_WEB_TEXTO, AVISO_DA_WEB_TITULO } from "@domain/platform/avisoDaWeb";
import { fs } from "@stores/fonteStore";

type Props = {
  visible: boolean;
  onClose: () => void;
};

/** aviso-da-web (CLI-19): no navegador, ao entrar na fila, o convite a baixar o app. Só "OK", não bloqueia. */
export function AvisoDaWebModal({ visible, onClose }: Props) {
  const rodape = <Button title="OK, entendi" testID="aviso-da-web-ok" onPress={onClose} />;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <CaixaDeModal raio="hero" rodape={rodape} testID="aviso-da-web">
        <Text
          fontFamily="$display"
          fontSize={fs(19)}
          lineHeight={fs(23)}
          letterSpacing={-0.4}
          color="$brandTextPrimary"
          mb="$3"
        >
          {AVISO_DA_WEB_TITULO}
        </Text>
        <Text size="sm" lineHeight={fs(22)} color="$brandTextSecondary">
          {AVISO_DA_WEB_TEXTO}
        </Text>
      </CaixaDeModal>
    </Modal>
  );
}
