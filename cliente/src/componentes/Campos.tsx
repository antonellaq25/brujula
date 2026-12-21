import { useId, type ReactNode } from 'react';

interface Comun {
  etiqueta: string;
  error: string | undefined;
  ayuda?: string;
}

function Mensajes({ id, ayuda, error }: { id: string; ayuda: string | undefined; error: string | undefined }) {
  return (
    <>
      {ayuda && (
        <p className="ayuda" id={`${id}-ayuda`}>
          {ayuda}
        </p>
      )}
      {error && (
        <p className="error-campo" id={`${id}-error`}>
          {error}
        </p>
      )}
    </>
  );
}

const descritoPor = (id: string, ayuda?: string, error?: string) =>
  [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

interface PropsTexto extends Comun {
  valor: string;
  alCambiar: (valor: string) => void;
  tipo?: 'text' | 'month';
  numerico?: boolean;
}

export function CampoTexto({ etiqueta, error, ayuda, valor, alCambiar, tipo = 'text', numerico = false }: PropsTexto) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        id={id}
        type={tipo}
        value={valor}
        autoComplete="off"
        inputMode={numerico ? 'numeric' : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={descritoPor(id, ayuda, error)}
        onChange={(e) => {
          alCambiar(e.target.value);
        }}
      />
      <Mensajes id={id} ayuda={ayuda} error={error} />
    </div>
  );
}

interface PropsSelector extends Comun {
  valor: string;
  alCambiar: (valor: string) => void;
  children: ReactNode;
}

export function CampoSelector({ etiqueta, error, ayuda, valor, alCambiar, children }: PropsSelector) {
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <select
        id={id}
        value={valor}
        aria-invalid={error ? true : undefined}
        aria-describedby={descritoPor(id, ayuda, error)}
        onChange={(e) => {
          alCambiar(e.target.value);
        }}
      >
        {children}
      </select>
      <Mensajes id={id} ayuda={ayuda} error={error} />
    </div>
  );
}

interface PropsOpciones extends Comun {
  tipo: 'radio' | 'checkbox';
  opciones: readonly (readonly [valor: string, texto: string])[];
  elegidas: readonly string[];
  alElegir: (valor: string) => void;
}

/** Grupo de radios o casillas: las flechas y la barra espaciadora funcionan sin código propio. */
export function CampoOpciones({ etiqueta, error, ayuda, tipo, opciones, elegidas, alElegir }: PropsOpciones) {
  const id = useId();
  return (
    <fieldset className="campo" data-invalido={error ? true : undefined} aria-describedby={descritoPor(id, ayuda, error)}>
      <legend>{etiqueta}</legend>
      <Mensajes id={id} ayuda={ayuda} error={error} />
      <div className="opciones">
        {opciones.map(([valor, texto]) => (
          <label key={valor} className="opcion">
            <input
              type={tipo}
              name={id}
              value={valor}
              checked={elegidas.includes(valor)}
              onChange={() => {
                alElegir(valor);
              }}
            />
            {texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
