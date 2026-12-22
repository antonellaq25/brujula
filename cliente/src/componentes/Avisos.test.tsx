// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ProveedorAvisos, useAvisar } from './Avisos.tsx';

function Botones() {
  const avisar = useAvisar();
  return (
    <>
      <button onClick={() => { avisar('exito', 'Guardado.'); }}>bien</button>
      <button onClick={() => { avisar('error', 'No se guardó.'); }}>mal</button>
    </>
  );
}
const pulsar = (nombre: string) => fireEvent.click(screen.getByRole('button', { name: nombre }));
const texto = (rol: 'status' | 'alert') => screen.getByRole(rol).textContent;
const pasar = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  render(<ProveedorAvisos><Botones /></ProveedorAvisos>);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('las regiones para lectores de pantalla existen antes del primer aviso', () => {
  expect([texto('status'), texto('alert')]).toEqual(['', '']);
});

it('un éxito se va solo; un error se queda hasta que la persona lo cierra', () => {
  pulsar('bien');
  expect(texto('status')).toContain('Guardado.');
  pasar(6000);
  expect(texto('status')).toBe('');
  pulsar('mal');
  pasar(60_000);
  expect(texto('alert')).toContain('No se guardó.');
  pulsar('Cerrar');
  expect(texto('alert')).toBe('');
});

it('el reloj de un éxito anterior no borra el error que lo reemplazó', () => {
  pulsar('bien');
  pasar(5000);
  pulsar('mal');
  pasar(5000);
  expect(texto('alert')).toContain('No se guardó.');
});
