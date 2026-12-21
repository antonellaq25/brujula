import type { Interes, Moneda, Presupuesto, Recomendacion, Riesgo } from './esquemas.ts';

export type NivelRiesgo = 'conservador' | 'moderado' | 'arriesgado';

/** Por debajo de este margen no compensa mover dinero: un imprevisto se lo come. */
const MARGEN_MINIMO = 0.05;

const PUNTOS = {
  horizonte: { menos_1: 0, de_1_a_3: 1, de_3_a_7: 2, mas_7: 3 },
  reaccion: { vender: 0, esperar: 1, comprar: 2 },
  experiencia: { ninguna: 0, algo: 1, bastante: 2 },
} as const;

export function nivelDeRiesgo(riesgo: Riesgo): NivelRiesgo {
  // Con plazo corto no hay tiempo de recuperarse de una caída, diga lo que diga el resto.
  if (riesgo.horizonte === 'menos_1') return 'conservador';
  const puntos =
    PUNTOS.horizonte[riesgo.horizonte] +
    PUNTOS.reaccion[riesgo.reaccion] +
    PUNTOS.experiencia[riesgo.experiencia];
  if (puntos <= 2) return 'conservador';
  // Quien vendería al primer susto no debe recibir una propuesta arriesgada.
  if (puntos <= 5 || riesgo.reaccion === 'vender') return 'moderado';
  return 'arriesgado';
}

/** Porcentaje que va a la parte estable; el resto va a la parte de crecimiento. */
const PARTE_ESTABLE: Record<NivelRiesgo, number> = { conservador: 0.8, moderado: 0.5, arriesgado: 0.2 };

const TEMAS: Record<Interes, string> = {
  tecnologia: 'tecnología',
  inmuebles: 'inmuebles',
  sostenible: 'empresas sostenibles',
  negocios_locales: 'empresas de tu país',
};

export function formatearMonto(monto: number, moneda: Moneda): string {
  return new Intl.NumberFormat('es', { style: 'currency', currency: moneda, maximumFractionDigits: 0, useGrouping: 'always' }).format(monto);
}

export function calcularDisponible(
  p: Pick<Presupuesto, 'ingresos' | 'gastosFijos' | 'gastosVariables' | 'cuotasDeuda'>,
): number {
  return p.ingresos - p.gastosFijos - p.gastosVariables - p.cuotasDeuda;
}

type Alternativa = Recomendacion['alternativas'][number];
type Decidido = Pick<Recomendacion, 'decision' | 'montoSugerido' | 'motivo' | 'alternativas'>;

function alternativasDeAjuste(falta: number, gastosVariables: number): Alternativa[] {
  const enVariables = Math.min(falta, gastosVariables);
  return [
    {
      titulo: 'Recortar gastos variables',
      detalle: 'Son los más fáciles de mover: salidas, suscripciones, compras no urgentes.',
      monto: enVariables,
    },
    {
      titulo: 'Revisar gastos fijos y cuotas',
      detalle: 'Los gastos variables no alcanzan para cubrir la diferencia: renegocia contratos, servicios o plazos.',
      monto: falta - enVariables,
    },
  ];
}

function alternativasDeColchon(aporte: number): Alternativa[] {
  return [
    {
      titulo: 'Cuenta de ahorro que puedas usar en cualquier momento',
      detalle: 'Para la parte que podrías necesitar de un día para otro.',
      monto: Math.ceil(aporte / 2),
    },
    {
      titulo: 'Depósito a plazo corto',
      detalle: 'Suele pagar algo más a cambio de no tocar el dinero durante unas semanas.',
      monto: Math.floor(aporte / 2),
    },
  ];
}

/** Sin test no sabemos cuándo hará falta el dinero, así que se trata como si fuera pronto. */
const riesgoParaInvertir = (riesgo: Riesgo | null): Riesgo | null => (riesgo?.horizonte === 'menos_1' ? null : riesgo);

/** Qué hacer con el dinero que no hace falta para el colchón. */
function alternativasDeExcedente(monto: number, inversor: Riesgo | null): Alternativa[] {
  if (!inversor) {
    return [
      {
        titulo: 'Depósito a plazo que venza antes de que necesites el dinero',
        detalle: 'Sabes desde el principio cuánto recibirás.',
        monto,
      },
    ];
  }
  const nivel = nivelDeRiesgo(inversor);
  const estable = Math.round(monto * PARTE_ESTABLE[nivel]);
  const temas = inversor.intereses.map((i) => TEMAS[i]);
  // El interés personal nunca desplaza a la diversificación: como mucho, un 20 % del total.
  const tematico = temas.length > 0 && nivel !== 'conservador' ? Math.round(monto * 0.2) : 0;
  return [
    { titulo: 'Fondos de renta fija o bonos', detalle: 'La parte estable: se mueve menos y crece más despacio.', monto: estable },
    {
      titulo: 'Fondo diversificado de acciones',
      detalle: 'La parte de crecimiento: reparte el dinero entre muchas empresas. Puede bajar durante años.',
      monto: monto - estable - tematico,
    },
    {
      titulo: `Fondo temático: ${temas.join(', ')}`,
      detalle: 'Según tus intereses. Va en una parte pequeña porque depende de un solo sector.',
      monto: tematico,
    },
  ];
}

function decidir(p: Presupuesto, riesgo: Riesgo | null, moneda: Moneda, metaFondo: number, meses: number): Decidido {
  const $ = (n: number) => formatearMonto(n, moneda);
  const disponible = calcularDisponible(p);
  const inversor = riesgoParaInvertir(riesgo);

  if (disponible < 0) {
    return {
      decision: 'ajustar',
      montoSugerido: 0,
      motivo: `Este mes sale más dinero del que entra: faltan ${$(-disponible)}. Antes de ahorrar o invertir hay que cerrar esa diferencia.`,
      alternativas: alternativasDeAjuste(-disponible, p.gastosVariables),
    };
  }

  if (disponible === 0 || disponible < p.ingresos * MARGEN_MINIMO) {
    return {
      decision: 'mantener',
      montoSugerido: 0,
      motivo: `Llegas a fin de mes, pero solo quedan ${$(disponible)}. Mantente como vienes y guarda ese margen para imprevistos.`,
      alternativas: [],
    };
  }

  if (p.deudaCara) {
    return {
      decision: 'deuda',
      montoSugerido: disponible,
      motivo: `Tienes ${$(disponible)} libres y una deuda con interés alto. Lo que ahorras en intereses suele superar lo que ganarías invirtiendo.`,
      alternativas: [
        {
          titulo: 'Adelantar pagos de la deuda más cara',
          detalle: 'Empieza por la que cobra más interés, normalmente la tarjeta de crédito.',
          monto: disponible,
        },
      ],
    };
  }

  const falta = metaFondo - p.fondoEmergencia;
  if (falta > 0) {
    const aporte = Math.min(disponible, falta);
    const resto = disponible - aporte;
    const cierre =
      resto === 0
        ? 'Primero completa ese colchón.'
        : inversor
          ? `Primero complétalo con ${$(aporte)}; los otros ${$(resto)} ya puedes invertirlos.`
          : `Primero complétalo con ${$(aporte)} y ahorra también los otros ${$(resto)}.`;
    return {
      decision: 'ahorrar',
      montoSugerido: inversor ? aporte : disponible,
      motivo: `Tu ahorro guardado es de ${$(p.fondoEmergencia)} y conviene tener ${$(metaFondo)}, unos ${meses} meses de gastos. ${cierre}`,
      alternativas: [...alternativasDeColchon(aporte), ...alternativasDeExcedente(resto, inversor)],
    };
  }

  if (!inversor) {
    return {
      decision: 'ahorrar',
      montoSugerido: disponible,
      motivo: riesgo
        ? 'Ya tienes tu colchón, pero necesitarás el dinero en menos de un año. Es poco tiempo para recuperarte si una inversión baja.'
        : 'Ya tienes tu colchón, pero todavía no sabemos cuándo necesitarás el dinero. Hasta que hagas el test de riesgo, lo prudente es ahorrarlo.',
      alternativas: alternativasDeExcedente(disponible, inversor),
    };
  }

  return {
    decision: 'invertir',
    montoSugerido: disponible,
    motivo: `Tienes ${$(disponible)} libres, ninguna deuda cara y tu colchón completo. Es buen momento para invertir con un perfil ${nivelDeRiesgo(inversor)}.`,
    alternativas: alternativasDeExcedente(disponible, inversor),
  };
}

/** '2026-03' → 'marzo de 2026'. En UTC para que la zona horaria no cambie el mes. */
export function nombreDeMes(mes: string): string {
  return new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mes}-01T00:00:00Z`));
}

export function mesAnterior(mes: string): string {
  const [anio = 0, numero = 0] = mes.split('-').map(Number);
  return numero === 1 ? `${anio - 1}-12` : `${anio}-${String(numero - 1).padStart(2, '0')}`;
}

/**
 * Función pura: mismos datos, misma recomendación. `anterior` es el presupuesto del mes
 * calendario previo, si existe; sirve para saber si basta con seguir igual.
 */
export function recomendar(
  presupuesto: Presupuesto,
  riesgo: Riesgo | null,
  moneda: Moneda,
  anterior: Presupuesto | null,
): Recomendacion {
  const evaluar = (p: Presupuesto) => {
    // Con ingresos variables, o sin saberlo, el colchón recomendado es mayor.
    const meses = riesgo?.ingresos === 'estables' ? 3 : 6;
    const metaFondo = meses * (p.gastosFijos + p.gastosVariables + p.cuotasDeuda);
    const decidido = decidir(p, riesgo, moneda, metaFondo, meses);
    return { ...decidido, metaFondo, alternativas: decidido.alternativas.filter((a) => a.monto > 0) };
  };
  const actual = evaluar(presupuesto);
  const sigueIgual =
    anterior !== null &&
    anterior.cumplido &&
    actual.decision !== 'ajustar' &&
    evaluar(anterior).decision === actual.decision;

  return { ...actual, disponible: calcularDisponible(presupuesto), sigueIgual, provisional: riesgo === null };
}
