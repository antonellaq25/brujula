import '@fontsource-variable/bricolage-grotesque';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import { ProveedorAvisos } from './componentes/Avisos.tsx';
import { Titulo } from './componentes/Titulo.tsx';
import './estilos.css';
import { EditarPresupuesto, NuevoPresupuesto } from './paginas/EditarPresupuesto.tsx';
import { Inicio } from './paginas/Inicio.tsx';
import { Listado } from './paginas/Listado.tsx';
import { PerfilLayout } from './paginas/PerfilLayout.tsx';
import { TestRiesgo } from './paginas/TestRiesgo.tsx';

function Marco() {
  return (
    <ProveedorAvisos>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <header className="marca">
        <Link to="/">Brújula</Link>
      </header>
      <Outlet />
      <footer className="pie">
        Brújula orienta con reglas generales y con los datos que escribes. No es asesoría financiera profesional.
      </footer>
      <ScrollRestoration />
    </ProveedorAvisos>
  );
}

function NoEncontrada() {
  return (
    <main id="contenido">
      <Titulo>Página no encontrada</Titulo>
      <p>
        Esa dirección no existe. <Link to="/">Volver al inicio</Link>
      </p>
    </main>
  );
}

const router = createBrowserRouter([
  {
    element: <Marco />,
    children: [
      { path: '/', element: <Inicio /> },
      {
        path: '/perfiles/:perfilId',
        element: <PerfilLayout />,
        children: [
          { index: true, element: <Listado /> },
          { path: 'riesgo', element: <TestRiesgo /> },
          { path: 'presupuestos/nuevo', element: <NuevoPresupuesto /> },
          { path: 'presupuestos/:presupuestoId', element: <EditarPresupuesto /> },
        ],
      },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
]);

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Falta #root en index.html');
createRoot(raiz).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
