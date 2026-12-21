/**
 * Convierte lo escrito en un número para el esquema. `Number('1.000')` vale 1, pero quien
 * escribe eso en español quiere decir mil: se aceptan separadores de miles bien puestos.
 * Todo lo demás queda sin valor para que el esquema pida corregirlo.
 */
export function textoANumero(texto: string): number | undefined {
  const limpio = texto.trim();
  if (/^-?\d+$/.test(limpio)) return Number(limpio);
  if (/^-?\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(limpio)) return Number(limpio.replace(/[.,]/g, ''));
  return undefined;
}
