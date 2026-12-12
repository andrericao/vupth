import { readFileSync } from 'fs';
import { join } from 'path';

import { coresDoTema } from '@domain/tema';
import { contraste } from '@domain/contrast';

// Revisão do escuro de 01/12. Montar a Home exigiria mockar meia aplicação (ela é mockada em todos os testes de
// tela); a varredura trava as duas ligações que quebravam no escuro, e os números abaixo dizem por quê.

const HOME = readFileSync(join(__dirname, '../../screens/Home.tsx'), 'utf8');
const escuro = coresDoTema('escuro');

describe('a Home no escuro', () => {
  // O chevron do card verde "Você foi chamado" usava `cores.textPrimary` (claro no escuro) sobre o green: 1,34:1.
  it('o chevron do card verde é onGreen, não a cor de texto da página', () => {
    expect(contraste(escuro.textPrimary, escuro.green)).toBeLessThan(3);
    expect(contraste(escuro.onGreen, escuro.green)).toBeGreaterThanOrEqual(3);
    expect(HOME).toMatch(/<ChevronRight size=\{24\} color=\{cores\.onGreen\} \/>/);
    expect(HOME).not.toMatch(/<ChevronRight[^>]*cores\.textPrimary/);
  });

  // No escuro o fundo do filtro marcado é o green (par selecionado); o ícone `cores.green` ficaria verde sobre verde.
  it('o filtro marcado usa o par selecionado/onSelecionado, e o ícone acompanha o fundo', () => {
    expect(contraste(escuro.green, escuro.green)).toBeLessThan(3);
    expect(contraste(escuro.onSelecionado, escuro.selecionado)).toBeGreaterThanOrEqual(4.5);
    expect(HOME).toMatch(/bg=\{selectedFilter === "ALL" \? "transparent" : "\$selecionado"\}/);
    expect(HOME).toMatch(/color=\{selectedFilter === "ALL" \? cores\.textPrimary : cores\.onSelecionado\}/);
  });
});
