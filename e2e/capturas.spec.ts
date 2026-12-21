import { expect, test } from '@playwright/test';
import { crearPerfil, crearPresupuesto } from './ayudas.ts';

// Genera las imágenes del manual con la app real: npm run capturas
test.skip(!process.env.CAPTURAS, 'Solo con npm run capturas');
test.use({ viewport: { width: 1000, height: 760 } });

test('capturas del manual', async ({ page, request }) => {
  const foto = (nombre: string, completa = true) => page.screenshot({ path: `docs/capturas/${nombre}.png`, fullPage: completa });

  await page.goto('/');
  await page.getByLabel('Nombre del perfil').fill('Familia Rojas');
  await page.getByLabel('Moneda').selectOption('USD');
  await foto('01-crear-perfil');

  const perfil = await crearPerfil(request, 'Familia Rojas');
  await page.goto(`/perfiles/${perfil}/riesgo`);
  for (const r of ['En 3 a 7 años', 'Espero a que se recupere', 'Alguna vez, con poco dinero', 'Casi iguales todos los meses']) {
    await page.getByRole('radio', { name: r }).check();
  }
  await page.getByRole('checkbox', { name: 'Tecnología' }).check();
  await foto('02-test-riesgo');
  await page.getByRole('button', { name: 'Guardar test' }).click();
  await expect(page.getByText('Aún no tienes presupuestos')).toBeVisible();

  await page.goto(`/perfiles/${perfil}/presupuestos/nuevo`);
  await page.getByLabel('Mes', { exact: true }).fill('2026-04');
  await page.getByLabel('Ingresos').fill('2.400,50');
  await page.getByRole('button', { name: 'Guardar presupuesto' }).click();
  await expect(page.getByLabel('Ingresos')).toBeFocused();
  await foto('03-error-en-campo');
  for (const [campo, valor] of [['Ingresos', '2.400'], ['Gastos fijos', '1100'], ['Gastos variables', '500'], ['Cuotas de deudas', '0'], ['Ahorro guardado', '5200']] as const) {
    await page.getByLabel(campo).fill(valor);
  }
  await foto('04-nuevo-presupuesto');

  await crearPresupuesto(request, perfil, { mes: '2026-02', ingresos: 2100, gastosFijos: 1100, gastosVariables: 1150, nota: 'Arreglo del auto' });
  await crearPresupuesto(request, perfil, { mes: '2026-03', ingresos: 2400, gastosFijos: 1100, gastosVariables: 600, cuotasDeuda: 0, fondoEmergencia: 3000 });
  await page.getByRole('button', { name: 'Guardar presupuesto' }).click();
  await expect(page.getByRole('article')).toHaveCount(3);
  await page.getByText('Ver alternativas para abril de 2026').click();
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await foto('05-recomendaciones');

  await page.getByLabel('Recomendación').selectOption('ajustar');
  await expect(page.getByRole('article')).toHaveCount(1);
  await foto('06-filtros');

  await page.getByRole('button', { name: /^Eliminar/ }).click();
  await foto('07-eliminar', false);
  await page.keyboard.press('Escape');

  await page.getByText('Modo demostración').click();
  await page.getByRole('checkbox', { name: /Hacer que el servidor falle/ }).check();
  await page.getByRole('checkbox', { name: /^Cumplí el plan/ }).click();
  await expect(page.getByRole('alert')).toContainText('No se guardó');
  await foto('08-error-al-guardar', false);
});
