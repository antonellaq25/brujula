import { esquemaRiesgo, nivelDeRiesgo } from '@brujula/compartido';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/index.ts';
import { useAvisar } from '../componentes/Avisos.tsx';
import { CampoOpciones } from '../componentes/Campos.tsx';
import { Titulo } from '../componentes/Titulo.tsx';
import { useFormulario } from '../hooks/useFormulario.ts';
import { usePerfil } from './PerfilLayout.tsx';

const PREGUNTAS = [
  {
    campo: 'horizonte',
    etiqueta: '¿Cuándo necesitarás este dinero?',
    opciones: [
      ['menos_1', 'En menos de un año'],
      ['de_1_a_3', 'En 1 a 3 años'],
      ['de_3_a_7', 'En 3 a 7 años'],
      ['mas_7', 'Dentro de más de 7 años'],
    ],
  },
  {
    campo: 'reaccion',
    etiqueta: 'Inviertes 100 y al mes valen 80. ¿Qué haces?',
    opciones: [
      ['vender', 'Saco lo que queda para no perder más'],
      ['esperar', 'Espero a que se recupere'],
      ['comprar', 'Pongo más, está barato'],
    ],
  },
  {
    campo: 'experiencia',
    etiqueta: '¿Has invertido antes?',
    opciones: [
      ['ninguna', 'Nunca'],
      ['algo', 'Alguna vez, con poco dinero'],
      ['bastante', 'Sí, con frecuencia'],
    ],
  },
  {
    campo: 'ingresos',
    etiqueta: '¿Cómo son los ingresos de tu casa?',
    opciones: [
      ['estables', 'Casi iguales todos los meses'],
      ['variables', 'Cambian mucho de un mes a otro'],
    ],
  },
] as const;

const INTERESES = [
  ['tecnologia', 'Tecnología'],
  ['inmuebles', 'Inmuebles'],
  ['sostenible', 'Empresas sostenibles'],
  ['negocios_locales', 'Empresas de mi país'],
] as const;

export function TestRiesgo() {
  const { perfil, guardarPerfil } = usePerfil();
  const navegar = useNavigate();
  const avisar = useAvisar();
  const [respuestas, setRespuestas] = useState<Record<string, string>>(() => {
    if (!perfil.riesgo) return {};
    const { horizonte, reaccion, experiencia, ingresos } = perfil.riesgo;
    return { horizonte, reaccion, experiencia, ingresos };
  });
  const [intereses, setIntereses] = useState<string[]>(perfil.riesgo?.intereses ?? []);

  const f = useFormulario(esquemaRiesgo, async (riesgo) => {
    const actualizado = await api.guardarRiesgo(perfil.id, riesgo);
    guardarPerfil(actualizado);
    avisar('exito', `Test guardado. Tu perfil de riesgo es ${nivelDeRiesgo(riesgo)}.`);
    await navegar(`/perfiles/${perfil.id}`);
  });

  return (
    <div className="estrecho">
      <Titulo>Test de riesgo</Titulo>
      {perfil.riesgo ? (
        <p>
          Tu perfil actual es <strong>{nivelDeRiesgo(perfil.riesgo)}</strong>. Si cambias tus respuestas, se recalculan todos
          los meses.
        </p>
      ) : (
        <p>Cinco preguntas sobre tu relación con el dinero. No hay respuestas buenas o malas.</p>
      )}
      <form ref={f.formulario} noValidate onSubmit={(e) => void f.alEnviar(e, { ...respuestas, intereses })}>
        {PREGUNTAS.map(({ campo, etiqueta, opciones }) => (
          <CampoOpciones
            key={campo}
            tipo="radio"
            etiqueta={etiqueta}
            opciones={opciones}
            elegidas={[respuestas[campo] ?? '']}
            error={f.errores[campo]}
            alElegir={(valor) => {
              setRespuestas((previas) => ({ ...previas, [campo]: valor }));
            }}
          />
        ))}
        <CampoOpciones
          tipo="checkbox"
          etiqueta="¿Qué temas te interesan?"
          ayuda="Opcional. Puedes elegir varios."
          opciones={INTERESES}
          elegidas={intereses}
          error={f.errores.intereses}
          alElegir={(valor) => {
            setIntereses((previos) => (previos.includes(valor) ? previos.filter((i) => i !== valor) : [...previos, valor]));
          }}
        />
        {f.errorGeneral && <p className="error-campo" role="alert">{f.errorGeneral}</p>}
        <button className="boton">{f.enviando ? 'Guardando…' : 'Guardar test'}</button>
      </form>
    </div>
  );
}
