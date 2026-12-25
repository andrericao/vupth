import { TouchableOpacity } from "react-native";
import { X } from "lucide-react-native";

import { useTema } from "@hooks/useTema";

type Props = { texto: string; aoLimpar: () => void };

/** limpar-a-busca (DEC-369): o X que limpa o texto da busca. Sem texto, nao aparece. */
export function LimparBusca({ texto, aoLimpar }: Props) {
  const { cores } = useTema();
  if (!texto) return null;
  return (
    <TouchableOpacity
      onPress={aoLimpar}
      hitSlop={{ top: 14, bottom: 14, left: 10, right: 5 }}
      accessibilityRole="button"
      accessibilityLabel="Limpar a busca"
      testID="limpar-busca"
    >
      <X size={18} color={cores.textSecondary} />
    </TouchableOpacity>
  );
}
