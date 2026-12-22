import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { connect, createServer, type AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { expect, it, onTestFinished } from 'vitest';

/** Arranca el servidor de verdad, como `npm start`, con una base en memoria. */
function arrancar(puerto: number) {
  // Sin ANFITRION heredado: se prueba el valor por defecto.
  const entorno: NodeJS.ProcessEnv = { ...process.env, PUERTO: String(puerto), DATOS: ':memory:' };
  delete entorno.ANFITRION;
  const proceso = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: entorno,
  });
  onTestFinished(() => {
    proceso.kill();
  });
  let salida = '';
  const anotar = (trozo: Buffer) => {
    salida += trozo.toString();
  };
  proceso.stdout.on('data', anotar);
  proceso.stderr.on('data', anotar);
  return { proceso, salida: () => salida };
}

async function ocuparPuerto() {
  const servidor = createServer().listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  return { servidor, puerto: (servidor.address() as AddressInfo).port };
}

const responde = (direccion: string, puerto: number) =>
  new Promise<boolean>((resolver) => {
    const enchufe = connect({ host: direccion, port: puerto, timeout: 1000 });
    const terminar = (abierto: boolean) => () => {
      enchufe.destroy();
      resolver(abierto);
    };
    enchufe.on('connect', terminar(true)).on('error', terminar(false)).on('timeout', terminar(false));
  });

// Las fe80:: necesitan indicar la interfaz para conectar.
const otrasDirecciones = Object.values(networkInterfaces())
  .flatMap((interfaz) => interfaz ?? [])
  .map((i) => i.address)
  .filter((d) => d !== '127.0.0.1' && !d.startsWith('fe80'));

it.skipIf(otrasDirecciones.length === 0)('por defecto solo responde en esta computadora', { timeout: 20_000 }, async () => {
  const { servidor, puerto } = await ocuparPuerto();
  servidor.close();
  await once(servidor, 'close');
  const { salida } = arrancar(puerto);
  await expect.poll(salida, { timeout: 15_000 }).toContain('Brújula lista');
  expect(await responde('127.0.0.1', puerto)).toBe(true);
  const abiertas = await Promise.all(otrasDirecciones.map((d) => responde(d, puerto)));
  expect(abiertas).not.toContain(true);
});

it('con el puerto ocupado termina y dice cómo usar otro', { timeout: 20_000 }, async () => {
  const { servidor, puerto } = await ocuparPuerto();
  onTestFinished(() => {
    servidor.close();
  });
  const { proceso, salida } = arrancar(puerto);
  const [codigo] = (await once(proceso, 'close')) as [number | null];
  expect(codigo).toBe(1);
  expect(salida()).toContain('PUERTO=3001 npm start');
});
