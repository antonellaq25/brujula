import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';

interface Aviso {
  tipo: 'exito' | 'error';
  texto: string;
}

const Contexto = createContext<(tipo: Aviso['tipo'], texto: string) => void>(() => undefined);

export const useAvisar = () => use(Contexto);

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const avisar = useCallback((tipo: Aviso['tipo'], texto: string) => {
    setAviso({ tipo, texto });
  }, []);

  useEffect(() => {
    // Los errores se quedan hasta que la persona los cierra.
    if (aviso?.tipo !== 'exito') return;
    const reloj = setTimeout(() => {
      setAviso(null);
    }, 6000);
    return () => {
      clearTimeout(reloj);
    };
  }, [aviso]);

  const contenido = aviso && (
    <div className={`aviso aviso-${aviso.tipo}`}>
      <span>{aviso.texto}</span>
      <button
        type="button"
        className="boton-texto"
        onClick={() => {
          setAviso(null);
        }}
      >
        Cerrar
      </button>
    </div>
  );

  return (
    <Contexto value={avisar}>
      {children}
      {/* Las regiones existen siempre: un lector de pantalla solo anuncia cambios dentro de una ya montada. */}
      <div className="avisos">
        <div role="status">{aviso?.tipo === 'exito' && contenido}</div>
        <div role="alert">{aviso?.tipo === 'error' && contenido}</div>
      </div>
    </Contexto>
  );
}
