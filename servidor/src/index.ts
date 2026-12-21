import { fileURLToPath } from 'node:url';
import { crearAlmacen } from './almacen.ts';
import { crearApp } from './app.ts';

const ruta = (relativa: string) => fileURLToPath(new URL(relativa, import.meta.url));

// Sin contraseñas, la app solo escucha en esta computadora. Abrirla a la red tiene que ser una decisión.
const anfitrion = process.env.ANFITRION ?? '127.0.0.1';
const puerto = Number(process.env.PUERTO ?? 3000);
const almacen = crearAlmacen(process.env.DATOS ?? ruta('../../datos/brujula.db'));
const app = crearApp({
  almacen,
  simularFallos: process.env.SIMULAR_FALLOS !== 'no',
  estaticos: ruta('../../cliente/dist'),
});

app.listen(puerto, anfitrion, (error) => {
  if (error) {
    console.error(`No se pudo abrir el puerto ${puerto}: ${error.message}. Prueba con PUERTO=3001 npm start`);
    process.exit(1);
  }
  console.log(`Brújula lista en http://localhost:${puerto}`);
});
