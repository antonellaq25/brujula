import { expect, it } from 'vitest';
import { textoANumero } from './numeros.ts';

it.each([
  ['1500', 1500],
  [' 0 ', 0],
  ['-5', -5],
  ['', undefined],
  ['1.000', 1000],
  ['1.250.000', 1_250_000],
  ['1,000', 1000],
  ['1.00', undefined],
  ['1.000,50', undefined],
  ['1,5', undefined],
  ['1e3', undefined],
  ['mil', undefined],
])('%j → %j', (texto, esperado) => {
  expect(textoANumero(texto)).toBe(esperado);
});
