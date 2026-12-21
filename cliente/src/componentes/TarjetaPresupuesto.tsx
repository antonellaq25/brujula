import { formatearMonto, nombreDeMes, type Moneda, type PresupuestoEvaluado } from '@brujula/compartido';
import { Link } from 'react-router-dom';
import { TEXTO_DECISION } from '../textos.ts';

interface Props {
  evaluado: PresupuestoEvaluado;
  moneda: Moneda;
  cumplido: boolean;
  guardando: boolean;
  alCambiarCumplido: (cumplido: boolean) => void;
  alEliminar: () => void;
}

export function TarjetaPresupuesto({ evaluado, moneda, cumplido, guardando, alCambiarCumplido, alEliminar }: Props) {
  const { presupuesto: p, recomendacion: r } = evaluado;
  const mes = nombreDeMes(p.mes);
  const $ = (n: number) => formatearMonto(n, moneda);
  const partes = [
    { clase: 'fijos', texto: 'Gastos fijos', monto: p.gastosFijos },
    { clase: 'variables', texto: 'Gastos variables', monto: p.gastosVariables },
    { clase: 'deudas', texto: 'Deudas', monto: p.cuotasDeuda },
    r.disponible < 0
      ? { clase: undefined, texto: 'Falta', monto: r.disponible }
      : { clase: 'libre', texto: 'Libre', monto: r.disponible },
  ];

  return (
    <article className={`tarjeta decision-${r.decision}`} aria-label={`Presupuesto de ${mes}`}>
      <header>
        <h3>{mes}</h3>
        <p className="decision">
          {TEXTO_DECISION[r.decision]}
          {r.montoSugerido > 0 && <strong> {$(r.montoSugerido)}</strong>}
        </p>
      </header>

      <div className="barra" aria-hidden="true">
        {partes.map((x) => x.monto > 0 && <span key={x.texto} className={x.clase} style={{ flexGrow: x.monto }} />)}
      </div>
      <dl className="partes">
        <div>
          <dt>Ingresos</dt>
          <dd>{$(p.ingresos)}</dd>
        </div>
        {partes.map((x) => (
          <div key={x.texto} className={x.clase}>
            <dt>{x.texto}</dt>
            <dd>{$(Math.abs(x.monto))}</dd>
          </div>
        ))}
      </dl>

      {r.sigueIgual && (
        <p className="sigue-igual">Mantente como vienes: el mes pasado seguiste este mismo plan y lo cumpliste.</p>
      )}
      <p>{r.motivo}</p>
      {p.nota && <p className="nota">Tu nota: {p.nota}</p>}

      {r.alternativas.length > 0 && (
        <details>
          <summary>Ver alternativas para {mes}</summary>
          <ul className="alternativas">
            {r.alternativas.map((a) => (
              <li key={a.titulo}>
                <strong>
                  {a.titulo}: {$(a.monto)}
                </strong>
                <span>{a.detalle}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <footer>
        <label className="opcion" aria-busy={guardando}>
          <input
            type="checkbox"
            checked={cumplido}
            onChange={(e) => {
              alCambiarCumplido(e.target.checked);
            }}
          />
          <span>
            Cumplí el plan<span className="solo-lector"> de {mes}</span>
          </span>
        </label>
        <Link className="boton-texto" to={`presupuestos/${p.id}`}>
          Editar<span className="solo-lector"> {mes}</span>
        </Link>
        <button type="button" className="boton-texto peligro" onClick={alEliminar}>
          Eliminar<span className="solo-lector"> {mes}</span>
        </button>
      </footer>
    </article>
  );
}
