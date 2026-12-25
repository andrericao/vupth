// cpf-do-cliente (DEC-520, 522 e 523): com o Asaas ligado, entrar na fila ou agendar exige o CPF. O servidor nunca
// devolve o numero, nem mascarado; o app guarda so "exigido" e "informado".

/** So os numeros, no maximo 11. */
export function digitosDoCpf(texto: string): string {
  return texto.replace(/\D/g, '').slice(0, 11);
}

/** "52998224725" -> "529.982.247-25", tambem no meio da digitacao. */
export function formatarCpf(texto: string): string {
  const d = digitosDoCpf(texto);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join('.') + (d.length > 9 ? `-${d.slice(9)}` : '');
}

/** Os dois digitos verificadores fecham (e nao e 111.111.111-11). */
export function cpfValido(texto: string): boolean {
  const d = digitosDoCpf(texto);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const verificador = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10;
  };
  return verificador(9) === Number(d[9]) && verificador(10) === Number(d[10]);
}

/** 409 CPF_REQUIRED: o servidor recusou a entrada na fila, o agendamento ou o pedido por falta do CPF. */
export function faltaCpfNoErro(erro: unknown): boolean {
  const r = (erro as { response?: { status?: number; data?: { code?: string } } } | null)?.response;
  return r?.status === 409 && r.data?.code === 'CPF_REQUIRED';
}
