const fs=require('fs'),vm=require('vm'),assert=require('assert');const store=new Map(),session=new Map();const storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});const els={app:{innerHTML:''},'modal-root':{innerHTML:'',childElementCount:0},toast:{textContent:'',classList:{add(){},remove(){}}}};const document={querySelector:q=>els[q.slice(1)]||null,querySelectorAll:()=>[],addEventListener(){},documentElement:{style:{setProperty(){}},classList:{toggle(){}}},title:''};const context=vm.createContext({console,document,window:{JUST_US_CONFIG:{mode:'local'},scrollTo(){},addEventListener(){}},navigator:{},location:{hostname:'localhost',protocol:'http:',search:''},localStorage:storage(store),sessionStorage:storage(session),URLSearchParams,crypto:require('crypto').webcrypto,structuredClone,setTimeout:()=>0,clearTimeout(){},Date,Math});vm.runInContext(fs.readFileSync('app.js','utf8'),context);const run=code=>vm.runInContext(code,context);(async()=>{await new Promise(setImmediate);assert(els.app.innerHTML.includes('Hola, Josue'));run("changeProfile('ruth')");assert(els.app.innerHTML.includes('Registrar una cita'));let id=await run("write('date',{name:'Test Cafe',date:'2026-12-19',category:'Cafetería'})");await run(`write('review',{dateId:'${id}',ratings:{Ambiente:9},notes:'Test'})`);assert.equal(run(`rating(get('${id}'))`),9);run(`detailDate('${id}')`);assert(els['modal-root'].innerHTML.includes('Test Cafe'));run("view='dates';render()");assert(els.app.innerHTML.includes('Test Cafe'));await run("write('event',{name:'Test milestone',date:'2026-12-19',type:'Fecha importante',repeat:'yearly'})");assert.equal(run("eventsFor('2027-12-19').length"),1);await run("write('plan',{name:'Test plan',done:false})");run("view='plans';render()");assert(els.app.innerHTML.includes('Test plan'));run("changeProfile('josue')");assert.equal(run(`rating(get('${id}'))`),9);await run(`write('review',{dateId:'${id}',ratings:{Ambiente:7}})`);assert.equal(run(`rating(get('${id}'))`),8);await run(`remove('${id}')`);assert.equal(run(`get('${id}')`),undefined);run("view='settings';render()");assert(els.app.innerHTML.includes('Test Cafe'));for(const v of ['home','calendar','timeline','gallery','plans','settings','dates'])run(`view='${v}';render()`);run("openDate();dateForm();step=1;dateForm();step=2;dateForm();openPlan();openEvent();uploadModal();openReview('fake');switcher()");
context.file={text:async()=>JSON.stringify({version:1,records:[{id:'a',kind:'event',data:{name:'A',date:'2026-01-01'}}]})};context.confirm=()=>true;
await run('mergeLocal(file)'); await run('mergeLocal(file)');assert.equal(run("all('event').filter(r=>r.id==='a').length"),1);
// Regression checks: header, form labels and the Leaflet global-name collision.
run("view='home';render()");
assert(!els.app.innerHTML.includes('class="brand"'));
assert(!els.app.innerHTML.includes('migration-notice'));
assert(!els.app.innerHTML.includes('Sincronizar recuerdos'));
assert(els.app.innerHTML.includes('id="search-input"'));
assert(els.app.innerHTML.indexOf('id="search-input"')<els.app.innerHTML.indexOf('class="profile-btn"'));
run("openDate('',{name:'Prueba',date:'2026-12-19'});step=1;dateForm()");
assert(!els['modal-root'].innerHTML.includes('name="lat"'));
assert(!els['modal-root'].innerHTML.includes('name="lng"'));
assert(els['modal-root'].innerHTML.includes('¿Qué hicimos?'));
assert(els['modal-root'].innerHTML.includes('¿Volveríamos?'));
els['pick-map']={hidden:true,isConnected:true,innerHTML:''};
els['map-help']={hidden:true};
els['map-location-status']={innerHTML:'',classList:{toggle(){}}};
const handlers={};let points=[];
const fakeMap={setView(){return this},on(k,fn){handlers[k]=fn;return this},getContainer(){return els['pick-map']},remove(){},invalidateSize(){}};
context.window.L={map:()=>fakeMap,tileLayer:()=>({addTo(){}}),circleMarker:(pt)=>({addTo(){points.push(pt);return this},remove(){}})};
context.leaflet={version:'1.9.4'}; // mimics UMD exporting its own global named leaflet
await run('pickMap()');
handlers.click({latlng:{lat:14.6,lng:-90.5}});
assert.equal(run('draft.lat'),14.6);
assert.equal(run('draft.lng'),-90.5);
assert(els['map-location-status'].innerHTML.includes('Lugar marcado'));
await run("action('clear-location','')");
assert.equal(run('draft.lat'),null);
assert.equal(run('draft.lng'),null);
assert(points.length===1);
console.log('PASS: inline search, form, map selection and clearing (simulated Leaflet).');
// A linked milestone and its original date appear as one calendar memory.
const did=await run("write('date',{name:'Café de prueba',date:'2026-11-01',category:'Cafetería'})");
const eid=await run("write('event',{name:'Nuestra cita de prueba',date:'2026-11-01',type:'Fecha importante',repeat:'yearly'})");
assert.equal(run("eventsFor('2026-11-01').length"),2);
run(`linkFromDate('${did}')`);assert(els['modal-root'].innerHTML.includes('Nuestra cita de prueba'));
await run(`action('attach-event','${eid}:${did}')`);
assert.equal(run("eventsFor('2026-11-01').length"),1);
assert.equal(run("eventsFor('2027-11-01').length"),1);
assert.equal(run("eventsFor('2027-11-01')[0].r.kind"),'event');
assert.equal(run(`get('${eid}').data.dateId`),did);
run("dayDetail('2026-11-01')");
assert.equal((els['modal-root'].innerHTML.match(/class="memory-card /g)||[]).length,1);
assert(els['modal-root'].innerHTML.includes('Nuestra cita de prueba')&&els['modal-root'].innerHTML.includes('Café de prueba'));
run(`detailDate('${did}')`);assert(els['modal-root'].innerHTML.includes('Nuestra cita de prueba')&&els['modal-root'].innerHTML.includes('Reseñas'));
run(`openEvent('${eid}')`);assert(els['modal-root'].innerHTML.includes('event-date-link')&&els['modal-root'].innerHTML.includes(did));
assert.equal(run(`groupMemories([get('${eid}'),get('${did}')]).length`),1);
await run(`write('event',{...get('${eid}').data,dateId:''},'${eid}')`);
assert.equal(run("eventsFor('2026-11-01').length"),2);
console.log('PASS: link existing milestone, merge calendar and timeline, preserve annual recurrence, unlink.');
// Cloud migration keeps IDs and references, skips existing data and the other profile's reviews.
const pendingId='22222222-2222-4222-8222-222222222222';
const pendingEvent='33333333-3333-4333-8333-333333333333';
const ownReview='44444444-4444-4444-8444-444444444444';
const partnerReview='55555555-5555-4555-8555-555555555555';
run("user={id:'auth-josue',slot:'josue',name:'Josue'}");
context.source={version:2,records:[
 {id:did,kind:'date',data:{name:'Ya existente',date:'2026-11-01'}},
 {id:pendingId,kind:'date',data:{name:'Café',date:'2026-11-03'},created_by:'josue'},
 {id:pendingEvent,kind:'event',data:{name:'Fecha',date:'2026-11-03',dateId:pendingId},created_by:'ruth'},
 {id:ownReview,kind:'review',data:{dateId:pendingId,ratings:{Ambiente:9}},created_by:'josue'},
 {id:partnerReview,kind:'review',data:{dateId:pendingId,ratings:{Ambiente:10}},created_by:'ruth'}
]};
const planned=run('cloudImportPlan(source)');
assert.equal(planned.skips.existing,1);assert.equal(planned.skips.otherReview,1);assert.equal(planned.out.length,3);
assert.equal(planned.out[1].data.dateId,pendingId);
assert.equal(planned.out[2].id,ownReview);
console.log('PASS: cloud migration plan preserves IDs, links and independent review ownership.');
run("view='settings';render()");
assert(els.app.innerHTML.includes('id="dark-toggle"'));
assert(els.app.innerHTML.includes('data-action="toggle-theme"'));
assert(!els.app.innerHTML.includes('Nombre del dinosaurio'));
assert(!els.app.innerHTML.includes('name="coverId"'));
const countBeforeTheme=run('records.length');
await run("action('toggle-theme','')");
assert.equal(run('settingsDark'),true);assert.equal(store.get('just-us-dark'),'true');
await run("action('toggle-theme','')");
assert.equal(run('settingsDark'),false);assert.equal(store.get('just-us-dark'),'false');
assert.equal(run('records.length'),countBeforeTheme);
run("view='home';render()");assert(els.app.innerHTML.includes('friends.svg'));
run("login()");assert(els.app.innerHTML.includes('data-action="toggle-theme"'));assert(!els.app.innerHTML.includes('<img src="icon.svg"'));
console.log('PASS: dark mode toggles without altering memories, both theme controls, fixed home illustration and simplified settings.');
console.log('PASS: automatic startup, profile change, import deduplication, record persistence, shared profiles, date rendering, independent ratings, annual events, plans, trash, all routes. Browser visual test not performed.')})().catch(e=>{console.error(e);process.exit(1)});
