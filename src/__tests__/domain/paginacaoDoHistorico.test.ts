import {
  HISTORICO_POR_PAGINA,
  comoPaginaDoHistorico,
  juntarHistorico,
  proximaPaginaDoHistorico,
} from '@domain/attendance/paginacaoDoHistorico';

// teto-de-busca-12-meses (CLI-18): o historico vem em paginas de 25 (Andre, 13/11).

const pagina = (page: number, ids: string[], hasNext: boolean) => ({
  items: ids.map((id) => ({ id })),
  page,
  size: 25,
  totalItems: 30,
  totalPages: 2,
  hasNext,
});

describe('paginacaoDoHistorico', () => {
  it('a página é de 25, o padrão do servidor', () => {
    expect(HISTORICO_POR_PAGINA).toBe(25);
  });

  it('o envelope passa como veio; sem items vira lista vazia', () => {
    expect(comoPaginaDoHistorico(pagina(0, ['a'], true), 0)).toEqual(pagina(0, ['a'], true));
    expect(comoPaginaDoHistorico({ ...pagina(0, [], false), items: undefined as never }, 0).items).toEqual([]);
  });

  it('o servidor sem o contrato devolve o array: uma página só, sem próxima', () => {
    expect(comoPaginaDoHistorico([{ id: 'a' }, { id: 'b' }], 0)).toEqual({
      items: [{ id: 'a' }, { id: 'b' }],
      page: 0,
      size: 2,
      totalItems: 2,
      totalPages: 1,
      hasNext: false,
    });
  });

  it('a próxima página só existe com hasNext', () => {
    expect(proximaPaginaDoHistorico(pagina(0, ['a'], true))).toBe(1);
    expect(proximaPaginaDoHistorico(pagina(1, ['b'], false))).toBeUndefined();
  });

  it('junta as páginas sem repetir o atendimento que escorregou de uma para a outra', () => {
    expect(juntarHistorico([pagina(0, ['a', 'b'], true), pagina(1, ['b', 'c'], false)]).map((a) => a.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });
});
