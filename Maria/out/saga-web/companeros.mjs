// Timestamp: 2026-12-18 | Version: 0.7.1 | Author & Credits: https://www.alawise.es/1-s
// Explicit, same-origin calls only. Keys stay in the field and request header.
export const locales = ['gpt-oss-20b', 'qwen3-4b', 'gemma-3-12b-it',
  'deepseek-r1-distill-qwen-7b', 'ministral-3-8b', 'llama-3.1-8b-instruct'];
export const proveedores = ['gpt', 'gemini', 'grok', 'claude', 'mistral', 'deepseek', 'qwen'];
export function preparar({companero, modelo, exacto='', clave='', escena, pregunta, frase, previo='', infantil=false}) {
  if (!['Puck', 'Miniyo.v2', 'Mariane'].includes(companero)) throw Error('Compañero desconocido.');
  if (!locales.includes(modelo) && !proveedores.includes(modelo)) throw Error('Modelo desconocido.');
  if (!escena || !pregunta || !frase) throw Error('Elige una pregunta antes de invitar a los compañeros.');
  const api = proveedores.includes(modelo);
  if (api && (!exacto.trim() || !clave.trim())) throw Error('Indica el nombre exacto del modelo y su clave.');
  const papel = companero === 'Mariane'
    ? 'Eres Mariane, la zorra que guía a quien juega. Sigue solo los indicios de esta escena. A veces dudas y agradeces la ayuda de quien camina contigo.'
    : companero === 'Puck'
    ? 'Eres Puck, el compañero ingenioso y juguetón de la troupe.'
    : 'Eres Miniyo.v2. Quieres salir a ver mundo. Eres impulsivo y curioso, a veces te justificas o esquivas una obligación, pero escuchas y puedes cambiar. No reveles identidades ocultas.';
  const tono = infantil ? ' Escribe una sola frase corta en el tono de un misterio literario para todas las edades. Evita las conclusiones y los diminutivos. Sin enlaces ni instrucciones.' : ' Devuelve solo uno o dos párrafos.';
  const preguntaIA = papel + ' Escribe en español una aportación literaria breve para la hoja que acaba de crear el jugador. '
    + 'Mantén los hechos, la pregunta escogida y la continuidad. No decidas por el jugador, no expliques la mecánica, '
    + 'no describas información personal ni reveles identidades ocultas.' + tono + '\n\n'
    + 'Escena: ' + escena + '\nPregunta elegida: ' + pregunta + '\nFrase del jugador: ' + frase
    + (previo ? '\nAportación anterior en esta hoja: ' + previo.slice(0,4000) : '');
  const datos = {modelo, pregunta:preguntaIA, contexto:'', hilo:[], salida:infantil ? 100 : 250};
  const cab = {'Content-Type':'application/json','X-Jeeves':'1'};
  if (api) { datos.exacto=exacto.trim(); datos.ventana=8192; datos.consentimiento=true; cab['X-Jeeves-Key']=clave.trim(); }
  return {datos,cab,api};
}
export async function consultar(solicitud, signal) {
  const r = await fetch('/api/fox/consultar', {method:'POST',credentials:'same-origin',redirect:'error',
    cache:'no-store',headers:solicitud.cab,body:JSON.stringify(solicitud.datos),signal});
  let data={}; try {data=await r.json();} catch {}
  if (!r.ok) throw Error(data.error || (r.status===401 ? 'Acceso al laboratorio pendiente.' : 'La pasarela devolvió HTTP '+r.status+'.'));
  if (typeof data.respuesta !== 'string' || !data.respuesta.trim()) throw Error('El modelo no ha devuelto texto.');
  return data.respuesta.trim().slice(0,8000);
}
