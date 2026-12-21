import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  esquemaPerfil,
  esquemaPresupuesto,
  type Perfil,
  type PerfilNuevo,
  type Presupuesto,
  type PresupuestoNuevo,
  type Riesgo,
} from '@brujula/compartido';

/** Se lanza cuando ya hay un presupuesto para ese mes en el mismo perfil. */
export class MesRepetidoError extends Error {}

const TABLAS = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS perfiles (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    moneda TEXT NOT NULL,
    riesgo TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS presupuestos (
    id TEXT PRIMARY KEY,
    perfilId TEXT NOT NULL REFERENCES perfiles(id),
    mes TEXT NOT NULL,
    ingresos INTEGER NOT NULL,
    gastosFijos INTEGER NOT NULL,
    gastosVariables INTEGER NOT NULL,
    cuotasDeuda INTEGER NOT NULL,
    fondoEmergencia INTEGER NOT NULL,
    deudaCara INTEGER NOT NULL,
    nota TEXT NOT NULL,
    cumplido INTEGER NOT NULL DEFAULT 0,
    UNIQUE (perfilId, mes)
  ) STRICT;
`;

type Fila = Record<string, unknown>;

const aPerfil = (fila: Fila): Perfil =>
  esquemaPerfil.parse({
    ...fila,
    riesgo: typeof fila.riesgo === 'string' ? (JSON.parse(fila.riesgo) as unknown) : null,
  });

const aPresupuesto = (fila: Fila): Presupuesto =>
  esquemaPresupuesto.parse({ ...fila, deudaCara: fila.deudaCara === 1, cumplido: fila.cumplido === 1 });

const aColumnas = (datos: PresupuestoNuevo) => ({ ...datos, deudaCara: datos.deudaCara ? 1 : 0 });

function traducirMesRepetido<T>(accion: () => T): T {
  try {
    return accion();
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: presupuestos')) {
      throw new MesRepetidoError();
    }
    throw error;
  }
}

export type Almacen = ReturnType<typeof crearAlmacen>;

export function crearAlmacen(ruta: string) {
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);
  db.exec(TABLAS);

  const obtenerPresupuesto = (perfilId: string, id: string): Presupuesto | null => {
    const fila = db.prepare('SELECT * FROM presupuestos WHERE id = ? AND perfilId = ?').get(id, perfilId);
    return fila ? aPresupuesto(fila) : null;
  };

  return {
    listarPerfiles: (): Perfil[] => db.prepare('SELECT * FROM perfiles ORDER BY nombre').all().map(aPerfil),

    obtenerPerfil: (id: string): Perfil | null => {
      const fila = db.prepare('SELECT * FROM perfiles WHERE id = ?').get(id);
      return fila ? aPerfil(fila) : null;
    },

    crearPerfil: (datos: PerfilNuevo): Perfil => {
      const perfil: Perfil = { ...datos, id: randomUUID(), riesgo: null };
      db.prepare('INSERT INTO perfiles (id, nombre, moneda) VALUES (?, ?, ?)').run(perfil.id, perfil.nombre, perfil.moneda);
      return perfil;
    },

    guardarRiesgo: (perfilId: string, riesgo: Riesgo): void => {
      db.prepare('UPDATE perfiles SET riesgo = ? WHERE id = ?').run(JSON.stringify(riesgo), perfilId);
    },

    listarPresupuestos: (perfilId: string): Presupuesto[] =>
      db.prepare('SELECT * FROM presupuestos WHERE perfilId = ? ORDER BY mes DESC').all(perfilId).map(aPresupuesto),

    obtenerPresupuesto,

    crearPresupuesto: (perfilId: string, datos: PresupuestoNuevo): Presupuesto => {
      const id = randomUUID();
      traducirMesRepetido(() =>
        db
          .prepare(
            `INSERT INTO presupuestos
               (id, perfilId, mes, ingresos, gastosFijos, gastosVariables, cuotasDeuda, fondoEmergencia, deudaCara, nota)
             VALUES
               (:id, :perfilId, :mes, :ingresos, :gastosFijos, :gastosVariables, :cuotasDeuda, :fondoEmergencia, :deudaCara, :nota)`,
          )
          .run({ id, perfilId, ...aColumnas(datos) }),
      );
      return { ...datos, id, perfilId, cumplido: false };
    },

    actualizarPresupuesto: (perfilId: string, id: string, datos: PresupuestoNuevo): Presupuesto | null => {
      traducirMesRepetido(() =>
        db
          .prepare(
            `UPDATE presupuestos SET
               mes = :mes, ingresos = :ingresos, gastosFijos = :gastosFijos, gastosVariables = :gastosVariables,
               cuotasDeuda = :cuotasDeuda, fondoEmergencia = :fondoEmergencia, deudaCara = :deudaCara, nota = :nota
             WHERE id = :id AND perfilId = :perfilId`,
          )
          .run({ id, perfilId, ...aColumnas(datos) }),
      );
      return obtenerPresupuesto(perfilId, id);
    },

    marcarCumplido: (perfilId: string, id: string, cumplido: boolean): Presupuesto | null => {
      db.prepare('UPDATE presupuestos SET cumplido = ? WHERE id = ? AND perfilId = ?').run(cumplido ? 1 : 0, id, perfilId);
      return obtenerPresupuesto(perfilId, id);
    },

    eliminarPresupuesto: (perfilId: string, id: string): boolean =>
      db.prepare('DELETE FROM presupuestos WHERE id = ? AND perfilId = ?').run(id, perfilId).changes > 0,

    /** Todo o nada: si `accion` falla, no queda ningún cambio a medias. */
    transaccion: <T>(accion: () => T): T => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const resultado = accion();
        db.exec('COMMIT');
        return resultado;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },

    cerrar: (): void => {
      db.close();
    },
  };
}
