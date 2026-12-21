export function Cargando({ texto }: { texto: string }) {
  return (
    <p className="estado" role="status">
      <span className="girador" aria-hidden="true" />
      {texto}
    </p>
  );
}

export function ErrorConReintento({ mensaje, alReintentar }: { mensaje: string; alReintentar: () => void }) {
  return (
    <div className="estado estado-error" role="alert">
      <p>{mensaje}</p>
      <button type="button" className="boton" onClick={alReintentar}>
        Reintentar
      </button>
    </div>
  );
}
