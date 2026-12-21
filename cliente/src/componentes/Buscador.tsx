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
  const valorActual = useRef(valor);
  useEffect(() => {
    ultimoAlBuscar.current = alBuscar;
    valorActual.current = valor;
  }, [alBuscar, valor]);

  // Búsquedas que este campo mandó a la URL y que todavía no han vuelto en `valor`.
  const enviadas = useRef<string[]>([]);

  useEffect(() => {
    const eco = enviadas.current.indexOf(valor);
    if (eco >= 0) {
      // Es nuestro propio cambio: la persona pudo seguir escribiendo, así que el texto no se toca.
      enviadas.current.splice(0, eco + 1);
      return;
    }
    enviadas.current = [];
    clearTimeout(reloj.current);
    setTexto((actual) => (actual.trim() === valor ? actual : valor));
  }, [valor]);

  useEffect(
    () => () => {
      clearTimeout(reloj.current);
    },
    [],
  );

  const buscar = (nuevo: string) => {
    // Volver al mismo texto antes de la pausa no es una búsqueda nueva.
    if (nuevo === (enviadas.current.at(-1) ?? valorActual.current)) return;
    enviadas.current.push(nuevo);
    ultimoAlBuscar.current(nuevo);
  };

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
            buscar(nuevo.trim());
          }, PAUSA_MS);
        }}
      />
    </div>
  );
}
