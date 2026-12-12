import {
  escolherArquivo,
  escolherComprovante,
  MENSAGEM_ANEXO_BLOQUEADO,
  MENSAGEM_ANEXO_GRANDE,
  problemaDoAnexo,
} from '@services/comprovante';

const picker = (granted: boolean, r: unknown) => ({
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue(r),
});
const documentos = (r: unknown) => ({ getDocumentAsync: jest.fn().mockResolvedValue(r) });

describe('escolherComprovante (DEC-304)', () => {
  it('a foto escolhida sai reduzida, como JPEG', async () => {
    const reduzir = jest.fn().mockResolvedValue('file:///menor.jpg');
    const anexo = await escolherComprovante({ picker: picker(true, { canceled: false, assets: [{ uri: 'file:///a.png' }] }) as never, reduzir });
    expect(reduzir).toHaveBeenCalledWith('file:///a.png');
    expect(anexo).toEqual({ uri: 'file:///menor.jpg', nome: 'comprovante.jpg', tipo: 'image/jpeg' });
  });

  it('desistiu: null', async () => {
    expect(await escolherComprovante({ picker: picker(true, { canceled: true }) as never })).toBeNull();
  });

  it('sem permissão: a frase pede a galeria', async () => {
    await expect(escolherComprovante({ picker: picker(false, {}) as never })).rejects.toThrow('Permita o acesso à galeria');
  });
});

describe('escolherArquivo (DEC-304, emenda de 09/12)', () => {
  it('o PDF vai com o nome e o tipo dele', async () => {
    const d = documentos({ canceled: false, assets: [{ uri: 'file:///x.pdf', name: 'extrato.pdf', mimeType: 'application/pdf', size: 1000 }] });
    expect(await escolherArquivo({ documentos: d as never })).toEqual({ uri: 'file:///x.pdf', nome: 'extrato.pdf', tipo: 'application/pdf' });
    expect(d.getDocumentAsync).toHaveBeenCalledWith({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  });

  it('sem o tipo: vai como application/octet-stream', async () => {
    const d = documentos({ canceled: false, assets: [{ uri: 'file:///x', name: 'nota', size: 10 }] });
    expect((await escolherArquivo({ documentos: d as never }))?.tipo).toBe('application/octet-stream');
  });

  it('desistiu: null', async () => {
    expect(await escolherArquivo({ documentos: documentos({ canceled: true }) as never })).toBeNull();
  });

  it('grande demais ou executável: avisa antes de enviar', async () => {
    const grande = documentos({ canceled: false, assets: [{ uri: 'u', name: 'a.pdf', size: 11 * 1024 * 1024 }] });
    await expect(escolherArquivo({ documentos: grande as never })).rejects.toThrow(MENSAGEM_ANEXO_GRANDE);
    const apk = documentos({ canceled: false, assets: [{ uri: 'u', name: 'app.APK', size: 10 }] });
    await expect(escolherArquivo({ documentos: apk as never })).rejects.toThrow(MENSAGEM_ANEXO_BLOQUEADO);
  });
});

describe('problemaDoAnexo', () => {
  it('sem extensão e sem tamanho passa; 10 MB exatos passam', () => {
    expect(problemaDoAnexo('nota')).toBeNull();
    expect(problemaDoAnexo('a.docx', 10 * 1024 * 1024)).toBeNull();
    expect(problemaDoAnexo('script.sh', null)).toBe(MENSAGEM_ANEXO_BLOQUEADO);
  });
});
