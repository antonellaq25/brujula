import { esquemaErrorApi } from '@brujula/compartido';
import type { z } from 'zod';

export class ErrorDeApi extends Error {
  constructor(
    mensaje: string,
    readonly estado: number,
    readonly campos: Record<string, string> = {},
  ) {
    super(mensaje);
  }
}

interface Opciones {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  cuerpo?: unknown;
  signal?: AbortSignal;
  cabeceras?: Record<string, string>;
}

/** Toda respuesta pasa por un esquema: así los tipos del cliente son ciertos, no una promesa. */
export async function pedir<T extends z.ZodType>(ruta: string, esquema: T, opciones: Opciones = {}): Promise<z.infer<T>> {
  const { metodo = 'GET', cuerpo, signal, cabeceras } = opciones;
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      headers: { 'content-type': 'application/json', ...cabeceras },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ErrorDeApi('No pudimos conectar con el servidor. Comprueba que esté encendido e inténtalo de nuevo.', 0);
  }

  const datos: unknown = respuesta.status === 204 ? undefined : await respuesta.json().catch(() => undefined);
  if (!respuesta.ok) {
    const error = esquemaErrorApi.safeParse(datos);
    throw error.success
      ? new ErrorDeApi(error.data.mensaje, respuesta.status, error.data.campos)
      : new ErrorDeApi('El servidor no respondió como esperábamos. Inténtalo de nuevo.', respuesta.status);
  }
  return esquema.parse(datos);
}

export const mensajeDe = (error: unknown): string =>
  error instanceof ErrorDeApi ? error.message : 'Algo salió mal. Inténtalo de nuevo.';
