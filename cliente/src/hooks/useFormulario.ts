import { erroresPorCampo } from '@brujula/compartido';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import type { z } from 'zod';
import { ErrorDeApi, mensajeDe } from '../api/pedir.ts';

/**
 * Valida con el esquema compartido, envía y muestra los errores de campo, vengan del
 * navegador o de la API: los dos tienen la misma forma.
 */
export function useFormulario<T extends z.ZodType>(esquema: T, enviar: (datos: z.infer<T>) => Promise<void>) {
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);

  // En un efecto, no al llamar a setErrores: el campo se marca como inválido cuando React ya pintó.
  useEffect(() => {
    if (Object.keys(errores).length === 0) return;
    formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalido] input')?.focus();
  }, [errores]);

  const alEnviar = async (evento: SyntheticEvent, datos: unknown) => {
    evento.preventDefault();
    if (enviando) return;
    setErrorGeneral(null);
    const resultado = esquema.safeParse(datos);
    if (!resultado.success) {
      setErrores(erroresPorCampo(resultado.error));
      return;
    }
    setErrores({});
    setEnviando(true);
    try {
      await enviar(resultado.data);
    } catch (error) {
      if (error instanceof ErrorDeApi && Object.keys(error.campos).length > 0) setErrores(error.campos);
      else setErrorGeneral(mensajeDe(error));
    } finally {
      setEnviando(false);
    }
  };

  return { formulario, errores, errorGeneral, enviando, alEnviar };
}
