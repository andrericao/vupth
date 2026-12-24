import { TouchableOpacity } from "react-native";
import { Info } from "lucide-react-native";

import { Fuso, horaDiferente, textoDosFusos } from "@domain/establishment/fusoDaLoja";
import { useTema } from "@hooks/useTema";
import { alertaTipado } from "@utils/alertaTipado";

/** i-do-fuso (DEC-524): o "i" ao lado do horário diz o fuso da loja e o do celular. Com a mesma hora, não aparece. */
export function InfoDoFuso({ ms, fuso, cor }: { ms: number; fuso: Fuso; cor?: string }) {
  const { cores } = useTema();
  if (!horaDiferente(ms, fuso)) return null;
  return (
    <TouchableOpacity
      onPress={() => alertaTipado("Fuso horário", textoDosFusos(ms, fuso), [{ text: "Ok" }], { tipo: "informacao" })}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Ver o fuso horário"
      testID="info-do-fuso"
    >
      <Info size={16} color={cor ?? cores.textSecondary} />
    </TouchableOpacity>
  );
}
