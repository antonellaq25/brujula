import { useCallback, useEffect, useState } from 'react';
import { mensajeDe } from '../api/pedir.ts';

export interface Consulta<T> {
  /** Último resultado bueno. Se conserva mientras llega el siguiente para que la vista no parpadee. */
  datos: T | null;
  cargando: boolean;
  error: string | null;
  recargar: () => void;
  /** Cambia los datos locales sin pedir nada al servidor. */
  cambiar: (cambio: (datos: T) => T) => void;
}

/**
 * Ejecuta `consultar` cada vez que cambia y se queda solo con la respuesta de la última llamada.
 *
 * Hay dos defensas contra las respuestas viejas:
 * 1. `abort()` cancela la petición anterior y ahorra trabajo.
 * 2. `vigente` descarta el resultado aunque la cancelación llegue tarde. Esta es la garantía:
 *    una respuesta que ya se resolvió no se puede cancelar.
 *
 * `consultar` debe ser estable (useCallback): su identidad decide cuándo se vuelve a pedir.
 */
export function useConsulta<T>(consultar: (signal: AbortSignal) => Promise<T>): Consulta<T> {
  const [estado, setEstado] = useState<Pick<Consulta<T>, 'datos' | 'cargando' | 'error'>>({
    datos: null,
    cargando: true,
    error: null,
  });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    const control = new AbortController();
    setEstado((previo) => ({ ...previo, cargando: true, error: null }));
    consultar(control.signal).then(
      (datos) => {
        if (vigente) setEstado({ datos, cargando: false, error: null });
      },
      (error: unknown) => {
        if (vigente) setEstado((previo) => ({ ...previo, cargando: false, error: mensajeDe(error) }));
      },
    );
    return () => {
      vigente = false;
      control.abort();
    };
  }, [consultar, intento]);

  const recargar = useCallback(() => {
    setIntento((n) => n + 1);
  }, []);
  const cambiar = useCallback((cambio: (datos: T) => T) => {
    setEstado((previo) => (previo.datos === null ? previo : { ...previo, datos: cambio(previo.datos) }));
  }, []);

  return { ...estado, recargar, cambiar };
}
