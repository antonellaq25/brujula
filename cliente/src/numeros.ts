/**
 * Convierte lo escrito en un número para el esquema. Solo acepta dígitos: `Number('1.000')`
 * vale 1, y quien escribe eso en español quiere decir mil. Mejor pedir que lo corrija
 * que guardar otro monto en silencio.
 */
export function textoANumero(texto: string): number | undefined {
  const limpio = texto.trim();
  return /^-?\d+$/.test(limpio) ? Number(limpio) : undefined;
}
