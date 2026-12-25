import { useCallback, useState } from "react";
import { Alert, TouchableOpacity } from "react-native";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { VStack, ScrollView, Text } from "@gluestack-ui/themed";
import { User, Mail, Lock, MapPin, IdCard } from "lucide-react-native";

import { AppNavigatorRoutesProps } from "@routes/auth.routes";
import { ScreenHeader } from "@components/ScreenHeader";
import { MenuItem, Grupo } from "@components/MenuDoPerfil";
import { DeleteAccountModal } from "@components/DeleteAccountModal";
import { FotoEditavel } from "@components/FotoEditavel";
import type { AcaoDaFoto } from "@components/FotoEditavel";
import { useAuthStore } from "@stores/authStore";
import { faltaCpf, useCpfStore } from "@stores/cpfStore";
import { profileService } from "@services/profileService";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";
import { addressService, AddressResponse } from "@services/addressService";
import { enviarFoto, escolherFoto, removerFoto, trocarFotoDePerfil } from "@services/fotoDePerfil";
import type { Enquadrar } from "@services/fotoDePerfil";
import { useTema } from "@hooks/useTema";

// dados-cadastrais-no-submenu (Andre, 17/10): no Perfil, a seção Conta tinha
// os quatro dados todos expandidos. Agora uma linha "Dados cadastrais" abre
// esta tela, e cada linha daqui abre o que abria antes. Só reorganização.
export function DadosCadastrais() {
  const { cores } = useTema();
  const navigation = useNavigation<AppNavigatorRoutesProps>();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const logout = useAuthStore((s) => s.logout);
  const updateUser = useAuthStore((s) => s.updateUser);

  const cpf = useCpfStore((s) => s.situacao);
  const semCpf = useCpfStore(faltaCpf);
  const [mainAddress, setMainAddress] = useState<AddressResponse | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!accessToken) return;
      addressService
        .getMain(accessToken)
        .then(({ data }) => setMainAddress(data))
        .catch(() => setMainAddress(null));
    }, [accessToken]),
  );

  // desativar-conta e excluir-conta (Andre, 23/10): sairam de Configuracoes e moram
  // aqui, em vermelho. Mesma caixa de senha; o Backend recusa com 409 quando ha compromisso.
  const [encerrando, setEncerrando] = useState<"excluir" | "desativar" | null>(null);
  const [processando, setProcessando] = useState(false);
  const [erroDaConta, setErroDaConta] = useState<string | null>(null);

  function abrirEncerrar(modo: "excluir" | "desativar") {
    setErroDaConta(null);
    setEncerrando(modo);
  }

  async function encerrarConta(senha: string) {
    if (!accessToken || !encerrando) return;
    const excluir = encerrando === "excluir";
    setProcessando(true);
    setErroDaConta(null);
    try {
      if (excluir) await profileService.deleteAccount(accessToken, senha);
      else await profileService.deactivateAccount(accessToken, senha);
      setEncerrando(null);
      await logout();
      // Sessao acabou: vai sempre ao Entrar, que oferece o Criar conta (DEC-183,
      // destino-ao-excluir-conta; igual ao Partner). Vale no app e na web, que
      // usam esta mesma tela. Esta tela vive na aba Config. (pai = tabs).
      navigation.getParent()?.navigate("homeTab", { screen: "login", params: {}, pop: true });
    } catch (error: any) {
      const code = error.response?.data?.code;
      if (code === "CURRENT_PASSWORD_INVALID") {
        // 401 de NEGOCIO: erro de campo, nao sessao expirada (o interceptor isenta este codigo).
        setErroDaConta("Senha incorreta. Confira e tente de novo.");
      } else if (code === "ACCOUNT_DELETE_NOT_ALLOWED" || code === "ACCOUNT_DEACTIVATE_NOT_ALLOWED") {
        // Bloqueio TEMPORARIO: a mensagem do Backend diz o que fazer para destravar; exibir como veio.
        setErroDaConta(mensagemDoErro(error, "Você tem um atendimento em andamento. Conclua antes."));
      } else {
        setErroDaConta(mensagemDoErro(error, excluir ? "Erro ao deletar conta" : "Erro ao desativar conta"));
      }
    } finally {
      setProcessando(false);
    }
  }

  // foto-de-perfil (CLI-2, André 15/11): como no Partner, escolhe da camera ou da galeria, ajusta, envia para
  // /profile/me/photo e guarda a URL nova no usuario; remover apaga. Erro vira UMA frase num aviso.
  function mudarFoto(acao: AcaoDaFoto, enquadrar: Enquadrar) {
    return trocarFotoDePerfil(!!user?.profile_image_url, {
      perguntar: async () => acao,
      escolher: (origem) => escolherFoto({ origem, enquadrar }),
      enviar: (uri) => enviarFoto(uri),
      remover: () => removerFoto(),
      aoMudar: (url) => {
        void updateUser({ profile_image_url: url });
      },
      avisar: async (mensagem) => {
        Alert.alert("Foto de perfil", mensagem);
      },
    });
  }

  // Como VALOR da linha "Dados pessoais", nome vazio e "Não informado": o
  // campo existe e esta em branco, e dizer isso e o certo.
  const nomeCadastrado = [user?.first_name, user?.last_name].filter(Boolean).join(" ");
  const displayName = nomeCadastrado || "Não informado";
  const displayAddress = mainAddress
    ? `${mainAddress.street}, ${mainAddress.number} — ${mainAddress.neighborhood}`
    : "Não informado";

  return (
    <ScrollView flex={1} bg="$brandBackground" contentContainerStyle={{ flexGrow: 1 }}>
      <VStack flex={1} px={16} pb={30}>
        <ScreenHeader title="Dados cadastrais" subtitle="Seus dados, e-mail, senha e endereços." />
        <VStack mt="$6" alignItems="center">
          <FotoEditavel
            nome={nomeCadastrado || user?.email || "?"}
            uri={user?.profile_image_url}
            rotulo={user?.profile_image_url ? "Trocar foto de perfil" : "Pôr foto de perfil"}
            titulo="Foto de perfil"
            aviso="O profissional que atende você vê esta foto."
            onEscolher={mudarFoto}
            testID="foto-de-perfil"
          />
        </VStack>
        <VStack mt="$6">
          <Grupo label="Conta">
            <MenuItem
              icon={<User size={20} color={cores.textPrimary} />}
              label="Dados pessoais"
              value={displayName}
              onPress={() => navigation.navigate("editProfile")}
            />
            {/* cpf-do-cliente (DEC-522): o numero nunca volta do servidor. Sem a situacao, a linha nao aparece. */}
            {cpf && (
              <MenuItem
                icon={<IdCard size={20} color={cores.textPrimary} />}
                label="CPF"
                value={cpf.informed ? "Informado" : cpf.required ? "Não informado" : "Opcional"}
                onPress={() => navigation.navigate("editCpf")}
                testID="dados-cpf"
                comAviso={semCpf}
              />
            )}
            <MenuItem
              icon={<Mail size={20} color={cores.textPrimary} />}
              label="E-mail"
              value={user?.email ?? "—"}
              onPress={() => navigation.navigate("editEmail")}
            />
            <MenuItem
              icon={<Lock size={20} color={cores.textPrimary} />}
              label="Senha"
              value="••••••"
              onPress={() => navigation.navigate("editPassword")}
            />
            <MenuItem
              icon={<MapPin size={20} color={cores.textPrimary} />}
              label="Endereços"
              value={displayAddress}
              onPress={() => navigation.navigate("editAddress")}
              last
            />
          </Grupo>
        </VStack>
        {/* acoes-da-conta-no-rodape-padrao (CLI-2, André 19/11): Desativar e Excluir conta no FIM da tela, como o
            "Sair da conta" do Perfil: texto vermelho, solto, centralizado, sem caixa nem ícone. */}
        <VStack flex={1} justifyContent="flex-end" mt="$10" alignItems="center" gap="$3">
          <TouchableOpacity onPress={() => abrirEncerrar("desativar")} testID="deactivate-account" accessibilityRole="button" style={{ paddingVertical: 4 }}>
            <Text size="sm" fontWeight="$semibold" color="$brandDanger" textAlign="center">
              Desativar conta
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => abrirEncerrar("excluir")} testID="delete-account" accessibilityRole="button" style={{ paddingVertical: 4 }}>
            <Text size="sm" fontWeight="$semibold" color="$brandDanger" textAlign="center">
              Excluir conta
            </Text>
          </TouchableOpacity>
        </VStack>
      </VStack>

      <DeleteAccountModal
        visible={encerrando !== null}
        modo={encerrando ?? "excluir"}
        isDeleting={processando}
        error={erroDaConta}
        onConfirm={encerrarConta}
        onClose={() => setEncerrando(null)}
      />
    </ScrollView>
  );
}
