import { Fragment, useEffect, useRef } from 'react';
import { sx } from '../lib/sx.js';

/** Convierte **negrita** en <strong>. Todo lo demás se muestra como texto (sin HTML). */
function enLinea(texto) {
  return texto.split(/(\*\*[^*]+\*\*)/g).map((trozo, i) =>
    /^\*\*[^*]+\*\*$/.test(trozo) ? <strong key={i}>{trozo.slice(2, -2)}</strong> : <Fragment key={i}>{trozo}</Fragment>
  );
}

/**
 * Renderizador mínimo del texto que devuelve el modelo: títulos (#), listas (- * 1.),
 * negrita y tablas (se muestran tal cual, con desplazamiento horizontal).
 * Se construye con elementos de React, nunca con innerHTML.
 */
function Contenido({ texto }) {
  const lineas = String(texto || '').replace(/\r/g, '').split('\n');
  const bloques = [];
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i];
    if (!l.trim()) { i += 1; continue; }

    if (/^\s*\|/.test(l)) {
      const tabla = [];
      while (i < lineas.length && /^\s*\|/.test(lineas[i])) tabla.push(lineas[i++]);
      bloques.push(<pre key={bloques.length} style={sx('margin: 0; overflow-x: auto; font-size: 14px; line-height: 1.5; font-family: ui-monospace, Menlo, Consolas, monospace')}>{tabla.join('\n')}</pre>);
      continue;
    }
    const titulo = l.match(/^\s{0,3}#{1,6}\s+(.*)$/);
    if (titulo) {
      bloques.push(<p key={bloques.length} style={sx('margin: 0; font-size: 17px; line-height: 1.4; font-weight: 800')}>{enLinea(titulo[1])}</p>);
      i += 1;
      continue;
    }
    const item = /^\s*([-*•]|\d+[.)])\s+/;
    if (item.test(l)) {
      const ordenada = /^\s*\d/.test(l);
      const items = [];
      while (i < lineas.length && item.test(lineas[i])) items.push(lineas[i++].replace(item, ''));
      const Lista = ordenada ? 'ol' : 'ul';
      bloques.push(
        <Lista key={bloques.length} style={sx('margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 6px; font-size: 16px; line-height: 1.55')}>
          {items.map((t, k) => <li key={k}>{enLinea(t)}</li>)}
        </Lista>
      );
      continue;
    }
    const parrafo = [];
    while (i < lineas.length && lineas[i].trim() && !/^\s*\|/.test(lineas[i]) && !item.test(lineas[i]) && !/^\s{0,3}#{1,6}\s/.test(lineas[i])) parrafo.push(lineas[i++]);
    bloques.push(<p key={bloques.length} style={sx('margin: 0; font-size: 16px; line-height: 1.6')}>{enLinea(parrafo.join(' '))}</p>);
  }
  return <>{bloques}</>;
}

/**
 * Burbuja del asistente. Estados: pendiente (esperando respuesta), respuesta (ia) y error.
 * mensaje: { ia?: true, pendiente?: true, error?: true, texto: string }
 */
export default function MensajeIA({ mensaje }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && ref.current.scrollIntoView) ref.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [mensaje.pendiente, mensaje.error]);

  const error = Boolean(mensaje.error);
  return (
    <div ref={ref} style={sx('display: flex; justify-content: flex-start; align-items: flex-start; gap: 12px')}>
      <span aria-hidden="true" style={sx('flex: none; width: 40px; height: 40px; border-radius: 12px; background: #FF051E; color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800')}>
        IA
      </span>
      <div
        role={error ? 'alert' : undefined}
        aria-live={mensaje.pendiente ? 'polite' : undefined}
        style={sx(
          'flex: 0 1 940px; min-width: 0; border-radius: 4px 18px 18px 18px; padding: 18px 22px; display: flex; flex-direction: column; gap: 12px; box-sizing: border-box; ' +
            (error ? 'background: #FDECEE; border: 1px solid #FF051E; color: #8A1428' : 'background: #FFFFFF; border: 1px solid #F1E4D3')
        )}
      >
        {mensaje.pendiente ? (
          <p style={sx('margin: 0; font-size: 16px; color: #A1434F')}>El asistente está preparando su respuesta…</p>
        ) : error ? (
          <p style={sx('margin: 0; font-size: 16px; line-height: 1.5; font-weight: 600')}>{mensaje.texto}</p>
        ) : (
          <Contenido texto={mensaje.texto} />
        )}
      </div>
    </div>
  );
}
