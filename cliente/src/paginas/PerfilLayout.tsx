import type { Perfil } from '@brujula/compartido';
import { useCallback } from 'react';
import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { api } from '../api/index.ts';
import { Cargando, ErrorConReintento } from '../componentes/Estados.tsx';
import { useConsulta } from '../hooks/useConsulta.ts';

interface ContextoPerfil {
  perfil: Perfil;
  guardarPerfil: (perfil: Perfil) => void;
}

export const usePerfil = () => useOutletContext<ContextoPerfil>();

/** La clave monta todo de nuevo al cambiar de perfil: nada de uno puede quedar en el otro. */
export function PerfilLayout() {
  const { perfilId = '' } = useParams();
  return <ContenidoPerfil key={perfilId} perfilId={perfilId} />;
}

function ContenidoPerfil({ perfilId }: { perfilId: string }) {
  const { datos, error, recargar, cambiar } = useConsulta(
    useCallback((signal: AbortSignal) => api.obtenerPerfil(perfilId, signal), [perfilId]),
  );

  if (error !== null) {
    return (
      <main id="contenido">
        <ErrorConReintento mensaje={error} alReintentar={recargar} />
        <Link to="/">Volver a los perfiles</Link>
      </main>
    );
  }
  if (datos === null) {
    return (
      <main id="contenido">
        <Cargando texto="Cargando perfil…" />
      </main>
    );
  }

  const contexto: ContextoPerfil = {
    perfil: datos,
    guardarPerfil: (perfil) => {
      cambiar(() => perfil);
    },
  };
  return (
    <>
      <nav className="navegacion" aria-label={`Perfil ${datos.nombre}`}>
        <span className="perfil-actual">{datos.nombre}</span>
        <NavLink to={`/perfiles/${datos.id}`} end>
          Presupuestos
        </NavLink>
        <NavLink to={`/perfiles/${datos.id}/riesgo`}>Test de riesgo</NavLink>
        <Link to="/">Cambiar de perfil</Link>
      </nav>
      <main id="contenido">
        <Outlet context={contexto} />
      </main>
    </>
  );
}
