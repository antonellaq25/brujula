import { expect, test, type Page } from '@playwright/test';
import { crearPerfil, crearPresupuesto } from './ayudas.ts';

/** Hace fallar la primera petición de un método; las siguientes llegan al servidor. */
async function fallarUnaVez(page: Page, metodo: string) {
  let pendiente = true;
  await page.route(/\/api\/perfiles\/.+/, async (ruta) => {
    if (pendiente && ruta.request().method() === metodo) {
      pendiente = false;
      await ruta.fulfill({ status: 500, json: { mensaje: 'Algo falló en el servidor. Inténtalo de nuevo.' } });
    } else await ruta.continue();
  });
}

test('si falla el borrado, el diálogo lo dice, no se pierde nada y se puede reintentar', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  await crearPresupuesto(request, perfil);
  await fallarUnaVez(page, 'DELETE');
  await page.goto(`/perfiles/${perfil}`);
  await page.getByRole('button', { name: /^Eliminar/ }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialogo.getByRole('alert')).toContainText('Algo falló');
  await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeEnabled();
  await expect(page.getByRole('link', { name: 'Editar marzo de 2026', includeHidden: true })).toHaveCount(1);
  await dialogo.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('Aún no tienes presupuestos')).toBeVisible();
});

test('si falla al guardar una edición, el formulario conserva lo escrito', async ({ page, request }) => {
  const perfil = await crearPerfil(request);
  const { id } = await crearPresupuesto(request, perfil);
  await fallarUnaVez(page, 'PUT');
  await page.goto(`/perfiles/${perfil}/presupuestos/${id}`);
  await page.getByLabel('Nota').fill('No me pierdas');
  await page.getByRole('button', { name: 'Guardar presupuesto' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Algo falló' })).toBeVisible();
  await expect(page.getByLabel('Nota')).toHaveValue('No me pierdas');
  await page.getByRole('button', { name: 'Guardar presupuesto' }).click();
  await expect(page).toHaveURL(new RegExp(`/perfiles/${perfil}$`));
  await expect(page.getByText('No me pierdas')).toBeVisible();
});

test('un enlace a algo que no existe lo explica y ofrece una salida', async ({ page, request }) => {
  await page.goto('/perfiles/no-existe');
  await expect(page.getByRole('alert').filter({ hasText: 'No encontramos ese perfil' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver a los perfiles' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto(`/perfiles/${await crearPerfil(request)}/presupuestos/no-existe`);
  await expect(page.getByRole('alert').filter({ hasText: 'No encontramos ese presupuesto' })).toBeVisible();

  await page.goto('/cualquier/cosa');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
});
