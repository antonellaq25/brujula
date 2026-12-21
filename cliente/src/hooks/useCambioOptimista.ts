import { useCallback, useRef, useState } from 'react';

interface Opciones<V> {
  guardar: (id: string, valor: V) => Promise<void>;
  alFallar: (id: string, error: unknown) => void;
}

/**
 * Cambio optimista por capas: el valor nuevo se guarda aparte, encima de los datos del servidor.
 * Revertir es quitar la capa, así que no hay que recordar el valor anterior y un fallo en una
 * fila no pisa los cambios de otra.
 *
 * `guardar` debe dejar los datos de base al día antes de terminar; después se quita la capa.
 */
export function useCambioOptimista<V>({ guardar, alFallar }: Opciones<V>) {
  const [capa, setCapa] = useState<ReadonlyMap<string, V>>(new Map());
  const enCurso = useRef(new Set<string>());

  const cambiar = useCallback(
    async (id: string, valor: V) => {
      // Un segundo clic en la misma fila podría llegar al servidor antes que el primero.
      if (enCurso.current.has(id)) return;
      enCurso.current.add(id);
      setCapa((previa) => new Map(previa).set(id, valor));
      try {
        await guardar(id, valor);
      } catch (error) {
        alFallar(id, error);
      } finally {
        enCurso.current.delete(id);
        setCapa((previa) => {
          const siguiente = new Map(previa);
          siguiente.delete(id);
          return siguiente;
        });
      }
    },
    [guardar, alFallar],
  );

  return { capa, cambiar };
}
