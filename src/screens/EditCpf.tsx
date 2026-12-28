import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { ScreenHeader } from "@components/ScreenHeader";
import { Input2 } from "@components/Input2";
import { Button } from "@components/Button";
import { useAuthStore } from "@stores/authStore";
import { useCpfStore } from "@stores/cpfStore";
import { cpfService } from "@services/cpfService";
import { useLimparAoSair } from "@hooks/useLimparAoSair";
import { cpfValido, digitosDoCpf, formatarCpf } from "@domain/perfil/cpf";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";
import { TEXTO_DA_TELA_DO_CPF } from "@utils/avisoDoCpf";

const INVALIDO = "CPF inválido. Confira os números.";

// cpf-do-cliente (DEC-520, 522 e 523). Com o Asaas ligado o CPF é exigido; desligado, é opcional. Serve para informar
// e para trocar: o número guardado nunca volta do servidor, então o campo começa vazio.
// No NativeWind (nativewind-no-app-de-teste, DEC-454).
export function EditCpf() {
  const navigation = useNavigation();
  const accessToken = useAuthStore((s) => s.accessToken);
  const exigido = useCpfStore((s) => s.situacao?.required === true);
  const [cpf, setCpf] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  useLimparAoSair(() => {
    setCpf("");
    setErro(null);
  });

  async function salvar() {
    if (!accessToken || salvando) return;
    if (!cpfValido(cpf)) {
      setErro(INVALIDO);
      return;
    }
    setSalvando(true);
    try {
      const { data } = await cpfService.guardar(digitosDoCpf(cpf), accessToken);
      useCpfStore.getState().definir({ required: data?.required ?? exigido, informed: true });
      navigation.goBack();
    } catch (e: any) {
      setErro(e?.response?.data?.code === "CPF_INVALID" ? INVALIDO : mensagemDoErro(e, "Não foi possível salvar agora. Tente de novo."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-vupth-background" contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      <View className="flex-1 bg-vupth-background px-4 pb-[30px]" testID="tela-cpf">
        <ScreenHeader title={exigido ? "CPF" : "CPF (opcional)"} />
        <Text className="mt-4 font-body text-sm text-vupth-textSecondary">
          {exigido
            ? TEXTO_DA_TELA_DO_CPF
            : "Vai ser usado para gerar a cobrança por Pix quando o pagamento pelo app estiver ligado."}
        </Text>
        <View className="mt-5 gap-1">
          <Text className="font-body text-sm text-vupth-textSecondary">CPF</Text>
          <Input2
            placeholder="000.000.000-00"
            value={cpf}
            onChangeText={(t) => {
              setErro(null);
              setCpf(formatarCpf(t));
            }}
            keyboardType="number-pad"
            maxLength={14}
            autoComplete="off"
            accessibilityLabel="CPF"
            testID="campo-cpf"
          />
          {erro && (
            <Text className="font-body text-sm text-vupth-danger" testID="erro-cpf">
              {erro}
            </Text>
          )}
          <Text className="font-body text-xs text-vupth-textSecondary">
            Fica guardado com criptografia. O profissional não vê.
          </Text>
        </View>
        <View className="mt-8">
          <Button title="Salvar" onPress={salvar} isLoading={salvando} isDisabled={salvando} testID="salvar-cpf" />
        </View>
      </View>
    </ScrollView>
  );
}
