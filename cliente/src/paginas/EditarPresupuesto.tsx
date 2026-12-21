import { esquemaPresupuestoNuevo, nombreDeMes, type Presupuesto } from '@brujula/compartido';
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/index.ts';
import { useAvisar } from '../componentes/Avisos.tsx';
import { CampoTexto } from '../componentes/Campos.tsx';
import { Cargando, ErrorConReintento } from '../componentes/Estados.tsx';
import { Titulo } from '../componentes/Titulo.tsx';
import { useConsulta } from '../hooks/useConsulta.ts';
import { useFormulario } from '../hooks/useFormulario.ts';
import { textoANumero } from '../numeros.ts';
import { usePerfil } from './PerfilLayout.tsx';

const MONTOS = [
  ['ingresos', 'Ingresos', 'Todo lo que entra en casa este mes.'],
  ['gastosFijos', 'Gastos fijos', 'Alquiler, servicios, colegio, transporte.'],
  ['gastosVariables', 'Gastos variables', 'Comida fuera, salidas, ropa, imprevistos.'],
  ['cuotasDeuda', 'Cuotas de deudas', 'Lo que pagas este mes de préstamos y tarjetas.'],
  ['fondoEmergencia', 'Ahorro guardado', 'Lo que ya tienes ahorrado y puedes usar si pasa algo.'],
] as const;

export function NuevoPresupuesto() {
  return (
    <div className="estrecho">
      <Titulo>Nuevo presupuesto</Titulo>
      <Formulario inicial={null} />
    </div>
  );
}

export function EditarPresupuesto() {
  const { perfil } = usePerfil();
  const { presupuestoId = '' } = useParams();
  const { datos, error, recargar } = useConsulta(
    useCallback((signal: AbortSignal) => api.obtenerPresupuesto(perfil.id, presupuestoId, signal), [perfil.id, presupuestoId]),
  );
  return (
    <div className="estrecho">
      <Titulo>Editar presupuesto</Titulo>
      {error !== null ? (
        <ErrorConReintento mensaje={error} alReintentar={recargar} />
      ) : datos === null ? (
        <Cargando texto="Cargando presupuesto…" />
      ) : (
        <Formulario key={datos.id} inicial={datos} />
      )}
    </div>
  );
}

function Formulario({ inicial }: { inicial: Presupuesto | null }) {
  const { perfil } = usePerfil();
  const avisar = useAvisar();
  const [mes, setMes] = useState(inicial?.mes ?? '');
  const [montos, setMontos] = useState<Record<string, string>>(() =>
    Object.fromEntries(MONTOS.map(([campo]) => [campo, inicial ? String(inicial[campo]) : ''])),
  );
  const [deudaCara, setDeudaCara] = useState(inicial?.deudaCara ?? false);
  const [nota, setNota] = useState(inicial?.nota ?? '');

  const f = useFormulario(esquemaPresupuestoNuevo, async (datos) => {
    if (inicial) await api.actualizarPresupuesto(perfil.id, inicial.id, datos);
    else await api.crearPresupuesto(perfil.id, datos);
    avisar('exito', `Presupuesto de ${nombreDeMes(datos.mes)} guardado.`);
    return `/perfiles/${perfil.id}`;
  });

  const datos = () => ({
    mes,
    ...Object.fromEntries(MONTOS.map(([campo]) => [campo, textoANumero(montos[campo] ?? '')])),
    deudaCara,
    nota,
  });

  return (
    <form ref={f.formulario} noValidate onSubmit={(e) => void f.alEnviar(e, datos())}>
      <CampoTexto tipo="month" etiqueta="Mes" ayuda="Año y mes, por ejemplo 2026-03." valor={mes} alCambiar={setMes} error={f.errores.mes} />
      {MONTOS.map(([campo, etiqueta, ayuda]) => (
        <CampoTexto
          key={campo}
          numerico
          etiqueta={`${etiqueta} (${perfil.moneda})`}
          ayuda={ayuda}
          valor={montos[campo] ?? ''}
          error={f.errores[campo]}
          alCambiar={(valor) => {
            setMontos((previos) => ({ ...previos, [campo]: valor }));
          }}
        />
      ))}
      <label className="opcion">
        <input
          type="checkbox"
          checked={deudaCara}
          onChange={(e) => {
            setDeudaCara(e.target.checked);
          }}
        />
        Tengo deudas con interés alto, como la tarjeta de crédito
      </label>
      <CampoTexto etiqueta="Nota (opcional)" ayuda="Algo que quieras recordar de este mes." valor={nota} alCambiar={setNota} error={f.errores.nota} />
      {f.errorGeneral && <p className="error-campo" role="alert">{f.errorGeneral}</p>}
      <div className="acciones">
        <button className="boton">{f.enviando ? 'Guardando…' : 'Guardar presupuesto'}</button>
        {/* Una vez enviado ya no se puede cancelar. */}
        {!f.enviando && (
          <Link className="boton secundario" to={`/perfiles/${perfil.id}`}>
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}
