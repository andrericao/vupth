import { useCallback } from 'react';
import { StatusBar, setStatusBarStyle } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';

import { useBarraDeStatus } from '@components/TemaDoApp';

/**
 * Barra de status com icones CLAROS (hora, bateria, notificacoes) sobre um topo
 * escuro (o forest no claro, o grafite no escuro), status-bar-visivel.
 *
 * No SDK 54 o Android desenha o app por baixo da barra (edge-to-edge): a cor de
 * fundo do <StatusBar> do App nao vale, quem fica atras dos icones e o topo de
 * cada tela. O padrao do tema poe icones escuros no claro, e sobre o forest
 * (cabecalho do Perfil, abertura, Ajuste a foto) eles sumiam.
 *
 * Fora da navegacao (abertura, modal da foto): enquanto montado, vale o claro;
 * ao desmontar, o <StatusBar> do App volta a mandar.
 */
export function BarraDeStatusClara() {
  return <StatusBar style="light" />;
}

/**
 * Para uma tela de aba ou de pilha com topo escuro: as abas ficam montadas, entao
 * o que conta e o FOCO. Ao ganhar o foco, icones claros; ao perder, volta o
 * padrao do tema. `ligada` falso nao mexe (ex.: Perfil de visitante, topo claro).
 */
export function useBarraDeStatusClaraNaTela(ligada = true) {
  const { style } = useBarraDeStatus();
  useFocusEffect(
    useCallback(() => {
      if (!ligada) return undefined;
      setStatusBarStyle('light', true);
      return () => setStatusBarStyle(style, true);
    }, [ligada, style]),
  );
}
