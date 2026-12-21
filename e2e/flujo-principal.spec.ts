import { expect, test, type Locator, type Page } from '@playwright/test';

/** Avanza con Tab hasta el control. Falla si no se alcanza o si el foco no se ve. */
async function tabHasta(page: Page, destino: Locator) {
  for (let i = 0; i < 40; i++) {
    if (await destino.evaluate((el) => el === document.activeElement)) {
      const contorno = await destino.evaluate((el) => getComputedStyle(el).outlineStyle);
      expect(contorno, 'el foco tiene que verse').not.toBe('none');
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error(`No se llegó con Tab a ${destino.toString()}`);
}

test('flujo principal completo, solo con teclado', async ({ page }) => {
  const teclas = page.keyboard;
  const tarjeta = page.getByRole('article', { name: 'Presupuesto de marzo de 2026' });

  await test.step('crear perfil', async () => {
    await page.goto('/');
    await tabHasta(page, page.getByLabel('Nombre del perfil'));
    await teclas.type('Familia Teclado');
    await tabHasta(page, page.getByLabel('Moneda'));
    await teclas.type('USD');
    await tabHasta(page, page.getByRole('button', { name: 'Crear perfil' }));
    await teclas.press('Enter');
    await expect(page.getByRole('heading', { name: 'Test de riesgo' })).toBeFocused();
  });

  await test.step('crear riesgo', async () => {
    for (const opcion of ['En menos de un año', 'Saco lo que queda para no perder más', 'Nunca', 'Casi iguales todos los meses']) {
      await tabHasta(page, page.getByRole('radio', { name: opcion }));
      await teclas.press('Space');
    }
    // La flecha cambia de opción dentro del grupo.
    await teclas.press('ArrowDown');
    await expect(page.getByRole('radio', { name: 'Cambian mucho de un mes a otro' })).toBeChecked();
    await teclas.press('ArrowUp');
    await tabHasta(page, page.getByRole('button', { name: 'Guardar test' }));
    await teclas.press('Enter');
    await expect(page.getByText('Tu perfil de riesgo es conservador')).toBeVisible();
  });

  await test.step('crear presupuesto, corrigiendo un error', async () => {
    await tabHasta(page, page.getByRole('link', { name: 'Nuevo presupuesto' }));
    await teclas.press('Enter');
    await expect(page.getByRole('heading', { name: 'Nuevo presupuesto' })).toBeFocused();
    const mes = page.getByLabel('Mes', { exact: true });
    await tabHasta(page, mes);
    // Cómo se teclea un mes depende del navegador; el resto del flujo va tecla a tecla.
    await mes.fill('2026-03');
    for (const [campo, valor] of [
      ['Ingresos', '2.000,50'], ['Gastos fijos', '1000'], ['Gastos variables', '400'], ['Cuotas de deudas', '100'], ['Ahorro guardado', '5000'],
    ] as const) {
      await tabHasta(page, page.getByLabel(campo));
      await teclas.type(valor);
    }
    await teclas.press('Enter');
    const ingresos = page.getByLabel('Ingresos');
    await expect(ingresos).toBeFocused();
    await expect(ingresos).toHaveAccessibleDescription(/escribe un número entero/);
    await teclas.press('ControlOrMeta+a');
    await teclas.type('2.000');
    await teclas.press('Enter');
    await expect(tarjeta).toContainText('Ahorrar');
    await expect(tarjeta).toContainText('menos de un año');
  });

  await test.step('actualizar riesgo cambia la recomendación', async () => {
    await page.getByRole('link', { name: 'Test de riesgo' }).focus();
    await teclas.press('Enter');
    await tabHasta(page, page.getByRole('radio', { name: 'En menos de un año' }));
    await teclas.press('ArrowDown');
    await teclas.press('ArrowDown');
    await teclas.press('Enter');
    await expect(tarjeta).toContainText('Invertir');
  });

  await test.step('actualizar presupuesto', async () => {
    await tabHasta(page, page.getByRole('link', { name: 'Editar marzo de 2026' }));
    await teclas.press('Enter');
    await tabHasta(page, page.getByLabel('Gastos variables'));
    await teclas.press('ControlOrMeta+a');
    await teclas.type('1400');
    await teclas.press('Enter');
    await expect(tarjeta).toContainText('Ajustar gastos');
  });

  await test.step('eliminar presupuesto', async () => {
    const eliminar = page.getByRole('button', { name: 'Eliminar marzo de 2026' });
    await tabHasta(page, eliminar);
    await teclas.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await teclas.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(eliminar).toBeFocused();
    await teclas.press('Enter');
    await tabHasta(page, page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }));
    await teclas.press('Enter');
    await expect(page.getByText('Aún no tienes presupuestos')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Resultados' })).toBeFocused();
  });
});
