import { useEffect, useRef, useState } from 'react';
import { mensajeDe } from '../api/pedir.ts';

interface Props {
  mes: string;
  eliminar: () => Promise<void>;
  alCerrar: () => void;
}

/** <dialog> nativo: atrapa el foco, cierra con Escape y devuelve el foco al botón que lo abrió. */
export function DialogoEliminar({ mes, eliminar, alCerrar }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    const dialogo = ref.current;
    dialogo?.showModal();
    return () => {
      dialogo?.close();
    };
  }, []);

  const confirmar = async () => {
    if (eliminando) return;
    setEliminando(true);
    setError(null);
    try {
      await eliminar();
    } catch (e) {
      setError(mensajeDe(e));
      setEliminando(false);
    }
  };

  return (
    <dialog ref={ref} aria-labelledby="titulo-eliminar" onClose={alCerrar}>
      <h2 id="titulo-eliminar">¿Eliminar el presupuesto de {mes}?</h2>
      <p>No se puede deshacer.</p>
      {error && (
        <p className="error-campo" role="alert">
          {error}
        </p>
      )}
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={() => ref.current?.close()}>
          Cancelar
        </button>
        <button type="button" className="boton peligro" onClick={() => void confirmar()}>
          {eliminando ? 'Eliminando…' : 'Eliminar'}
        </button>
      </div>
    </dialog>
  );
}
