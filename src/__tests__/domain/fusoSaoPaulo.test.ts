/**
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { casosDeFuso } from '../utils/casosDeFuso';
import { comFuso, quandoDoPedido } from '@domain/queue/horarioDoCorte';
import { dataISO } from '@domain/establishment/horarios';

// Fuso do aparelho (faltas-de-teste, CLI-23): os mesmos casos de agenda e "hoje", com o celular em
// America/Sao_Paulo. Fora daqui eles rodam so no fuso do PC.
import './horarioDoCorte.test';
import './agenda.test';
import './slots.test';
import './days.test';
import './meusAgendamentos.test';

describe('celular em America/Sao_Paulo', () => {
  it('o fuso vale mesmo neste arquivo', () => {
    expect(new Date('2026-12-24T12:00:00Z').getTimezoneOffset()).toBe(180);
  });

  it('perto da meia-noite, "hoje" e a data são os do celular, não os de UTC', () => {
    // 24/12 às 23:30 no celular: em UTC já é dia 25.
    const agora = new Date(2026, 11, 24, 23, 30);
    expect(agora.getUTCDate()).toBe(25);
    expect(dataISO(agora)).toBe('2026-12-24');
    expect(quandoDoPedido(new Date(2026, 11, 25, 0, 30), agora.getTime())).toBe('amanhã às 00:30');
  });

  it('o horário escolhido vai ao servidor com o fuso do celular', () => {
    expect(comFuso(new Date('2026-12-27T13:00:00Z'))).toBe('2026-12-27T10:00:00-03:00');
  });
});

// Bateria do fuso-da-loja (DEC-519).
casosDeFuso('America/Sao_Paulo');
