import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { lojaDoLink } from "@domain/divulgacao";
import { abrirLoja } from "@routes/navigationRef";
import { raizDoSite } from "@routes/linking";
import { API_ENV } from "@services/api";
import { useFirstRunStore } from "@stores/firstRunStore";
import { lerTextoCopiado } from "@utils/copiar";

/**
 * link-ao-baixar: no app recem-instalado, quando a abertura termina, abre a loja
 * do link que a faixa da web deixou copiado. So nessa primeira vez: quem ja usa o
 * app nunca tem a area de transferencia lida.
 */
export function useLinkCopiado() {
  const restored = useFirstRunStore((s) => s.restored);
  const onboardingSeen = useFirstRunStore((s) => s.onboardingSeen);
  const instalacaoNova = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web" || !restored) return;
    if (!onboardingSeen) {
      instalacaoNova.current = true;
      return;
    }
    if (!instalacaoNova.current) return;
    instalacaoNova.current = false;
    lerTextoCopiado().then((texto) => {
      const loja = lojaDoLink(texto, raizDoSite(API_ENV));
      if (loja) abrirLoja(loja.establishmentId, loja.profissionalId);
    });
  }, [restored, onboardingSeen]);
}
