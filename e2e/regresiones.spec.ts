import { expect, test, type Page } from '@playwright/test';
import { crearPerfil, crearPresupuesto } from './ayudas.ts';

/** Retrasa las peticiones de un método para poder actuar mientras están en curso. */
const retrasar = (page: Page, metodo: string, ms: number) =>
  page.route(/\/api\/perfiles\/.+/, async (ruta) => {
    if (ruta.request().method() === metodo) await new Promise((listo) => setTimeout(listo, ms));
    await ruta.continue();
  });

test('el buscador no pierde letras al escribir al ritmo de la pausa', async ({ page, request }) => {
  await page.goto(`/perfiles/${await crearPerfil(request)}`);
  const buscador = page.getByRole('searchbox');
  // Simula el peor momento: una tecla justo cuando la URL se está actualizando.
  await page.evaluate(() => {
    const original = history.pushState.bind(history);
    history.pushState = (...args: Parameters<History['pushState']>) => {
      original(...args);
      const campo = document.querySelector<HTMLInputElement>('input[type="search"]');
      if (!campo || campo.value !== 'ene') return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(campo, 'ener');
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    };
  });
  await buscador.fill('ene');
  await expect(page).toHaveURL(/\?q=ener$/);
  await expect(buscador).toHaveValue('ener');
});

test('no se puede cancelar un borrado que ya se envió', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await crearPresupuesto(request, perfil);
  await retrasar(page, 'DELETE', 1000);
  await page.goto(`/perfiles/${perfil}`);
  await page.getByRole('button', { name: /^Eliminar/ }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeDisabled({ timeout: 700 });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeVisible({ timeout: 300 });
  await expect(page.getByText('Aún no tienes presupuestos')).toBeVisible();
});

test('si se pierde la respuesta, la casilla muestra lo que guardó el servidor', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await crearPresupuesto(request, perfil);
  await page.route('**/cumplido', async (ruta) => {
    await ruta.fetch();
    await ruta.abort();
  });
  await page.goto(`/perfiles/${perfil}`);
  const casilla = page.getByRole('checkbox', { name: /^Cumplí el plan/ });
  await casilla.click();
  await expect(page.getByRole('alert')).toContainText('No pudimos confirmar el cambio');
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(casilla).toBeChecked();
});

test('un guardado que termina tarde no saca a la persona de la página donde está', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await crearPresupuesto(request, perfil);
  await retrasar(page, 'PUT', 1000);
  await page.goto(`/perfiles/${perfil}`);
  await page.getByRole('link', { name: /^Editar/ }).click();
  await page.getByRole('button', { name: 'Guardar presupuesto' }).click();
  await page.getByRole('link', { name: 'Test de riesgo' }).click();
  const nunca = page.getByRole('radio', { name: 'Nunca' });
  await nunca.check();
  await expect(page.getByText('Presupuesto de marzo de 2026 guardado')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Test de riesgo' })).toBeVisible();
  await expect(nunca).toBeChecked();
});

test('saltar de un perfil a otro no mezcla sus respuestas', async ({ page, request }) => {
  const riesgo = { reaccion: 'esperar', experiencia: 'algo', ingresos: 'estables', intereses: [] };
  const [a, b] = [await crearPerfil(request, 'Perfil A'), await crearPerfil(request, 'Perfil B')];
  await request.put(`/api/perfiles/${a}/riesgo`, { data: { ...riesgo, horizonte: 'menos_1' } });
  await request.put(`/api/perfiles/${b}/riesgo`, { data: { ...riesgo, horizonte: 'mas_7' } });
  await page.goto(`/perfiles/${a}/riesgo`);
  await expect(page.getByRole('radio', { name: 'En menos de un año' })).toBeChecked();
  await page.getByRole('link', { name: 'Cambiar de perfil' }).click();
  await page.locator(`a[href="/perfiles/${b}"]`).click();
  await page.getByRole('link', { name: 'Test de riesgo' }).click();
  await expect(page.getByRole('radio', { name: 'Dentro de más de 7 años' })).toBeChecked();
  await page.evaluate(() => {
    history.go(-3);
  });
  await expect(page.getByRole('navigation', { name: 'Perfil Perfil A' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'En menos de un año' })).toBeChecked();
});
