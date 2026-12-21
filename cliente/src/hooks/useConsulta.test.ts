// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useConsulta } from './useConsulta.ts';

/** Servidor falso: cada búsqueda queda pendiente hasta que la prueba decide responder. */
function servidorManual() {
  const respuestas = new Map<string, { responder: (v: string) => void; fallar: (e: Error) => void }>();
  // Ignora la señal de cancelación a propósito: simula una respuesta que ya venía en camino.
  const consultas = new Map(
    ['a', 'ab'].map((q) => [
      q,
      () =>
        new Promise<string>((responder, fallar) => {
          respuestas.set(q, { responder, fallar });
        }),
    ]),
  );
  const consulta = (q: string) => {
    const c = consultas.get(q);
    if (!c) throw new Error(`Sin consulta ${q}`);
    return c;
  };
  return { consulta, respuestas };
}

const montar = () => {
  const servidor = servidorManual();
  const hook = renderHook(({ q }) => useConsulta(servidor.consulta(q)), { initialProps: { q: 'a' } });
  hook.rerender({ q: 'ab' });
  return { ...hook, ...servidor };
};
const pasar = (accion: () => void) =>
  act(async () => {
    accion();
    await Promise.resolve();
  });

it('descarta la respuesta vieja aunque llegue después de la nueva', async () => {
  const { result, respuestas } = montar();
  await pasar(() => respuestas.get('ab')?.responder('resultado de ab'));
  await pasar(() => respuestas.get('a')?.responder('resultado de a'));
  expect(result.current).toMatchObject({ datos: 'resultado de ab', cargando: false, error: null });
});

it('no muestra la respuesta vieja aunque llegue antes que la nueva', async () => {
  const { result, respuestas } = montar();
  await pasar(() => respuestas.get('a')?.responder('resultado de a'));
  expect(result.current).toMatchObject({ datos: null, cargando: true });
  await pasar(() => respuestas.get('ab')?.responder('resultado de ab'));
  expect(result.current.datos).toBe('resultado de ab');
});

it('un fallo viejo no tapa el resultado bueno', async () => {
  const { result, respuestas } = montar();
  await pasar(() => respuestas.get('ab')?.responder('resultado de ab'));
  await pasar(() => respuestas.get('a')?.fallar(new Error('tarde')));
  expect(result.current).toMatchObject({ datos: 'resultado de ab', error: null });
});
