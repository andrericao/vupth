import { QueryClient } from "@tanstack/react-query";

import { VALIDADE_MS } from "./queryPersist";

// O cache sobrevive entre aberturas: a ultima lista de lojas pinta na hora e
// revalida atras, em vez de skeleton ate a API responder. Ver
// `services/queryPersist.ts` — inclusive o que NAO e persistido e por que.
//
// `gcTime` precisa ser >= a validade do cache salvo. Com o default (5 min), a
// query restaurada seria descartada da memoria antes de alguem usa-la, e a
// persistencia nao serviria para nada. So controla quanto tempo um cache SEM
// ninguem olhando fica guardado; nao muda quando os dados sao refeitos.
//
// Fora do App.tsx (limpar-dados-ao-sair, 18/12): o logout precisa limpa-lo. Como as consultas nao levam o usuario na
// chave e `enabled: false` nao esconde o que ja chegou, o visitante via o historico da conta que saiu.
export const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: VALIDADE_MS } },
});
