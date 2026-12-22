import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import {
  erroresPorCampo,
  esquemaErrorApi,
  esquemaPaginaPresupuestos,
  esquemaPerfil,
  esquemaPresupuesto,
  esquemaPresupuestoNuevo,
  esquemaRiesgo,
} from '@brujula/compartido';
import { crearAlmacen } from '../src/almacen.ts';
import { crearApp } from '../src/app.ts';

const valido = {
  mes: '2026-03', ingresos: 2000, gastosFijos: 1000, gastosVariables: 400,
  cuotasDeuda: 100, fondoEmergencia: 0, deudaCara: false, nota: '',
};

let app: ReturnType<typeof crearApp>;
let base: string;

beforeEach(async () => {
  app = crearApp({ almacen: crearAlmacen(':memory:'), simularFallos: true });
  const res = await request(app).post('/api/perfiles').send({ nombre: 'Familia Prueba', moneda: 'USD' }).expect(201);
  base = `/api/perfiles/${esquemaPerfil.parse(res.body).id}`;
});

const crear = async (cambios: Partial<typeof valido> = {}) => {
  const res = await request(app).post(`${base}/presupuestos`).send({ ...valido, ...cambios }).expect(201);
  return esquemaPresupuesto.parse(res.body);
};
const listar = async (consulta = '') =>
  esquemaPaginaPresupuestos.parse((await request(app).get(`${base}/presupuestos${consulta}`).expect(200)).body);

describe('validación compartida: el servidor rechaza con el mismo mensaje que el formulario', () => {
  it.each([
    ['monto negativo', { ...valido, ingresos: -1 }],
    ['monto con decimales', { ...valido, gastosFijos: 10.5 }],
    ['monto como texto', { ...valido, gastosVariables: '400' }],
    ['mes imposible', { ...valido, mes: '2026-13' }],
    ['nota larga', { ...valido, nota: 'x'.repeat(201) }],
    ['varios campos', { ...valido, mes: '', ingresos: null }],
    ['cuerpo vacío', {}],
  ])('%s', async (_caso, cuerpo) => {
    const enCliente = esquemaPresupuestoNuevo.safeParse(cuerpo);
    expect(enCliente.success).toBe(false);
    const res = await request(app).post(`${base}/presupuestos`).send(cuerpo).expect(400);
    const { campos } = esquemaErrorApi.parse(res.body);
    expect(campos).toEqual(enCliente.success ? {} : erroresPorCampo(enCliente.error));
    expect(Object.keys(campos).length).toBeGreaterThan(0);
    expect((await listar()).total).toBe(0);
  });

  it('un JSON roto da 400, no 500', async () => {
    await request(app).post('/api/perfiles').set('content-type', 'application/json').send('{').expect(400);
  });
});

describe('presupuestos', () => {
  it('crea, lee, actualiza y elimina', async () => {
    const { id } = await crear();
    await request(app).put(`${base}/presupuestos/${id}`).send({ ...valido, ingresos: 3000 }).expect(200);
    const leido = esquemaPresupuesto.parse((await request(app).get(`${base}/presupuestos/${id}`).expect(200)).body);
    expect(leido.ingresos).toBe(3000);
    await request(app).delete(`${base}/presupuestos/${id}`).expect(204);
    await request(app).get(`${base}/presupuestos/${id}`).expect(404);
    await request(app).delete(`${base}/presupuestos/${id}`).expect(404);
  });

  it('no admite dos presupuestos del mismo mes, ni al crear ni al editar', async () => {
    await crear();
    const otro = await crear({ mes: '2026-04' });
    const alCrear = await request(app).post(`${base}/presupuestos`).send(valido).expect(409);
    expect(esquemaErrorApi.parse(alCrear.body).campos.mes).toContain('Ya tienes un presupuesto');
    await request(app).put(`${base}/presupuestos/${otro.id}`).send(valido).expect(409);
  });

  it('un perfil no ve ni toca los presupuestos de otro', async () => {
    const { id } = await crear();
    const res = await request(app).post('/api/perfiles').send({ nombre: 'Otra', moneda: 'EUR' });
    const otra = `/api/perfiles/${esquemaPerfil.parse(res.body).id}/presupuestos/${id}`;
    await request(app).get(otra).expect(404);
    await request(app).delete(otra).expect(404);
    expect((await listar()).total).toBe(1);
  });

  it('el fallo simulado devuelve 500 y no guarda nada', async () => {
    const { id } = await crear();
    const ruta = `${base}/presupuestos/${id}/cumplido`;
    await request(app).patch(ruta).set('x-simular-fallo', '1').send({ cumplido: true }).expect(500);
    expect((await listar('?estado=cumplido')).total).toBe(0);
    await request(app).patch(ruta).send({ cumplido: true }).expect(200);
    expect((await listar('?estado=cumplido')).total).toBe(1);
  });
});

describe('«Cumplí el plan» vale para el plan que se cumplió', () => {
  const riesgo = { horizonte: 'mas_7', reaccion: 'esperar', experiencia: 'algo', ingresos: 'estables', intereses: [] };
  const cumplidos = async () => (await listar('?estado=cumplido')).total;
  const crearCumplido = async () => {
    await request(app).put(`${base}/riesgo`).send(riesgo).expect(201);
    const { id } = await crear({ fondoEmergencia: 5000 });
    await request(app).patch(`${base}/presupuestos/${id}/cumplido`).send({ cumplido: true }).expect(200);
    return `${base}/presupuestos/${id}`;
  };

  it('editar el presupuesto quita la marca solo si cambia la recomendación', async () => {
    const ruta = await crearCumplido();
    await request(app).put(ruta).send({ ...valido, fondoEmergencia: 5000, nota: 'otra' }).expect(200);
    expect(await cumplidos()).toBe(1);
    const res = await request(app).put(ruta).send({ ...valido, fondoEmergencia: 0 }).expect(200);
    expect(esquemaPresupuesto.parse(res.body).cumplido).toBe(false);
    expect(await cumplidos()).toBe(0);
  });

  it('repetir el test de riesgo quita la marca solo si cambia la recomendación', async () => {
    await crearCumplido();
    await request(app).put(`${base}/riesgo`).send({ ...riesgo, experiencia: 'bastante' }).expect(200);
    expect(await cumplidos()).toBe(1);
    await request(app).put(`${base}/riesgo`).send({ ...riesgo, horizonte: 'menos_1' }).expect(200);
    expect(await cumplidos()).toBe(0);
  });
});

describe('listado', () => {
  it('filtra por texto sin acentos, por decisión y por estado', async () => {
    await crear({ mes: '2026-01', nota: 'Pagamos el colegio y la excursión' });
    await crear({ mes: '2026-02', ingresos: 100 });
    expect((await listar('?q=EXCURSION')).total).toBe(1);
    expect((await listar('?q=febrero')).total).toBe(1);
    expect((await listar('?decision=ajustar')).items[0]?.presupuesto.mes).toBe('2026-02');
    expect((await listar('?estado=pendiente')).total).toBe(2);
  });

  it('pagina de más reciente a más antiguo y tolera parámetros raros', async () => {
    for (const n of ['01', '02', '03', '04', '05', '06']) await crear({ mes: `2026-${n}` });
    expect((await listar()).items[0]?.presupuesto.mes).toBe('2026-06');
    const segunda = await listar('?pagina=2');
    expect(segunda).toMatchObject({ total: 6, pagina: 2, paginas: 2 });
    expect(segunda.items.map((i) => i.presupuesto.mes)).toEqual(['2026-01']);
    expect((await listar('?pagina=99')).pagina).toBe(2);
    expect((await listar('?pagina=hola&decision=nada')).pagina).toBe(1);
  });

  it('el test de riesgo cambia la recomendación', async () => {
    await crear({ fondoEmergencia: 5000 });
    expect((await listar()).items[0]?.recomendacion).toMatchObject({ decision: 'ahorrar', provisional: true });
    const riesgo = { horizonte: 'mas_7', reaccion: 'esperar', experiencia: 'algo', ingresos: 'estables', intereses: [] };
    await request(app).put(`${base}/riesgo`).send(riesgo).expect(201);
    expect((await listar()).items[0]?.recomendacion).toMatchObject({ decision: 'invertir', provisional: false });
    await request(app).put(`${base}/riesgo`).send({ ...riesgo, horizonte: 'menos_1' }).expect(200);
    expect((await listar()).items[0]?.recomendacion.decision).toBe('ahorrar');
  });
});

describe('test de riesgo', () => {
  it('incompleto o con valores inventados: mismo mensaje que el formulario, y no guarda nada', async () => {
    const cuerpo = { horizonte: 'nunca', reaccion: 'esperar', intereses: [] };
    const enCliente = esquemaRiesgo.safeParse(cuerpo);
    const res = await request(app).put(`${base}/riesgo`).send(cuerpo).expect(400);
    const { campos } = esquemaErrorApi.parse(res.body);
    expect(Object.keys(campos)).toEqual(['horizonte', 'experiencia', 'ingresos']);
    expect(campos).toEqual(enCliente.success ? {} : erroresPorCampo(enCliente.error));
    expect(esquemaPerfil.parse((await request(app).get(base).expect(200)).body).riesgo).toBeNull();
  });
});

describe('lo que no existe da 404 con un mensaje', () => {
  it.each([
    ['get', '/api/perfiles/nadie'],
    ['put', '/api/perfiles/nadie/riesgo'],
    ['get', '/api/perfiles/nadie/presupuestos'],
    ['post', '/api/perfiles/nadie/presupuestos'],
    ['get', '/api/perfiles/nadie/presupuestos/nada'],
    ['put', '/api/perfiles/nadie/presupuestos/nada'],
    ['patch', '/api/perfiles/nadie/presupuestos/nada/cumplido'],
    ['delete', '/api/perfiles/nadie/presupuestos/nada'],
    ['get', '/api/otra-cosa'],
  ] as const)('%s %s', async (metodo, ruta) => {
    // Cuerpo válido: el 404 tiene que venir de que no existe, no de la validación.
    const res = await request(app)[metodo](ruta).send({ ...valido, cumplido: true }).expect(404);
    expect(esquemaErrorApi.parse(res.body).mensaje).toMatch(/No encontramos|no existe/);
  });
});

it('editar hacia un mes ocupado no cambia ninguno de los dos', async () => {
  await crear({ nota: 'marzo' });
  const abril = await crear({ mes: '2026-04', nota: 'abril' });
  await request(app).put(`${base}/presupuestos/${abril.id}`).send({ ...valido, nota: 'cambiada' }).expect(409);
  expect((await listar()).items.map((i) => i.presupuesto.nota)).toEqual(['abril', 'marzo']);
});

it('«Mantente como vienes» aparece al cumplir el mes anterior y desaparece al desmarcarlo', async () => {
  const febrero = await crear({ mes: '2026-02' });
  await crear();
  const sigueIgual = async () => (await listar()).items[0]?.recomendacion.sigueIgual;
  const marcar = (cumplido: boolean) =>
    request(app).patch(`${base}/presupuestos/${febrero.id}/cumplido`).send({ cumplido }).expect(200);
  expect(await sigueIgual()).toBe(false);
  await marcar(true);
  expect(await sigueIgual()).toBe(true);
  await marcar(false);
  expect(await sigueIgual()).toBe(false);
});

it('marcar como cumplido exige un sí o un no', async () => {
  const { id } = await crear();
  await request(app).patch(`${base}/presupuestos/${id}/cumplido`).send({ cumplido: 'sí' }).expect(400);
  expect((await listar('?estado=cumplido')).total).toBe(0);
});

it('con los fallos simulados apagados, la cabecera no hace nada', async () => {
  app = crearApp({ almacen: crearAlmacen(':memory:') });
  const res = await request(app).post('/api/perfiles').send({ nombre: 'Familia', moneda: 'USD' }).expect(201);
  base = `/api/perfiles/${esquemaPerfil.parse(res.body).id}`;
  const { id } = await crear();
  await request(app).patch(`${base}/presupuestos/${id}/cumplido`).set('x-simular-fallo', '1').send({ cumplido: true }).expect(200);
});

it('un enlace compartido abre la app, pero una ruta mala de la API sigue dando JSON', async () => {
  const estaticos = mkdtempSync(join(tmpdir(), 'brujula-'));
  onTestFinished(() => {
    rmSync(estaticos, { recursive: true });
  });
  writeFileSync(join(estaticos, 'index.html'), '<title>Brújula</title>');
  app = crearApp({ almacen: crearAlmacen(':memory:'), estaticos });
  const pagina = await request(app).get('/perfiles/abc?decision=ahorrar&pagina=2').expect(200);
  expect(pagina.text).toContain('Brújula');
  await request(app).get('/api/nada').expect(404).expect('content-type', /json/);
});
