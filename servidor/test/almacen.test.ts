import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { crearAlmacen, MesRepetidoError } from '../src/almacen.ts';

const datos = {
  mes: '2026-03', ingresos: 2000, gastosFijos: 1000, gastosVariables: 400,
  cuotasDeuda: 100, fondoEmergencia: 0, deudaCara: true, nota: 'Comillas \'simples\' y "dobles"',
};
const riesgo = {
  horizonte: 'mas_7', reaccion: 'esperar', experiencia: 'algo', ingresos: 'estables', intereses: ['tecnologia'],
} as const;

it('los datos siguen ahí después de cerrar y volver a abrir la app', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'brujula-'));
  onTestFinished(() => {
    rmSync(carpeta, { recursive: true });
  });
  // La subcarpeta no existe: en el primer arranque hay que crearla.
  const ruta = join(carpeta, 'datos', 'brujula.db');

  const antes = crearAlmacen(ruta);
  const perfil = antes.crearPerfil({ nombre: 'Ana', moneda: 'USD' });
  antes.guardarRiesgo(perfil.id, { ...riesgo, intereses: ['tecnologia'] });
  const { id } = antes.crearPresupuesto(perfil.id, datos);
  antes.marcarCumplido(perfil.id, id, true);
  antes.cerrar();

  const despues = crearAlmacen(ruta);
  onTestFinished(() => {
    despues.cerrar();
  });
  expect(despues.listarPerfiles()).toEqual([{ ...perfil, riesgo }]);
  expect(despues.listarPresupuestos(perfil.id)).toEqual([{ ...datos, id, perfilId: perfil.id, cumplido: true }]);
});

it('si algo falla a mitad de una transacción no queda ningún cambio, y se puede seguir', () => {
  const almacen = crearAlmacen(':memory:');
  const perfil = almacen.crearPerfil({ nombre: 'Ana', moneda: 'USD' });
  const { id } = almacen.crearPresupuesto(perfil.id, datos);
  expect(() => {
    almacen.transaccion(() => {
      almacen.marcarCumplido(perfil.id, id, true);
      almacen.crearPresupuesto(perfil.id, datos);
    });
  }).toThrow(MesRepetidoError);
  expect(almacen.obtenerPresupuesto(perfil.id, id)?.cumplido).toBe(false);
  almacen.transaccion(() => almacen.marcarCumplido(perfil.id, id, true));
  expect(almacen.obtenerPresupuesto(perfil.id, id)?.cumplido).toBe(true);
});

it('dos perfiles pueden tener el mismo mes', () => {
  const almacen = crearAlmacen(':memory:');
  for (const nombre of ['Ana', 'Beto']) {
    const perfil = almacen.crearPerfil({ nombre, moneda: 'USD' });
    almacen.crearPresupuesto(perfil.id, datos);
    expect(almacen.listarPresupuestos(perfil.id)).toHaveLength(1);
  }
});
