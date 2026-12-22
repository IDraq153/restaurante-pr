import { useCallback, useState } from 'react';
import { Boton, Interruptor, Aviso, Encabezado, Desplegable, TextoFundido, useDestello, useCambiosSinGuardar } from '../../../ui';
import { obtenerHorario, guardarHorario } from '../../../api/local-datos';
import { useCarga, Esqueleto, ErrorCarga, enfocar } from '../Micarta/Comun';
import './Horario.css';

function aMin(h) {
  const [a, b] = String(h || '').split(':').map(Number);
  return a * 60 + (b || 0);
}

// "12:00" -> "12 pm", "16:30" -> "4:30 pm"
function hora12(h) {
  if (!h) return '';
  const [a, b] = h.split(':').map(Number);
  return `${a % 12 || 12}${b ? `:${String(b).padStart(2, '0')}` : ''} ${a < 12 ? 'am' : 'pm'}`;
}

const rango = (f) => (f.abre && f.cierra ? `${hora12(f.abre)} a ${hora12(f.cierra)}` : 'Faltan las horas');

function errorDeFila(f) {
  if (f.cerrado) return '';
  if (!f.abre || !f.cierra) return 'Pon la hora de apertura y de cierre';
  if (aMin(f.cierra) <= aMin(f.abre)) return 'La hora de cierre debe ser después de la apertura';
  return '';
}

const mismo = (a, b) => a.cerrado === b.cerrado && (a.cerrado || (a.abre === b.abre && a.cierra === b.cierra));

// ["Lunes a sábado de 12 pm a 4 pm.", "Domingo cerrado."]
function resumen(filas) {
  const grupos = [];
  filas.forEach((f) => {
    const ult = grupos[grupos.length - 1];
    if (ult && mismo(ult.f, f)) ult.fin = f.dia;
    else grupos.push({ f, ini: f.dia, fin: f.dia });
  });
  return grupos.map((g) => {
    const dias = g.ini === g.fin ? g.ini : `${g.ini} a ${g.fin.toLowerCase()}`;
    return g.f.cerrado ? `${dias} cerrado.` : `${dias} de ${rango(g.f)}.`;
  });
}

function FilaDia({ f, i, abierta, destello, alternar, cambiar, copiar }) {
  const flash = useDestello(destello);
  const err = errorDeFila(f);
  const id = `hor-${i}`;
  return (
    <li className={`hor-fila ${flash}`.trim()}>
      <div className="hor-fila-cab">
        <button type="button" id={`${id}-fila`} className="hor-tocar" aria-expanded={abierta} onClick={() => alternar(i)}>
          <span className="hor-dia">{f.dia}</span>
          <span className={`hor-rango${err ? ' hor-rango--error' : ''}`}>
            <TextoFundido>{f.cerrado ? 'No atiendes' : err ? 'Revisa las horas' : rango(f)}</TextoFundido>
          </span>
        </button>
        <Interruptor
          activo={!f.cerrado}
          onCambio={(v) => cambiar(i, { cerrado: !v, ...(v && { abre: f.abre || '12:00', cierra: f.cierra || '16:00' }) })}
          textoActivo="Abierto"
          textoInactivo="Cerrado"
          etiqueta={`${f.dia}: abierto o cerrado`}
        />
      </div>
      <Desplegable abierto={abierta}>
        {f.cerrado ? <p className="hor-nota">Este día está cerrado. Actívalo para poner sus horas.</p> : (
          <div className="hor-detalle">
            <div className="hor-horas">
              {[['abre', 'Abre'], ['cierra', 'Cierra']].map(([campo, etiqueta]) => (
                <label key={campo} className="hor-hora">
                  <span>{etiqueta}</span>
                  <input id={`${id}-${campo}`} type="time" value={f[campo]} onChange={(e) => cambiar(i, { [campo]: e.target.value })}
                    aria-invalid={err ? 'true' : undefined} aria-describedby={err ? `${id}-error` : undefined} />
                </label>
              ))}
            </div>
            {err && <p id={`${id}-error`} className="hor-error" role="alert">{err}</p>}
            <div className="hor-atajos">
              <Boton variante="secundario" disabled={!!err} onClick={() => copiar(i, 6)}>Usar este horario de lunes a sábado</Boton>
              <Boton variante="secundario" disabled={!!err} onClick={() => copiar(i, 7)}>Todos los días</Boton>
            </div>
          </div>
        )}
      </Desplegable>
    </li>
  );
}

function Editor({ inicial }) {
  const [guardado, setGuardado] = useState(inicial);
  const [filas, setFilas] = useState(inicial);
  const [abierta, setAbierta] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState({ texto: '', tipo: 'ok' });
  const [destellos, setDestellos] = useState(() => inicial.map(() => 0));
  const cerrarAviso = useCallback(() => setAviso({ texto: '', tipo: 'ok' }), []);

  const hayCambios = JSON.stringify(filas) !== JSON.stringify(guardado);
  useCambiosSinGuardar(hayCambios);

  const cambiar = (i, parte) => setFilas((fs) => fs.map((f, k) => (k === i ? { ...f, ...parte } : f)));

  const copiar = (i, hasta) => {
    const l = filas[i];
    // Solo destellan las filas que realmente cambian.
    setDestellos((d) => d.map((n, k) => (k < hasta && !mismo(filas[k], l) ? n + 1 : n)));
    setFilas((fs) => fs.map((f, k) => (k < hasta ? { ...f, abre: l.abre, cierra: l.cierra, cerrado: l.cerrado } : f)));
    setAviso({ texto: 'Listo. Falta tocar "Guardar horario".', tipo: 'ok' });
  };

  const guardar = async () => {
    const malo = filas.findIndex((f) => errorDeFila(f));
    if (malo >= 0) {
      setAbierta(malo);
      setAviso({ texto: `Revisa las horas del ${filas[malo].dia.toLowerCase()}.`, tipo: 'error' });
      enfocar(`hor-${malo}-${filas[malo].abre ? 'cierra' : 'abre'}`);
      return;
    }
    const enviado = filas;
    setGuardando(true);
    try {
      const nuevo = await guardarHorario(enviado);
      setGuardado(nuevo);
      setFilas((fs) => (fs === enviado ? nuevo : fs));
      setAviso({ texto: 'Horario guardado', tipo: 'ok' });
    } catch (e) {
      setAviso({ texto: `No se guardó. ${e.message}`, tipo: 'error' });
    }
    setGuardando(false);
  };

  return (
    <>
      <section className="hor-resumen" aria-label="Así lo verá el cliente">
        <p className="hor-resumen-pre">Así lo verá el cliente</p>
        <p className="hor-resumen-txt">
          {resumen(filas).map((linea, i) => <span key={i}><TextoFundido>{linea}</TextoFundido></span>)}
        </p>
      </section>

      <ul className="hor-lista">
        {filas.map((f, i) => (
          <FilaDia key={f.dia} f={f} i={i} abierta={abierta === i} destello={destellos[i]}
            alternar={(k) => setAbierta((a) => (a === k ? null : k))} cambiar={cambiar} copiar={copiar} />
        ))}
      </ul>

      <div className="hor-barra">
        <Aviso mensaje={aviso.texto} tipo={aviso.tipo} onCerrar={cerrarAviso} ms={aviso.tipo === 'error' ? 8000 : 3000} />
        <Desplegable abierto={hayCambios} variante="abajo">
          <div className="hor-barra-in">
            <Boton onClick={guardar} disabled={guardando} className="hor-guardar">{guardando ? 'Guardando...' : 'Guardar horario'}</Boton>
          </div>
        </Desplegable>
      </div>
    </>
  );
}

export default function Horario() {
  const { datos, error, reintentar } = useCarga(obtenerHorario);
  return (
    <div className="hor">
      <Encabezado titulo="Horario" frase="Toca un día para cambiar sus horas." />
      {error ? <ErrorCarga mensaje={error} onReintentar={reintentar} />
        : datos ? <Editor inicial={datos} />
          : <Esqueleto filas={7} />}
    </div>
  );
}
