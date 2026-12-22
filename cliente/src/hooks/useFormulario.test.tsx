// @vitest-environment jsdom
import { esquemaPerfilNuevo, type PerfilNuevo } from '@brujula/compartido';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ErrorDeApi } from '../api/pedir.ts';
import { CampoTexto } from '../componentes/Campos.tsx';
import { useFormulario } from './useFormulario.ts';

type Enviar = (datos: PerfilNuevo) => Promise<string>;

function Formulario({ enviar }: { enviar: Enviar }) {
  const [nombre, setNombre] = useState('');
  const f = useFormulario(esquemaPerfilNuevo, enviar);
  return (
    <form ref={f.formulario} noValidate onSubmit={(e) => void f.alEnviar(e, { nombre, moneda: 'USD' })}>
      <CampoTexto etiqueta="Nombre" valor={nombre} alCambiar={setNombre} error={f.errores.nombre} />
      {f.errorGeneral && <p role="alert">{f.errorGeneral}</p>}
      <button>{f.enviando ? 'Guardando…' : 'Guardar'}</button>
    </form>
  );
}

function montar(enviar: Enviar) {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<Formulario enviar={enviar} />} />
        <Route path="/listo" element={<p>Llegaste</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return { usuario: userEvent.setup(), campo: screen.getByRole<HTMLInputElement>('textbox', { name: 'Nombre' }) };
}

/** El lector de pantalla lee el error porque el campo lo señala, no porque esté cerca. */
const descripcion = (campo: HTMLElement) =>
  (campo.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ');

afterEach(cleanup);

it('con un dato inválido no envía nada: explica el error en el campo y lleva el foco ahí', async () => {
  const enviar = vi.fn<Enviar>();
  const { usuario, campo } = montar(enviar);
  await usuario.click(screen.getByRole('button'));
  expect(enviar).not.toHaveBeenCalled();
  expect(descripcion(campo)).toBe('El nombre necesita al menos 2 letras.');
  expect(campo.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(campo);
});

it('envía los datos ya limpios y navega a la ruta que devuelve el guardado', async () => {
  const enviar = vi.fn<Enviar>().mockResolvedValue('/listo');
  const { usuario, campo } = montar(enviar);
  await usuario.type(campo, '  Ana {Enter}');
  expect(await screen.findByText('Llegaste')).toBeTruthy();
  expect(enviar).toHaveBeenCalledExactlyOnceWith({ nombre: 'Ana', moneda: 'USD' });
});

it('un error de campo que solo conoce el servidor se muestra igual que uno del navegador', async () => {
  const { usuario, campo } = montar(() => Promise.reject(new ErrorDeApi('Revisa.', 409, { nombre: 'Ya existe.' })));
  await usuario.type(campo, 'Ana');
  await usuario.click(screen.getByRole('button'));
  expect(descripcion(campo)).toBe('Ya existe.');
  expect(document.activeElement).toBe(campo);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('si falla el guardado avisa, conserva lo escrito y permite reintentar', async () => {
  const enviar = vi.fn<Enviar>().mockRejectedValueOnce(new ErrorDeApi('Algo falló.', 500)).mockResolvedValueOnce('/listo');
  const { usuario, campo } = montar(enviar);
  await usuario.type(campo, 'Ana{Enter}');
  expect((await screen.findByRole('alert')).textContent).toBe('Algo falló.');
  expect(campo.value).toBe('Ana');
  await usuario.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(await screen.findByText('Llegaste')).toBeTruthy();
});

it('pulsar Enter varias veces guarda una sola vez', async () => {
  let terminar: (ruta: string) => void = () => undefined;
  const enviar = vi.fn<Enviar>(() => new Promise((listo) => { terminar = listo; }));
  const { usuario, campo } = montar(enviar);
  await usuario.type(campo, 'Ana{Enter}{Enter}{Enter}');
  expect(screen.getByRole('button').textContent).toBe('Guardando…');
  expect(enviar).toHaveBeenCalledTimes(1);
  await act(async () => {
    terminar('/listo');
    await Promise.resolve();
  });
  expect(await screen.findByText('Llegaste')).toBeTruthy();
});
