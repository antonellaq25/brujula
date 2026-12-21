import { DECISIONES, nombreDeMes, type Filtros, type Presupuesto } from '@brujula/compartido';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/index.ts';
import { ErrorDeApi, mensajeDe } from '../api/pedir.ts';
import { useAvisar } from '../componentes/Avisos.tsx';
import { Buscador } from '../componentes/Buscador.tsx';
import { CampoSelector } from '../componentes/Campos.tsx';
import { DialogoEliminar } from '../componentes/DialogoEliminar.tsx';
import { Cargando, ErrorConReintento } from '../componentes/Estados.tsx';
import { TarjetaPresupuesto } from '../componentes/TarjetaPresupuesto.tsx';
import { Titulo } from '../componentes/Titulo.tsx';
import { filtrosAParametros, leerFiltros } from '../filtros.ts';
import { useCambioOptimista } from '../hooks/useCambioOptimista.ts';
import { useConsulta } from '../hooks/useConsulta.ts';
import { TEXTO_DECISION } from '../textos.ts';
import { usePerfil } from './PerfilLayout.tsx';

export function Listado() {
  const { perfil } = usePerfil();
  const avisar = useAvisar();
  // La URL es el único estado de los filtros y la página: se comparte y «atrás» funciona.
  const [parametros, setParametros] = useSearchParams();
  const filtros = leerFiltros(parametros);
  const clave = filtrosAParametros(filtros).toString();
  const filtrar = (cambio: Partial<Filtros>) => {
    setParametros(filtrosAParametros({ ...filtros, pagina: 1, ...cambio }));
  };

  const { datos, cargando, error, recargar, cambiar } = useConsulta(
    useCallback(
      (signal: AbortSignal) => api.listarPresupuestos(perfil.id, leerFiltros(new URLSearchParams(clave)), signal),
      [perfil.id, clave],
    ),
  );

  const [simularFallo, setSimularFallo] = useState(false);
  const cumplido = useCambioOptimista<boolean>({
    guardar: useCallback(
      async (id: string, valor: boolean) => {
        const guardado = await api.marcarCumplido(perfil.id, id, valor, simularFallo);
        cambiar((pagina) => ({
          ...pagina,
          items: pagina.items.map((item) => (item.presupuesto.id === id ? { ...item, presupuesto: guardado } : item)),
        }));
        // Puede cambiar la recomendación del mes siguiente o sacar la fila del filtro activo.
        recargar();
      },
      [perfil.id, simularFallo, cambiar, recargar],
    ),
    alFallar: useCallback(
      (_id: string, e: unknown) => {
        // Sin respuesta no se sabe si el servidor llegó a guardar. En todo caso, manda lo que él diga.
        const sinRespuesta = e instanceof ErrorDeApi && e.estado === 0;
        avisar(
          'error',
          `${sinRespuesta ? 'No pudimos confirmar el cambio.' : 'No se guardó el cambio y lo dejamos como estaba.'} ${mensajeDe(e)}`,
        );
        recargar();
      },
      [avisar, recargar],
    ),
  });

  const [porEliminar, setPorEliminar] = useState<Presupuesto | null>(null);
  const resultados = useRef<HTMLHeadingElement>(null);
  const seccion = useRef<HTMLElement>(null);
  const focoDentro = useRef(false);

  useEffect(() => {
    // Si la fila que tenía el foco desapareció, el teclado sigue desde el título de resultados.
    if (focoDentro.current && document.activeElement === document.body) resultados.current?.focus();
  }, [datos, porEliminar]);

  const hayFiltros = clave !== '';
  const enlacePagina = (pagina: number) => ({ search: filtrosAParametros({ ...filtros, pagina }).toString() });

  return (
    <>
      <div className="cabecera">
        <Titulo>Presupuestos</Titulo>
        <Link className="boton" to="presupuestos/nuevo">
          Nuevo presupuesto
        </Link>
      </div>

      {!perfil.riesgo && (
        <p className="provisional">
          Las recomendaciones son provisionales y usan la opción más prudente. <Link to="riesgo">Haz el test de riesgo</Link>{' '}
          para ajustarlas a ti.
        </p>
      )}

      <search className="filtros">
        <Buscador
          valor={filtros.q}
          alBuscar={(q) => {
            filtrar({ q });
          }}
        />
        <CampoSelector
          etiqueta="Recomendación"
          error={undefined}
          valor={filtros.decision}
          alCambiar={(valor) => {
            filtrar({ decision: leerFiltros(new URLSearchParams({ decision: valor })).decision });
          }}
        >
          <option value="">Todas</option>
          {DECISIONES.map((d) => (
            <option key={d} value={d}>
              {TEXTO_DECISION[d]}
            </option>
          ))}
        </CampoSelector>
        <CampoSelector
          etiqueta="Estado del plan"
          error={undefined}
          valor={filtros.estado}
          alCambiar={(valor) => {
            filtrar({ estado: leerFiltros(new URLSearchParams({ estado: valor })).estado });
          }}
        >
          <option value="">Todos</option>
          <option value="pendiente">Pendiente</option>
          <option value="cumplido">Cumplido</option>
        </CampoSelector>
      </search>

      <section
        ref={seccion}
        aria-labelledby="titulo-resultados"
        aria-busy={cargando}
        onFocus={() => {
          focoDentro.current = true;
        }}
        onBlur={(e) => {
          // Sin destino, el foco se perdió porque el elemento se quitó de la página.
          if (e.relatedTarget && !seccion.current?.contains(e.relatedTarget)) focoDentro.current = false;
        }}
      >
        <h2 id="titulo-resultados" ref={resultados} tabIndex={-1}>
          Resultados
        </h2>
        {error !== null ? (
          <ErrorConReintento mensaje={error} alReintentar={recargar} />
        ) : datos === null ? (
          <Cargando texto="Cargando presupuestos…" />
        ) : (
          <>
            <p role="status" className="conteo">
              {datos.total === 1 ? '1 presupuesto' : `${datos.total} presupuestos`}
              {cargando && ' · Actualizando…'}
            </p>
            {datos.total === 0 && (
              <div className="estado">
                {hayFiltros ? (
                  <>
                    <p>Ningún presupuesto coincide con estos filtros.</p>
                    <Link className="boton secundario" to={{ search: '' }}>
                      Quitar filtros
                    </Link>
                  </>
                ) : (
                  <>
                    <p>Aún no tienes presupuestos. Crea el de este mes y verás tu primera recomendación.</p>
                    <Link className="boton" to="presupuestos/nuevo">
                      Crear mi primer presupuesto
                    </Link>
                  </>
                )}
              </div>
            )}
            <ul className="lista">
              {datos.items.map((item) => {
                const { id } = item.presupuesto;
                return (
                  <li key={id}>
                    <TarjetaPresupuesto
                      evaluado={item}
                      moneda={perfil.moneda}
                      cumplido={cumplido.capa.get(id) ?? item.presupuesto.cumplido}
                      guardando={cumplido.capa.has(id)}
                      alCambiarCumplido={(valor) => void cumplido.cambiar(id, valor)}
                      alEliminar={() => {
                        setPorEliminar(item.presupuesto);
                      }}
                    />
                  </li>
                );
              })}
            </ul>
            {datos.paginas > 1 && (
              <nav className="paginas" aria-label="Páginas">
                {datos.pagina > 1 && <Link to={enlacePagina(datos.pagina - 1)}>Anterior</Link>}
                <span>
                  Página {datos.pagina} de {datos.paginas}
                </span>
                {datos.pagina < datos.paginas && <Link to={enlacePagina(datos.pagina + 1)}>Siguiente</Link>}
              </nav>
            )}
          </>
        )}
      </section>

      <details className="demo">
        <summary>Modo demostración</summary>
        <label className="opcion">
          <input
            type="checkbox"
            checked={simularFallo}
            onChange={(e) => {
              setSimularFallo(e.target.checked);
            }}
          />
          Hacer que el servidor falle al marcar «Cumplí el plan»
        </label>
      </details>

      {porEliminar && (
        <DialogoEliminar
          mes={nombreDeMes(porEliminar.mes)}
          alCerrar={() => {
            setPorEliminar(null);
          }}
          eliminar={async () => {
            await api.eliminarPresupuesto(perfil.id, porEliminar.id);
            avisar('exito', `Presupuesto de ${nombreDeMes(porEliminar.mes)} eliminado.`);
            recargar();
          }}
        />
      )}
    </>
  );
}
