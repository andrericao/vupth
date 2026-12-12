// tolerancia-do-agendamento (DEC-313, contrato do Backend de 10/12): quem agenda
// escolhe quanto aceita comecar depois da hora marcada. Com a cadeira livre antes
// da hora, a loja atende alguem da fila se o agendado ainda comecar dentro dela.
// O Backend aceita de 0 a 180 min e, sem o campo, vale 30.

export const TOLERANCIA_PADRAO_MIN = 30;

export const OPCOES_DE_TOLERANCIA_MIN = [15, 30, 60] as const;

export function rotuloDaTolerancia(minutos: number): string {
  if (minutos >= 60 && minutos % 60 === 0) return `${minutos / 60} h depois`;
  return `${minutos} min depois`;
}
