import { z } from 'zod';

/**
 * Única fuente de verdad de la validación. El formulario (cliente) y la API (servidor)
 * importan estos mismos esquemas, así que los mensajes no pueden divergir.
 */

export const MONEDAS = ['ARS', 'BRL', 'CLP', 'COP', 'EUR', 'MXN', 'PEN', 'USD', 'UYU'] as const;
export const HORIZONTES = ['menos_1', 'de_1_a_3', 'de_3_a_7', 'mas_7'] as const;
export const REACCIONES = ['vender', 'esperar', 'comprar'] as const;
export const EXPERIENCIAS = ['ninguna', 'algo', 'bastante'] as const;
export const ESTABILIDADES = ['estables', 'variables'] as const;
export const INTERESES = ['tecnologia', 'inmuebles', 'sostenible', 'negocios_locales'] as const;
export const DECISIONES = ['ajustar', 'mantener', 'deuda', 'ahorrar', 'invertir'] as const;
export const ESTADOS = ['pendiente', 'cumplido'] as const;

const MONTO_MAXIMO = 1_000_000_000_000;

const monto = (nombre: string) =>
  z
    .number({ error: `${nombre}: escribe un número sin puntos ni comas, por ejemplo 1500. Si no hay nada, pon 0.` })
    .int(`${nombre}: usa un número entero, sin puntos ni decimales.`)
    .min(0, `${nombre}: no puede ser negativo.`)
    .max(MONTO_MAXIMO, `${nombre}: el número es demasiado grande.`);

export const esquemaPerfilNuevo = z.object({
  nombre: z
    .string({ error: 'Escribe un nombre para el perfil.' })
    .trim()
    .min(2, 'El nombre necesita al menos 2 letras.')
    .max(60, 'El nombre no puede pasar de 60 letras.'),
  moneda: z.enum(MONEDAS, { error: 'Elige una moneda de la lista.' }),
});

export const esquemaRiesgo = z.object({
  horizonte: z.enum(HORIZONTES, { error: 'Elige cuándo necesitarás el dinero.' }),
  reaccion: z.enum(REACCIONES, { error: 'Elige qué harías si tu inversión baja.' }),
  experiencia: z.enum(EXPERIENCIAS, { error: 'Elige cuánta experiencia tienes.' }),
  ingresos: z.enum(ESTABILIDADES, { error: 'Elige cómo son tus ingresos.' }),
  intereses: z.array(z.enum(INTERESES, { error: 'Ese interés no está en la lista.' })),
});

export const esquemaPresupuestoNuevo = z.object({
  mes: z
    .string({ error: 'Elige el mes.' })
    .regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'Elige el mes con el formato año-mes, por ejemplo 2026-03.'),
  ingresos: monto('Ingresos'),
  gastosFijos: monto('Gastos fijos'),
  gastosVariables: monto('Gastos variables'),
  cuotasDeuda: monto('Cuotas de deudas'),
  fondoEmergencia: monto('Ahorro guardado'),
  deudaCara: z.boolean({ error: 'Indica si tienes deudas con interés alto.' }),
  nota: z
    .string({ error: 'La nota tiene que ser un texto.' })
    .trim()
    .max(200, 'La nota no puede pasar de 200 letras.'),
});

export const esquemaCumplido = z.object({
  cumplido: z.boolean({ error: 'Indica si el plan se cumplió.' }),
});

/** Filtros del listado. Viven en la URL: un valor raro escrito a mano cae al valor por defecto. */
export const esquemaFiltros = z.object({
  q: z.string().trim().max(80).catch(''),
  decision: z.enum(DECISIONES).or(z.literal('')).catch(''),
  estado: z.enum(ESTADOS).or(z.literal('')).catch(''),
  pagina: z.coerce.number().int().min(1).catch(1),
});

// --- Respuestas de la API. El cliente también las valida: `response.json()` no es de fiar. ---

export const esquemaPerfil = esquemaPerfilNuevo.extend({
  id: z.string(),
  riesgo: esquemaRiesgo.nullable(),
});

export const esquemaPresupuesto = esquemaPresupuestoNuevo.extend({
  id: z.string(),
  perfilId: z.string(),
  cumplido: z.boolean(),
});

export const esquemaRecomendacion = z.object({
  decision: z.enum(DECISIONES),
  /** Dinero que queda tras gastos y deudas. Puede ser negativo. */
  disponible: z.number(),
  montoSugerido: z.number(),
  metaFondo: z.number(),
  sigueIgual: z.boolean(),
  /** true si todavía no hay test de riesgo y se usó el perfil más prudente. */
  provisional: z.boolean(),
  motivo: z.string(),
  alternativas: z.array(z.object({ titulo: z.string(), detalle: z.string(), monto: z.number() })),
});

export const esquemaPresupuestoEvaluado = z.object({
  presupuesto: esquemaPresupuesto,
  recomendacion: esquemaRecomendacion,
});

export const esquemaPaginaPresupuestos = z.object({
  items: z.array(esquemaPresupuestoEvaluado),
  total: z.number(),
  pagina: z.number(),
  paginas: z.number(),
});

export const esquemaErrorApi = z.object({
  mensaje: z.string(),
  campos: z.record(z.string(), z.string()).default({}),
});

export type PerfilNuevo = z.infer<typeof esquemaPerfilNuevo>;
export type Perfil = z.infer<typeof esquemaPerfil>;
export type Riesgo = z.infer<typeof esquemaRiesgo>;
export type PresupuestoNuevo = z.infer<typeof esquemaPresupuestoNuevo>;
export type Presupuesto = z.infer<typeof esquemaPresupuesto>;
export type Recomendacion = z.infer<typeof esquemaRecomendacion>;
export type PresupuestoEvaluado = z.infer<typeof esquemaPresupuestoEvaluado>;
export type PaginaPresupuestos = z.infer<typeof esquemaPaginaPresupuestos>;
export type Filtros = z.infer<typeof esquemaFiltros>;
export type ErrorApi = z.infer<typeof esquemaErrorApi>;
export type Decision = (typeof DECISIONES)[number];
export type Moneda = (typeof MONEDAS)[number];
export type Interes = (typeof INTERESES)[number];

/** Primer mensaje de cada campo. Lo usan tanto el formulario como la respuesta 400 de la API. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const problema of error.issues) {
    const campo = String(problema.path[0] ?? 'formulario');
    campos[campo] ??= problema.message;
  }
  return campos;
}
