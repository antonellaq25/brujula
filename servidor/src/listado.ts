import {
  mesAnterior,
  nombreDeMes,
  recomendar,
  type Filtros,
  type PaginaPresupuestos,
  type Perfil,
  type Presupuesto,
  type PresupuestoEvaluado,
} from '@brujula/compartido';

export const POR_PAGINA = 5;

const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function evaluarTodos(perfil: Perfil, presupuestos: Presupuesto[]): PresupuestoEvaluado[] {
  const porMes = new Map(presupuestos.map((p) => [p.mes, p]));
  return presupuestos.map((presupuesto) => ({
    presupuesto,
    recomendacion: recomendar(presupuesto, perfil.riesgo, perfil.moneda, porMes.get(mesAnterior(presupuesto.mes)) ?? null),
  }));
}

/**
 * Filtra en memoria a propósito: la decisión se calcula (depende del test de riesgo y del mes
 * anterior), y un perfil suma 12 presupuestos al año.
 */
export function filtrarYPaginar(evaluados: PresupuestoEvaluado[], filtros: Filtros): PaginaPresupuestos {
  const buscado = normalizar(filtros.q);
  const encontrados = evaluados.filter(
    ({ presupuesto, recomendacion }) =>
      (filtros.decision === '' || recomendacion.decision === filtros.decision) &&
      (filtros.estado === '' || presupuesto.cumplido === (filtros.estado === 'cumplido')) &&
      normalizar(`${nombreDeMes(presupuesto.mes)} ${presupuesto.nota}`).includes(buscado),
  );
  const paginas = Math.max(1, Math.ceil(encontrados.length / POR_PAGINA));
  // Un enlace viejo puede apuntar a una página que ya no existe: se sirve la última.
  const pagina = Math.min(filtros.pagina, paginas);
  const inicio = (pagina - 1) * POR_PAGINA;
  return { items: encontrados.slice(inicio, inicio + POR_PAGINA), total: encontrados.length, pagina, paginas };
}
