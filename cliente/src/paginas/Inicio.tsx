import { esquemaPerfilNuevo, MONEDAS } from '@brujula/compartido';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/index.ts';
import { CampoSelector, CampoTexto } from '../componentes/Campos.tsx';
import { Cargando, ErrorConReintento } from '../componentes/Estados.tsx';
import { Titulo } from '../componentes/Titulo.tsx';
import { useConsulta } from '../hooks/useConsulta.ts';
import { useFormulario } from '../hooks/useFormulario.ts';

const NOMBRES_MONEDA = new Intl.DisplayNames('es', { type: 'currency' });

export function Inicio() {
  const navegar = useNavigate();
  const perfiles = useConsulta(api.listarPerfiles);
  const [nombre, setNombre] = useState('');
  const [moneda, setMoneda] = useState('');
  const f = useFormulario(esquemaPerfilNuevo, async (datos) => {
    const perfil = await api.crearPerfil(datos);
    await navegar(`/perfiles/${perfil.id}/riesgo`);
  });

  return (
    <main id="contenido" className="estrecho">
      <Titulo>¿Ahorrar o invertir este mes?</Titulo>
      <p className="entrada">
        Cuéntanos cuánto entra, cuánto sale y cómo te llevas con el riesgo. Brújula te dice cada mes qué conviene hacer con
        lo que queda.
      </p>

      <section aria-labelledby="titulo-perfiles">
        <h2 id="titulo-perfiles">Entrar a un perfil</h2>
        {perfiles.error !== null ? (
          <ErrorConReintento mensaje={perfiles.error} alReintentar={perfiles.recargar} />
        ) : perfiles.datos === null ? (
          <Cargando texto="Cargando perfiles…" />
        ) : perfiles.datos.length === 0 ? (
          <p className="estado">Todavía no hay perfiles. Crea el primero aquí abajo.</p>
        ) : (
          <ul className="perfiles">
            {perfiles.datos.map((p) => (
              <li key={p.id}>
                <Link to={`/perfiles/${p.id}`}>
                  {p.nombre} <span>{p.moneda}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-nuevo">
        <h2 id="titulo-nuevo">Crear un perfil</h2>
        <form ref={f.formulario} noValidate onSubmit={(e) => void f.alEnviar(e, { nombre, moneda })}>
          <CampoTexto etiqueta="Nombre del perfil" ayuda="Por ejemplo: Familia Rojas." valor={nombre} alCambiar={setNombre} error={f.errores.nombre} />
          <CampoSelector etiqueta="Moneda" valor={moneda} alCambiar={setMoneda} error={f.errores.moneda}>
            <option value="">Elige una moneda</option>
            {MONEDAS.map((m) => (
              <option key={m} value={m}>
                {m}, {NOMBRES_MONEDA.of(m)}
              </option>
            ))}
          </CampoSelector>
          {f.errorGeneral && <p className="error-campo" role="alert">{f.errorGeneral}</p>}
          <button className="boton">{f.enviando ? 'Creando…' : 'Crear perfil'}</button>
        </form>
      </section>
    </main>
  );
}
