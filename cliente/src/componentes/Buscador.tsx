import { useEffect, useId, useRef, useState } from 'react';

const PAUSA_MS = 250;

interface Props {
  valor: string;
  alBuscar: (texto: string) => void;
}

/** Texto libre con pausa. La URL manda: si cambia por fuera (atrás, limpiar), el campo la sigue. */
export function Buscador({ valor, alBuscar }: Props) {
  const id = useId();
  const [texto, setTexto] = useState(valor);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  // El temporizador usa siempre la función más nueva; si no, borraría un filtro elegido durante la pausa.
  const ultimoAlBuscar = useRef(alBuscar);
  useEffect(() => {
    ultimoAlBuscar.current = alBuscar;
  }, [alBuscar]);

  useEffect(() => {
    clearTimeout(reloj.current);
    // Se compara sin espacios para no borrar el que la persona acaba de escribir entre dos palabras.
    setTexto((actual) => (actual.trim() === valor ? actual : valor));
    return () => {
      clearTimeout(reloj.current);
    };
  }, [valor]);

  return (
    <div className="campo">
      <label htmlFor={id}>Buscar por mes o nota</label>
      <input
        id={id}
        type="search"
        value={texto}
        maxLength={80}
        autoComplete="off"
        onChange={(e) => {
          const nuevo = e.target.value;
          setTexto(nuevo);
          clearTimeout(reloj.current);
          reloj.current = setTimeout(() => {
            ultimoAlBuscar.current(nuevo.trim());
          }, PAUSA_MS);
        }}
      />
    </div>
  );
}
