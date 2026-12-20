// Almacenamiento por registro. Las fotos se mantienen fuera de localStorage.
const profileKey='just-us-profile-v2', profilesKey='just-us-demo-profiles';
let database, temporary=false, localMemoryCount=0;
function openStore(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('just-us-v2',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('items',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function transaction(rows){
  if(!database)return Promise.resolve(records);
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('items',rows?'readwrite':'readonly');
    const store=tx.objectStore('items');
    let read;
    if(rows) rows.forEach(row=>store.put(row));
    else read=store.getAll();
    tx.oncomplete=()=>resolve(read?.result);
    tx.onabort=()=>reject(Error('No se pudo guardar. Revisa el espacio disponible.'));
  });
}
function localProfiles(){
  const custom=JSON.parse(localStorage.getItem(profilesKey)||'{}');
  return ['josue','ruth'].map(id=>({name:id==='josue'?'Josue':'Ruth',...custom[id],id}));
}
function changeProfile(id){
  members=localProfiles();
  user=members.find(m=>m.id===id)||members[0];
  localStorage.setItem(profileKey,user.id);
  closeModal();render();
}
async function bootLocal(){
  try{
    database=await openStore();
    records=await transaction();
    if(!records.length&&localStorage.getItem(key)&&!localStorage.getItem('ju-migrated')){
      const old=JSON.parse(localStorage.getItem(key));
      await transaction(old);records=old;localStorage.setItem('ju-migrated','yes');
    }
  }catch(e){temporary=true;database=null}
  changeProfile(localStorage.getItem(profileKey));
  window.addEventListener('focus',async()=>{
    if(!database||busy||modalRoot.childElementCount||view==='settings')return;
    records=await transaction();render();
  });
}
function switcher(){
  modal('¿Quién escribe?', '<div class="stack">'+members.map(m=>btn(m.name,'choose-profile',user.id===m.id?'soft':'',user.id===m.id?'check':'',m.id)).join('')+
  '<small>El perfil identifica tus reseñas en este navegador. Cualquier persona con acceso al dispositivo puede cambiarlo.</small></div>');
}
function plainRecord(r){
  if(!r||!/^[-a-zA-Z0-9]{1,80}$/.test(r.id)||!['event','plan','photo','date','review','settings'].includes(r.kind))throw Error('Registro inválido.');
  const d=r.data;
  if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Datos inválidos.');
  if(['date','event','plan'].includes(r.kind)&&typeof d.name!=='string')throw Error('Falta un nombre.');
  if(d.date&&!/^\d{4}-\d\d-\d\d$/.test(d.date))throw Error('Fecha inválida.');
  if(r.kind==='photo'&&!/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(d.src||''))throw Error('Faltan imágenes en la copia.');
  for(const field of ['dateId','eventId','coverId'])if(d[field]&&!/^[a-zA-Z0-9-]{1,80}$/.test(d[field]))throw Error('Enlace inválido.');
  if(r.kind==='settings'&&(!['types','criteria','categories','colors'].every(k=>Array.isArray(d[k])&&d[k].every(x=>typeof x==='string'))||typeof d.name!=='string'))throw Error('Ajustes incompatibles.');
  return {...r,created_by:r.created_by==='ruth'?'ruth':'josue',updated_at:r.updated_at||'1970-01-01T00:00:00Z'};
}
async function mergeLocal(file){
  const source=JSON.parse(await file.text());
  if(![1,2].includes(source.version)||!Array.isArray(source.records))throw Error('Copia incompatible.');
  const changes=new Map(),pool=new Map(records.map(x=>[x.id,x]));
  for(const item of source.records){
    const r=plainRecord(item);
    if(r.deleted_at)continue;
    const old=pool.get(r.id)||[...pool.values()].find(x=>x.kind===r.kind&&(r.kind==='settings'||(r.kind==='review'&&x.created_by===r.created_by&&x.data.dateId===r.data.dateId)));
    if(old){
      if(old.kind!==r.kind||old.deleted_at||old.updated_at>=r.updated_at)continue;
      r.id=old.id;
    }
    pool.set(r.id,r);changes.set(r.id,r);
  }
  if(!changes.size){notify('Todo está al día.');return}
  if(!confirm('Se agregarán o actualizarán '+changes.size+' elementos. En caso de cambios se conservará la versión más reciente. ¿Continuar?'))return;
  await transaction([...changes.values()]);
  records=[...pool.values()];closeModal();render();notify('Se integraron '+changes.size+' elementos.');
}
function exportLocal(){
  const data={version:2,records:records.filter(r=>!r.deleted_at)};
  saveFile('just-us-'+today()+'.json',new Blob([JSON.stringify(data)],{type:'application/json'}));
}
const $=(q,el=document)=>el.querySelector(q), app=$('#app'), modalRoot=$('#modal-root');
const C=window.JUST_US_CONFIG||{}, LOCAL=C.mode==='local', key='just-us-demo-v1';
const base={name:'Just Us',logo:'R&J',colors:['#c2f5e8','#c2c6f5','#e9c8ef','#efc8ce'],categories:['Cafetería','Restaurante','Cine','Paseo','Actividad','Viaje','En casa','Compras','Otro'],criteria:['Comida o actividad','Ambiente','Servicio','Calidad-precio'],types:['Fecha importante','Próxima cita','Cumpleaños / aniversario','Otro evento']};
const icons={home:'M3 10l9-7 9 7v10H5V10 M9 20v-6h6v6',pin:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1116 0z M12 7a3 3 0 100 6 3 3 0 000-6',calendar:'M5 5h14v16H5z M5 10h14 M8 3v4 M16 3v4',image:'M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M15 8h.01',heart:'M20 8c0-6-8-6-8-1-1-5-9-5-9 1 0 5 9 11 9 11s8-6 8-11z',clock:'M12 3a9 9 0 100 18 9 9 0 000-18 M12 7v5l4 2',settings:'M12 3l2 2 3-1 2 3-1 3 2 2-2 2 1 3-2 3-3-1-2 2-2-2-3 1-2-3 1-3-2-2 2-2-1-3 2-3 3 1z M12 9a3 3 0 100 6 3 3 0 000-6',plus:'M12 5v14 M5 12h14',search:'M10 3a7 7 0 100 14 7 7 0 000-14 M15 15l6 6',more:'M5 12h.01 M12 12h.01 M19 12h.01',close:'M6 6l12 12 M18 6L6 18',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',star:'M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',edit:'M5 16L16 5l3 3L8 19H5z',trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',check:'M5 12l4 4L19 6',upload:'M12 16V4 M7 9l5-5 5 5 M4 15v5h16v-5',logout:'M10 4H4v16h6 M14 8l5 4-5 4 M9 12h10',map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16 M15 5v16',download:'M12 4v12 M7 11l5 5 5-5 M4 18v2h16v-2',list:'M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01',bell:'M6 18h12l-2-4V9a4 4 0 00-8 0v5z M10 21h4',moon:'M20.9 13.4A9 9 0 1 1 10.6 3.1a7 7 0 0 0 10.3 10.3z',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.9 4.9l1.5 1.5 M17.6 17.6l1.5 1.5 M19.1 4.9l-1.5 1.5 M6.4 17.6l-1.5 1.5'};
function ico(n){return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[n]||icons.heart}"/></svg>`}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const fmt=d=>d?new Date(d+'T12:00:00').toLocaleDateString('es-GT',{day:'numeric',month:'long',year:'numeric'}):'';
const short=d=>d?new Date(d+'T12:00:00').toLocaleDateString('es-GT',{day:'numeric',month:'short'}):'';
const sortDate=(a,b)=>(b.data.date||b.created_at||'').localeCompare(a.data.date||a.created_at||'');
let records=[],members=[],user=null,sb=null,view='home',filter='Todas',catFilter='',photoFilter='Todas',month=new Date(),selectedDay=null,draft=null,step=0,settingsDark=localStorage.getItem('just-us-dark')==='true',urlCache=new Map(),leafletPromise=null,mapInstance=null,busy=false,toastTimer=null,authSubscription=null;
let activeSettings=()=>({...base,...(records.find(r=>r.kind==='settings'&&!r.deleted_at)?.data||{})});
function all(k){return records.filter(r=>r.kind===k&&!r.deleted_at)} function get(id){return records.find(r=>r.id===id&&!r.deleted_at)} function author(id){return members.find(u=>u.id===id)?.name||'Miembro'} function dataName(r){return r.data.name||r.data.caption||'Fotografía'}
function notify(t){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),4200)}
function btn(text,action,cls='',icon='',id=''){return `<button type="button" class="btn ${cls}" data-action="${action}" ${id?`data-id="${esc(id)}"`:''}>${icon?ico(icon):''}<span>${esc(text)}</span></button>`}
function iconBtn(icon,action,label,id=''){return `<button type="button" class="btn icon-only ghost" data-action="${action}" ${id?`data-id="${esc(id)}"`:''} aria-label="${esc(label)}" title="${esc(label)}">${ico(icon)}</button>`}
function empty(title,description,icon='heart',button=''){return `<div class="empty">${ico(icon)}<h3>${esc(title)}</h3><p>${esc(description)}</p>${button}</div>`}
function field(label,html,full=false){return `<div class="field ${full?'full':''}"><label>${esc(label)}</label>${html}</div>`}
function input(name,value='',type='text',extra=''){return `<input name="${name}" type="${type}" value="${esc(value)}" ${extra}>`}
function options(values,selected){return values.map(x=>`<option ${x===selected?'selected':''} value="${esc(x)}">${esc(x)}</option>`).join('')}
function select(name,values,selected){return `<select name="${name}">${options(values,selected)}</select>`}
function saveFile(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
async function write(kind,data,id=null,deleted=null){const existing=id&&records.find(r=>r.id===id);const row={id:id||uid(),kind,data,created_by:existing?.created_by||user.id,deleted_at:deleted};if(LOCAL){const prev=records;records=[...records.filter(r=>r.id!==row.id),{...row,created_at:existing?.created_at||new Date().toISOString(),updated_at:new Date().toISOString()}];try{await transaction([records.at(-1)])}catch(e){records=prev;throw e}}else{const q=existing?sb.from('records').update({data:row.data,deleted_at:row.deleted_at}).eq('id',row.id):sb.from('records').insert(row);const {data:out,error}=await q.select().single();if(error)throw error;records=[...records.filter(r=>r.id!==row.id),out]}return row.id}
async function remove(id){const r=get(id);if(!r)return;await write(r.kind,r.data,r.id,new Date().toISOString());notify('Movido a la papelera.');closeModal();render()}
async function refresh(){if(LOCAL||!sb||!user)return;const {data,error}=await sb.from('records').select('*');if(error)throw error;records=data||[];}
async function refreshAndRender(){if(modalRoot.childElementCount||busy||document.activeElement?.matches('input,textarea,select'))return;try{const old=records.map(r=>r.id+':'+r.updated_at).sort().join('|');await refresh();if(old!==records.map(r=>r.id+':'+r.updated_at).sort().join('|'))render()}catch{notify('No se pudo sincronizar. Revisa tu conexión.')}}
async function imgUrl(r){if(LOCAL)return r.data.src||'';if(!r.data.path)return '';let old=urlCache.get(r.data.path);if(old&&old.exp>Date.now())return old.url;const {data,error}=await sb.storage.from('memories').createSignedUrl(r.data.path,1800);if(error)return '';urlCache.set(r.data.path,{url:data.signedUrl,exp:Date.now()+1500000});return data.signedUrl}
function photoImg(r,cls=''){return `<img ${cls?`class="${cls}"`:''} data-photo="${esc(r.id)}" alt="${esc(r.data.caption||'Recuerdo')}" loading="lazy">`}
async function hydrate(){for(const img of document.querySelectorAll('img[data-photo]')){const r=get(img.dataset.photo);if(r){const u=await imgUrl(r);if(u&&img.isConnected)img.src=u}}}
function photosOf(id){return all('photo').filter(p=>p.data.dateId===id)} function coverOf(r){return get(r.data.coverId)||photosOf(r.id)[0]} function reviewsOf(id){return all('review').filter(r=>r.data.dateId===id)} function rating(r){const vals=reviewsOf(r.id).flatMap(x=>Object.values(x.data.ratings||{}).filter(n=>typeof n==='number'));return vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length*10)/10:null}
function typeColor(k){return k==='date'?'var(--mint)':k==='Próxima cita'?'var(--lav)':k==='Cumpleaños / aniversario'?'var(--pink)':'var(--lilac)'}
function linkedDate(event){const r=get(event?.data.dateId);return r?.kind==='date'?r:null}
function dateMilestones(id){return all('event').filter(e=>e.data.dateId===id)}
function groupMemories(list,day=null){
 const entries=[],groups=new Map();
 for(const r of list){
  const date=r.kind==='event'?linkedDate(r):r.kind==='date'?r:null;
  const sameDay=date&&date.data.date===(day||r.data.date)&&date.data.date===r.data.date;
  if(sameDay){
   if(!groups.has(date.id)){const item={r:date,kind:'date',milestones:[]};groups.set(date.id,item);entries.push(item)}
   if(r.kind==='event'){const item=groups.get(date.id);item.milestones.push(r);item.kind=r.data.type}
  }else entries.push({r,kind:r.kind==='event'?r.data.type:r.kind==='plan'?'Próxima cita':r.kind,milestones:[]});
 }
 return entries;
}
function memoryTitle(item){return item.milestones?.map(e=>e.data.name).join(' · ')||item.r.data.name}
function eventsFor(day){
 const dates=all('date').filter(r=>r.data.date===day);
 const events=all('event').filter(r=>r.data.date===day||(r.data.repeat==='yearly'&&day>=r.data.date&&r.data.date.slice(5)===day.slice(5)));
 const plans=all('plan').filter(r=>!r.data.done&&r.data.date===day);
 return groupMemories([...dates,...events,...plans],day);
}
function pendingReminders(){const d=today(),now=new Date();return all('event').filter(r=>{if(r.data.remind===''||r.data.remind==null||!r.data.date)return false;let target=new Date(r.data.date+'T'+(r.data.time||'23:59'));if(r.data.repeat==='yearly'){target.setFullYear(now.getFullYear());if(target<new Date(now.getFullYear(),now.getMonth(),now.getDate()))target.setFullYear(now.getFullYear()+1)}const dayStart=new Date(now.getFullYear(),now.getMonth(),now.getDate());const targetStart=new Date(target.getFullYear(),target.getMonth(),target.getDate());const days=Math.round((targetStart-dayStart)/86400000);return days>=0&&days<=Number(r.data.remind)})}
const nav=[['home','Inicio','home'],['dates','Citas','pin'],['calendar','Calendario','calendar'],['gallery','Galería','image'],['plans','Planes','heart'],['timeline','Nuestra historia','clock'],['settings','Ajustes','settings']];
function avatar(m){const p=get(m.avatar_id);return `<div class="avatar">${p?photoImg(p):esc(m.name[0])}</div>`}
function navButton(n,mobile=false){return `<button class="${mobile?'':'nav-btn'} ${view===n[0]?'active':''}" data-action="nav" data-id="${n[0]}">${ico(n[2])}<span>${n[1]}</span></button>`}
function themeLabel(){return settingsDark?'Activar modo claro':'Activar modo oscuro'}
function themeButton(){return `<button type="button" class="btn icon-only theme-button" data-action="toggle-theme" aria-label="${themeLabel()}" title="${themeLabel()}" aria-pressed="${settingsDark}">${ico(settingsDark?'sun':'moon')}</button>`}
function setTheme(dark){settingsDark=!!dark;localStorage.setItem('just-us-dark',String(settingsDark));applyTheme();document.querySelectorAll('[data-action="toggle-theme"]').forEach(b=>{b.innerHTML=ico(settingsDark?'sun':'moon');b.setAttribute('aria-pressed',String(settingsDark));b.setAttribute('aria-label',themeLabel());b.title=themeLabel()});const toggle=$('#dark-toggle');if(toggle)toggle.checked=settingsDark}
function applyTheme(){const s=activeSettings();['--mint','--lav','--lilac','--pink'].forEach((v,i)=>{const c=s.colors?.[i];if(/^#[0-9a-f]{6}$/i.test(c))document.documentElement.style.setProperty(v,c)});document.documentElement.classList.toggle('dark',settingsDark);document.title=s.name||'Just Us'}
function render(){if(!user)return login();if(mapInstance){mapInstance.remove();mapInstance=null}applyTheme();const s=activeSettings(), title=nav.find(x=>x[0]===view)?.[1]||'Inicio';let body=({home:home,dates:dates,calendar:calendar,gallery:gallery,plans:plans,timeline:timeline,settings:settings})[view]();app.innerHTML=`<div class="app-shell"><aside class="sidebar"><nav class="nav">${nav.map(n=>navButton(n)).join('')}</nav><div class="side-bottom"><div class="profile">${avatar(user)}<div><strong>${esc(user.name)}</strong><br><small>Perfil</small></div></div>${btn(LOCAL?'Cambiar perfil':'Cerrar sesión','logout','ghost',LOCAL?'edit':'logout')}</div></aside><main class="main">${temporary?'<div class="demo-banner">No se pudo abrir el almacenamiento. Exporta una copia antes de cerrar.</div>':LOCAL?'<div class="demo-banner">Modo local · Los cambios se guardan en este navegador.</div>':localMemoryCount?'<div class="migration-notice"><span>Tenemos recuerdos guardados en este dispositivo.</span>'+btn('Sincronizar recuerdos','migrate-local','soft','upload')+btn('Ocultar','hide-migration','ghost')+'</div>':''}<header class="topbar"><div><small>${view==='home'?`Hola, ${esc(user.name)}`:esc(s.name)}</small><h1>${esc(title)}</h1></div><div class="topbar-actions"><span class="mobile-more">${iconBtn('more','more','Más opciones')}</span><div class="top-search"><div class="search-field">${ico('search')}<input id="search-input" type="search" aria-label="Buscar recuerdos" placeholder="Buscar nuestros recuerdos..." autocomplete="off" aria-controls="search-results" aria-expanded="false"></div><div id="search-results" class="search-results search-dropdown" hidden></div></div>${themeButton()}<button class="profile-btn" data-action="logout" aria-label="${LOCAL?'Cambiar perfil':'Cerrar sesión'}" title="${esc(user.name)}">${avatar(user)}</button></div></header>${body}</main><nav class="bottom-nav">${nav.slice(0,5).map(n=>navButton(n,true)).join('')}</nav></div>`;hydrate();if(view==='dates'&&filter==='Mapa')mountDateMap();}
function dateCard(r){const d=r.data, p=coverOf(r), avg=rating(r);return `<article class="card date-card" tabindex="0" role="button" data-action="date-detail" data-id="${r.id}"><div class="cover">${p?photoImg(p):ico('pin')}</div><div class="card-body stack"><div class="row between wrap"><span class="tag mint">${esc(d.category||'Otro')}</span>${d.favorite?'<span aria-label="Favorita">♥</span>':''}</div><h3>${esc(d.name)}</h3><div class="row between"><small>${esc(short(d.date))}</small>${avg===null?'<small>Sin reseñas</small>':`<small>${ico('star')} ${avg}/10</small>`}</div></div></article>`}
function home(){const s=activeSettings(),anniversary=[...all('date'),...all('event')].filter(r=>r.data.date<today()&&r.data.date?.slice(5)===today().slice(5)),d=all('date').sort(sortDate),p=all('photo'),pl=all('plan').filter(r=>!r.data.done),rem=pendingReminders();return `<section class="hero"><div><h1>${esc(s.name.toLowerCase())}.</h1><p>${esc(s.logo)} · Nuestro pequeño mundo</p>${btn('Registrar una cita','new-date','primary','plus')}</div><div class="hero-art"><img src="friends.svg" alt="Dos dinosaurios juntos"></div></section><div class="stats"><div class="stat"><div><strong>${d.length}</strong><small>Citas</small></div>${ico('pin')}</div><div class="stat"><div><strong>${p.length}</strong><small>Fotografías</small></div>${ico('image')}</div><div class="stat"><div><strong>${pl.length}</strong><small>Planes pendientes</small></div>${ico('heart')}</div></div>${rem.length?`<section class="section card"><div class="row between"><h2>${ico('bell')} Recordatorios próximos</h2>${btn('Calendario','nav','ghost','','calendar')}</div>${rem.map(r=>`<p class="muted" style="margin-top:8px">${esc(r.data.name)} · ${esc(fmt(r.data.date))}</p>`).join('')}</section>`:''}${anniversary.length?'<section class="section card stack"><h2>Un día como hoy</h2>'+timelineList(anniversary)+'</section>':''}<section class="section split"><div class="card"><div class="section-head"><h2>Últimas citas</h2>${btn('Ver todas','nav','ghost','','dates')}</div>${d.length?`<div class="grid two">${d.slice(0,2).map(dateCard).join('')}</div>`:empty('Nuestro primer recuerdo empieza aquí','Agreguemos el lugar y la fecha.','pin',btn('Nueva cita','new-date','soft','plus'))}</div><div class="card"><div class="section-head"><h2>Calendario</h2>${btn('Ver','nav','ghost','','calendar')}</div>${calendarGrid(new Date(),true)}</div></section><section class="section card"><div class="section-head"><h2>Fechas importantes</h2>${btn('Ver historia','nav','ghost','','timeline')}</div>${timelineList(all('event').filter(r=>r.data.type!=='Próxima cita').sort((a,b)=>sortDate(b,a)).slice(-4),false)}</section>`}
function dates(){let list=all('date').sort(sortDate);if(filter==='Favoritas')list=list.filter(r=>r.data.favorite);if(filter==='Ranking')list=list.filter(r=>rating(r)!==null).sort((a,b)=>rating(b)-rating(a));if(filter==='Categorías'&&catFilter)list=list.filter(r=>r.data.category===catFilter);return `<div class="section-head"><h2>Nuestras citas</h2>${btn('Nueva cita','new-date','soft','plus')}</div><div class="filters">${['Todas','Favoritas','Ranking','Categorías','Mapa'].map(x=>`<button class="chip ${filter===x?'active':''}" data-action="date-filter" data-id="${x}">${x}</button>`).join('')}</div>${filter==='Categorías'?`<div class="filters">${['',...activeSettings().categories].map(x=>`<button class="chip ${catFilter===x?'active':''}" data-action="cat-filter" data-id="${esc(x)}">${esc(x||'Todas')}</button>`).join('')}</div>`:''}${filter==='Mapa'?`<div class="card stack"><div id="date-map" class="map"></div><small>Aquí aparecen las citas que hemos marcado en el mapa.</small>${list.filter(r=>hasLocation(r.data)).map(r=>`<button class="search-result" data-action="date-detail" data-id="${r.id}">${esc(r.data.name)} · ${esc(short(r.data.date))}</button>`).join('')}</div>`:list.length?`<div class="grid">${list.map(dateCard).join('')}</div>`:empty('Todavía no hay citas en esta vista','Registremos una experiencia o cambiemos el filtro.','pin',btn('Nueva cita','new-date','soft','plus'))}`}
function calendarGrid(m,mini=false){const y=m.getFullYear(),mo=m.getMonth(),first=new Date(y,mo,1),start=(first.getDay()+6)%7,days=new Date(y,mo+1,0).getDate();let cells=['L','M','M','J','V','S','D'].map(x=>`<span class="day-label">${x}</span>`).join('');for(let i=0;i<Math.ceil((start+days)/7)*7;i++){let n=i-start+1,d=new Date(y,mo,n),ds=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,ev=eventsFor(ds);cells+=`<button class="day ${n<1||n>days?'out':''} ${ds===today()?'today':''}" data-action="day" data-id="${ds}" aria-label="${esc(fmt(ds))}${ev.length?', '+ev.length+' eventos':''}"><span>${d.getDate()}</span>${ev.slice(0,mini?4:3).map(e=>`<span class="event" title="${esc(memoryTitle(e))}" style="--event:${typeColor(e.kind)}">${esc(memoryTitle(e))}</span>`).join('')}${!mini&&ev.length>3?`<small>+${ev.length-3}</small>`:''}</button>`}return `<div class="row between" style="margin-bottom:12px"><strong style="text-transform:capitalize">${m.toLocaleDateString('es-GT',{month:'long',year:'numeric'})}</strong>${mini?'':`<div class="row">${iconBtn('left','prev-month','Mes anterior')}${iconBtn('right','next-month','Mes siguiente')}</div>`}</div><div class="cal ${mini?'mini':''}">${cells}</div>`}
function calendar(){return `<div class="card"><div class="section-head"><h2>Agenda compartida</h2>${btn('Nuevo evento','new-event','soft','plus')}</div>${calendarGrid(month)}<div class="legend">${[['Citas realizadas','date'],['Próximas citas','Próxima cita'],['Fechas importantes','Fecha importante'],['Cumpleaños y aniversarios','Cumpleaños / aniversario']].map(([n,k])=>`<span><i class="dot" style="--dot:${typeColor(k)}"></i>${n}</span>`).join('')}</div></div>`}
function timelineList(list,allowEmpty=true){
 if(!list.length)return empty('Aún no hay fechas importantes','Registremos una fecha que queramos recordar.','clock',allowEmpty?btn('Agregar fecha','new-milestone','soft','plus'):'');
 return `<div class="timeline">${groupMemories(list).map(item=>{const {r,kind,milestones}=item,linked=milestones.length>0;return `<div class="timeline-item" style="--dot:${typeColor(kind)}"><small>${esc(fmt(r.data.date))}</small><div class="row between"><div><h3>${esc(memoryTitle(item))}</h3>${linked?`<small>${esc(r.data.name)}${r.data.category?' · '+esc(r.data.category):''}</small>`:''}</div>${iconBtn('right',r.kind==='date'?'date-detail':'event-detail','Ver recuerdo',r.id)}</div>${r.data.notes?`<p class="muted">${esc(r.data.notes)}</p>`:''}</div>`}).join('')}</div>`;
}
function timeline(){const list=[...all('event').filter(r=>r.data.type!=='Próxima cita'),...all('date')].filter(r=>r.data.date<=today()).sort((a,b)=>sortDate(b,a));return `<div class="card"><div class="section-head"><h2>Línea del tiempo</h2>${btn('Fecha importante','new-milestone','soft','plus')}</div>${timelineList(list)}</div>`}
function gallery(){const photos=all('photo').sort(sortDate);let list=photos;if(photoFilter==='Favoritas')list=list.filter(r=>r.data.favorite);if(photoFilter==='Sin cita')list=list.filter(r=>!r.data.dateId);return `<div class="section-head"><h2>Todos los recuerdos</h2>${btn('Subir fotos','upload','soft','upload')}</div><div class="filters">${['Todas','Álbumes','Favoritas','Sin cita'].map(x=>`<button class="chip ${photoFilter===x?'active':''}" data-action="photo-filter" data-id="${x}">${x}</button>`).join('')}</div>${photoFilter==='Álbumes'?`<div class="grid">${all('date').filter(r=>photosOf(r.id).length).sort(sortDate).map(dateCard).join('')||empty('No hay álbumes todavía','Subamos fotografías desde una cita.','image')}</div>`:list.length?`<div class="card" style="margin-bottom:12px"><label>Filtrar por mes</label><input type="month" id="photo-month"></div><div id="photo-list" class="photo-grid">${list.map(photoTile).join('')}</div>`:empty('Un muro para nuestros recuerdos','Añadamos nuestras fotos favoritas.','image',btn('Subir fotografías','upload','soft','upload'))}`}
function photoTile(r){return `<button class="photo" data-action="photo-detail" data-id="${r.id}" data-month="${esc((r.data.date||'').slice(0,7))}">${photoImg(r)}${r.data.caption?`<span>${esc(r.data.caption)}</span>`:''}</button>`}
function plans(){let list=all('plan').sort(sortDate);return `<div class="section-head"><h2>Lo que queremos hacer</h2>${btn('Nuevo plan','new-plan','soft','plus')}</div>${list.length?`<div class="stack">${list.map(r=>`<div class="card plan ${r.data.done?'done':''}"><input type="checkbox" aria-label="Completar ${esc(r.data.name)}" ${r.data.done?'checked':''} data-action="toggle-plan" data-id="${r.id}"><div class="body"><h3>${esc(r.data.name)}</h3><small>${[r.data.date?fmt(r.data.date):'',r.data.location,r.data.budget?`Q${esc(r.data.budget)}`:''].filter(Boolean).map(esc).join(' · ')}</small>${r.data.notes?`<p class="muted">${esc(r.data.notes)}</p>`:''}</div>${r.data.done?get(r.data.visitId)?btn('Ver cita','date-detail','soft','pin',r.data.visitId):btn('Crear cita','plan-date','soft','plus',r.id):''}${iconBtn('edit','edit-plan','Editar',r.id)}${iconBtn('trash','delete','Eliminar',r.id)}</div>`).join('')}</div>`:empty('¿Qué queremos hacer juntos?','Agreguemos nuestros próximos planes, por pequeños que sean.','heart',btn('Agregar plan','new-plan','soft','plus'))}`}
function settings(){const s=activeSettings(),trash=records.filter(r=>r.deleted_at);return `<div class="stack"><section class="card settings-appearance"><h2>Apariencia</h2><label class="theme-setting" for="dark-toggle"><span><strong>Modo oscuro</strong><small>Solo cambia en este dispositivo.</small></span><input type="checkbox" id="dark-toggle" role="switch" ${settingsDark?'checked':''}></label></section><form id="settings-form" class="card stack"><h2>Personalización</h2><div class="fields">${field('Nombre',input('name',s.name,'text','required maxlength="40"'))}${field('Iniciales',input('logo',s.logo,'text','maxlength="12"'))}</div><div class="fields">${s.colors.map((c,i)=>field(['Menta','Lavanda','Lila','Rosa'][i],input('color'+i,c,'color'))).join('')}</div>${field('Categorías (una por línea)',`<textarea name="categories">${esc(s.categories.join('\n'))}</textarea>`,true)}${field('Criterios de reseña (uno por línea)',`<textarea name="criteria">${esc(s.criteria.join('\n'))}</textarea>`,true)}${field('Tipos de evento (uno por línea)',`<textarea name="types">${esc(s.types.join('\n'))}</textarea>`,true)}<button class="btn primary" type="submit">Guardar ajustes compartidos</button></form><div class="card stack"><h2>Cuenta</h2><div class="row">${avatar(user)}<div><strong>${esc(user.name)}</strong><br><small>Perfil</small></div></div><form id="profile-form" class="stack">${field('Nombre de tu perfil',input('name',user.name,'text','required maxlength="50"'))}${field('Avatar',`<select name="avatar_id"><option value="">Inicial</option>${all('photo').map(p=>`<option value="${p.id}" ${p.id===user.avatar_id?'selected':''}>${esc(p.data.caption||short(p.data.date)||'Foto')}</option>`).join('')}</select>`)}<button class="btn soft" type="submit">Guardar mi perfil</button></form>${LOCAL?btn('Cambiar perfil','logout','soft'):btn('Cerrar sesión','logout','soft','logout')}</div><div class="card stack"><h2>Copias y recuperación</h2><p class="muted">Exporta un archivo con tus registros y fotografías. Guárdalo en un lugar privado.</p><div class="row wrap">${btn('Exportar copia','export','soft','download')}${btn('Importar copia','import','soft','upload')}${LOCAL?'':btn('Recuperar recuerdos de este dispositivo','migrate-local','soft','upload')}</div><div class="notice">${trash.length} elementos en papelera. Las fotos eliminadas conservan sus archivos hasta que se vacíe manualmente el almacenamiento.</div>${trash.map(r=>`<div class="row between"><span>${esc(dataName(r))}</span>${btn('Restaurar','restore','soft','check',r.id)}</div>`).join('')}</div></div>`}
function modal(title,html,wide=false){if(mapInstance){mapInstance.remove();mapInstance=null}modalRoot.innerHTML=`<div class="overlay"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="modal-head"><h2>${esc(title)}</h2>${iconBtn('close','close','Cerrar')}</header>${html}</section></div>`;hydrate()}
function closeModal(){modalRoot.innerHTML='';if(mapInstance){mapInstance.remove();mapInstance=null}if(view==='dates'&&filter==='Mapa')mountDateMap()}
function openDate(id='',preset={}){
if(!id&&!Object.keys(preset).length&&LOCAL&&localStorage.getItem('ju-draft-'+user.id)){
 modal('Cita sin terminar','<div class="stack">'+btn('Continuar borrador','resume','soft')+btn('Empezar otra cita','discard')+'</div>');return}const r=get(id);draft={id:id||null,name:'',date:today(),category:'',location:'',notes:'',price:'',returnVisit:'',lat:null,lng:null,...(r?.data||preset)};step=0;dateForm()}
function dateForm(){const d=draft,s=activeSettings();let content=step===0?`<div class="stack">${field('Nombre del lugar *',input('name',d.name,'text','required maxlength="120" placeholder="Ej. Café del jardín"'))}${field('Fecha *',input('date',d.date,'date','required'))}<div><label>¿Qué tipo de cita fue?</label><div class="category-grid">${s.categories.map(x=>`<button class="category-option ${d.category===x?'active':''}" type="button" data-action="category" data-id="${esc(x)}">${esc(x)}</button>`).join('')}</div></div></div>`:step===1?`<div class="stack">${field('¿Cuánto gastamos? (Q)',input('price',d.price,'number','min="0" step="0.01" placeholder="Opcional"'))}${field('¿Volveríamos?',select('returnVisit',['','Sí','Tal vez','No'],d.returnVisit))}${field('¿Qué hicimos? / Anécdotas',`<textarea name="notes" placeholder="Opcional">${esc(d.notes)}</textarea>`)}<div class="map-field stack"><label>¿Dónde estuvimos? <span class="muted">(Opcional)</span></label><div class="row wrap">${btn('Elegir en el mapa','pick-map','soft','map')}${btn('Usar ubicación actual','geolocate','ghost','pin')}</div><div id="map-location-status" class="location-status ${hasLocation(d)?'selected':''}">${locationStatus(d)}</div><div id="pick-map" class="map map-small" hidden></div><small id="map-help" hidden>Toquemos el mapa para marcar el lugar.</small></div></div>`:`<div class="stack"><p class="muted">Guardemos nuestra cita y añadamos fotos al álbum. Podemos escribir nuestras reseñas después.</p><div class="file-input"><label>Fotografías (opcional)</label><input type="file" name="files" accept="image/*" multiple></div></div>`;modal(d.id?'Editar cita':'Nueva cita',`<div class="progress">${[0,1,2].map(i=>`<span class="${i<=step?'on':''}"></span>`).join('')}</div><form id="date-form">${content}<div class="modal-actions">${step>0?btn('Atrás','step-back','ghost','left'):''}${step<2?'<button type="submit" class="btn primary">Continuar</button>':'<button type="submit" class="btn primary">Guardar cita</button>'}</div>${step<2?`<button class="btn ghost" type="button" data-action="save-date-now">Guardar ${step===0?'sin más detalles':'sin fotos'}</button>`:''}</form>`)}
function storeDraft(){
 const form=$('#date-form');if(!LOCAL||!form||!draft||draft.id)return;
 const copy={...draft};
 for(const [k,v] of new FormData(form))if(k!=='files')copy[k]=['lat','lng'].includes(k)?v===''?null:Number(v):v;
 localStorage.setItem('ju-draft-'+user.id,JSON.stringify(copy));
}
function captureDate(){let f=$('#date-form');if(!f)return false;if(!f.reportValidity())return false;const fd=new FormData(f);for(const [k,v] of fd.entries()){if(k==='files')continue;draft[k]=['lat','lng'].includes(k)?v===''?null:Number(v):v}return true}
async function saveDate(files=[]){if(!draft.name.trim()||!draft.date)throw Error('Escribe el nombre del lugar y la fecha.');if(!hasLocation(draft)){draft.lat=null;draft.lng=null}const {id,...data}=draft;if(data.price!=='')data.price=Number(data.price);const did=await write('date',data,id);if(!id&&get(data.planId)){const plan=get(data.planId);await write('plan',{...plan.data,visitId:did,done:true},plan.id)}let fail=0;for(const file of files){try{await addPhoto(file,did,data.date)}catch{fail++}}if(LOCAL&&!id)localStorage.removeItem('ju-draft-'+user.id);draft=null;render();detailDate(did);notify(fail?`Cita guardada; ${fail} fotos no se pudieron subir.`:'Cita guardada.');}
function detailDate(id){const r=get(id);if(!r)return;const d=r.data,p=photosOf(id),rev=reviewsOf(id),avg=rating(r),milestones=dateMilestones(id);modal(d.name,`<div class="stack"><div class="row wrap">${d.category?`<span class="tag mint">${esc(d.category)}</span>`:''}<small>${esc(fmt(d.date))}</small>${avg!==null?`<span class="tag lav">${avg}/10</span>`:''}<span class="right"></span>${btn(d.favorite?'Quitar favorita':'Favorita','favorite-date','soft','heart',id)}${iconBtn('edit','edit-date','Editar cita',id)}${iconBtn('trash','delete','Eliminar cita',id)}</div>${milestones.length?`<div class="linked-milestones">${milestones.map(e=>`<button class="linked-milestone" data-action="event-detail" data-id="${e.id}" style="--memory-color:${typeColor(e.data.type)}">${ico('heart')}<span><strong>${esc(e.data.name)}</strong><small>${esc(e.data.type)}${e.data.date!==d.date?' · '+esc(fmt(e.data.date)):''}</small></span>${ico('right')}</button>`).join('')}</div>`:''}
${btn(milestones.length?'Vincular otra fecha importante':'Vincular fecha importante','link-from-date','ghost','heart',id)}
${coverOf(r)?`<div class="cover" style="height:210px">${photoImg(coverOf(r))}</div>`:''}${d.location?`<p>${ico('pin')} ${esc(d.location)}</p>`:''}${d.price!==''&&d.price!=null?`<p><strong>Gasto:</strong> Q${Number(d.price).toFixed(2)}</p>`:''}${d.returnVisit?`<p><strong>¿Volveríamos?</strong> ${esc(d.returnVisit)}</p>`:''}${d.notes?`<p style="white-space:pre-wrap">${esc(d.notes)}</p>`:''}${hasLocation(d)?`<a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=16/${d.lat}/${d.lng}">Ver ubicación en mapa</a>`:''}<div class="section-head"><h2>Reseñas</h2>${btn('Mi reseña','review','soft','edit',id)}</div>${members.map(m=>{const rr=rev.find(x=>x.created_by===m.id),ratings=rr?.data.ratings||{};return `<div class="review"><strong>${esc(m.name)}</strong>${rr?`${Object.entries(ratings).map(([k,v])=>`<div class="rating-row"><span>${esc(k)}</span><div class="rating-bar"><i style="width:${Math.max(0,Math.min(100,Number(v)*10))}%"></i></div><strong>${esc(v)}/10</strong></div>`).join('')}${rr.data.notes?`<p>${esc(rr.data.notes)}</p>`:''}`:'<small>Sin reseña todavía</small>'}</div>`}).join('')}<div class="section-head"><h2>Álbum de la cita</h2>${btn('Subir fotos','upload','soft','upload',id)}</div>${p.length?`<div class="photo-grid">${p.map(photoTile).join('')}</div>`:empty('Sin fotos','Las fotos que subamos aquí aparecerán también en la galería.','image')}</div>`,true)}
function openReview(id){const r=reviewsOf(id).find(r=>r.created_by===user.id),s=activeSettings(),ratings=r?.data.ratings||{};modal('Mi reseña',`<form id="review-form" data-id="${id}" data-review="${r?.id||''}" class="stack">${s.criteria.map((q,i)=>`<div><label>${esc(q)} (opcional)</label><select name="rating${i}"><option value="">Sin calificar</option>${Array.from({length:10},(_,n)=>`<option value="${n+1}" ${ratings[q]===n+1?'selected':''}>${n+1}/10</option>`).join('')}</select></div>`).join('')}${field('Tu opinión',`<textarea name="notes">${esc(r?.data.notes||'')}</textarea>`)}<button class="btn primary" type="submit">Guardar reseña</button></form>`)}
function openEvent(id='',date=today(),kind='Fecha importante',dateId=''){const r=get(id),d={dateId,...(r?.data||{name:'',date,type:kind,time:'',repeat:'none',remind:'',notes:''})};modal(id?'Editar evento':'Nuevo evento',`<form id="event-form" data-id="${id}" class="stack">${field('Nombre *',input('name',d.name,'text','required maxlength="120"'))}<div class="fields">${field('Fecha *',input('date',d.date,'date','required'))}${field('Hora (opcional)',input('time',d.time,'time'))}</div>${field('Tipo',select('type',Array.from(new Set([...activeSettings().types,d.type])),d.type))}
<div class="field"><label for="event-date-link">Vincular con una cita <span class="muted">(Opcional)</span></label><select id="event-date-link" name="dateId"><option value="">Sin vincular</option>${all('date').sort((a,b)=>(a.data.date===d.date?-1:0)-(b.data.date===d.date?-1:0)||sortDate(a,b)).map(c=>`<option value="${c.id}" ${c.id===d.dateId?'selected':''}>${esc(c.data.name)} · ${esc(fmt(c.data.date))}</option>`).join('')}</select><small>${all('date').length?'Si elegimos una cita, usaremos su fecha para mostrar un solo recuerdo.':'Podremos vincular una cita cuando la hayamos registrado.'}</small></div>${field('Repetición',`<select name="repeat"><option value="none">Una vez</option><option value="yearly" ${d.repeat==='yearly'?'selected':''}>Cada año</option></select>`)}${field('Aviso dentro de la app',`<select name="remind">${[['','Sin recordatorio'],['0','Ese día'],['1','Un día antes'],['3','Tres días antes'],['7','Una semana antes']].map(([v,t])=>`<option value="${v}" ${d.remind===v?'selected':''}>${t}</option>`).join('')}</select>`)}${field('Descripción',`<textarea name="notes">${esc(d.notes)}</textarea>`)}<button class="btn primary" type="submit">Guardar evento</button></form>`)}
function eventDetail(id){const r=get(id);if(!r)return;const d=r.data,c=linkedDate(r);modal(d.name,`<div class="stack"><div class="row"><span class="tag" style="background:${typeColor(d.type)}">${esc(d.type)}</span><small>${esc(fmt(d.date))} ${esc(d.time)}</small></div>${d.notes?`<p style="white-space:pre-wrap">${esc(d.notes)}</p>`:''}${d.repeat==='yearly'?'<p class="muted">Se repite cada año</p>':''}${c?`<button class="memory-card linked" data-action="date-detail" data-id="${c.id}" style="--memory-color:${typeColor(d.type)}"><span class="memory-heading">${ico('pin')} Nuestra cita vinculada</span><strong>${esc(c.data.name)}</strong><small>${esc(c.data.category||'Cita')} · ${esc(fmt(c.data.date))}</small><span class="memory-footer">Ver nuestra cita ${ico('right')}</span></button>`:''}<div class="row wrap">${btn('Editar','edit-event','soft','edit',id)}${btn('Añadir a mi calendario','ics','soft','calendar',id)}${btn('Eliminar','delete','danger','trash',id)}</div><div class="section-head"><h2>Fotografías</h2>${btn('Subir fotos','upload','soft','upload',id)}</div><div class="photo-grid">${all('photo').filter(p=>p.data.eventId===id).map(photoTile).join('')}</div></div>`)}
function memoryCard(item){
 const {r,kind,milestones}=item,linked=milestones.length>0,action=r.kind==='date'?'date-detail':r.kind==='plan'?'edit-plan':'event-detail';
 const label=linked?milestones.map(e=>e.data.type).filter((x,i,a)=>a.indexOf(x)===i).join(' · '):r.data.type||r.data.category||(r.kind==='plan'?'Plan':'Cita');
 const symbol=linked?'heart':r.kind==='date'?'pin':r.kind==='plan'?'heart':'calendar';
 return `<button class="memory-card ${linked?'linked':''}" data-action="${action}" data-id="${r.id}" style="--memory-color:${typeColor(kind)}">
 ${linked?`<span class="memory-heading">${ico(symbol)} ${esc(memoryTitle(item))}</span><strong>${esc(r.data.name)}</strong><small>${esc(r.data.category||'Cita')} · ${esc(label)}</small><span class="memory-footer">Ver nuestro recuerdo ${ico('right')}</span>`:`<span class="memory-heading">${ico(symbol)} <small>${esc(label)}</small></span><div class="row between"><strong>${esc(r.data.name)}</strong>${ico('right')}</div>`}
 </button>`;
}
function dayDetail(date){selectedDay=date;const ev=eventsFor(date);modal(fmt(date),`<div class="stack">${ev.map(memoryCard).join('')||'<p class="muted">Sin eventos para esta fecha.</p>'}<div class="row wrap">${btn('Nuevo evento','day-event','soft','plus',date)}${btn('Registrar cita','day-date','soft','pin',date)}</div></div>`)}
function linkFromDate(id){
 const r=get(id);if(!r||r.kind!=='date')return;
 const candidates=all('event').filter(e=>e.data.date===r.data.date&&!linkedDate(e));
 modal('Vincular fecha importante',`<div class="stack"><p class="muted">${esc(r.data.name)} · ${esc(fmt(r.data.date))}</p>${candidates.map(e=>`<button class="search-result" data-action="attach-event" data-id="${e.id}:${id}">${esc(e.data.name)} <small>${esc(e.data.type)}</small></button>`).join('')||'<p class="muted">No hay otras fechas sin vincular para ese día.</p>'}${btn('Crear fecha importante','new-linked-event','soft','plus',id)}</div>`);
}
function openPlan(id=''){const r=get(id),d=r?.data||{};modal(id?'Editar plan':'Nuevo plan',`<form id="plan-form" data-id="${id}" class="stack">${field('Nombre *',input('name',d.name||'','text','required maxlength="120"'))}${field('Fecha tentativa',input('date',d.date||'','date'))}${field('Lugar',input('location',d.location||''))}${field('Presupuesto (Q)',input('budget',d.budget||'','number','min="0" step="0.01"'))}${field('Notas',`<textarea name="notes">${esc(d.notes||'')}</textarea>`)}<button type="submit" class="btn primary">Guardar plan</button></form>`)}
function uploadModal(id=''){const event=get(id)?.kind==='event'?id:'';if(event)id='';modal('Subir fotografías',`<form id="upload-form" class="stack">${field('Asociar con cita',`<select name="dateId"><option value="">Sin cita</option>${all('date').sort(sortDate).map(r=>`<option value="${r.id}" ${r.id===id?'selected':''}>${esc(r.data.name)} · ${short(r.data.date)}</option>`).join('')}</select>`)}${event?`<input type="hidden" name="eventId" value="${event}">`:''}${field('Fecha',input('date',get(id||event)?.data.date||today(),'date'))}${field('Descripción (opcional)',input('caption',''))}<div class="file-input"><label>Seleccionar fotografías</label><input type="file" accept="image/*" name="files" multiple required></div><small>Se comprimen a un tamaño adecuado para guardar y compartir recuerdos.</small><button class="btn primary" type="submit">Subir fotos</button></form>`)}
async function compress(file){if(!file.type.startsWith('image/'))throw Error('Elige un archivo de imagen.');if(file.size>25*1024*1024)throw Error('La imagen supera 25 MB.');const bitmap=await createImageBitmap(file);const max=1600,ratio=Math.min(1,max/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('No se pudo procesar la imagen.')),'image/jpeg',.8))}
function dataURL(blob){return new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.onerror=reject;fr.readAsDataURL(blob)})}
async function addPhoto(file,dateId='',date=today(),caption='',eventId=''){const blob=await compress(file),id=uid(),data={dateId,date,caption,eventId,favorite:false};if(LOCAL)data.src=await dataURL(blob);else{data.path=`${id}.jpg`;const {error}=await sb.storage.from('memories').upload(data.path,blob,{contentType:'image/jpeg'});if(error)throw error}try{await write('photo',data,id)}catch(e){if(!LOCAL)await sb.storage.from('memories').remove([data.path]);throw e}return id}
function photoDetail(id){const r=get(id);if(!r)return;const d=r.data;modal(d.caption||'Fotografía',`<div class="stack">${photoImg(r,'photo-view')}<small>${esc(fmt(d.date))}${get(d.dateId)?` · ${esc(get(d.dateId).data.name)}`:''}</small><form id="photo-form" data-id="${id}" class="stack">${field('Descripción',input('caption',d.caption))}${field('Fecha',input('date',d.date,'date'))}${field('Álbum',`<select name="dateId"><option value="">Sin cita</option>${all('date').map(r=>`<option value="${r.id}" ${r.id===d.dateId?'selected':''}>${esc(r.data.name)}</option>`).join('')}</select>`)}<button type="submit" class="btn primary">Guardar cambios</button></form><div class="row wrap">${btn(d.favorite?'Quitar favorito':'Favorita','favorite-photo','soft','heart',id)}${d.dateId?btn('Portada del álbum','cover-photo','soft','image',id):''}${btn('Descargar','download-photo','soft','download',id)}${btn('Eliminar','delete','danger','trash',id)}</div></div>`)}
function ics(r){const d=r.data;const escICS=v=>String(v||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);const dt=d.date.replaceAll('-','')+(d.time?'T'+d.time.replaceAll(':','')+'00':'');const dtEnd=d.time?'':`DTEND;VALUE=DATE:${new Date(new Date(d.date+'T12:00:00Z').getTime()+86400000).toISOString().slice(0,10).replaceAll('-','')}\r\n`;const alarm=d.remind!==''&&d.remind!=null?`BEGIN:VALARM\r\nTRIGGER:-PT${d.remind==='0'?'0':Number(d.remind)*24}H\r\nACTION:DISPLAY\r\nDESCRIPTION:${escICS(d.name)}\r\nEND:VALARM\r\n`:'';saveFile('evento-just-us.ics',new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Just Us//Calendar//ES\r\nBEGIN:VEVENT\r\nUID:${r.id}@just-us\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g,'')}\r\nDTSTART${d.time?'':';VALUE=DATE'}:${dt}\r\n${dtEnd}SUMMARY:${escICS(d.name)}\r\nDESCRIPTION:${escICS(d.notes)}\r\n${d.repeat==='yearly'?'RRULE:FREQ=YEARLY\r\n':''}${alarm}END:VEVENT\r\nEND:VCALENDAR\r\n`],{type:'text/calendar'}))}
function hasLocation(d){return Number.isFinite(d?.lat)&&Number.isFinite(d?.lng)&&Math.abs(d.lat)<=90&&Math.abs(d.lng)<=180}
function locationStatus(d){return hasLocation(d)?'<span>✓ Lugar marcado</span>'+btn('Quitar marca','clear-location','ghost'):'<small>Sin lugar marcado. Podemos guardar la cita de todas formas.</small>'}
function updateLocationStatus(){const el=$('#map-location-status');if(el){el.innerHTML=locationStatus(draft);el.classList.toggle('selected',hasLocation(draft))}}
const loadLeafletLibrary=async()=>{
 if(typeof window.L?.map==='function')return window.L;
 if(!leafletPromise)leafletPromise=(async()=>{
  for(const cdn of ['https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/','https://unpkg.com/leaflet@1.9.4/dist/']){
   try{
    await Promise.all(['css','js'].map(ext=>new Promise((resolve,reject)=>{
     const el=document.createElement(ext==='css'?'link':'script');
     if(ext==='css'){el.rel='stylesheet';el.href=cdn+'leaflet.css'}else{el.src=cdn+'leaflet.js';el.async=true}
     const timer=setTimeout(()=>{el.remove();reject(Error('Tiempo agotado'))},8000);
     el.onload=()=>{clearTimeout(timer);resolve()};el.onerror=()=>{clearTimeout(timer);el.remove();reject(Error('Error de conexión'))};document.head.append(el);
    })));
    if(typeof window.L?.map==='function')return window.L;
   }catch{}
  }
  throw Error('No pudimos cargar el mapa. Intentemos de nuevo cuando tengamos conexión.');
 })().catch(e=>{leafletPromise=null;throw e});
 return leafletPromise;
};
function displayMapError(el){el.innerHTML='<div class="map-message"><p>No pudimos cargar el mapa.</p><small>Revisemos la conexión e intentemos de nuevo.</small>'+btn('Reintentar',el.id==='pick-map'?'pick-map':'refresh-map','soft')+'</div>'}
async function mountDateMap(){const el=$('#date-map');if(!el)return;try{const L=await loadLeafletLibrary();if(!el.isConnected)return;if(mapInstance)mapInstance.remove();el.innerHTML='';mapInstance=L.map(el).setView([14.62,-90.52],11);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(mapInstance);const locs=all('date').filter(r=>hasLocation(r.data));const pts=[];for(const r of locs){const pt=[r.data.lat,r.data.lng];pts.push(pt);const marker=L.circleMarker(pt,{radius:9,color:'#315c4c',fillColor:'#c2f5e8',fillOpacity:1}).addTo(mapInstance);const label=document.createElement('span');label.textContent=r.data.name;marker.bindTooltip(label);marker.on('click',()=>detailDate(r.id))}if(pts.length)mapInstance.fitBounds(pts,{padding:[35,35],maxZoom:15})}catch(e){if(el.isConnected)displayMapError(el)}}
let pickerMarker=null;
function setLocation(lat,lng,center=false){
 if(!draft||!hasLocation({lat,lng}))return;
 draft.lat=Number(lat.toFixed(6));draft.lng=Number(lng.toFixed(6));
 updateLocationStatus();storeDraft();
 const el=$('#pick-map');
 if(mapInstance&&el&&mapInstance.getContainer()===el){
  if(pickerMarker)pickerMarker.remove();
  pickerMarker=window.L.circleMarker([lat,lng],{radius:10,color:'#315c4c',fillColor:'#c2f5e8',fillOpacity:1}).addTo(mapInstance);
  if(center)mapInstance.setView([lat,lng],16);
 }
}
async function pickMap(){
 const el=$('#pick-map'),current=draft;if(!el||!current)return;
 el.hidden=false;$('#map-help').hidden=false;
 if(mapInstance&&mapInstance.getContainer()===el){mapInstance.invalidateSize();return}
 el.innerHTML='<div class="map-message">Cargando mapa…</div>';
 try{
  const L=await loadLeafletLibrary();if(!el.isConnected||draft!==current)return;
  if(mapInstance)mapInstance.remove();
  pickerMarker=null;el.innerHTML='';
  const point=hasLocation(draft)?[draft.lat,draft.lng]:[14.62,-90.52];
  mapInstance=L.map(el).setView(point,hasLocation(draft)?16:13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(mapInstance);
  if(hasLocation(draft))setLocation(draft.lat,draft.lng);
  mapInstance.on('click',e=>setLocation(e.latlng.lat,e.latlng.lng));
  mapInstance.invalidateSize();
 }catch(e){if(el.isConnected)displayMapError(el)}
}
function login(){applyTheme();app.innerHTML=`<div class="login-screen"><div class="card login-card"><div class="login-theme">${themeButton()}</div><div class="login-logo"><h1>just us.</h1><small>R&J</small></div>${!sb?'<p class="error">El acceso privado aún no está configurado. Configura Supabase siguiendo el README.</p>':`<form id="login-form" class="stack">${field('Correo electrónico',input('email','','email','required autocomplete="email"'))}${field('Contraseña',input('password','','password','required autocomplete="current-password"'))}<button type="submit" class="btn primary">Iniciar sesión</button>${btn('Recuperar contraseña','reset','ghost')}</form>`}</div></div>`}
async function establish(session){user=null;records=[];members=[];urlCache.clear();if(!session){login();return}const {data:mem,error}=await sb.from('members').select('id,name,avatar_id,slot');if(error||!mem?.some(m=>m.id===session.user.id)){await sb.auth.signOut();login();notify('Esta cuenta no tiene acceso a este espacio.');return}members=mem;user=mem.find(m=>m.id===session.user.id);await refresh();view='home';try{localMemoryCount=(await readLocalMemories()).filter(r=>!r.deleted_at).length}catch{localMemoryCount=0}render()}
async function logout(){if(LOCAL){switcher();return}closeModal();await sb.auth.signOut();user=null;records=[];localMemoryCount=0;urlCache.clear();login()}
function hideSearch(){const target=$('#search-results');if(target){target.hidden=true;$('#search-input')?.setAttribute('aria-expanded','false')}}
function searchModal(){$('#search-input')?.focus()}
function searchResults(q){const target=$('#search-results');if(!target)return;const query=q.trim().toLowerCase();const kinds={date:'date-detail',event:'event-detail',plan:'edit-plan',photo:'photo-detail'};target.hidden=!query;$('#search-input')?.setAttribute('aria-expanded',String(!!query));target.innerHTML=query?records.filter(r=>!r.deleted_at&&kinds[r.kind]&&[r.data.name,r.data.caption,r.data.date,r.data.location,r.data.notes].join(' ').toLowerCase().includes(query)).slice(0,40).map(r=>`<button class="search-result" data-action="${kinds[r.kind]}" data-id="${r.id}">${esc(dataName(r))} <small>${esc(short(r.data.date))}</small></button>`).join('')||'<p class="muted">No encontramos recuerdos.</p>':''}
async function readLocalMemories(){
 let db;
 try{
  db=await openStore();
  const rows=await new Promise((resolve,reject)=>{
   const tx=db.transaction('items','readonly'),request=tx.objectStore('items').getAll();
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  if(rows.length)return rows;
  if(localStorage.getItem(key))return JSON.parse(localStorage.getItem(key));
  return [];
 }finally{db?.close()}
}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function importAuthor(row,sourceMembers){
 const origin=row.created_by;
 if(origin===user.id)return true;
 const slot=origin==='ruth'||origin==='josue'?origin:sourceMembers.find(m=>m.id===origin)?.slot;
 return !!slot&&slot===user.slot;
}
function cloudImportPlan(source){
 if(![1,2].includes(source.version)||!Array.isArray(source.records)||source.records.length>10000)throw Error('Archivo no compatible.');
 const seen=new Set(),out=[],skips={existing:0,otherReview:0,invalid:0};
 const sourceMembers=Array.isArray(source.members)?source.members:[];
 for(const original of source.records){
  if(!original||original.deleted_at)continue;
  let row;
  try{row=plainRecord(original);if(!UUID.test(row.id)||seen.has(row.id))throw Error('ID inválido.')}catch{skips.invalid++;continue}
  seen.add(row.id);
  if(records.some(r=>r.id===row.id)||(row.kind==='settings'&&all('settings').length)){skips.existing++;continue}
  if(row.kind==='review'&&!importAuthor(original,sourceMembers)){skips.otherReview++;continue}
  if(row.kind==='review'&&reviewsOf(row.data.dateId).some(r=>r.created_by===user.id)){skips.existing++;continue}
  out.push({...row,authorSlot:original.created_by==='ruth'||original.created_by==='josue'?original.created_by:sourceMembers.find(m=>m.id===original.created_by)?.slot||''});
 }
 const priority={date:0,event:1,plan:2,photo:3,settings:4,review:5};out.sort((a,b)=>priority[a.kind]-priority[b.kind]);
 return {out,skips};
}
async function exportCopy(){
 const list=[];
 for(const r of records.filter(r=>!r.deleted_at)){
  const copy=structuredClone(r);
  if(r.kind==='photo'){
   const u=await imgUrl(r);if(!u)throw Error('No se pudo descargar una fotografía.');
   const resp=await fetch(u);if(!resp.ok)throw Error('No se pudo descargar una fotografía.');
   copy.data.src=await dataURL(await resp.blob());delete copy.data.path;
  }
  list.push(copy);
 }
 saveFile('just-us-copia.json',new Blob([JSON.stringify({version:2,records:list,members:members.map(m=>({id:m.id,slot:m.slot,name:m.name}))})],{type:'application/json'}));notify('Copia exportada. Guárdala en privado.');
}
async function importCloud(source){
 await refresh();const {out,skips}=cloudImportPlan(source);
 if(!out.length){notify(skips.otherReview?'No hay más recuerdos de nuestro perfil. La otra persona puede importar sus reseñas desde su cuenta.':'No hay recuerdos nuevos para sincronizar.');return}
 if(!confirm('Se subirán '+out.length+' recuerdos a nuestro espacio compartido. Los existentes se conservarán. ¿Continuamos?'))return;
 let count=0,failed=0;
 for(const row of out){
  try{
   const data={...row.data};
   for(const attr of ['dateId','eventId','coverId','planId','visitId'])if(data[attr]&&!UUID.test(data[attr]))delete data[attr];
   if(row.authorSlot)data.importedAuthor=row.authorSlot;
   if(row.kind==='photo'){
    const blob=await compress(await (await fetch(data.src)).blob());
    delete data.src;data.path=row.id+'.jpg';
    const {error}=await sb.storage.from('memories').upload(data.path,blob,{contentType:'image/jpeg',upsert:false});
    if(error){
     // A previous interrupted import may have uploaded the image already.
     const existing=await sb.storage.from('memories').createSignedUrl(data.path,60);
     if(existing.error||!existing.data?.signedUrl)throw error;
    }
   }
   const {data:saved,error}=await sb.from('records').insert({id:row.id,kind:row.kind,data,created_by:user.id}).select().single();
   if(error)throw error;records.push(saved);count++;
  }catch(e){failed++;console.error('Importación:',e.message)}
 }
 await refresh();localMemoryCount=0;closeModal();render();
 notify(count+' recuerdos sincronizados.'+(failed?' '+failed+' pendientes; podemos reintentar.':'')+(skips.otherReview?' La otra persona debe importar sus propias reseñas.':''));
}
async function importCopy(file){return importCloud(JSON.parse(await file.text()))}
async function migrateLocal(){const rows=await readLocalMemories();if(!rows.length){notify('No hay recuerdos en este dispositivo.');return}return importCloud({version:2,records:rows})}
function go(id){view=id;closeModal();render();window.scrollTo({top:0,behavior:'instant'})}
async function action(a,id){switch(a){
case 'toggle-theme':setTheme(!settingsDark);break;
case 'nav':go(id);break;
case 'more':modal('Más opciones',`<div class="stack">${nav.slice(5).map(n=>btn(n[1],'nav','soft',n[2],n[0])).join('')}${btn(LOCAL?'Cambiar perfil':'Cerrar sesión','logout','ghost',LOCAL?'edit':'logout')}</div>`);break;
case 'close':closeModal();break;
case 'choose-profile':changeProfile(id);break;
case 'logout':await logout();break;
case 'resume':openDate('',JSON.parse(localStorage.getItem('ju-draft-'+user.id)));break;
case 'discard':localStorage.removeItem('ju-draft-'+user.id);openDate();break;
case 'new-date':openDate();break;
case 'edit-date':openDate(id);break;
case 'date-detail':detailDate(id);break;
case 'category':draft.category=draft.category===id?'':id;storeDraft();document.querySelectorAll('.category-option').forEach(b=>b.classList.toggle('active',b.dataset.id===draft.category));break;
case 'step-back':captureDate();step--;dateForm();break;
case 'save-date-now':if(captureDate())await saveDate();break;
case 'date-filter':filter=id;render();break;
case 'cat-filter':catFilter=id;render();break;
case 'photo-filter':photoFilter=id;render();break;
case 'favorite-date':{let r=get(id);await write('date',{...r.data,favorite:!r.data.favorite},id);render();detailDate(id);break}
case 'review':openReview(id);break;
case 'new-event':openEvent();break;
case 'new-milestone':openEvent('',today(),'Fecha importante');break;
case 'edit-event':openEvent(id);break;
case 'link-from-date':linkFromDate(id);break;
case 'new-linked-event':{const d=get(id);if(d?.kind==='date')openEvent('',d.data.date,'Fecha importante',id);break}
case 'attach-event':{const [eid,did]=id.split(':'),e=get(eid),d=get(did);if(e?.kind!=='event'||d?.kind!=='date'||e.data.date!==d.data.date||linkedDate(e))throw Error('No se pudo vincular esta fecha.');await write('event',{...e.data,dateId:did},eid);render();detailDate(did);notify('Recuerdo vinculado.');break}
case 'event-detail':eventDetail(id);break;
case 'prev-month':month=new Date(month.getFullYear(),month.getMonth()-1,1);render();break;
case 'next-month':month=new Date(month.getFullYear(),month.getMonth()+1,1);render();break;
case 'day':dayDetail(id);break;
case 'day-event':openEvent('',id,'Próxima cita');break;
case 'day-date':openDate('',{date:id});break;
case 'new-plan':openPlan();break;
case 'edit-plan':openPlan(id);break;
case 'plan-date':{const r=get(id);openDate('',{planId:id,name:r.data.name,date:r.data.date||today(),location:r.data.location||'',notes:r.data.notes||''});break}
case 'upload':uploadModal(id);break;
case 'photo-detail':photoDetail(id);break;
case 'favorite-photo':{let r=get(id);await write('photo',{...r.data,favorite:!r.data.favorite},id);render();photoDetail(id);break}
case 'cover-photo':{const p=get(id),r=get(p.data.dateId);await write('date',{...r.data,coverId:id},r.id);render();photoDetail(id);notify('Portada actualizada.');break}
case 'download-photo':{const p=get(id),u=await imgUrl(p);if(!u)throw Error('No se pudo abrir la foto.');const response=await fetch(u);if(!response.ok)throw Error('No se pudo descargar la foto.');saveFile('recuerdo.jpg',await response.blob());break}
case 'delete':modal('Mover a la papelera',`<div class="stack"><p>Podrás recuperarlo desde Ajustes.</p>${btn('Mover a la papelera','confirm-delete','danger','trash',id)}</div>`);break;
case 'confirm-delete':await remove(id);break;
case 'restore':{let r=records.find(x=>x.id===id);await write(r.kind,r.data,id,null);render();notify('Recuerdo restaurado.');break}
case 'search':searchModal();break;
case 'ics':ics(get(id));break;
case 'export':if(LOCAL)exportLocal();else await exportCopy();break;
case 'migrate-local':if(!LOCAL)await migrateLocal();break;
case 'hide-migration':localMemoryCount=0;render();break;
case 'import':modal('Importar copia',`<form id="import-form" class="stack"><p class="muted">${LOCAL?'Elige una copia JSON de Just Us. Se combinan los registros por identificador y fecha de edición. Las eliminaciones no se transfieren.':'Integramos los recuerdos nuevos, conservando los existentes. Cada persona importa sus propias reseñas desde su cuenta.'}</p><input type="file" accept="application/json,.json" name="file" required><button type="submit" class="btn primary">Importar</button></form>`);break;
case 'pick-map':await pickMap();break;
case 'refresh-map':await mountDateMap();break;
case 'clear-location':{draft.lat=null;draft.lng=null;if(pickerMarker&&mapInstance&&$('#pick-map')&&mapInstance.getContainer()===$('#pick-map'))pickerMarker.remove();pickerMarker=null;updateLocationStatus();storeDraft();break}
case 'geolocate':{if(!navigator.geolocation)throw Error('Ubicación no disponible.');const current=draft;const form=$('#date-form');notify('Buscando nuestra ubicación…');navigator.geolocation.getCurrentPosition(p=>{if(draft!==current||!form?.isConnected)return;setLocation(p.coords.latitude,p.coords.longitude,true);pickMap();notify('Lugar marcado.');},()=>notify('No pudimos obtener la ubicación. Podemos elegirla en el mapa.'),{timeout:12000});break}
case 'reset':{const email=$('#login-form [name=email]')?.value;if(!email)throw Error('Escribe tu correo primero.');const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error;notify('Si el correo está autorizado, recibirás instrucciones.');break}}}
async function submit(f){const fd=new FormData(f),v=Object.fromEntries(fd);switch(f.id){
case 'login-form':{const {error}=await sb.auth.signInWithPassword({email:v.email,password:v.password});if(error)throw Error('No se pudo iniciar sesión. Revisa tus datos.');break}
case 'password-form':{const {error}=await sb.auth.updateUser({password:v.password});if(error)throw error;closeModal();notify('Contraseña actualizada.');break}
case 'date-form':if(!captureDate())return;if(step<2){step++;dateForm()}else await saveDate(fd.getAll('files').filter(x=>x.size));break;
case 'review-form':{const ratings={};activeSettings().criteria.forEach((q,i)=>{if(v['rating'+i])ratings[q]=Number(v['rating'+i])});await write('review',{dateId:f.dataset.id,ratings,notes:v.notes},f.dataset.review||null);render();detailDate(f.dataset.id);notify('Reseña guardada.');break}
case 'event-form':{if(v.dateId){const c=get(v.dateId);if(c?.kind!=='date')throw Error('Esa cita ya no está disponible.');if(c.data.date!==v.date)throw Error('La fecha debe coincidir con la cita o podemos quitar el vínculo.')}const id=await write('event',v,f.dataset.id||null);render();eventDetail(id);notify(v.dateId?'Recuerdo vinculado.':'Evento guardado.');break}
case 'plan-form':{const prev=get(f.dataset.id);await write('plan',{...v,done:prev?.data.done||false},f.dataset.id||null);closeModal();render();notify('Plan guardado.');break}
case 'upload-form':{let count=0,fail=0;for(const file of fd.getAll('files'))if(file.size){try{await addPhoto(file,v.dateId,v.date||today(),v.caption,v.eventId||'');count++}catch(e){fail++;console.error(e)}}closeModal();render();if(v.eventId)eventDetail(v.eventId);else if(v.dateId)detailDate(v.dateId);notify(`${count} fotos subidas${fail?`; ${fail} no se pudieron subir`:''}.`);break}
case 'photo-form':{const r=get(f.dataset.id);await write('photo',{...r.data,...v},r.id);render();photoDetail(r.id);notify('Foto actualizada.');break}
case 'profile-form':{const data={name:v.name.trim(),avatar_id:v.avatar_id||null};if(!data.name)throw Error('Escribe un nombre.');if(LOCAL){let ps=JSON.parse(localStorage.getItem('just-us-demo-profiles')||'{}');ps[user.id]=data;localStorage.setItem('just-us-demo-profiles',JSON.stringify(ps))}else{const {error}=await sb.from('members').update(data).eq('id',user.id);if(error)throw error}Object.assign(user,data);render();notify('Perfil actualizado.');break}
case 'settings-form':{const old=all('settings')[0],split=x=>Array.from(new Set(x.split('\n').map(t=>t.trim()).filter(Boolean))).slice(0,30),data={name:v.name,logo:v.logo,colors:[v.color0,v.color1,v.color2,v.color3],categories:split(v.categories),criteria:split(v.criteria),types:split(v.types)};if(!data.categories.length||!data.criteria.length||!data.types.length)throw Error('Agrega al menos una categoría, criterio y tipo de evento.');await write('settings',data,old?.id||null);render();notify('Ajustes guardados.');break}
case 'import-form':if(LOCAL)await mergeLocal(v.file);else await importCopy(v.file);break}}
async function guarded(fn){if(busy)return;busy=true;try{await fn()}catch(e){console.error(e);notify(e.message||'Ocurrió un error.')}finally{busy=false}}
document.addEventListener('click',e=>{if(!e.target.closest('.top-search')||e.target.closest('#search-results [data-action]'))hideSearch();const b=e.target.closest('[data-action]');if(!b||b.tagName==='INPUT')return;e.preventDefault();guarded(()=>action(b.dataset.action,b.dataset.id||''))});document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideSearch();if(modalRoot.childElementCount)closeModal();}if(e.target.id==='search-input'&&e.key==='Enter'){e.preventDefault();$('#search-results button')?.click()}if((e.key==='Enter'||e.key===' ')&&e.target.matches('article[data-action]')){e.preventDefault();e.target.click()}});document.addEventListener('focusin',e=>{if(e.target.id==='search-input')searchResults(e.target.value)});document.addEventListener('submit',e=>{if(!e.target.id)return;e.preventDefault();guarded(()=>submit(e.target))});document.addEventListener('input',e=>{if(e.target.closest('#date-form'))storeDraft();if(e.target.id==='search-input')searchResults(e.target.value)});document.addEventListener('change',e=>{const t=e.target;if(t.id==='event-date-link'&&t.value){const c=get(t.value),f=t.closest('form');if(c&&f)f.elements.date.value=c.data.date}if(t.name==='date'&&t.closest('#event-form')){const link=$('#event-date-link');if(link?.value&&get(link.value)?.data.date!==t.value)link.value=''}if(t.id==='dark-toggle')setTheme(t.checked);if(t.id==='photo-month'){document.querySelectorAll('[data-month]').forEach(el=>el.hidden=!!t.value&&el.dataset.month!==t.value)}if(t.dataset.action==='toggle-plan')guarded(async()=>{const r=get(t.dataset.id);await write('plan',{...r.data,done:t.checked},r.id);render()})});
async function init(){if(LOCAL){await bootLocal();return}if(!C.supabaseUrl||!C.supabaseAnonKey){login();return}try{const mod=await import('https://esm.sh/@supabase/supabase-js@2.120.1');sb=mod.createClient(C.supabaseUrl,C.supabaseAnonKey);sb.auth.onAuthStateChange((event,session)=>{if(event==='INITIAL_SESSION')return;if(event==='PASSWORD_RECOVERY'){setTimeout(async()=>{await establish(session);if(user)modal('Nueva contraseña',`<form id="password-form" class="stack">${field('Nueva contraseña',input('password','','password','required minlength="8" autocomplete="new-password"'))}<button type="submit" class="btn primary">Cambiar contraseña</button></form>`)},0);return}if(event==='SIGNED_IN'&&session?.user.id!==user?.id||event==='SIGNED_OUT')setTimeout(()=>establish(session).catch(e=>notify(e.message)),0)});const {data}=await sb.auth.getSession();await establish(data.session);setInterval(refreshAndRender,10000);window.addEventListener('focus',refreshAndRender)}catch(e){console.error(e);login();notify('No se pudo conectar con Supabase.')}}
init().catch(()=>{app.innerHTML='<div class="loading">Activa el almacenamiento en tu navegador y vuelve a abrir Just Us.</div>'});if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
