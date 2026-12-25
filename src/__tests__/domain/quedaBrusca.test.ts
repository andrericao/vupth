/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { quedaBruscaDoPush, tituloDaQueda, cronometroDaJanela, msDoTexto, fimDaJanelaSemMulta } from '@domain/queda/quedaBrusca';

describe('queda brusca (DEC-128)', () => {
  it('o push SUDDEN_DROP vira o horário novo e o fim da janela', () => {
    const q = quedaBruscaDoPush({
      type: 'SUDDEN_DROP',
      attendanceId: 'a1',
      newTime: '2026-10-29T14:40:00-03:00',
      previousTime: '2026-10-29T15:50:00-03:00',
      windowUntil: '2026-10-29T15:00:00-03:00',
    });
    expect(q?.attendanceId).toBe('a1');
    expect(q?.horario).toBe(Date.parse('2026-10-29T14:40:00-03:00'));
    expect(q?.janelaAte).toBe(Date.parse('2026-10-29T15:00:00-03:00'));
  });

  it('sem janela (espera nova de 1 h ou mais): windowUntil "null" vira null', () => {
    const q = quedaBruscaDoPush({ type: 'SUDDEN_DROP', attendanceId: 'a1', newTime: '2026-10-29T14:40:00-03:00', windowUntil: 'null' });
    expect(q?.janelaAte).toBeNull();
  });

  it('outro tipo, sem atendimento ou sem dados não é queda', () => {
    expect(quedaBruscaDoPush({ type: 'QUEUE_NEXT_IN_LINE', attendanceId: 'a1' })).toBeNull();
    expect(quedaBruscaDoPush({ type: 'SUDDEN_DROP' })).toBeNull();
    expect(quedaBruscaDoPush(undefined)).toBeNull();
  });

  it('horário inválido ou ausente vira null, e o título cai para a frase sem horário', () => {
    expect(msDoTexto('lixo')).toBeNull();
    expect(msDoTexto(undefined)).toBeNull();
    expect(quedaBruscaDoPush({ type: 'SUDDEN_DROP', attendanceId: 'a1', newTime: 'null' })?.horario).toBeNull();
    expect(tituloDaQueda(null)).toBe('Sua vez adiantou!');
    expect(tituloDaQueda(new Date(2026, 9, 29, 14, 40).getTime())).toBe('Sua vez adiantou para 14:40!');
  });

  it('o cronômetro mostra mm:ss e para em 00:00', () => {
    expect(cronometroDaJanela(20 * 60_000 - 18_000, 0)).toBe('19:42');
    expect(cronometroDaJanela(1000, 5000)).toBe('00:00');
  });
});

// faixa-de-tolerancia-para-quem-vira-a-vez (André, 08/11; Backend 85730dc): a faixa vale a janela que acaba mais tarde.
describe('fimDaJanelaSemMulta', () => {
  const ms = (iso: string) => Date.parse(iso);
  const entrada = '2026-11-08T14:00:00-03:00';
  const queda = '2026-11-08T14:20:00-03:00';

  it('só a da entrada, só a da queda, nenhuma', () => {
    expect(fimDaJanelaSemMulta(entrada, null)).toBe(ms(entrada));
    expect(fimDaJanelaSemMulta(null, queda)).toBe(ms(queda));
    expect(fimDaJanelaSemMulta(undefined, 'null')).toBeNull();
  });

  it('as duas: vale a que acaba mais tarde', () => {
    expect(fimDaJanelaSemMulta(entrada, queda)).toBe(ms(queda));
    expect(fimDaJanelaSemMulta(queda, entrada)).toBe(ms(queda));
  });
});
