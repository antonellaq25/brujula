import { expect, test } from '@playwright/test';
import { erroresPorCampo, esquemaErrorApi, esquemaPresupuestoNuevo } from '@brujula/compartido';
import { crearPerfil, crearPresupuesto, presupuesto } from './ayudas.ts';

test('punto 2: saltarse el formulario da el mismo mensaje que el formulario', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await page.goto(`/perfiles/${perfil}/presupuestos/nuevo`);
  await page.getByLabel('Ingresos').fill('-5');
  await page.getByRole('button', { name: 'Guardar presupuesto' }).click();

  const directa = await request.post(`/api/perfiles/${perfil}/presupuestos`, { data: presupuesto({ ingresos: -5 }) });
  expect(directa.status()).toBe(400);
  const { campos } = esquemaErrorApi.parse(await directa.json());
  await expect(page.getByLabel('Ingresos')).toHaveAccessibleDescription(new RegExp(campos.ingresos ?? 'falta el mensaje'));

  const local = esquemaPresupuestoNuevo.safeParse(presupuesto({ ingresos: -5 }));
  expect(local.success ? {} : erroresPorCampo(local.error)).toEqual(campos);
});

test('punto 2: un error que solo conoce el servidor aparece en su campo', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await crearPresupuesto(request, perfil);
  const abril = await crearPresupuesto(request, perfil, { mes: '2026-04' });
  await page.goto(`/perfiles/${perfil}/presupuestos/${abril.id}`);
  const mes = page.getByLabel('Mes', { exact: true });
  await mes.fill('2026-03');
  await page.getByRole('button', { name: 'Guardar presupuesto' }).click();
  await expect(mes).toHaveAccessibleDescription(/Ya tienes un presupuesto para ese mes/);
  await expect(mes).toBeFocused();
});

test('punto 3: el cambio optimista se revierte y avisa si el servidor falla', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await crearPresupuesto(request, perfil);
  await page.goto(`/perfiles/${perfil}`);
  const casilla = page.getByRole('checkbox', { name: 'Cumplí el plan de marzo de 2026' });

  await page.getByText('Modo demostración').click();
  const falla = page.getByRole('checkbox', { name: /Hacer que el servidor falle/ });
  await falla.check();
  const respuesta = page.waitForResponse((r) => r.request().method() === 'PATCH');
  await casilla.click();
  // El servidor tarda un segundo en fallar: aquí todavía no contestó.
  await expect(casilla).toBeChecked({ timeout: 500 });
  expect((await respuesta).status()).toBe(500);
  await expect(casilla).not.toBeChecked();
  await expect(page.getByRole('alert')).toContainText('No se guardó el cambio');

  await falla.uncheck();
  await casilla.click();
  await expect(casilla).toBeChecked();
  await expect(casilla).toBeEnabled();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await page.reload();
  await expect(casilla).toBeChecked();
});

test('punto 4: filtros y página viven en la URL, se comparten y «atrás» funciona', async ({ page, request, context }) => {
  const perfil = await crearPerfil(request);
  for (const n of ['01', '02', '03', '04', '05', '06', '07']) await crearPresupuesto(request, perfil, { mes: `2026-${n}`, nota: n === '02' ? 'Colegio' : '' });
  await crearPresupuesto(request, perfil, { mes: '2025-12', ingresos: 100 });

  await page.goto(`/perfiles/${perfil}`);
  await page.getByRole('link', { name: 'Siguiente' }).click();
  await expect(page).toHaveURL(/\?pagina=2$/);
  await expect(page.getByText('Página 2 de 2')).toBeVisible();

  await page.getByLabel('Recomendación').selectOption('ahorrar');
  await expect(page).toHaveURL(/\?decision=ahorrar$/);
  await expect(page.getByText('7 presupuestos')).toBeVisible();
  await page.getByLabel('Buscar por mes o nota').fill('colegio');
  await expect(page).toHaveURL(/\?q=colegio&decision=ahorrar$/);
  await expect(page.getByText('1 presupuesto', { exact: true })).toBeVisible();

  const compartida = await context.newPage();
  await compartida.goto(page.url());
  await expect(compartida.getByLabel('Buscar por mes o nota')).toHaveValue('colegio');
  await expect(compartida.getByLabel('Recomendación')).toHaveValue('ahorrar');
  await expect(compartida.getByRole('article')).toHaveCount(1);

  await page.goBack();
  await expect(page.getByLabel('Buscar por mes o nota')).toHaveValue('');
  await expect(page.getByText('7 presupuestos')).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Recomendación')).toHaveValue('');
  await expect(page.getByText('Página 2 de 2')).toBeVisible();
});

test('punto 5: si las respuestas llegan en desorden, gana la última búsqueda', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await crearPresupuesto(request, perfil, { mes: '2026-01' });
  await crearPresupuesto(request, perfil, { mes: '2026-02' });
  const orden: string[] = [];
  await page.route(/\/presupuestos\?q=/, async (ruta) => {
    const q = new URL(ruta.request().url()).searchParams.get('q') ?? '';
    const respuesta = await ruta.fetch();
    if (q === 'enero') await new Promise((listo) => setTimeout(listo, 1200));
    orden.push(q);
    // La página puede haber cancelado ya la petición vieja.
    await ruta.fulfill({ response: respuesta }).catch(() => undefined);
  });
  await page.goto(`/perfiles/${perfil}`);
  const buscador = page.getByLabel('Buscar por mes o nota');
  const primera = page.waitForRequest(/q=enero/);
  await buscador.fill('enero');
  await primera;
  await buscador.fill('febrero');
  await expect.poll(() => orden).toEqual(['febrero', 'enero']);
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article', { name: /febrero/ })).toBeVisible();
});

test('punto 6: carga, error con reintento y vacío', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  let modo: 'esperar' | 'fallar' | 'seguir' = 'esperar';
  let soltar = () => {};
  const puerta = new Promise<void>((listo) => {
    soltar = listo;
  });
  await page.route(/\/api\/perfiles\/[^/]+\/presupuestos/, async (ruta) => {
    if (modo === 'esperar') await puerta;
    if (modo === 'seguir') await ruta.continue();
    else await ruta.abort();
  });
  await page.goto(`/perfiles/${perfil}`);
  await expect(page.getByText('Cargando presupuestos…')).toBeVisible();
  modo = 'fallar';
  soltar();
  await expect(page.getByRole('alert').filter({ hasText: 'No pudimos conectar' })).toBeVisible();
  modo = 'seguir';
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByText('Aún no tienes presupuestos')).toBeVisible();

  await crearPresupuesto(request, perfil);
  await page.goto(`/perfiles/${perfil}?q=nada`);
  await expect(page.getByText('Ningún presupuesto coincide')).toBeVisible();
  await page.getByRole('link', { name: 'Quitar filtros' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
});
