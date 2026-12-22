// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Buscador } from './Buscador.tsx';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const pasar = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

function montar(valor = '') {
  const alBuscar = vi.fn<(texto: string) => void>();
  const vista = render(<Buscador valor={valor} alBuscar={alBuscar} />);
  const campo = screen.getByRole<HTMLInputElement>('searchbox');
  return {
    alBuscar,
    campo,
    unmount: vista.unmount,
    escribir: (texto: string) => fireEvent.change(campo, { target: { value: texto } }),
    ponerValor: (nuevo: string) => {
      vista.rerender(<Buscador valor={nuevo} alBuscar={alBuscar} />);
    },
  };
}

it('espera a que la persona pare de escribir y busca una sola vez', () => {
  const { alBuscar, escribir } = montar();
  for (const texto of ['e', 'en', 'ene ']) {
    escribir(texto);
    pasar(100);
  }
  expect(alBuscar).not.toHaveBeenCalled();
  pasar(250);
  expect(alBuscar).toHaveBeenCalledExactlyOnceWith('ene');
});

it('volver al texto que ya estaba buscado no repite la búsqueda', () => {
  const { alBuscar, escribir } = montar('luz');
  escribir('luzz');
  escribir('luz');
  pasar(250);
  expect(alBuscar).not.toHaveBeenCalled();
});

it('cuando la URL confirma una búsqueda, no borra lo escrito mientras tanto', () => {
  const { campo, escribir, ponerValor } = montar();
  escribir('ene');
  pasar(250);
  escribir('ener');
  ponerValor('ene');
  expect(campo.value).toBe('ener');
});

it('si la URL cambia por fuera, el campo la sigue y olvida la búsqueda pendiente', () => {
  const { alBuscar, campo, escribir, ponerValor } = montar('luz');
  escribir('luz y agua');
  ponerValor('');
  expect(campo.value).toBe('');
  pasar(1000);
  expect(alBuscar).not.toHaveBeenCalled();
});

it('salir de la página cancela la búsqueda pendiente', () => {
  const { alBuscar, escribir, unmount } = montar();
  escribir('luz');
  unmount();
  pasar(1000);
  expect(alBuscar).not.toHaveBeenCalled();
});
