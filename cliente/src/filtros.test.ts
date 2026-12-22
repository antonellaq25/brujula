import type { Filtros } from '@brujula/compartido';
import { expect, it } from 'vitest';
import { filtrosAParametros, leerFiltros } from './filtros.ts';

const vacios: Filtros = { q: '', decision: '', estado: '', pagina: 1 };

it('sin filtros el enlace queda limpio', () => {
  expect(filtrosAParametros(vacios).toString()).toBe('');
});

it.each<Filtros>([
  { q: 'luz & agua = 100% ñandú?', decision: 'ahorrar', estado: 'cumplido', pagina: 3 },
  { ...vacios, estado: 'pendiente' },
  { ...vacios, pagina: 2 },
])('quien abre el enlace ve los mismos filtros: %j', (filtros) => {
  expect(leerFiltros(new URLSearchParams(filtrosAParametros(filtros).toString()))).toEqual(filtros);
});

it('un enlace mal escrito se abre con los valores por defecto', () => {
  expect(leerFiltros(new URLSearchParams('decision=nada&estado=x&pagina=1.5&otro=1'))).toEqual(vacios);
});
