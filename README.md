# Brújula

Una app que le dice a una familia, cada mes, si le conviene ahorrar, invertir, pagar deudas o seguir como viene, y en qué.

## Levantarlo

Necesitas Node 22.13 o superior.

```bash
npm start
```

Instala las dependencias, compila el cliente y abre todo en <http://localhost:3000>. Los datos se guardan en `datos/brujula.db`. Si el puerto está ocupado: `PUERTO=3001 npm start`.

Solo responde en tu computadora, porque no hay contraseñas. Con `ANFITRION=0.0.0.0 npm start` se abre a la red: cualquiera conectado a ella podrá ver y borrar los datos.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Desarrollo con recarga: cliente en el puerto 5173, API en el 3000. Requiere `npm install` antes |
| `npm test` | Pruebas unitarias y de API |
| `npm run e2e:instalar` | Descarga el navegador de Playwright (una vez) |
| `npm run e2e` | Pruebas de punta a punta. Levanta su propio servidor con una base en memoria |
| `npm run verificar` | Tipos, lint, pruebas y punta a punta |
| `npm run capturas` | Regenera las imágenes del manual |

Con `NAVEGADOR=chrome npm run e2e` se usa el Chrome ya instalado, sin descargar nada.

El [manual de usuario](MANUAL.md) explica la app a quien no programa.

## Qué problema resuelve

Muchas familias no tienen claro si su dinero alcanza para ahorrar o invertir, ni en qué. Las apps de gastos muestran en qué se fue el dinero y las de inversión dan por hecho que ya puedes invertir. Brújula responde la pregunta del medio: **con lo que queda este mes, ¿qué conviene hacer?**

La respuesta sale de reglas que se pueden leer, en este orden:

1. Sale más de lo que entra → **ajustar gastos**.
2. Queda menos del 5 % de los ingresos → **mantenerse**.
3. Hay deudas con interés alto → **pagar deudas**.
4. El ahorro guardado no cubre 3 meses de gastos (6 si los ingresos varían) → **ahorrar**. Si sobra dinero después de completarlo, también se reparte.
5. El dinero hará falta en menos de un año, o falta el test de riesgo → **ahorrar**.
6. En otro caso → **invertir**, repartido según el test de riesgo y los intereses.

Si el mes anterior tuvo la misma recomendación y se cumplió, la app dice «mantente como vienes».

## Qué incluye este MVP

- Crear un perfil y entrar a él.
- Crear y actualizar el test de riesgo.
- Crear, actualizar y eliminar el presupuesto de cada mes.
- Recomendación mensual con su motivo, montos y alternativas.
- Marcar si se cumplió el plan.
- Listado con búsqueda, filtros y páginas.

## Qué quedó para después

- Cuentas con contraseña. **Hoy quien use la computadora ve todos los perfiles**.
- Editar y eliminar perfiles.
- Productos financieros concretos por país, con tasas reales. Hoy se proponen tipos de producto.
- Copiar el presupuesto del mes anterior y ver la evolución en un gráfico.
- Montos con decimales.

## Núcleo obligatorio → dónde se demuestra

| Punto | Código | Demostración |
| --- | --- | --- |
| 1. TypeScript estricto, sin `any` ni `@ts-ignore` | [tsconfig.base.json](tsconfig.base.json), [eslint.config.js](eslint.config.js) | `npm run tipos` y `npm run lint`. El lint falla si aparece cualquiera de los dos |
| 2. Mismo esquema en formulario y API | [esquemas.ts](compartido/src/esquemas.ts), usado en [useFormulario.ts](cliente/src/hooks/useFormulario.ts) y [app.ts](servidor/src/app.ts) | [useFormulario.test.tsx](cliente/src/hooks/useFormulario.test.tsx), [api.test.ts](servidor/test/api.test.ts) y [nucleo.spec.ts](e2e/nucleo.spec.ts), «punto 2» |
| 3. Cambio optimista con reversión y aviso | [useCambioOptimista.ts](cliente/src/hooks/useCambioOptimista.ts) | [useCambioOptimista.test.ts](cliente/src/hooks/useCambioOptimista.test.ts) y `nucleo.spec.ts`, «punto 3». A mano: ver abajo |
| 4. Filtros y página en la URL | [Listado.tsx](cliente/src/paginas/Listado.tsx), [filtros.ts](cliente/src/filtros.ts) | `nucleo.spec.ts`, «punto 4» |
| 5. Descartar respuestas viejas | [useConsulta.ts](cliente/src/hooks/useConsulta.ts) | [useConsulta.test.ts](cliente/src/hooks/useConsulta.test.ts) y `nucleo.spec.ts`, «punto 5» |
| 6. Carga, error y vacío | [Estados.tsx](cliente/src/componentes/Estados.tsx), en todas las vistas que piden datos | `nucleo.spec.ts`, «punto 6» |
| 7. Teclado, foco visible y etiquetas | [Campos.tsx](cliente/src/componentes/Campos.tsx), [Titulo.tsx](cliente/src/componentes/Titulo.tsx), [DialogoEliminar.tsx](cliente/src/componentes/DialogoEliminar.tsx) | [flujo-principal.spec.ts](e2e/flujo-principal.spec.ts), sin ratón |
| 8. Punta a punta y un solo comando | [playwright.config.ts](playwright.config.ts) | `npm run e2e` y `npm start` |

### Provocar el fallo del punto 3

1. Entra a un perfil que tenga algún presupuesto.
2. Abre «Modo demostración», al final de la página, y marca «Hacer que el servidor falle».
3. Marca «Cumplí el plan». La casilla cambia al instante, el servidor responde 500 un segundo después, la casilla vuelve atrás y aparece el aviso.

La casilla de demostración envía la cabecera `x-simular-fallo: 1`. Con `SIMULAR_FALLOS=no npm start` el servidor la ignora. También puedes apagar el servidor y marcar el plan: la app avisa de que no pudo confirmar el cambio y ofrece reintentar.

### Saltarse el formulario en el punto 2

```bash
curl -s -X POST localhost:3000/api/perfiles -H 'content-type: application/json' -d '{"nombre":"A","moneda":"USD"}'
```

Responde 400 con `El nombre necesita al menos 2 letras.`, el mismo texto que muestra el formulario.

## Decisiones importantes

- **La validación vive en un paquete compartido.** Cliente y servidor importan el mismo esquema de Zod y la misma función que lo convierte en mensajes. El cliente también valida las respuestas, para que los tipos sean ciertos.
- **La recomendación se calcula, no se guarda.** Depende del test de riesgo y del mes anterior: guardarla obligaría a actualizarla cada vez que cambian. Por eso el filtro se aplica en memoria, algo razonable con 12 presupuestos por año y perfil.
- **El cambio optimista es una capa encima de los datos del servidor.** Revertir es quitar la capa. Un fallo en una fila no afecta a otra, y un segundo clic en la misma fila se ignora mientras se guarda.
- **«Cumplí el plan» se refiere a un plan concreto.** Si al editar el mes o repetir el test cambia la recomendación, la marca se quita. Los dos cambios se guardan en una misma transacción.
- **Cancelar no basta contra las respuestas viejas.** Una respuesta que ya llegó no se puede cancelar, así que además se descarta todo resultado que no sea de la última consulta. Las pruebas ignoran la cancelación a propósito.
- **Sin librería de datos.** TanStack Query resolvería los puntos 3 y 5. Con solo tres consultas preferí dos hooks pequeños. Con más pantallas la usaría.
- **SQLite incluido en Node.** No hay que instalar ni levantar otra base. Node lo marca como experimental y muestra un aviso al arrancar.
- **Montos enteros.** Evita errores de redondeo. Se puede escribir `1500` o `1.500`.
- **Reglas simples y prudentes.** Los umbrales (5 %, 3 y 6 meses, 20 % como máximo en un tema) son criterios generales y están en [recomendacion.ts](compartido/src/recomendacion.ts). No es asesoría financiera profesional.

## Uso de IA

- **Herramienta:** Claude Code, con los modelos Claude Opus 5.5 y 5.6.
- **Para qué:** a partir de mi idea, mi lista del MVP y los requisitos del reto, escribió el código, las pruebas, este README y el manual. Los commits llevan la línea `Co-Authored-By: Claude`.
- **Algo que me propuso y corregí:** me entregó una primera versión como terminada, con sus pruebas en verde. No la di por buena:
  - **Buenas prácticas.** Pedí una revisión del código con ese criterio y salieron 10 problemas importantes que las pruebas no veían. Por ejemplo, la app sugería invertir en acciones a quien no había hecho el test de riesgo, y el servidor, que no tiene contraseñas, aceptaba conexiones de toda la red. Pedí corregirlos todos (`c04968f`, `2b20a86` y `5e8de6e`).
  - **Más pruebas.** Después pedí ampliar las pruebas: las unitarias y de API pasaron de 58 a 121, y las de punta a punta, de 12 a 15 (`dd41faf`, `f5cd962` y `65a4c82`). Para saber si servían, se rompió el código a propósito de 25 maneras, y las unitarias y de API detectaron las 25.
  - **Qué aprendí.** Que las pruebas pasen no basta si las escribió quien escribió el código: hay que revisar también qué dejan fuera.
