// Timestamp: 2026-12-18 | Version: 0.7.1 | Author & Credits: https://www.alawise.es/1-s
import {cols} from './motor.mjs';

// Selecting a destination narrows the available questions. Only a confirmed
// question commits both the move and the passage, even on a touch screen.
export function mesa(crear,filtrar){
  const raiz=document.getElementById('mesa');
  const marco=crear('div','','marco');
  const tablero=crear('div');
  tablero.id='tablero';
  tablero.setAttribute('role','group');
  tablero.setAttribute('aria-label','Jardín de ocho por ocho');
  const filas=crear('div','','eje rangos'),columnas=crear('div','','eje col');
  filas.setAttribute('aria-hidden','true');
  columnas.setAttribute('aria-hidden','true');
  const celdas=new Map();
  for(const c of cols)columnas.append(crear('span',c));
  for(let y=8;y>0;y--){
    filas.append(crear('span',String(y)));
    for(const [x,c] of [...cols].entries()){
      const el=crear('div','','celda'+((x+y)%2?' par':''));
      celdas.set(c+y,el);
      tablero.append(el);
    }
  }
  const fichas=Array.from({length:5},(_,i)=>{
    const f=crear('span',i?'♞':'','ficha '+(i?'guardia':'zorro'));
    f.setAttribute('role','img');
    tablero.append(f);
    return f;
  });
  marco.append(tablero,filas,columnas);
  const guia=crear('p','','guia');
  guia.setAttribute('aria-live','polite');
  raiz.append(marco,guia);
  return (datos,vista,filtro)=>{
    const {tab,pag}=datos;
    const ult=datos.hojas.at(-1);
    const mov=vista==='pregunta'?pag?.libres||[]:[];
    const huellas=new Set(datos.hojas.map(h=>h.origen));
    for(const [p,el] of celdas){
      el.replaceChildren();
      el.classList.toggle('rastro',huellas.has(p));
      el.classList.toggle('desde',tab.paso?.orig===p);
      if(mov.includes(p)){
        const btn=crear('button','','luz');
        btn.type='button';
        btn.title='Elegir la diagonal de '+p;
        btn.setAttribute('aria-label','Mover a '+p+' · ver preguntas');
        btn.setAttribute('aria-pressed',String(p===filtro));
        btn.onclick=()=>filtrar(p===filtro?'':p);
        el.append(btn);
      }
    }
    [tab.pos,...tab.guardia].forEach((p,i)=>{
      fichas[i].style.transform='translate('+(12.5+125*cols.indexOf(p[0]))+'%, '+(12.5+125*(8-Number(p[1])))+'%)';
      fichas[i].setAttribute('aria-label',(i?'Guardia '+i:'Mariane')+' en '+p);
    });
    if(tab.pos[1]==='8')guia.textContent='Mariane ha cruzado la verja por '+tab.pos+'.';
    else if(vista==='respuesta')guia.textContent='Mariane avanza de '+ult.origen+' a '+tab.pos+'. '+(tab.paso?'La guardia pasa de '+tab.paso.orig+' a '+tab.paso.fin+'.':'La guardia espera.');
    else if(filtro)guia.textContent='Destino '+filtro+' · Elige una pregunta para confirmar el paso.';
    else guia.textContent='Mariane está en '+tab.pos+'. Elige una pregunta para avanzar o toca una casilla iluminada para ver sus opciones.';
  };
}
