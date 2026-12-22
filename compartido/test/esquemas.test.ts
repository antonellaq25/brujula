import { describe, expect, it } from 'vitest';
import {
  erroresPorCampo,
  esquemaFiltros,
  esquemaPerfilNuevo,
  esquemaPresupuestoNuevo,
  esquemaRiesgo,
} from '../src/index.ts';

const presupuesto = {
  mes: '2026-03', ingresos: 2000, gastosFijos: 1000, gastosVariables: 400,
  cuotasDeuda: 100, fondoEmergencia: 0, deudaCara: false, nota: '',
};
const errores = (resultado: ReturnType<typeof esquemaPresupuestoNuevo.safeParse>) =>
  resultado.success ? {} : erroresPorCampo(resultado.error);

describe('perfil', () => {
  it('quita los espacios de los lados antes de medir el nombre', () => {
    expect(esquemaPerfilNuevo.parse({ nombre: '  Ana ', moneda: 'USD' }).nombre).toBe('Ana');
    expect(esquemaPerfilNuevo.safeParse({ nombre: '  A  ', moneda: 'USD' }).success).toBe(false);
  });

  it.each([
    [1, false],
    [2, true],
    [60, true],
    [61, false],
  ])('nombre de %i letras: ¿válido? %s', (letras, valido) => {
    expect(esquemaPerfilNuevo.safeParse({ nombre: 'x'.repeat(letras), moneda: 'USD' }).success).toBe(valido);
  });
});

describe('presupuesto', () => {
  it.each([
    [0, true],
    [1_000_000_000_000, true],
    [1_000_000_000_001, false],
    [-1, false],
  ])('ingresos de %i: ¿válido? %s', (ingresos, valido) => {
    expect(esquemaPresupuestoNuevo.safeParse({ ...presupuesto, ingresos }).success).toBe(valido);
  });

  it.each(['2026-00', '2026-13', '2026-3', '1999-12', '2026-03-01', ' 2026-03'])('rechaza el mes %j', (mes) => {
    expect(errores(esquemaPresupuestoNuevo.safeParse({ ...presupuesto, mes }))).toHaveProperty('mes');
  });

  it('cada monto que falta se nombra en su propio mensaje', () => {
    const campos = errores(esquemaPresupuestoNuevo.safeParse({ ...presupuesto, gastosFijos: undefined, cuotasDeuda: undefined }));
    expect(Object.keys(campos)).toEqual(['gastosFijos', 'cuotasDeuda']);
    expect(campos.gastosFijos).toMatch(/^Gastos fijos: /);
    expect(campos.cuotasDeuda).toMatch(/^Cuotas de deudas: /);
  });
});

it('el test de riesgo sin responder pide las cuatro respuestas, y los intereses pueden quedar vacíos', () => {
  const resultado = esquemaRiesgo.safeParse({ intereses: [] });
  expect(resultado.success ? {} : erroresPorCampo(resultado.error)).toEqual({
    horizonte: 'Elige cuándo necesitarás el dinero.',
    reaccion: 'Elige qué harías si tu inversión baja.',
    experiencia: 'Elige cuánta experiencia tienes.',
    ingresos: 'Elige cómo son tus ingresos.',
  });
});

it('un filtro inválido cae a su valor por defecto sin perder los demás', () => {
  expect(esquemaFiltros.parse({ q: ' luz ', decision: 'nada', estado: 'cumplido', pagina: '-3' })).toEqual({
    q: 'luz', decision: '', estado: 'cumplido', pagina: 1,
  });
});
