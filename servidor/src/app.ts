import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import express, { type ErrorRequestHandler, type Express, type Response } from 'express';
import type { z } from 'zod';
import {
  erroresPorCampo,
  esquemaCumplido,
  esquemaFiltros,
  esquemaPerfilNuevo,
  esquemaPresupuestoNuevo,
  esquemaRiesgo,
  recomendar,
  type ErrorApi,
  type Perfil,
  type Presupuesto,
} from '@brujula/compartido';
import { MesRepetidoError, type Almacen } from './almacen.ts';
import { evaluarTodos, filtrarYPaginar } from './listado.ts';

interface Opciones {
  almacen: Almacen;
  /** Permite provocar un fallo con la cabecera `x-simular-fallo: 1`. */
  simularFallos?: boolean;
  /** Carpeta con el cliente compilado. */
  estaticos?: string;
}

class ErrorHttp extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
    readonly campos: Record<string, string> = {},
  ) {
    super(mensaje);
  }
}

function validar<T extends z.ZodType>(esquema: T, datos: unknown): z.infer<T> {
  const resultado = esquema.safeParse(datos);
  if (!resultado.success) throw new ErrorHttp(400, 'Revisa los campos marcados.', erroresPorCampo(resultado.error));
  return resultado.data;
}

const mesRepetido = () =>
  new ErrorHttp(409, 'Revisa los campos marcados.', { mes: 'Ya tienes un presupuesto para ese mes. Edítalo o elige otro.' });

const decisionDe = (presupuesto: Presupuesto, perfil: Perfil) =>
  recomendar(presupuesto, perfil.riesgo, perfil.moneda, null).decision;

export function crearApp({ almacen, simularFallos = false, estaticos }: Opciones): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  const perfilO404 = (id: string): Perfil => {
    const perfil = almacen.obtenerPerfil(id);
    if (!perfil) throw new ErrorHttp(404, 'No encontramos ese perfil.');
    return perfil;
  };
  const existe = <T>(valor: T | null): T => {
    if (valor === null) throw new ErrorHttp(404, 'No encontramos ese presupuesto. Puede que ya se haya eliminado.');
    return valor;
  };

  app.get('/api/perfiles', (_req, res) => {
    res.json(almacen.listarPerfiles());
  });

  app.post('/api/perfiles', (req, res) => {
    res.status(201).json(almacen.crearPerfil(validar(esquemaPerfilNuevo, req.body)));
  });

  app.get('/api/perfiles/:perfilId', (req, res) => {
    res.json(perfilO404(req.params.perfilId));
  });

  app.put('/api/perfiles/:perfilId/riesgo', (req, res) => {
    const perfil = perfilO404(req.params.perfilId);
    const riesgo = validar(esquemaRiesgo, req.body);
    const actualizado: Perfil = { ...perfil, riesgo };
    almacen.transaccion(() => {
      almacen.guardarRiesgo(perfil.id, riesgo);
      // «Cumplí el plan» se refiere a un plan concreto: si la recomendación cambia, la marca ya no vale.
      for (const p of almacen.listarPresupuestos(perfil.id)) {
        if (p.cumplido && decisionDe(p, perfil) !== decisionDe(p, actualizado)) almacen.marcarCumplido(perfil.id, p.id, false);
      }
    });
    res.status(perfil.riesgo ? 200 : 201).json(actualizado);
  });

  app.get('/api/perfiles/:perfilId/presupuestos', (req, res) => {
    const perfil = perfilO404(req.params.perfilId);
    const evaluados = evaluarTodos(perfil, almacen.listarPresupuestos(perfil.id));
    res.json(filtrarYPaginar(evaluados, esquemaFiltros.parse(req.query)));
  });

  app.post('/api/perfiles/:perfilId/presupuestos', (req, res) => {
    const perfil = perfilO404(req.params.perfilId);
    res.status(201).json(almacen.crearPresupuesto(perfil.id, validar(esquemaPresupuestoNuevo, req.body)));
  });

  app.get('/api/perfiles/:perfilId/presupuestos/:id', (req, res) => {
    res.json(existe(almacen.obtenerPresupuesto(req.params.perfilId, req.params.id)));
  });

  app.put('/api/perfiles/:perfilId/presupuestos/:id', (req, res) => {
    const { perfilId, id } = req.params;
    const perfil = perfilO404(perfilId);
    const datos = validar(esquemaPresupuestoNuevo, req.body);
    const guardado = almacen.transaccion(() => {
      const previo = existe(almacen.obtenerPresupuesto(perfilId, id));
      const nuevo = existe(almacen.actualizarPresupuesto(perfilId, id, datos));
      const cambiaElPlan = decisionDe(previo, perfil) !== decisionDe(nuevo, perfil);
      return nuevo.cumplido && cambiaElPlan ? existe(almacen.marcarCumplido(perfilId, id, false)) : nuevo;
    });
    res.json(guardado);
  });

  app.patch('/api/perfiles/:perfilId/presupuestos/:id/cumplido', async (req, res) => {
    if (simularFallos && req.get('x-simular-fallo') === '1') {
      // La espera deja ver el cambio optimista antes de que se revierta.
      await esperar(1000);
      throw new ErrorHttp(500, 'Fallo simulado del servidor.');
    }
    const { cumplido } = validar(esquemaCumplido, req.body);
    res.json(existe(almacen.marcarCumplido(req.params.perfilId, req.params.id, cumplido)));
  });

  app.delete('/api/perfiles/:perfilId/presupuestos/:id', (req, res) => {
    if (!almacen.eliminarPresupuesto(req.params.perfilId, req.params.id)) existe(null);
    res.status(204).end();
  });

  app.use('/api', () => {
    throw new ErrorHttp(404, 'Esa ruta de la API no existe.');
  });

  if (estaticos && existsSync(estaticos)) {
    app.use(express.static(estaticos));
    // Rutas del cliente (/perfiles/…): siempre index.html, para que un enlace compartido funcione.
    app.use((_req, res) => {
      res.sendFile(join(estaticos, 'index.html'), { dotfiles: 'allow' });
    });
  }

  const responderError = (res: Response, estado: number, cuerpo: ErrorApi) => {
    res.status(estado).json(cuerpo);
  };
  const manejarErrores: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const conocido = error instanceof MesRepetidoError ? mesRepetido() : error;
    if (conocido instanceof ErrorHttp) {
      responderError(res, conocido.estado, { mensaje: conocido.message, campos: conocido.campos });
    } else if (conocido instanceof SyntaxError) {
      responderError(res, 400, { mensaje: 'El cuerpo de la petición no es JSON válido.', campos: {} });
    } else {
      console.error(conocido);
      responderError(res, 500, { mensaje: 'Algo falló en el servidor. Inténtalo de nuevo.', campos: {} });
    }
  };
  app.use(manejarErrores);

  return app;
}
