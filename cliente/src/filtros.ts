import { esquemaFiltros, type Filtros } from '@brujula/compartido';

export const leerFiltros = (parametros: URLSearchParams): Filtros =>
  esquemaFiltros.parse(Object.fromEntries(parametros));

/** Omite los valores por defecto para que el enlace quede corto. */
export function filtrosAParametros(filtros: Filtros): URLSearchParams {
  const parametros = new URLSearchParams();
  if (filtros.q) parametros.set('q', filtros.q);
  if (filtros.decision) parametros.set('decision', filtros.decision);
  if (filtros.estado) parametros.set('estado', filtros.estado);
  if (filtros.pagina > 1) parametros.set('pagina', String(filtros.pagina));
  return parametros;
}
