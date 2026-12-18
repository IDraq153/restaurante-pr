import { useEffect, useMemo, useRef, useState } from 'react';
import { Boton, Interruptor, Aviso, Encabezado, Desplegable, TextoFundido, useDestello } from '../../../ui';
import { obtenerHorario, guardarHorario } from '../../../api/local-datos';
import './Horario.css';

function aMin(h) {
  const [a, b] = String(h || '').split(':').map(Number);
  return a * 60 + (b || 0);
}

function errorDeFila(f) {
  if (f.cerrado) return '';
  if (!f.abre || !f.cierra) return 'Pon la hora de apertura y de cierre';
  if (aMin(f.cierra) <= aMin(f.abre)) return 'La hora de cierre debe ser después de la apertura';
  return '';
}

const mismo = (a, b) => a.cerrado === b.cerrado && (a.cerrado || (a.abre === b.abre && a.cierra === b.cierra));

// "Lunes a sábado de 12:00 a 16:00. Domingo cerrado."
function resumen(filas) {
  const grupos = [];
  filas.forEach((f) => {
    const ult = grupos[grupos.length - 1];
    if (ult && mismo(ult.f, f)) ult.fin = f.dia;
    else grupos.push({ f, ini: f.dia, fin: f.dia });
  });
  return grupos
    .map((g) => {
      const dias = g.ini === g.fin ? g.ini : `${g.ini} a ${g.fin.toLowerCase()}`;
      return g.f.cerrado ? `${dias} cerrado.` : `${dias} de ${g.f.abre} a ${g.f.cierra}.`;
    })
    .join(' ')
    .replace(/(^|\. )([a-záéíóú])/g, (m, p, l) => p + l.toUpperCase());
}

// Fila de un día. Las horas se pliegan al pasar a Cerrado y la fila hace un destello si cambia desde fuera.
function FilaDia({ f, i, err, intento, guardado, cambiar, copiarALunesSabado, destello }) {
  const flash = useDestello(destello);
  const muestraError = !f.cerrado && err && (intento || f.abre !== guardado[i].abre || f.cierra !== guardado[i].cierra);
  return (
    <li className={`hor-fila ${flash}`.trim()}>
      <div className="hor-fila-cab">
        <h2 className="hor-dia">{f.dia}</h2>
        <Interruptor
          activo={!f.cerrado}
          onCambio={(v) => cambiar(i, { cerrado: !v })}
          textoActivo="Abierto"
          textoInactivo="Cerrado"
          etiqueta={`${f.dia}: abierto o cerrado`}
        />
      </div>
      <Desplegable abierto={!f.cerrado}>
        <div className="hor-horas">
          <label className="hor-hora">
            <span>Abre</span>
            <input type="time" value={f.abre} onChange={(e) => cambiar(i, { abre: e.target.value })} aria-invalid={intento && err ? 'true' : undefined} />
          </label>
          <label className="hor-hora">
            <span>Cierra</span>
            <input type="time" value={f.cierra} onChange={(e) => cambiar(i, { cierra: e.target.value })} aria-invalid={intento && err ? 'true' : undefined} />
          </label>
        </div>
      </Desplegable>
      <Desplegable abierto={!!muestraError}>
        <p className="hor-error" role="alert">{err || '\u00a0'}</p>
      </Desplegable>
      {i === 0 && (
        <Boton variante="secundario" onClick={copiarALunesSabado} className="hor-copiar">
          Usar este horario de lunes a sábado
        </Boton>
      )}
    </li>
  );
}

export default function Horario() {
  const [guardado, setGuardado] = useState(() => obtenerHorario());
  const [filas, setFilas] = useState(() => obtenerHorario());
  const [intento, setIntento] = useState(false);
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });

  const cambios = useMemo(() => JSON.stringify(filas) !== JSON.stringify(guardado), [filas, guardado]);
  const errores = filas.map(errorDeFila);

  useEffect(() => {
    if (!cambios) return undefined;
    const f = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [cambios]);

  const [destellos, setDestellos] = useState(() => filas.map(() => 0));
  const cambiar = (i, parte) => setFilas((fs) => fs.map((f, k) => (k === i ? { ...f, ...parte } : f)));

  const copiarALunesSabado = () => {
    const l = filas[0];
    // Solo destellan las filas que realmente cambian.
    setDestellos((d) => d.map((n, k) => (k > 0 && k < 6 && !mismo(filas[k], l) ? n + 1 : n)));
    setFilas((fs) => fs.map((f, k) => (k > 0 && k < 6 ? { ...f, abre: l.abre, cierra: l.cierra, cerrado: l.cerrado } : f)));
    setAviso({ texto: 'Listo. Ahora revisa y toca "Guardar horario".', tipo: 'ok' });
  };

  const guardar = () => {
    setIntento(true);
    if (errores.some(Boolean)) {
      setAviso({ texto: 'Revisa las horas marcadas en rojo.', tipo: 'error' });
      return;
    }
    if (guardarHorario(filas)) {
      setGuardado(filas);
      setIntento(false);
      setAviso({ texto: 'Horario guardado', tipo: 'ok' });
    } else {
      setAviso({ texto: 'No se pudo guardar. Intenta otra vez.', tipo: 'error' });
    }
  };

  return (
    <div className="hor">
      <Encabezado titulo="Horario" frase="Dile a tus clientes cuándo atiendes." />
      <section className="hor-resumen" aria-label="Así lo verá el cliente">
        <p className="hor-resumen-pre">Así lo verá el cliente</p>
        <p className="hor-resumen-txt"><TextoFundido>{resumen(filas)}</TextoFundido></p>
      </section>

      <ul className="hor-lista">
        {filas.map((f, i) => (
          <FilaDia key={f.dia} f={f} i={i} err={errorDeFila(f)} intento={intento} guardado={guardado}
            cambiar={cambiar} copiarALunesSabado={copiarALunesSabado}
            destello={destellos[i]} />
        ))}
      </ul>

      <div className="hor-barra">
        <Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={() => setAviso({ texto: '', tipo: 'ok' })} />
        <Desplegable abierto={cambios} variante="abajo">
          <div className="hor-barra-in">
            <Boton onClick={guardar} className="hor-guardar">Guardar horario</Boton>
          </div>
        </Desplegable>
      </div>
    </div>
  );
}
