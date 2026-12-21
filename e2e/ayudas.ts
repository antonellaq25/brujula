import { expect, type APIRequestContext } from '@playwright/test';
import { esquemaPerfil, esquemaPresupuesto, type PresupuestoNuevo } from '@brujula/compartido';

export const presupuesto = (cambios: Partial<PresupuestoNuevo> = {}): PresupuestoNuevo => ({
  mes: '2026-03', ingresos: 2000, gastosFijos: 1000, gastosVariables: 400,
  cuotasDeuda: 100, fondoEmergencia: 0, deudaCara: false, nota: '', ...cambios,
});

/** Cada prueba crea su perfil: así corren en paralelo sin verse entre ellas. */
export async function crearPerfil(request: APIRequestContext, nombre = 'Familia Prueba'): Promise<string> {
  const res = await request.post('/api/perfiles', { data: { nombre, moneda: 'USD' } });
  expect(res.status()).toBe(201);
  return esquemaPerfil.parse(await res.json()).id;
}

export async function crearPresupuesto(request: APIRequestContext, perfilId: string, cambios: Partial<PresupuestoNuevo> = {}) {
  const res = await request.post(`/api/perfiles/${perfilId}/presupuestos`, { data: presupuesto(cambios) });
  expect(res.status()).toBe(201);
  return esquemaPresupuesto.parse(await res.json());
}
