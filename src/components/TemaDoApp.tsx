import { useEffect, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { Theme } from '@gluestack-style/react';
import { vars } from 'nativewind';

import { varsDaFonte } from '@domain/fonte';
import { varsDoTema } from '@domain/tema';
import { useFonteStore } from '@stores/fonteStore';

import { useAplicarTema } from '@hooks/useAplicarTema';
import { useTema } from '@hooks/useTema';
import { useTemaStore } from '@stores/temaStore';

/**
 * Poe o app no tema de cores escolhido. O Gluestack v1 resolve cada token por
 * TEMA: dentro de `<Theme name="escuro">` um `bg="$brandSurface"` vale a surface
 * do escuro (config.themes.escuro), e fora dele a do claro. Trocar de tema e
 * trocar o `name`: nada remonta, e a tela em que a pessoa estava continua.
 *
 * O wrapper existe nos DOIS temas (o nome `claro` nao tem entrada em
 * `config.themes`, entao nao muda nada): se ele so aparecesse no escuro, ligar o
 * escuro trocaria a arvore e remontaria o app inteiro.
 *
 * Tambem le a escolha guardada no aparelho (uma vez) e leva o tema ao sistema.
 * O padrao e automatico (DEC-241): ate a leitura terminar, e depois dela sem
 * nada guardado, o app segue o tema do aparelho. O primeiro quadro leva o tempo de uma leitura local; a
 * abertura do app espera o backend, entao a escolha ja chegou quando a primeira
 * tela aparece.
 */
export function TemaDoApp({ children }: { children: ReactNode }) {
  const { escuro, tema } = useTema();
  const passoDaFonte = useFonteStore((s) => s.passo);
  // nativewind-no-app-de-teste (DEC-454): as variaveis CSS do tema e da letra, para as telas que usam `className`
  // (bg-vupth-surface, text-md). Memo: o vars() devolve um objeto novo a cada chamada.
  const estilo = useMemo(
    () => [{ flex: 1 }, vars({ ...varsDoTema(tema), ...varsDaFonte(passoDaFonte) })],
    [tema, passoDaFonte],
  );
  const restaurar = useTemaStore((s) => s.restaurar);
  useEffect(() => {
    restaurar();
  }, [restaurar]);
  useAplicarTema();
  return (
    <Theme name={escuro ? 'escuro' : 'claro'} style={{ flex: 1 }}>
      <View style={estilo}>{children}</View>
    </Theme>
  );
}

/** A barra de status do tema: icones escuros no claro, claros no escuro. */
export function useBarraDeStatus(): { style: 'light' | 'dark'; fundo: string } {
  const { escuro, cores } = useTema();
  return { style: escuro ? 'light' : 'dark', fundo: cores.background };
}
