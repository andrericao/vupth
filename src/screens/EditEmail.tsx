import { useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";

import { ScreenHeader } from "@components/ScreenHeader";
import { Input2 } from "@components/Input2";
import { Button } from "@components/Button";
import { useAuthStore } from "@stores/authStore";
import { profileService } from "@services/profileService";
import { useLimparAoSair } from "@hooks/useLimparAoSair";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";

/** nativewind-no-app-de-teste (DEC-454): a segunda tela no NativeWind (depois de Recentes). */
export function EditEmail() {
  const navigation = useNavigation();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const updateTokensAndUser = useAuthStore((s) => s.updateTokensAndUser);

  const [email, setEmail] = useState(user?.email ?? "");
  const [isSaving, setIsSaving] = useState(false);
  // Restaura o e-mail ATUAL, nao vazio: esta tela nasce preenchida, e esvaziar
  // deixaria o campo em branco como se o usuario nao tivesse e-mail.
  useLimparAoSair(() => setEmail(user?.email ?? ""));

  async function handleSave() {
    if (!accessToken || !email.trim()) return;

    if (email === user?.email) {
      navigation.goBack();
      return;
    }

    setIsSaving(true);
    try {
      const { data } = await profileService.updateEmail(email.trim(), accessToken);

      await updateTokensAndUser(data.tokens, { email: data.user.email });

      Alert.alert("Sucesso", "E-mail atualizado!");
      navigation.goBack();
    } catch (error: any) {
      const msg = mensagemDoErro(error, "Erro ao atualizar e-mail");
      Alert.alert("Erro", msg);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-vupth-background"
      contentContainerStyle={{ flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
    >
      <View className="flex-1 bg-vupth-background px-4 pb-[30px]" testID="tela-alterar-email">
        <ScreenHeader title="ALTERAR E-MAIL" />

        <View className="flex-1 pt-6">
          <View className="gap-4">
            <View className="gap-1">
              <Text className="font-body text-sm text-vupth-textSecondary">E-mail atual</Text>
              <Text className="font-heading text-md text-vupth-textSecondary" testID="email-atual">{user?.email}</Text>
            </View>

            <View className="gap-1">
              <Text className="font-body text-sm text-vupth-textSecondary">Novo e-mail</Text>
              <Input2
                placeholder="novo@email.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>

          <View className="mt-8">
            <Button
              title={isSaving ? "Salvando..." : "Salvar"}
              onPress={handleSave}
              isDisabled={isSaving}
            />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
