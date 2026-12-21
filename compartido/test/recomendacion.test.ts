import { describe, expect, it } from 'vitest';
import { mesAnterior, nivelDeRiesgo, recomendar, type Presupuesto, type Riesgo } from '../src/index.ts';

const base: Presupuesto = {
  id: 'b1', perfilId: 'p1', mes: '2026-03', ingresos: 2000, gastosFijos: 1000, gastosVariables: 400,
  cuotasDeuda: 100, fondoEmergencia: 4500, deudaCara: false, nota: '', cumplido: false,
};
const riesgo: Riesgo = {
  horizonte: 'de_3_a_7', reaccion: 'esperar', experiencia: 'algo', ingresos: 'estables', intereses: [],
};
const decision = (cambios: Partial<Presupuesto>, r: Riesgo | null = riesgo) =>
  recomendar({ ...base, ...cambios }, r, 'USD', null);

describe('recomendar', () => {
  it('pide ajustar cuando se gasta más de lo que entra', () => {
    const r = decision({ gastosVariables: 1200 });
    expect(r).toMatchObject({ decision: 'ajustar', disponible: -300, montoSugerido: 0 });
  });

  it.each([
    ['sin margen', { ingresos: 1500 }, 'mantener'],
    ['con todo en cero', { ingresos: 0, gastosFijos: 0, gastosVariables: 0, cuotasDeuda: 0 }, 'mantener'],
    ['justo por debajo del 5 %', { gastosVariables: 801 }, 'mantener'],
    ['justo en el 5 %', { gastosVariables: 800, fondoEmergencia: 99_999 }, 'invertir'],
    ['con deuda cara', { deudaCara: true }, 'deuda'],
    ['con el colchón a falta de 1', { fondoEmergencia: 4499 }, 'ahorrar'],
    ['con el colchón completo', {}, 'invertir'],
  ])('%s', (_caso, cambios, esperada) => {
    expect(decision(cambios).decision).toBe(esperada);
  });

  it('no propone ahorrar más de lo que falta para el colchón', () => {
    expect(decision({ fondoEmergencia: 4499 }).montoSugerido).toBe(1);
  });

  it('exige un colchón mayor si los ingresos son variables', () => {
    expect(decision({}, { ...riesgo, ingresos: 'variables' })).toMatchObject({ decision: 'ahorrar', metaFondo: 9000 });
  });

  it('con plazo menor a un año propone ahorrar aunque el colchón esté completo', () => {
    expect(decision({}, { ...riesgo, horizonte: 'menos_1' }).decision).toBe('ahorrar');
  });

  it('sin test de riesgo no propone inversiones y lo avisa', () => {
    expect(decision({ fondoEmergencia: 9000 }, null)).toMatchObject({ decision: 'ahorrar', montoSugerido: 500, provisional: true });
  });

  it('reparte también lo que sobra después de completar el colchón', () => {
    const r = decision({ fondoEmergencia: 4400 });
    expect(r).toMatchObject({ decision: 'ahorrar', montoSugerido: 100, disponible: 500 });
    expect(r.alternativas.reduce((suma, a) => suma + a.monto, 0)).toBe(500);
    expect(r.motivo).toContain('400');
  });

  it('si lo que sobra también se ahorra, sugiere ahorrar todo', () => {
    expect(decision({ fondoEmergencia: 4400 }, { ...riesgo, horizonte: 'menos_1' }).montoSugerido).toBe(500);
  });

  it('al ajustar, cubre todo lo que falta aunque no haya gastos variables', () => {
    const r = decision({ gastosFijos: 3000, gastosVariables: 0 });
    expect(r.alternativas).toEqual([expect.objectContaining({ monto: 1100 })]);
  });

  it.each([{ fondoEmergencia: 4499 }, { gastosFijos: 3000, gastosVariables: 0 }, { gastosVariables: 1200 }])(
    'nunca muestra alternativas de 0 (%o)',
    (cambios) => {
      expect(decision(cambios).alternativas.every((a) => a.monto > 0)).toBe(true);
    },
  );

  it.each(['conservador', 'moderado', 'arriesgado'] as const)('las alternativas suman lo disponible (%s)', (nivel) => {
    const porNivel: Record<typeof nivel, Riesgo> = {
      conservador: { ...riesgo, horizonte: 'de_1_a_3', reaccion: 'vender' },
      moderado: riesgo,
      arriesgado: { ...riesgo, horizonte: 'mas_7', reaccion: 'comprar' },
    };
    const elegido = { ...porNivel[nivel], intereses: ['tecnologia' as const] };
    expect(nivelDeRiesgo(elegido)).toBe(nivel);
    const r = decision({ ingresos: 2033 }, elegido);
    expect(r.alternativas.reduce((suma, a) => suma + a.monto, 0)).toBe(r.disponible);
  });

  it('dice «sigue igual» solo si el mes anterior tuvo la misma decisión y se cumplió', () => {
    const previo = { ...base, mes: '2026-02' };
    expect(recomendar(base, riesgo, 'USD', { ...previo, cumplido: true }).sigueIgual).toBe(true);
    expect(recomendar(base, riesgo, 'USD', previo).sigueIgual).toBe(false);
    expect(recomendar(base, riesgo, 'USD', { ...previo, cumplido: true, deudaCara: true }).sigueIgual).toBe(false);
  });
});

it('quien vendería al bajar nunca es arriesgado', () => {
  expect(nivelDeRiesgo({ ...riesgo, horizonte: 'mas_7', experiencia: 'bastante', reaccion: 'vender' })).toBe('moderado');
});

it('mesAnterior cruza el cambio de año', () => {
  expect(mesAnterior('2026-01')).toBe('2025-12');
  expect(mesAnterior('2026-10')).toBe('2026-09');
});
