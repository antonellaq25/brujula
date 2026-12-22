import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ErrorDeApi, mensajeDe, pedir } from './pedir.ts';

const esquema = z.object({ n: z.number() });
const simularFetch = (respuesta: () => Promise<Response>) => {
  const falso = vi.fn<typeof fetch>(respuesta);
  vi.stubGlobal('fetch', falso);
  return falso;
};
const responder = (cuerpo: BodyInit | null, status: number) => simularFetch(() => Promise.resolve(new Response(cuerpo, { status })));
const errorDe = (promesa: Promise<unknown>) => promesa.then(() => null, (e: unknown) => e);

afterEach(() => {
  vi.unstubAllGlobals();
});

it('envía el cuerpo como JSON y devuelve los datos validados', async () => {
  const falso = responder('{"n":1,"sobra":true}', 200);
  expect(await pedir('/x', esquema, { metodo: 'POST', cuerpo: { a: 1 }, cabeceras: { 'x-otra': 'si' } })).toEqual({ n: 1 });
  expect(falso).toHaveBeenCalledWith('/api/x', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-otra': 'si' },
    body: '{"a":1}',
  });
});

it('acepta una respuesta 204 sin cuerpo', async () => {
  responder(null, 204);
  await expect(pedir('/x', z.undefined(), { metodo: 'DELETE' })).resolves.toBeUndefined();
});

it('conserva el mensaje, el estado y los campos que manda la API', async () => {
  responder('{"mensaje":"Revisa.","campos":{"mes":"Repetido."}}', 409);
  const error = await errorDe(pedir('/x', esquema));
  expect(error).toBeInstanceOf(ErrorDeApi);
  expect(error).toMatchObject({ message: 'Revisa.', estado: 409, campos: { mes: 'Repetido.' } });
});

it('si el error no viene de la API (por ejemplo, HTML de un proxy) da un mensaje entendible', async () => {
  responder('<h1>Bad gateway</h1>', 502);
  const error = await errorDe(pedir('/x', esquema));
  expect(error).toMatchObject({ estado: 502, campos: {} });
  expect(mensajeDe(error)).toContain('no respondió como esperábamos');
});

it('una respuesta correcta con otra forma se rechaza, sin enseñar detalles técnicos', async () => {
  responder('{"n":"uno"}', 200);
  const error = await errorDe(pedir('/x', esquema));
  expect(error).toBeInstanceOf(z.ZodError);
  expect(mensajeDe(error)).toBe('Algo salió mal. Inténtalo de nuevo.');
});

it('sin conexión usa el estado 0, que significa «no sabemos si se guardó»', async () => {
  simularFetch(() => Promise.reject(new TypeError('Failed to fetch')));
  const error = await errorDe(pedir('/x', esquema));
  expect(error).toMatchObject({ estado: 0 });
  expect(mensajeDe(error)).toContain('No pudimos conectar');
});

it('una cancelación no se confunde con falta de conexión', async () => {
  const control = new AbortController();
  control.abort();
  const cancelacion = new DOMException('cancelada', 'AbortError');
  simularFetch(() => Promise.reject(cancelacion));
  expect(await errorDe(pedir('/x', esquema, { signal: control.signal }))).toBe(cancelacion);
});
