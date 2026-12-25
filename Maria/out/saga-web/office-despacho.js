// Timestamp: 2026-12-25 | Version: 1.2.0 | Author & Credits: https://www.alawise.es/1-s
// Track manual review independently from actual acceptance tests.
'use strict';
const key='t42.office.control.1.2';
const checks=[...document.querySelectorAll('[data-tarea]')];
const count=document.getElementById('count'),progress=document.getElementById('progress');
let saved=[];
try{const a=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(a))saved=a}catch{}
for(const x of checks)x.checked=saved.includes(x.dataset.tarea);
function actualizar(){
 const ids=checks.filter(x=>x.checked).map(x=>x.dataset.tarea);
 progress.value=ids.length;count.textContent=ids.length+' de '+checks.length+' revisadas';
 try{localStorage.setItem(key,JSON.stringify(ids))}catch{count.append(' · almacenamiento temporal')}
}
checks.forEach(x=>x.addEventListener('change',actualizar));
actualizar();
document.getElementById('copy-checks').onclick=()=>{
 const txt='Mama Office 1.2 · revisión manual\n'+checks.map(x=>(x.checked?'[x] ':'[ ] ')+x.parentElement.textContent.trim()).join('\n');
 const url=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='t42-control-1.2.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
};
