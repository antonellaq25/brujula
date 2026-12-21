import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/** Encabezado de la página. Al navegar recibe el foco, como haría una carga de página normal. */
export function Titulo({ children }: { children: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const esPrimeraCarga = useLocation().key === 'default';
  const enfocar = useRef(!esPrimeraCarga);

  useEffect(() => {
    document.title = `${children} · Brújula`;
  }, [children]);
  useEffect(() => {
    if (enfocar.current) ref.current?.focus();
  }, []);

  return (
    <h1 ref={ref} tabIndex={-1}>
      {children}
    </h1>
  );
}
