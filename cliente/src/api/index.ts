import {
  esquemaPaginaPresupuestos,
  esquemaPerfil,
  esquemaPresupuesto,
  type Filtros,
  type PerfilNuevo,
  type PresupuestoNuevo,
  type Riesgo,
} from '@brujula/compartido';
import { z } from 'zod';
import { filtrosAParametros } from '../filtros.ts';
import { pedir } from './pedir.ts';

const rutaPresupuestos = (perfilId: string) => `/perfiles/${encodeURIComponent(perfilId)}/presupuestos`;
const rutaPresupuesto = (perfilId: string, id: string) => `${rutaPresupuestos(perfilId)}/${encodeURIComponent(id)}`;

export const api = {
  listarPerfiles: (signal: AbortSignal) => pedir('/perfiles', z.array(esquemaPerfil), { signal }),
  obtenerPerfil: (id: string, signal: AbortSignal) => pedir(`/perfiles/${encodeURIComponent(id)}`, esquemaPerfil, { signal }),
  crearPerfil: (cuerpo: PerfilNuevo) => pedir('/perfiles', esquemaPerfil, { metodo: 'POST', cuerpo }),
  guardarRiesgo: (perfilId: string, cuerpo: Riesgo) =>
    pedir(`/perfiles/${encodeURIComponent(perfilId)}/riesgo`, esquemaPerfil, { metodo: 'PUT', cuerpo }),

  listarPresupuestos: (perfilId: string, filtros: Filtros, signal: AbortSignal) =>
    pedir(`${rutaPresupuestos(perfilId)}?${filtrosAParametros(filtros).toString()}`, esquemaPaginaPresupuestos, { signal }),
  obtenerPresupuesto: (perfilId: string, id: string, signal: AbortSignal) =>
    pedir(rutaPresupuesto(perfilId, id), esquemaPresupuesto, { signal }),
  crearPresupuesto: (perfilId: string, cuerpo: PresupuestoNuevo) =>
    pedir(rutaPresupuestos(perfilId), esquemaPresupuesto, { metodo: 'POST', cuerpo }),
  actualizarPresupuesto: (perfilId: string, id: string, cuerpo: PresupuestoNuevo) =>
    pedir(rutaPresupuesto(perfilId, id), esquemaPresupuesto, { metodo: 'PUT', cuerpo }),
  eliminarPresupuesto: (perfilId: string, id: string) =>
    pedir(rutaPresupuesto(perfilId, id), z.undefined(), { metodo: 'DELETE' }),
  marcarCumplido: (perfilId: string, id: string, cumplido: boolean, simularFallo: boolean) =>
    pedir(`${rutaPresupuesto(perfilId, id)}/cumplido`, esquemaPresupuesto, {
      metodo: 'PATCH',
      cuerpo: { cumplido },
      ...(simularFallo ? { cabeceras: { 'x-simular-fallo': '1' } } : {}),
    }),
};
