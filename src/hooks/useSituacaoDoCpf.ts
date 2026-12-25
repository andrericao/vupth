import { useEffect } from 'react';
import { AppState } from 'react-native';

import { abrirCpf } from '@routes/navigationRef';
import { useAuthStore } from '@stores/authStore';
import { useCpfStore } from '@stores/cpfStore';

/** Le a situacao do CPF ao entrar na conta e ao voltar ao app; ao sair ou trocar de conta, esquece a anterior. */
export function useSituacaoDoCpf(): void {
  const conta = useAuthStore((s) => (s.isAuthenticated ? s.user?.email ?? null : null));
  useEffect(() => {
    useCpfStore.getState().definir(null);
    if (!conta) return;
    const ler = () => {
      const token = useAuthStore.getState().accessToken;
      if (token) void useCpfStore.getState().carregar(token);
    };
    ler();
    const ouvinte = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') ler();
    });
    return () => ouvinte.remove();
  }, [conta]);

  const abrindo = useCpfStore((s) => s.abrindo);
  useEffect(() => {
    if (!abrindo) return;
    useCpfStore.getState().abriu();
    abrirCpf();
  }, [abrindo]);
}
