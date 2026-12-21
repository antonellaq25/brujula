// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useCambioOptimista } from './useCambioOptimista.ts';

const montar = () => {
  const pendientes = new Map<string, { terminar: () => void; fallar: (e: Error) => void }>();
  const guardar = vi.fn(
    (id: string) =>
      new Promise<void>((terminar, fallar) => {
        pendientes.set(id, { terminar, fallar });
      }),
  );
  const alFallar = vi.fn();
  const { result } = renderHook(() => useCambioOptimista<boolean>({ guardar, alFallar }));
  const cambiar = (id: string) => {
    act(() => void result.current.cambiar(id, true));
  };
  return { result, pendientes, guardar, alFallar, cambiar };
};

it('muestra el cambio al instante y lo revierte con aviso si falla, sin tocar otras filas', async () => {
  const { result, pendientes, alFallar, cambiar } = montar();
  cambiar('marzo');
  cambiar('abril');
  expect([...result.current.capa.keys()]).toEqual(['marzo', 'abril']);

  await act(async () => {
    pendientes.get('marzo')?.fallar(new Error('500'));
    await Promise.resolve();
  });
  expect([...result.current.capa.keys()]).toEqual(['abril']);
  expect(alFallar).toHaveBeenCalledExactlyOnceWith('marzo', expect.any(Error));
});

it('ignora un segundo clic en la misma fila mientras se guarda', () => {
  const { guardar, cambiar } = montar();
  cambiar('marzo');
  cambiar('marzo');
  expect(guardar).toHaveBeenCalledTimes(1);
});
