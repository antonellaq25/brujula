# Manual de Brújula

## Para qué sirve

Brújula te ayuda a decidir qué hacer con el dinero que te queda cada mes. Escribes cuánto entra y cuánto sale en tu casa, y te dice si conviene ahorrar, invertir, pagar deudas, ajustar gastos o seguir igual.

Orienta con reglas generales. No mueve tu dinero, no se conecta con tu banco y no reemplaza a un asesor financiero.

## Cómo entrar

1. Pide a quien instaló la app que la encienda.
2. Abre <http://localhost:3000> en el navegador de esa misma computadora.
3. Si ya tienes un perfil, elige su nombre en «Entrar a un perfil».

No hay contraseña: quien use esa computadora puede ver todos los perfiles.

## Crear tu perfil

1. Escribe un nombre, por ejemplo «Familia Rojas».
2. Elige tu moneda.
3. Pulsa «Crear perfil».

![Pantalla de inicio con el formulario para crear un perfil](docs/capturas/01-crear-perfil.png)

Revisa bien los datos: por ahora un perfil no se puede cambiar ni borrar.

## Hacer el test de riesgo

Al crear el perfil, la app te lleva al test. Sirve para saber cuánto riesgo te conviene.

1. Responde las cuatro primeras preguntas.
2. Marca los temas que te interesan, si quieres.
3. Pulsa «Guardar test».

![Test de riesgo con las respuestas marcadas](docs/capturas/02-test-riesgo.png)

Puedes cambiar tus respuestas cuando quieras en «Test de riesgo». Las recomendaciones de todos los meses se vuelven a calcular.

## Anotar el presupuesto de un mes

1. En «Presupuestos», pulsa «Nuevo presupuesto».
2. Elige el mes. Solo puede haber un presupuesto por mes.
3. Completa los montos sin centavos. Puedes escribir 1500 o 1.500. Si algo no aplica, pon 0.
4. Marca la casilla si debes dinero con interés alto, como el de una tarjeta de crédito.
5. Pulsa «Guardar presupuesto».

![Formulario de presupuesto completo](docs/capturas/04-nuevo-presupuesto.png)

## Leer tu recomendación

Cada mes aparece en un recuadro con la recomendación, el motivo y un resumen de tu dinero. Pulsa «Ver alternativas» para saber en qué y cuánto.

![Lista de meses con sus recomendaciones](docs/capturas/05-recomendaciones.png)

| Recomendación | Qué significa |
| --- | --- |
| Ajustar gastos | Sale más dinero del que entra |
| Mantenerse | Llegas a fin de mes, pero con muy poco margen |
| Pagar deudas | Te conviene bajar primero la deuda cara |
| Ahorrar | Te falta ahorro para imprevistos, o necesitarás el dinero pronto |
| Invertir | Tienes margen y tu ahorro para imprevistos está completo |

Cuando sigas el plan, marca «Cumplí el plan». Si después cambias el presupuesto o el test y la recomendación pasa a ser otra, la marca se quita. Si al mes siguiente la recomendación es la misma, verás «Mantente como vienes».

## Buscar un mes

Escribe un mes o una palabra de tu nota en el buscador, o filtra por recomendación y por estado del plan. Se muestran cinco meses por página.

![Lista filtrada por la recomendación «Ajustar gastos»](docs/capturas/06-filtros.png)

La dirección del navegador guarda tu búsqueda: puedes añadirla a favoritos, y el botón «atrás» vuelve a la búsqueda anterior.

## Cambiar o eliminar un presupuesto

- Para cambiarlo, pulsa «Editar», corrige y guarda.
- Para eliminarlo, pulsa «Eliminar» y confirma. No se puede deshacer.

![Pregunta de confirmación antes de eliminar](docs/capturas/07-eliminar.png)

## Usarla sin ratón

Avanza con Tab y retrocede con Mayús + Tab. Un borde grueso muestra dónde estás. Usa la barra espaciadora para marcar casillas, las flechas para elegir entre opciones, Intro para pulsar botones y Escape para cerrar la pregunta de eliminar.

## Errores comunes y qué hacer

| Qué ves | Qué hacer |
| --- | --- |
| «Escribe un número entero…» en rojo | Quita los centavos y las letras. Si no hay nada que anotar, pon 0 |
| «Ya tienes un presupuesto para ese mes» | Vuelve a la lista y edita el que existe, o elige otro mes |
| «No se guardó el cambio y lo dejamos como estaba» | Vuelve a marcar la casilla. Si también está marcado «Modo demostración», desmárcalo |
| «No pudimos confirmar el cambio» | Se cortó la conexión. Pulsa «Reintentar» si aparece y mira si la casilla quedó marcada |
| «No pudimos conectar con el servidor» | La app está apagada. Pide que la enciendan y pulsa «Reintentar» |
| «Las recomendaciones son provisionales» | Te falta el test de riesgo. Hazlo para que se ajusten a ti |
| «Ningún presupuesto coincide con estos filtros» | Pulsa «Quitar filtros» |

Así se ve un formulario con errores. La app te lleva al primer campo que debes corregir:

![Formulario con los campos por corregir marcados en rojo](docs/capturas/03-error-en-campo.png)

Y así, un cambio que no se pudo guardar:

![Aviso rojo de cambio no guardado](docs/capturas/08-error-al-guardar.png)
