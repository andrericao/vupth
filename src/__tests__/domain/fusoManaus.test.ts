/**
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Manaus"}
 */
import { comFuso, quandoDoPedido } from '@domain/queue/horarioDoCorte';
import { horaNaLoja, textoDaHora, textoDosFusos } from '@domain/establishment/fusoDaLoja';
import { dataISO } from '@domain/establishment/horarios';
import { casosDeFuso } from '../utils/casosDeFuso';

// Fuso do aparelho (faltas-de-teste, CLI-23): os mesmos casos de agenda e "hoje", com o celular em
// America/Manaus. Fora daqui eles rodam so no fuso do PC.
import './horarioDoCorte.test';
import './agenda.test';
import './slots.test';
import './days.test';
import './meusAgendamentos.test';

describe('celular em America/Manaus', () => {
  it('o fuso vale mesmo neste arquivo', () => {
    expect(new Date('2026-12-24T12:00:00Z').getTimezoneOffset()).toBe(240);
  });

  it('perto da meia-noite, "hoje" e a data são os do celular, não os de UTC', () => {
    // 24/12 às 23:30 no celular: em UTC já é dia 25.
    const agora = new Date(2026, 11, 24, 23, 30);
    expect(agora.getUTCDate()).toBe(25);
    expect(dataISO(agora)).toBe('2026-12-24');
    expect(quandoDoPedido(new Date(2026, 11, 25, 0, 30), agora.getTime())).toBe('amanhã às 00:30');
  });

  it('o horário escolhido vai ao servidor com o fuso do celular', () => {
    expect(comFuso(new Date('2026-12-27T13:00:00Z'))).toBe('2026-12-27T09:00:00-04:00');
  });
});

// Bateria do fuso-da-loja (DEC-519).
casosDeFuso('America/Manaus');

// Os exemplos da decisão, escritos por extenso.
describe('exemplos da DEC-519, com o celular em Manaus', () => {
  const dez = Date.parse('2026-12-25T13:00:00Z'); // 10:00 em São Paulo

  it('loja em São Paulo: as duas horas; em Manaus ou Cuiabá: uma só', () => {
    expect(textoDaHora(dez, 'America/Sao_Paulo')).toBe('10:00 (horário da loja) · 09:00 no seu celular');
    expect(textoDaHora(dez, 'America/Manaus')).toBe('09:00');
    expect(textoDaHora(dez, 'America/Cuiaba')).toBe('09:00');
  });

  it('sem o campo, ou com um nome desconhecido, vale São Paulo', () => {
    for (const f of [undefined, null, '', 'Marte/Base']) expect(horaNaLoja(dez, f)).toBe('10:00');
  });

  it('o "i" diz os dois fusos (DEC-524); sem o nome do celular, só o UTC', () => {
    expect(textoDosFusos(dez, 'America/Noronha')).toBe('Fuso da loja: Fernando de Noronha (UTC−2).\nFuso do seu celular: Manaus (UTC−4).');
    expect(textoDosFusos(dez, null)).toMatch(/^Fuso da loja: São Paulo \(UTC−3\)\./);
    const intl = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('sem Intl');
    });
    expect(textoDosFusos(dez, 'America/Rio_Branco')).toBe('Fuso da loja: Rio Branco (UTC−5).\nFuso do seu celular: UTC−4.');
    intl.mockRestore();
  });

  it('00:30 na loja ainda é a véspera no celular, e o texto diz o dia', () => {
    expect(textoDaHora(Date.parse('2026-12-25T03:30:00Z'), null)).toBe('00:30 (horário da loja) · 23:30 de 24/12 no seu celular');
  });
});
