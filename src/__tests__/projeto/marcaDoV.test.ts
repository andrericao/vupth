import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

// icone-de-notificacao (CLI, 18/10): o V estilizado do Partner (f4b806a) no
// icone da notificacao e no favicon. O plugin e NATIVO: so vale com build novo.

const raiz = join(__dirname, '../../..');
const app = JSON.parse(readFileSync(join(raiz, 'app.json'), 'utf-8')).expo;

describe('o V estilizado nas notificações e no favicon', () => {
  it('o plugin do expo-notifications aponta o ícone e a cor, e o arquivo existe', () => {
    const plugin = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-notifications');
    expect(plugin?.[1]).toEqual({ icon: './assets/marca/v-notificacao-96.png', color: '#163300' });
    expect(existsSync(join(raiz, 'assets/marca/v-notificacao-96.png'))).toBe(true);
  });

  it('o favicon da web é o do V e os arquivos públicos estão em public/', () => {
    expect(app.web.favicon).toBe('./assets/marca/favicon-512.png');
    expect(existsSync(join(raiz, 'assets/marca/favicon-512.png'))).toBe(true);
    for (const f of ['favicon.svg', 'favicon-16.png', 'favicon-32.png', 'apple-touch-icon-180.png']) {
      expect(existsSync(join(raiz, 'public', f))).toBe(true);
    }
  });

  // v-com-riscos-a-esquerda (DEC-546): todo SVG do V na web usa o espelho da marca. Icone, splash e notificacao (nativos)
  // e a abertura, que continua o splash, mudam juntos no proximo build.
  it('todo SVG do V tem os riscos à esquerda, e os três favicons são o mesmo arquivo', () => {
    const ler = (f: string) => readFileSync(join(raiz, f), 'utf-8');
    const favicons = ['assets/marca/favicon.svg', 'public/favicon.svg', 'site/public/favicon.svg'];
    const daLanding = ['assets/marca/v.svg', 'public/apresentacao/assets/marca/v.svg', 'public/apresentacao/assets/marca/favicon.svg'];
    for (const f of [...favicons, ...daLanding]) expect(ler(f)).toContain('matrix(-1 0 -0.176327 1 350.687413 0)');
    expect(new Set(favicons.map(ler)).size).toBe(1);
    for (const f of ['favicon-16.png', 'favicon-32.png', 'apple-touch-icon-180.png']) {
      const daMarca = readFileSync(join(raiz, 'assets/marca', f));
      for (const pasta of ['public', 'site/public']) expect(readFileSync(join(raiz, pasta, f)).equals(daMarca)).toBe(true);
    }
  });
});
