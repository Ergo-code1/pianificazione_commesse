// Ergo Plan – Area Manutenzione
// Dati su Firestore: app/manut (configurazione + attività aperte), manutStorico/{anno} (attività chiuse),
// manutFoto/{id} e manutDoc/{id} (foto e documenti, max ~700 KB ciascuno).
(function(){
const MN={tab:null,f:{imp:'',stato:'',man:'',proc:'',q:'',da:'',a:''},anno:String(new Date().getFullYear()),ready:false,cfgImp:null,cfgTipo:'',ex:null,focus:null,tmpSteps:[],tmpDoc:null};
let M={tipi:[],proc:[],imp:[],ass:[],att:[],anni:[],nextId:1};
const H={};            // storico per anno (cache)
const BL={};           // cache foto/documenti
const STEP_FOTO_MAX=1600;
const e_=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tdy=()=>todayL();
const addM=(d,m)=>{const x=new Date(d+'T12:00:00');const day=x.getDate();x.setDate(1);x.setMonth(x.getMonth()+Number(m));const last=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(day,last));return isoL(x)};
const addD=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+Number(n||0));return isoL(x)};
const avvDef=p=>p.tipo==='evento'?0:(+p.int||1)<=1?7:(+p.int)<=3?15:(+p.int)<=6?30:60;
const avvOf=p=>p.avv!=null&&p.avv!==''?+p.avv:avvDef(p);
const fd=d=>d?d.split('-').reverse().join('/'):'—';
const nid=p=>p+(M.nextId++).toString(36)+Math.random().toString(36).slice(2,5);
const TIPI={cal:'Ricorrente a calendario',ultima:'Da ultima chiusura',evento:'A evento'};
const isR=()=>typeof can==='function'&&can('manut');
const canCP=()=>isR()||!!(S.user&&S.user.perm&&S.user.perm.pianif);
const isRM=()=>isR()||(typeof isResp==='function'&&isResp()&&typeof repSez==='function'&&typeof myEnte==='function'&&repSez(myEnte()).includes('manut'));
const canCPM=()=>canCP()||isRM()||isOsp(me())||(typeof isResp==='function'&&isResp()&&/produz/i.test(typeof myEnte==='function'?myEnte():''));
const PRODE=()=>(S.enti||[]).find(e=>/produz/i.test(e))||'Produzione';
const MSP=()=>S.persone.filter(n=>{const i=(S.pInfo||{})[n]||{};return !i.ospite&&(i.ente===PRODE()||(i.alsoE||[]).includes(PRODE()))});
const isRO=()=>!isR()&&!!(S.user&&S.user.perm&&S.user.perm.rich);
const isNt=r=>r.tipo==='nota'||r.tipo==='rich',isRich=r=>r.tipo==='rich';
const me=()=>S.user&&S.user.nome;
const nk_=x=>String(x||'').trim().toLowerCase().replace(/\s+/g,' ');const sameP=(a,b)=>!!a&&!!b&&nk_(a)===nk_(b);const mine=a=>sameP(a.man,me());
// persone dell'ente corrente (in manutenzione solo quelle del reparto)
const isOsp=n=>!!(((S.pInfo||{})[n]||{}).ospite);
const isVw=()=>isR()||isOsp(me());
const PERS=()=>(typeof visPers==='function'?visPers():S.persone).filter(n=>!isOsp(n));
const P=id=>id?(M.proc.find(x=>x.id===id)||{id,cod:'?',desc:'Procedura mancante',norma:'',tipo:'ultima',int:1,steps:[],doc:null,_miss:1}):undefined,I=id=>M.imp.find(x=>x.id===id),T=id=>M.tipi.find(x=>x.id===id);
const PA0=a=>a&&a.free?{id:null,cod:'Attività',desc:a.free.titolo,norma:'',tipo:'libera',int:0,steps:a.free.steps||[],doc:null,_d:a.free.desc}:P(a.proc);
const PA=a=>{const b=PA0(a);if(!b||!a||!a.sub)return b;return{...b,steps:b.steps.filter((x,k)=>a.sub.includes(k)),_sub:1}};
const IA=a=>I(a.imp)||{id:'',cod:'Generica',nome:'',cli:'',comps:[]};
const INOME=a=>{const i=I(a.imp);return i?i.cod+' · '+i.nome:''};
const CMP=a=>{const i=I(a.imp);const c=i&&(i.comps||[]).find(x=>x.id===a.comp);return c?c.sigla:''};
const freq=p=>TIPI[p.tipo]+(p.tipo!=='evento'?' · ogni '+p.int+' mesi':'');
function mt(t){const el=document.getElementById('mnToast')||Object.assign(document.body.appendChild(document.createElement('div')),{id:'mnToast',className:'mn-toast'});el.textContent=t;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>el.hidden=true,3200)}

// ---------- persistenza ----------
let svT=null,lastM='';
// protezione dati: un'app non aggiornata non può sovrascrivere i dati scritti da una versione più nuova
const myV=()=>typeof VERSIONE!=='undefined'?VERSIONE:'0';
const cmpV=(a,b)=>{const x=String(a||'0').split('.').map(Number),y=String(b||'0').split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0)}return 0};
function oldApp(){if(!(M.appV&&cmpV(M.appV,myV())>0))return false;MN.old=true;
 try{if(!sessionStorage.getItem('epUpd'+M.appV)){sessionStorage.setItem('epUpd'+M.appV,'1');caches&&caches.keys().then(k=>Promise.all(k.map(x=>caches.delete(x)))).finally(()=>location.replace(location.pathname+'?v='+M.appV));return true}}catch(e){}
 mt('App non aggiornata (v'+myV()+', serve v'+M.appV+'): chiudi e riapri l\'app. Le modifiche non vengono salvate.');return true}
// le procedure stanno in un documento a parte (manutDoc/_proc) per non superare il limite di 1 MB
let lastP='';
const stab=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((r,x)=>(r[x]=v[x],r),{}):v);
const DEF=()=>({tipi:[],proc:[],imp:[],ass:[],att:[],vis:[],ric:[],anni:[],nextId:1});
const curM=()=>{const o=JSON.parse(JSON.stringify(M));delete o.procSep;return o};
function saveM(){if(MN.old||oldApp())return mt('App non aggiornata: modifiche non salvate. Chiudi e riapri l\'app.');
 if(MN.noProc||(M.std1&&!M.proc.length))return mt('Procedure non ancora caricate: modifica non salvata, riprova tra qualche secondo.');
 if(cmpV(myV(),M.appV)>0)M.appV=myV();clearTimeout(svT);svT=setTimeout(doSaveM,400)}
async function doSaveM(){svT=null;if(!MN.base)return;const loc=curM();if(stab(loc)===lastM)return;if(MN.saving){MN.again=1;return}MN.saving=1;
 const b=new Blob([stab(loc)]).size;if(b>950000)mt('Attenzione: dati manutenzione vicini al limite di 1 MB');
 MN.sv={t:new Date().toLocaleTimeString(),st:'in corso',b};
 try{const out=await window.FBM.txMain(MN.base,loc);MN.sv.st='riuscito';
  const now=curM(),mer=window.EPM.mergeVal(loc,now,out);MN.base=out;lastM=stab(out);
  if(stab(mer)!==stab(now)){M=Object.assign(DEF(),mer);refresh()}}
 catch(er){MN.sv.st='NON riuscito: '+FB.err(er);mt('Salvataggio manutenzione NON riuscito ('+FB.err(er)+'): riprovo tra poco');setTimeout(saveM,4000)}
 finally{MN.saving=0;if(MN.again){MN.again=0;saveM()}}}
// recupero procedure perse (v2.8.5-2.8.7): da manutDoc/_proc, oppure ricostruite da manut_std.json con gli stessi id (ordine nei tipi)
async function recProc(){if(MN._rec)return;MN._rec=1;try{
 const L=await (await fetch('../manut_std.json?v=2.9.8',{cache:'no-store'})).json();const nk=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const out=[];M.tipi.forEach(t=>{const l=L.filter(x=>nk(x.comp)===nk(t.nome));t.procs.forEach((id,k)=>{const x=l[k];if(x)out.push({id,cod:x.cod,desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,min:x.min,avv:x.avv,mat:x.mat,steps:x.steps,doc:x.loto?{id:'dloto',name:'Procedura_LOTO.pdf',type:'application/pdf'}:null})})});
 MN.recP=out}catch(er){mt('Recupero procedure non riuscito: '+(er.message||er));MN.recP=[]}
 MN.stage='procedure recuperate: '+(MN.recP||[]).length;MN._rec=0;const m0=lastM;lastM='';onRemote(JSON.parse(m0||'{}'))}
function onRemote(d){const txt=stab(d||{});if(txt===lastM)return;const loc=MN.base?curM():null;lastM=txt;const keep=M.proc;const srv=JSON.parse(txt);const mer=loc?window.EPM.mergeVal(MN.base,loc,srv):srv;MN.base=srv;M=Object.assign(DEF(),JSON.parse(JSON.stringify(mer)));MN.mainL=true;if(loc&&stab(mer)!==txt&&!svT)saveM();
 let fix=false;if(!M.proc||!M.proc.length){if(keep&&keep.length){M.proc=keep;fix=true}else if(M.std1){if(!MN.procL&&!MN.procTO){MN.stage='attendo procedure…';clearTimeout(MN._to);MN._to=setTimeout(()=>{MN.procTO=1;const m0=lastM;lastM='';onRemote(JSON.parse(m0||'{}'))},4000);return}if(MN.pdoc&&MN.pdoc.length){M.proc=MN.pdoc;fix=true}else if(MN.recP&&MN.recP.length){M.proc=MN.recP;fix=true}else{if(MN.recP===undefined){recProc();MN.stage='recupero procedure…';return}MN.noProc=true}}}
 delete M.procSep;M.vis=M.vis||[];M.ric=M.ric||[];M.cat=M.cat||[];M.fatte=M.fatte||[];M.cp=M.cp||[];if(oldApp())return;migra();if(fix&&isR())setTimeout(()=>{lastM='';saveM()},0);if(isR())setTimeout(restore,0);if(isR()&&!M.std1)setTimeout(importStd,50);if(isR()&&!M.pressaV)setTimeout(updPressa,80);if(isR()&&!M.noUpl1)setTimeout(noUpl,400);if(isR()&&!M.scaf1)setTimeout(addScaf,700);if(isR()&&!M.hb1)setTimeout(addHB,1100);setTimeout(addPC,1500);setTimeout(fixPC,2500);setTimeout(addCP,3500);setTimeout(addMP,4500);if(isR()&&!M.avv1)setTimeout(setAvv,1500);M.ass.forEach(s=>{if(s.next===undefined){const a=M.att.find(x=>x.ass===s.id);s.next=a?a.due:(s.start||null);s.last=s.last||null}});MN.ready=true;
 const o=document.getElementById('mnOvl');if(o&&!o.hidden)return;
 if(!(document.activeElement&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)))refresh()}
function onProc(d){MN.procL=true;MN.pdoc=d&&d.proc||null;if(MN.mainL&&(!M.proc||!M.proc.length)){const m0=lastM;lastM='';onRemote(JSON.parse(m0||'{}'))}}
function start(){MN._simT||(MN._simT=setInterval(()=>{if(localStorage.getItem('epBetaNoSim')){if(!okB())return;localStorage.removeItem('epBetaNoSim');M.simA=M.planD=tdy();M.noSim=1;saveM();clearInterval(MN._simT);refresh();return mt('Beta allineata a Ergo Plan: nessuna simulazione')}if(M.simA&&(M.planD===tdy()||!M.simFut))return clearInterval(MN._simT);if(M.simA){const k=pianSim();if(k>=0){clearInterval(MN._simT);saveM();refresh();mt('Simulazione: '+k+' attività pianificate')}return}simula(false)},5000));if(!window.FBM||window.FBM._u)return;MN.err=null;window.FBM.listenDoc&&window.FBM.listenDoc('manutDoc','_proc',onProc,er=>{MN.procErr=FB.err(er);mt('Procedure non leggibili: '+MN.procErr);onProc(null)});window.FBM.listen(d=>{if(d===null){MN.ready=true;if(isR()&&!M.tipi.length)seedBase();refresh();return}onRemote(d)},er=>{MN.err=FB.err(er);draw()})}
const HB={},HT={};
async function storico(y,force){y=String(y);if(!H[y]||force||Date.now()-(HT[y]||0)>60000){const l=await window.FBM.getY(y).catch(er=>{mt('Storico non leggibile: '+FB.err(er));return null});if(l){const ob=HB[y];HB[y]=JSON.parse(JSON.stringify(l));HT[y]=Date.now();H[y]=H[y]&&ob&&!force?window.EPM.mergeVal(ob,H[y],l):l}else if(!H[y])H[y]=[]}return H[y]}
// salva lo storico dell'anno fondendolo con le chiusure fatte da altri
async function saveYm(y){y=String(y);const loc={att:JSON.parse(JSON.stringify(H[y]||[]))};const out=await window.FBM.txY(y,{att:HB[y]||[]},loc);const now=H[y]||[];H[y]=window.EPM.mergeVal(loc.att,now,out.att||[]);HB[y]=JSON.parse(JSON.stringify(out.att||[]));HT[y]=Date.now();return H[y]}
async function blob(col,id){if(!id)return null;if(BL[id])return BL[id];const d=await window.FBM.getBlob(col,id).catch(()=>null);if(d)BL[id]=d;return d}

// ---------- logica ----------
function seedBase(){
 const pr=(cod,desc,norma,tipo,int,steps)=>{const p={id:nid('p'),cod,desc,norma,tipo,int,doc:null,steps:steps.map(x=>({t:x.replace(/\*$/,''),foto:x.endsWith('*')}))};M.proc.push(p);return p.id};
 const a=pr('PM101','Lubrificazione assi robot','Manuale costruttore','ultima',6,['Messa in sicurezza (LOTO)','Lubrificazione riduttori assi 1-6','Controllo giochi e rumorosità','Foto contaore*']);
 const b=pr('PM102','Verifica dispositivi di sicurezza','Dir. 2006/42/CE','cal',12,['Prova arresto di emergenza','Prova barriere / scanner','Verifica recinzioni e interblocchi*']);
 const c=pr('PM201','Pulizia ottiche laser','Manuale costruttore','cal',1,['Spegnimento sorgente','Pulizia lente di protezione*','Verifica allineamento fascio']);
 const d=pr('PM030','Verifica dopo intervento','','evento',0,['Ispezione visiva*','Prova funzionale']);
 M.tipi.push({id:nid('t'),nome:'Robot',procs:[a,b,d]},{id:nid('t'),nome:'Laser',procs:[c,b,d]});saveM()}
const isStd=a=>{if(a.std===false)return false;const i=I(a.imp),c=i&&(i.comps||[]).find(x=>x.id===a.comp),t=c&&T(c.tipo);return !!(t&&t.procs.includes(a.proc))};
function assign(impId,procId,next,man,comp,std){const a={id:nid('s'),imp:impId,comp:comp||null,proc:procId,next:next||null,last:null,evt:false,man:man||null,std:std!==false};M.ass.push(a);return a}
function newAtt(s,due,vis,man){const p=P(s.proc);const a={id:nid('a'),vis:vis||null,ass:s.id,imp:s.imp,comp:s.comp,proc:s.proc,due,man:man||null,ok:p.steps.map(()=>false),foto:p.steps.map(()=>[]),note:''};M.att.push(a);return a}
function status(a){if(a.chiusa)return['Chiusa','var(--ok)','c'];if(!a.due)return['Da ripianificare','var(--accent)','r'];const t=tdy();if(a.due<t)return['In ritardo · non conclusa','var(--accent)','r'];if(a.due===t)return['Oggi','var(--warn)','g'];return['Pianificata','var(--info)','b']}
const pill=s=>`<span class="pill" style="color:${s[1]}">${s[0]}</span>`;
// stato di una procedura assegnata: serve farla entro la data d?
const planned=s=>M.att.find(a=>a.ass===s.id&&a.due);
const ESTI=p=>p&&p.est?' <span title="Fornitore esterno" aria-label="Fornitore esterno">🏢</span>':'';
// pianificazione di una singola procedura a una data scelta (anche mai eseguita)
const PIL=(s,st='')=>`<label class="muted" style="font-size:11px;display:grid${st}" onclick="event.stopPropagation()">Pianifica il<input type="date" min="${tdy()}" aria-label="Pianifica il" onchange="if(this.value)MNX.planOn('${s.id}',this.value)"></label>`;
const pend=s=>M.att.find(a=>a.ass===s.id&&!a.due);
const nextWork=d=>{const x=new Date(d+'T12:00:00');do{x.setDate(x.getDate()+1)}while(x.getDay()===0||x.getDay()===6);return isoL(x)};
function LOG(az,a,txt){if(!a)return;M.log=M.log||[];const p=PA(a)||{};M.log.push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:(S.user&&S.user.nome)||'sistema',az,att:a.id,imp:a.imp||null,cod:(p.cod||'')+' '+(p.desc||''),man:a.man||null,txt:txt||''});if(M.log.length>800)M.log=M.log.slice(-800)}
function restore(){if(M.rip3)return;let n=0;M.att.forEach(a=>{if(!a.due&&!a.sub){a.due=tdy();const v={id:nid('v'),imp:a.imp||null,data:a.due,man:a.man||null,tit:a.free?a.free.titolo:null};M.vis.push(v);a.vis=v.id;LOG('Ripristinata',a,'rimessa '+(a.man?'a '+a.man:'senza nome')+' per oggi (era stata tolta in automatico)');n++}});M.rip3=1;saveM();if(n){refresh();mt(n+' attività tolte in automatico sono state rimesse sulle persone per oggi')}}
function sweep(){let ch=0;const t=tdy();M.att.forEach(a=>{if(a.due&&a.due<t&&!a.ok.some(Boolean)){LOG('Non completata',a,'non eseguita entro il '+fd(a.due)+': torna da ripianificare'+(a.man?' (era di '+a.man+')':''));a.due=null;a.vis=null;ch=1}});if(ch){M.vis=M.vis.filter(v=>M.att.some(a=>a.vis===v.id));saveM();refresh()}}
function dueOn(s,d){const p=P(s.proc);if(!p)return false;if(pend(s))return true;if(p.tipo==='evento')return !!s.evt;return !s.next||s.next<=d}
function assStatus(s){const r=assStatus0(s);if(s.incompleto&&r[2]!=='r')return[r[0]+' · da concludere',r[2]==='v'?'var(--warn)':r[1],r[2]==='v'?'g':r[2]];if(s.incompleto)return[r[0]+' · da concludere',r[1],r[2]];return r}
function assStatus0(s){const p=P(s.proc),t=tdy(),pa=planned(s);if(I(s.imp)?.guasto&&!pa)return['Sospesa · impianto guasto','var(--off)','n'];
 if(pend(s))return['Da ripianificare','var(--accent)','r'];
 if(pa)return['Pianificata '+fd(pa.due),'var(--info)','b'];
 if(p.tipo==='evento')return s.evt?['Evento da gestire','var(--accent)','r']:['In attesa di evento','var(--off)','n'];
 if(!s.next)return['Da fare (mai eseguita)','var(--accent)','r'];
 if(s.next<addM(t,-1))return['In ritardo dal '+fd(s.next),'var(--accent)','r'];
 if(s.next<t)return['Scaduta il '+fd(s.next),'var(--warn)','g'];
 if(s.next<=addD(t,avvOf(p)))return['In scadenza il '+fd(s.next),'var(--warn)','g'];
 return['Prossima '+fd(s.next),'var(--ok)','v']}
function impStatus(id){const ass=M.ass.filter(a=>a.imp===id),st=ass.map(assStatus),open=M.att.filter(a=>a.imp===id),imp=I(id);
 if(imp&&imp.guasto)return{open,w:['Guasto / in riparazione','#c62828','n'],next:null,toPlan:0,inc:0};
 if(!ass.some(s=>P(s.proc)&&!P(s.proc)._miss)&&!open.length)return{open,w:['Nessuna procedura','var(--off)','n'],next:null,toPlan:0,inc:0};
 if(imp&&!imp.avviato&&!open.length)return{open,w:['Mai pianificato','var(--accent)','r'],next:null,toPlan:ass.length||1,mai:1,inc:0};
 const w=st.some(x=>x[0].startsWith('In ritardo'))?['In ritardo','var(--accent)','r']:st.find(x=>x[2]==='r')?['Da pianificare','var(--accent)','r']:st.find(x=>x[2]==='g')?['In scadenza','var(--warn)','g']:st.find(x=>x[2]==='b')?['Pianificato','var(--info)','b']:ass.length&&st.every(x=>x[2]==='n')?['Attesa evento','var(--off)','n']:['In regola','var(--ok)','v'];
 const nx=ass.filter(s=>!planned(s)&&P(s.proc)?.tipo!=='evento').map(s=>s.next||tdy()).sort()[0];
 return{open,w,next:nx,toPlan:st.filter(x=>x[2]==='r'||x[2]==='g').length,inc:ass.filter(x=>x.incompleto).length}}
// procedure standard (manut_std.json) + Procedura LOTO: caricate una sola volta
async function importStd(){if(M.std1||MN._imp||!isR())return;MN._imp=1;
 try{const L=await (await fetch('../manut_std.json?v=2.8.1',{cache:'no-store'})).json();
  let loto=docList().find(d=>/loto/i.test(d.name||''));
  if(!loto){const b=await (await fetch('../Procedura_LOTO.pdf',{cache:'no-store'})).blob();
   const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(b)});
   const id='dloto';await window.FBM.putBlob('manutDoc',id,{name:'Procedura_LOTO.pdf',type:'application/pdf',data});BL[id]={name:'Procedura_LOTO.pdf',type:'application/pdf',data};
   loto={id,name:'Procedura_LOTO.pdf',type:'application/pdf',size:b.size}}
  if(M.std1)return;
  const nk=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');let n=0,sk=0;
  L.forEach(x=>{let t=M.tipi.find(t=>nk(t.nome)===nk(x.comp));if(!t){t={id:nid('t'),nome:x.comp,procs:[]};M.tipi.push(t)}
   if(M.proc.some(p=>p.cod===x.cod)){sk++;return}
   const p={id:nid('p'),cod:x.cod,desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,min:x.min,avv:x.avv,mat:x.mat,steps:x.steps,doc:x.loto?loto:null};M.proc.push(p);t.procs.push(p.id);n++});
  M.std1=true;saveM();refresh();mt(n+' procedure standard caricate e collegate ai tipi componente'+(sk?' ('+sk+' codici già presenti, saltati)':''))}
 catch(er){mt('Caricamento procedure standard non riuscito: '+(er.message||er))}finally{MN._imp=0}}
function skipAss(s){const p=P(s.proc);if(!p)return;if(p.tipo==='evento')s.evt=false;else s.next=addM(tdy(),p.int||1);s.incompleto=null}
// aggiornamento una tantum: procedure «Pressa» riscritte per pressa a iniezione plastica (PM015-PM018)
async function updPressa(){if(M.pressaV||MN._pr||!isR()||!M.proc.length)return;MN._pr=1;try{
 const L=await (await fetch('../manut_std.json?v=2.9.8',{cache:'no-store'})).json();if(M.pressaV)return;const loto=docList().find(d=>/loto/i.test(d.name||''));let n=0;
 L.filter(x=>x.comp==='Pressa').forEach(x=>{const p=M.proc.find(q=>q.cod===x.cod&&/^pressa/i.test(q.desc||''));if(!p)return;
  Object.assign(p,{desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,min:x.min,avv:x.avv,mat:x.mat,steps:x.steps,doc:x.loto?(p.doc||loto||null):null});
  M.att.filter(a=>a.proc===p.id&&!a.sub).forEach(a=>{a.ok=p.steps.map(()=>false);a.foto=p.steps.map(()=>[])});n++});
 M.pressaV=1;saveM();refresh();if(n)mt(n+' procedure Pressa aggiornate per pressa a iniezione')}catch(er){}finally{MN._pr=0}}
// una tantum: nessuna richiesta di caricare foto o documenti nelle procedure (si aggiungono a mano se servono)
async function noUpl(){if(M.noUpl1||MN._nu||!isR()||!M.proc.length)return;MN._nu=1;try{
 const L=await (await fetch('../manut_std.json?v=2.9.8',{cache:'no-store'})).json();if(M.noUpl1)return;
 const RX=/fotograf|\b(caric|alleg)[a-z]*\b[^.\n]{0,30}\b(foto|rapporto|verbale|certificat|document)/i;let n=0;
 M.proc.forEach(p=>{const before=stab(p.steps),len=p.steps.length;
  const x=L.find(q=>q.cod===p.cod&&q.desc===p.desc&&['PM007','PM011','PM018','PM033','PM039','PM043','PM049'].includes(q.cod));
  if(x)p.steps=JSON.parse(JSON.stringify(x.steps));
  p.steps=p.steps.filter(st=>!(RX.test(st.t)&&!(st.i||'').trim())).map(st=>{const o={...st,foto:false};if(o.i){o.i=o.i.split('\n').filter(l=>!RX.test(l)).join('\n').trim();if(!o.i)delete o.i}return o});
  if(stab(p.steps)!==before){n++;if(p.steps.length!==len)M.att.filter(a=>a.proc===p.id&&!a.sub).forEach(a=>{a.ok=p.steps.map(()=>false);a.foto=p.steps.map(()=>[])})}});
 M.noUpl1=1;saveM();refresh();mt(n?n+' procedure ripulite: nessuna richiesta di foto o documenti':'Procedure già senza richieste di foto o documenti')}catch(er){}finally{MN._nu=0}}
// una tantum: tipo «Scaffalature» con le procedure UNI EN 15635 (trimestrale con 2 foto + annuale)
async function addScaf(){if(M.scaf1||MN._sc||!isR()||!M.proc.length)return;if(!M.noUpl1){setTimeout(addScaf,800);return}MN._sc=1;try{
 const L=(await (await fetch('../manut_std.json?v=2.9.8',{cache:'no-store'})).json()).filter(x=>x.comp==='Scaffalature');if(M.scaf1||!L.length)return;
 let t=M.tipi.find(x=>/^scaffal/i.test(x.nome||''));if(!t){t={id:nid('t'),nome:'Scaffalature',procs:[]};M.tipi.push(t)}
 const out=[];L.forEach(x=>{if(M.proc.some(p=>p.desc===x.desc))return;const cod=M.proc.some(p=>p.cod===x.cod)?nextCod():x.cod;
  const p={id:nid('p'),cod,desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,avv:x.avv,min:x.min,mat:x.mat,steps:JSON.parse(JSON.stringify(x.steps)),doc:null};M.proc.push(p);t.procs.push(p.id);out.push(cod)});
 M.scaf1=1;saveM();refresh();if(out.length)mt('Aggiunte '+out.join(' e ')+' (Scaffalature)')}catch(er){}finally{MN._sc=0}}
// una tantum (v2.14.0): procedure termoregolatori HB-Therm dal manuale
async function addHB(){if(M.hb1||MN._hb||!isR()||!M.proc.length)return;if(!M.scaf1){setTimeout(addHB,900);return}MN._hb=1;try{
 const L=(await (await fetch('../manut_std.json?v=2.14.0',{cache:'no-store'})).json()).filter(x=>x.comp==='Termoregolatore HB-Therm');if(M.hb1||!L.length)return;
 const loto=docList().find(d=>/loto/i.test(d.name||''))||null;
 let t=M.tipi.find(x=>/hb.?therm/i.test(x.nome||''));if(!t){t={id:nid('t'),nome:'Termoregolatore HB-Therm',procs:[]};M.tipi.push(t)}
 const out=[];L.forEach(x=>{if(M.proc.some(p=>p.desc===x.desc))return;const cod=M.proc.some(p=>p.cod===x.cod)?nextCod():x.cod;
  const p={id:nid('p'),cod,desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,avv:x.avv,min:x.min,mat:x.mat,steps:JSON.parse(JSON.stringify(x.steps)),doc:x.loto&&loto?{id:loto.id,name:loto.name,type:loto.type}:null};M.proc.push(p);t.procs.push(p.id);out.push(cod)});
 M.hb1=1;saveM();refresh();if(out.length)mt('Aggiunte '+out.join(', ')+' (Termoregolatore HB-Therm)')}catch(er){}finally{MN._hb=0}}
// una tantum (v2.14.8): procedure serbatoi in pressione e compressori
async function addPC(){if(M.pc1||MN._pc||!isR()||!M.proc.length)return;if(!M.hb1){setTimeout(addPC,900);return}MN._pc=1;try{
 const TN=['Serbatoio in pressione','Compressore a vite','Essiccatore'];const L=(await (await fetch('../manut_std.json?v=2.14.8b',{cache:'no-store'})).json()).filter(x=>TN.includes(x.comp));if(M.pc1||!L.length)return;
 const out=[];TN.forEach(nm=>{let t=M.tipi.find(x=>(x.nome||'').trim().toLowerCase()===nm.toLowerCase());if(!t){t={id:nid('t'),nome:nm,procs:[]};M.tipi.push(t)}
  L.filter(x=>x.comp===nm).forEach(x=>{if(M.proc.some(p=>p.desc===x.desc))return;const cod=M.proc.some(p=>p.cod===x.cod)?nextCod():x.cod;
   const p={id:nid('p'),cod,desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,avv:x.avv,min:x.min,mat:x.mat,est:x.est?1:0,steps:JSON.parse(JSON.stringify(x.steps)),doc:null};M.proc.push(p);t.procs.push(p.id);out.push(cod)})});
 M.pc1=1;M.pc2=1;saveM();refresh();if(out.length)mt('Aggiunte '+out.join(', ')+' (serbatoi, compressori, essiccatori)')}catch(er){}finally{MN._pc=0}}
// una tantum: tipo Essiccatore separato, tagliando + F-gas uniti in un solo intervento esterno annuale
async function fixPC(){if(!M.pc1||M.pc2||MN._pc2||!isR()||!M.proc.length)return;MN._pc2=1;try{
 const L=await (await fetch('../manut_std.json?v=2.14.8b',{cache:'no-store'})).json();if(M.pc2)return;const S=c=>L.find(x=>x.cod===c);
 const byD=d=>M.proc.find(p=>p.desc===d);const tC=M.tipi.find(x=>(x.nome||'').trim().toLowerCase()==='compressore a vite');
 let tE=M.tipi.find(x=>(x.nome||'').trim().toLowerCase()==='essiccatore');if(!tE){tE={id:nid('t'),nome:'Essiccatore',procs:[]};M.tipi.push(tE)}
 const setSteps=(p,x)=>{Object.assign(p,{desc:x.desc,norma:x.norma,min:x.min,mat:x.mat,steps:JSON.parse(JSON.stringify(x.steps))});M.att.filter(a=>a.proc===p.id).forEach(a=>{a.ok=p.steps.map((s,k)=>(a.ok||[])[k]||false);a.foto=p.steps.map((s,k)=>(a.foto||[])[k]||[])})};
 const e=byD('Essiccatore – Controllo mensile');if(e){M.tipi.forEach(t=>{if(t!==tE)t.procs=t.procs.filter(id=>id!==e.id)});if(!tE.procs.includes(e.id))tE.procs.push(e.id)}
 const c81=byD('Compressore – Controllo e pulizia mensile'),x81=S('PM081');if(c81&&x81)setSteps(c81,{...x81,desc:c81.desc});
 const c82=byD('Compressore – Tagliando (12 mesi o 4000 h)'),x82=S('PM082');if(c82&&x82){setSteps(c82,x82);c82.est=1}
 const f=byD('Essiccatore – Controllo perdite F-gas');if(f){M.tipi.forEach(t=>t.procs=t.procs.filter(id=>id!==f.id));const open=M.att.some(a=>a.proc===f.id);
  if(!open){M.ass=M.ass.filter(a=>a.proc!==f.id);M.proc=M.proc.filter(p=>p.id!==f.id)}}
 M.pc2=1;saveM();refresh();mt('Procedure compressori/essiccatori aggiornate')}catch(er){}finally{MN._pc2=0}}
// una tantum (v2.15.2): procedure carroponte
async function addCP(){if(M.cp1||MN._cp||!isR()||!M.proc.length)return;if(!M.pc1){setTimeout(addCP,900);return}MN._cp=1;try{
 const nm='Carroponte';const L=(await (await fetch('../manut_std.json?v=2.15.2',{cache:'no-store'})).json()).filter(x=>x.comp===nm);if(M.cp1||!L.length)return;
 let t=M.tipi.find(x=>(x.nome||'').trim().toLowerCase()===nm.toLowerCase());if(!t){t={id:nid('t'),nome:nm,procs:[]};M.tipi.push(t)}const out=[];
 L.forEach(x=>{if(M.proc.some(p=>p.desc===x.desc))return;const cod=M.proc.some(p=>p.cod===x.cod)?nextCod():x.cod;
  const p={id:nid('p'),cod,desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,avv:x.avv,min:x.min,mat:x.mat,est:x.est?1:0,steps:JSON.parse(JSON.stringify(x.steps)),doc:null};M.proc.push(p);if(!x.noTipo)t.procs.push(p.id);out.push(cod)});
 M.cp1=1;saveM();refresh();if(out.length)mt('Aggiunte '+out.join(', ')+' (carroponte)')}catch(er){}finally{MN._cp=0}}

// una tantum (v2.21.0): procedure Moretto (fascicolo MP) e macchine nella categoria «Impianto materia prima (Moretto)»
async function addMP(){if(M.mp1||MN._mp||!isR()||!M.proc.length)return;if(!M.cp1){setTimeout(addMP,900);return}MN._mp=1;try{
 const nk=x=>String(x||'').trim().toLowerCase().replace(/\s+/g,' ');const cat=(M.cat||[]).find(c=>nk(c.nome)===nk('Impianto materia prima (Moretto)'));
 if(!cat)return mt('Categoria «Impianto materia prima (Moretto)» non trovata: procedure Moretto non caricate');
 const L=(await (await fetch('../manut_std.json?v=2.21.0',{cache:'no-store'})).json()).filter(x=>x.mp);if(M.mp1||!L.length)return;
 let np=0,ni=0;L.forEach(x=>{let t=M.tipi.find(y=>nk(y.nome)===nk(x.comp));if(!t){t={id:nid('t'),nome:x.comp,procs:[]};M.tipi.push(t)}
  let p=M.proc.find(y=>y.desc===x.desc);if(!p){const cod=M.proc.some(y=>y.cod===x.cod)?nextCod():x.cod;p={id:nid('p'),cod,desc:x.desc,norma:x.norma,tipo:x.tipo,int:x.int,avv:x.avv,min:x.min,mat:x.mat,est:0,steps:JSON.parse(JSON.stringify(x.steps)),doc:null};M.proc.push(p);np++}
  if(!t.procs.includes(p.id))t.procs.push(p.id);
  (x.matr||[]).forEach(m=>{if(M.imp.some(i=>i.cod===m))return;const c={id:nid('c'),tipo:t.id,sigla:x.comp};const i={id:nid('i'),cod:m,nome:x.comp,cli:'',desc:'Moretto',cat:cat.id,comps:[c]};M.imp.push(i);ni++;
   t.procs.filter(id=>M.proc.some(y=>y.id===id)).forEach(pid=>assign(i.id,pid,null,null,c.id))})});
 M.mp1=1;saveM();refresh();mt('Moretto: '+np+' procedure e '+ni+' macchine aggiunte in «'+cat.nome+'»')}catch(er){mt('Caricamento procedure Moretto non riuscito: '+(er.message||er))}finally{MN._mp=0}}
const EST=p=>p&&p.est?'<span style="color:#8a5300;font-weight:600">🏢 Fornitore esterno</span>':'';
// una tantum: tempo di avviso su tutte le procedure (mensili 7 gg, trimestrali 15, semestrali 30, annuali e oltre 60)
function setAvv(){if(M.avv1||!isR()||!M.proc.length)return;M.proc.forEach(p=>{if(p.avv==null||p.avv==='')p.avv=avvDef(p)});M.avv1=1;saveM()}
function migra(){if(!M.nofoto1){M.proc.forEach(p=>(p.steps||[]).forEach(x=>x.foto=false));M.nofoto1=true;if(isR())setTimeout(saveM,0)}M.imp.forEach(i=>{if(!i.avviato&&(M.vis.some(v=>v.imp===i.id)||M.att.some(a=>a.imp===i.id)||M.ass.some(s=>s.imp===i.id&&s.last)))i.avviato=true})}
const CAT=id=>M.cat.find(c=>c.id===id);
const catPath=id=>{const out=[];let c=CAT(id),n=0;while(c&&n++<20){out.unshift(c.nome);c=CAT(c.par)}return out.join(' › ')};
const catKids=id=>M.cat.filter(c=>(c.par||null)===(id||null));
const catDesc=id=>{const r=new Set([id]);let ch=true;while(ch){ch=false;M.cat.forEach(c=>{if(c.par&&r.has(c.par)&&!r.has(c.id)){r.add(c.id);ch=true}})}return r};
function catOpts(sel,none){const out=[];const walk=(par,d)=>catKids(par).sort((a,b)=>a.nome.localeCompare(b.nome)).forEach(c=>{out.push(`<option value="${c.id}" ${c.id===sel?'selected':''}>${'— '.repeat(d)}${e_(c.nome)}</option>`);walk(c.id,d+1)});walk(null,0);return `<option value="">${none||'— nessuna —'}</option>`+out.join('')}
const qm=(...s)=>!MN.f.q||s.join(' ').toLowerCase().includes(MN.f.q.toLowerCase());
function attOk(a){const i=IA(a),p=PA(a);if(!p)return false;const f=MN.f;return(!f.imp||a.imp===f.imp)&&(!f.proc||a.proc===f.proc)&&(!f.man||(f.man==='-'?!a.man:a.man===f.man))&&(!f.stato||status(a)[2]===f.stato)&&qm(i.cod,i.nome,i.cli,CMP(a),p.cod,p.desc)}

// ---------- viste ----------
const LEAF=['isg','ppian','pcar','ppers','pric','psto','manut','mcar','mpar','mcp','mpers','mimp','mric','msto','mlog','cimp','ccat','ctipi','cproc'];
const HEAD={isg:['Segnalazioni','Richieste arrivate dagli altri reparti (il responsabile le assegna a una persona e diventano attività) e segnalazioni inviate ad altri reparti.'],ppian:['Pianificazione produzione','Cambi produzione nel calendario: trascinali su un altro giorno per ripianificarli, aprili per modificarli o eliminarli.'],pcar:['Carico persone','Cambi assegnati a ogni montastampi, settimana per settimana.'],ppers:['Attività assegnate','Cambi produzione da eseguire per montastampi.'],pric:['Segnalazioni','Segnalazioni della produzione (separate da quelle della manutenzione).'],psto:['Storico produzione','Cambi produzione chiusi dai montastampi.'],mcp:['Cambi produzione','Piano cambi caricato da Excel (Risorsa = linea di produzione): a ogni riga si assegnano manutentore (solo linee con robot) e montastampi.'],mpar:['Pareto non programmati','Interventi non programmati per tipo di componente: quali macchine, elementi e problemi pesano di più.'],mcar:['Carico persone','Ore di manutenzione e di supporto al plant per ogni manutentore, settimana per settimana, dai turni di Turni e ferie.'],manut:['Pianificazione','Panoramica dell\'anno e calendario. In ogni manutenzione entrano solo le procedure già scadute alla data scelta.'],mpers:['Attività assegnate','Manutenzioni da eseguire, per persona e per impianto.'],mimp:['Impianti','Ultima e prossima manutenzione di ogni impianto. Aprilo per storico, note e ricambi.'],mric:['Segnalazioni','Note e ricambi necessari degli impianti, raccolti in un unico punto. Il responsabile segna gli acquisti e archivia.'],mlog:['Registro attività','Tutto quello che è successo alle attività: pianificazioni, assegnazioni, spostamenti, completamenti, attività tornate da ripianificare.'],msto:['Storico interventi','Attività eseguite, con rapporto PDF ed esportazione Excel.'],cimp:['Impianti','Anagrafica impianti e componenti.'],ccat:['Categorie impianti','Classificazione a livelli (es. Plant › Reparto › Tipologia). Ogni impianto si assegna a una categoria.'],ctipi:['Tipi componente','Le procedure del tipo valgono per tutti i componenti di quel tipo.'],cproc:['Procedure','Modelli di manutenzione: frequenza, passi da confermare, documento.']};
window.vManut=function(){start();if(!LEAF.includes(S.tab)){const v=document.getElementById('view');if(v)v.innerHTML='';return}draw()};
function draw(){return(window.KS||(f=>f()))(draw0)}
function draw0(){const v=document.getElementById('view');if(!v||!LEAF.includes(S.tab))return;
 if(MN.err){v.innerHTML=`<div class="panel"><b>Area manutenzione non accessibile.</b><p class="muted">${e_(MN.err)}. Controlla le regole di Firestore.</p></div>`;return}
 if(!MN.ready){v.innerHTML=`<div class="panel muted">Caricamento manutenzione… ${e_(MN.stage||'')}</div>`;setTimeout(()=>{if(!MN.ready)draw()},1500);return}
 if(MN.tab!==S.tab){MN.tab=S.tab;MN.f={imp:'',stato:'',man:'',proc:'',q:'',da:'',a:'',cat:''};if(S.tab!=='mimp')MN.impSel=null}
 const R=isR(),npb=`<button class="btn" onclick="MNX.np()">+ Intervento non programmato</button>`,lib=(R?`<button class="btn" onclick="MNX.newLib()">+ Altra attività</button>`:'')+npb,act={mimp:npb,msto:npb,manut:R?`${lib}<button class="btn" onclick="MNX.mxXls()">⇩ Esportazione Excel</button><label class="btn" style="cursor:pointer">⇧ Importazione Excel<input type="file" accept=".xlsx,.xls" hidden onchange="this.files[0]&&MNX.mxImp(this.files[0]);this.value=''"></label><button class="btn" onclick="MNX.auto()">⚙ Pianificazione automatica</button><button class="btn pri" onclick="MNX.plan()">+ Pianifica manutenzione</button>`:npb,mpers:lib+`<button class="btn" onclick="MNX.diag()">Diagnostica</button>`,isg:`<button class="btn pri" onclick="MNX.isgNew()">+ Segnalazione</button>`,pric:`<button class="btn pri" onclick="MNX.psNew()">+ Segnalazione</button>`,ppian:canCP()?`<button class="btn pri" onclick="MNX.cpEd()">+ Cambio</button>`:'',mcp:canCP()?`<button class="btn" onclick="MNX.cpEd()">+ Riga</button><label class="btn pri" style="cursor:pointer">⇧ Carica Excel<input type="file" accept=".xlsx,.xls" hidden onchange="this.files[0]&&MNX.cpFile(this.files[0]);this.value=''"></label>`:'',ccat:`<button class="btn pri" onclick="MNX.catAdd()">+ Livello principale</button>`,mric:'',cimp:`<button class="btn" onclick="MNX.qi()">Inserimento rapido</button><button class="btn pri" onclick="MNX.newImp()">+ Nuovo impianto</button>`,ctipi:`<button class="btn pri" onclick="MNX.newTipo()">+ Nuovo tipo</button>`,cproc:`<button class="btn" onclick="MNX.procPdf()">⇩ PDF procedure</button><button class="btn pri" onclick="MNX.editProc()">+ Nuova procedura</button>`}[S.tab]||'';
 const hd=S.tab==='mimp'&&MN.impSel?null:HEAD[S.tab];
 v.innerHTML=`<div class="mnt">${MN.noProc?'<div class="mn-info" style="border-left-color:var(--accent)">Procedure non trovate: i dati sono in sola lettura. Avvisa l\'assistenza.</div>':''}${hd?`<div class="mn-head"><div><h2>${hd[0]}</h2><div class="muted">${hd[1]}</div></div><div class="row">${act}</div></div>`:''}<div id="mnBody"></div></div>`;
 const body=document.getElementById('mnBody');
 const r=({isg:vISG,ppian:vPPian,pcar:vPCar,ppers:vPPers,pric:vPSeg,psto:vPSto,manut:vPian,mcar:vCar,mpers:vPers,mimp:vImpM,mpar:vPar,mcp:vCP,mric:vRic,msto:vSto,mlog:vLog,cimp:vImp,ccat:vCat,ctipi:vTipi,cproc:vProc})[S.tab]();
 if(r&&r.then){body.innerHTML='<div class="muted">Caricamento…</div>';r.then(h=>{if(document.getElementById('mnBody')===body){body.innerHTML=h;after()}})}else{body.innerHTML=r;after()}}
function after(){if(MN.focus){const e=document.getElementById(MN.focus);if(e){e.focus();e.setSelectionRange?.(e.value.length,e.value.length)}MN.focus=null}}

// elementi
const item=(col,title,sub,right,click)=>`<div class="mn-it"${click?` role="button" tabindex="0" onclick="${click}" onkeydown="if(event.key==='Enter')${click}"`:''}><span class="mn-bar" style="background:${col}"></span><div class="mn-c"><div class="mn-t">${title}</div>${sub?`<div class="mn-s">${sub}</div>`:''}</div>${right?`<div class="mn-r" onclick="event.stopPropagation()">${right}</div>`:''}</div>`;
const detH=a=>{const st=a._steps&&a._steps.length?a._steps:(a.np?[]:(P(a.proc)||{}).steps||[]);const n=x=>String(x).replace('.',',');
 const r=[a.np?`<div><b>Causale:</b> ${e_(a.caus)} · <b>Tempo:</b> ${hOre(a.ore)}</div>`:'',a._free&&a._free.desc&&!a.np?`<div>${e_(a._free.desc)}</div>`:'',
 st.length?`<ol style="margin:4px 0 4px 18px;padding:0">${st.map((x,k)=>`<li>${a.ok&&a.ok[k]?'✓':'✗'} ${e_(x.t)}${a.foto&&(a.foto[k]||[]).length?` <span class="muted">(${a.foto[k].length} foto)</span>`:''}</li>`).join('')}</ol>`:'',
 a._mancanti&&a._mancanti.length?`<div style="color:var(--accent)"><b>Mancanti:</b> ${e_(a._mancanti.join(', '))}</div>`:'',
 a.note&&!a.xls?`<div><b>${a.np?'Descrizione':'Note'}:</b> ${e_(a.note)}</div>`:'',
 a.ric&&a.ric.length?`<div><b>Ricambi:</b> ${a.ric.map(x=>e_((x.cod?x.cod+' · ':'')+x.desc+' ×'+n(x.q))).join('; ')}</div>`:'',
 a.oreImp!=null?`<div><b>Ore impianto:</b> ${n(a.oreImp)}${a.oreImpPrec!=null?' (prima '+n(a.oreImpPrec)+')':''}</div>`:'',
 a.oreEl!=null?`<div><b>Ore elemento:</b> ${n(a.oreEl)}</div>`:''].join('');
 return `<details style="flex-basis:100%;width:100%" onclick="event.stopPropagation()"><summary style="cursor:pointer">Dettaglio attività</summary><div style="font-size:13px;padding:4px 0">${r||'<span class="muted">Nessun dettaglio</span>'}</div></details>`};
const list=(arr,empty)=>`<div class="mn-list">${arr.join('')||`<div class="mn-empty muted">${empty}</div>`}</div>`;
const sel=(k,l,o)=>`<label class="mn-fs">${l}<select onchange="MNX.f('${k}',this.value)"><option value="">Tutti</option>${o.map(([v,t])=>`<option value="${e_(v)}" ${MN.f[k]===v?'selected':''}>${e_(t)}</option>`).join('')}</select></label>`;
const fImp=()=>fTree('imp','Impianto','imp','Tutti');
const fProc=()=>sel('proc','Procedura',M.proc.map(p=>[p.id,p.cod]));
const fMan=(l='Manutentore',none=true)=>sel('man',l,PERS().map(p=>[p,p]).concat(none?[['-','Da assegnare']]:[]));
const fStato=()=>sel('stato','Stato',[['r','In ritardo'],['g','Oggi'],['b','Pianificate']]);
const fQ=()=>`<label class="mn-fq">Cerca<input id="mnQ" type="search" value="${e_(MN.f.q)}" placeholder="Impianto, componente, procedura…" oninput="MNX.q(this.value)"></label>`;
const anyF=()=>Object.values(MN.f).some(Boolean);
const fBox=(h,n)=>`<div class="mn-fb">${fQ()}${h}${anyF()?`<button class="btn" onclick="MNX.reset()">Azzera</button>`:''}</div>${n!=null?`<div class="mn-cnt muted">${n}</div>`:''}`;
const dot=(t,c)=>`<span class="mn-st" style="color:${c}">${t}</span>`;

const MESI=['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
function yCounts(y,imp){const im=typeof imp==='function'?imp:(x=>!imp||x===imp);const pian=Array(12).fill(0),fatte=Array(12).fill(0);
 // conteggio per attività (come «Fatte questo mese»): pianificate = aperte con data nel mese + chiuse nel mese
 M.att.filter(a=>a.due&&a.due.startsWith(y)&&im(a.imp)).forEach(a=>pian[+a.due.slice(5,7)-1]++);
 (H[y]||[]).filter(a=>a.chiusa&&im(a.imp)).forEach(a=>{const k=+a.chiusa.slice(5,7)-1;fatte[k]++;pian[k]++});
 return{pian,fatte}}
function yearGrid(y,imp,fn,selM){const c=yCounts(y,imp),cur=tdy().slice(0,7);
 return `<div class="mn-yr">${MESI.map((m,k)=>{const ym=y+'-'+String(k+1).padStart(2,'0');return `<button class="mn-mo${ym===selM?' sel':''}${ym===cur?' cur':''}${ym<cur?' past':''}" onclick="MNX.${fn}('${ym}')"><b>${m}</b><span class="${c.pian[k]?'p':''}">${c.pian[k]} pianificate</span><span class="${c.fatte[k]?'f':''}">${c.fatte[k]} fatte</span></button>`}).join('')}</div>`}
function zOk(id){const z=MN.pz;if(!z)return true;const i=id&&I(id);if(z==='_none')return !!i&&!(i.cat&&M.cat.some(c=>c.id===i.cat));return !!i&&catDesc(z).has(i.cat)}
async function vPian(){await EPT.load();const y=MN.anno2||(MN.anno2=tdy().slice(0,4));const cy=tdy().slice(0,4);await storico(y);await storico(cy);
 const t=tdy(),all=M.imp.filter(i=>!i.dism&&zOk(i.id)).map(i=>({i,...impStatus(i.id)}));const ord={r:0,g:1,b:2,n:3,v:4};
 const pianR=all.filter(r=>r.toPlan&&!M.ass.some(s=>s.imp===r.i.id&&pend(s))).sort((a,b)=>ord[a.w[2]]-ord[b.w[2]]||((a.next||'9')<(b.next||'9')?-1:1));
 const ripA=M.att.filter(a=>!a.due&&zOk(a.imp));
 const late=M.att.filter(a=>a.due&&a.due<t&&zOk(a.imp));
 const plan=M.att.filter(a=>a.due&&a.due>=t&&zOk(a.imp));
 const mm=t.slice(0,7),done=(H[cy]||[]).filter(a=>a.chiusa.startsWith(mm)&&zOk(a.imp)).sort((a,b)=>a.chiusa<b.chiusa?1:-1);
 const win=+M.winDays||90,lim=addD(t,win),nextL=M.ass.filter(s=>{const p=P(s.proc);return p&&!p._miss&&p.tipo!=='evento'&&s.next&&s.next<=lim&&!planned(s)&&!pend(s)&&I(s.imp)&&!I(s.imp).dism&&!I(s.imp).guasto&&zOk(s.imp)}).sort((a,b)=>a.next<b.next?-1:1);
 const docS=M.imp.filter(i=>!i.dism&&zOk(i.id)).flatMap(i=>(i.docs||[]).filter(d=>d.scad&&d.scad<=lim).map(d=>({i,d}))).sort((a,b)=>a.d.scad<b.d.scad?-1:1);
  const box=MN.box||'pian';
 const k=(key,l,n,col,sub)=>`<button class="mn-kpi" style="--c:${col}" onclick="MNX.box('${key}')" aria-pressed="${box===key}"><b>${n}</b><span>${l}</span>${sub?`<span style="font-size:11px">${sub}</span>`:''}</button>`;
 const ripImp=[...new Set(ripA.filter(a=>a.imp).map(a=>a.imp))];
 let lst='',tit='';
 if(box==='pian'){tit='Da pianificare';lst=list(pianR.map(r=>item(r.w[1],`${e_(r.i.cod)} · ${e_(r.i.nome)}`,`${dot(r.w[0],r.w[1])}${r.mai?'<span>mai pianificato</span>':`<span>${r.toPlan} procedure</span>`}${r.next&&!r.mai?`<span>dal ${fd(r.next)}</span>`:''}${r.inc?`<span style="color:var(--warn);font-weight:600">${r.inc} da concludere</span>`:''}`,isR()?`<button class="btn" onclick="event.stopPropagation();MNX.salta('${r.i.id}')">Elimina</button><button class="btn pri" onclick="MNX.plan('${r.i.id}')">Pianifica</button>`:'',`MNX.apriImp('${r.i.id}')`)),'Niente da pianificare 👍')}
 if(box==='rip'){tit='Da ripianificare';lst=list(ripA.map(a=>{const p=PA(a);return item('var(--accent)',`${e_(p.cod)} · ${e_(p.desc)}`,`${dot(a.sub?'Passi mancanti':'Non completata','var(--accent)')}${INOME(a)?`<span>${e_(INOME(a))}</span>`:''}<span class="mn-who${a.man?'':' none'}">👤 ${e_(a.man||'senza nome')}</span>`,isR()?`<button class="btn" onclick="event.stopPropagation();MNX.elimina('${a.id}')">Elimina</button>`+(a.ass?`<button class="btn pri" onclick="MNX.plan('${a.imp}')">Ripianifica</button>`:`<button class="btn pri" onclick="MNX.rip('${a.id}')">Ripianifica</button>`):'',`MNX.esegui('${a.id}')`)}),'Niente da ripianificare 👍')}
 if(box==='prox'){tit=`Prossime scadenze <label class="muted" style="font-size:13px;font-weight:400;margin-left:8px">nei prossimi ${isR()?`<input type="number" min="1" max="730" value="${win}" style="width:70px" onchange="MNX.win(this.value)">`:win} giorni</label>`;lst=(docS.length?`<h4 style="margin:4px 0 6px">Documenti in scadenza</h4>`+list(docS.map(({i,d})=>item(scadCol(d.scad)||'var(--ok)',`📄 ${e_(DTIP[d.tipo]||'Documento')} · ${e_(i.cod)}`,`${dot((d.scad<t?'Scaduto il ':'Scade il ')+fd(d.scad),scadCol(d.scad)||'var(--ok)')}<span>${e_(d.name)}</span>`,`<button class="btn" onclick="MNX.viewBlob('${d.id}')">Apri</button>`,`MNX.apriImp('${i.id}')`)),'')+`<h4 style="margin:12px 0 6px">Procedure</h4>`:'')+list(nextL.map(s=>{const p=P(s.proc),i=I(s.imp),gg=Math.round((new Date(s.next+'T12:00:00')-new Date(t+'T12:00:00'))/864e5),inA=gg<=avvOf(p),cons=s.next<t?t:s.next;
  return item(inA?'var(--warn)':'var(--ok)',`${e_(p.cod)} · ${e_(p.desc)}`,`${dot((gg<0?'Scaduta':inA?'In scadenza':'Scade')+' il '+fd(s.next),gg<0?'var(--accent)':inA?'var(--warn)':'var(--ok)')}<span>${gg<0?'da '+(-gg)+' giorni':'tra '+gg+' giorni'}</span><span>consigliata <b>${fd(cons)}</b></span>${EST(p)}<span>${e_(i.cod)} · ${e_(i.nome)}</span>${CMP(s)?`<span>${e_(CMP(s))}</span>`:''}${p.min?`<span>⏱ ${p.min} min</span>`:''}`,(isR()?`<label class="muted" style="font-size:12px;display:grid;gap:2px" title="Vale per questa procedura su tutti gli impianti">🔔 Avviso (gg)<input type="number" min="0" value="${avvOf(p)}" style="width:70px" onchange="MNX.setAvv('${p.id}',this.value)"></label><button class="btn pri" title="Apre la pianificazione sulla data consigliata: puoi spostarla e assegnarla" onclick="MNX.plan('${i.id}','${cons}')">Pianifica</button>`:`<span class="muted" style="font-size:12px">🔔 ${avvOf(p)} gg</span>`),`MNX.apriImp('${i.id}')`)}),'Nessuna scadenza nei prossimi 90 giorni.')}
 if(box==='late'){tit='In ritardo';lst=attList(late,isR())}
 if(box==='plan'){tit='Pianificate';lst=attList(plan,isR())}
 if(box==='done'){tit='Fatte questo mese';lst=list(done.map(a=>item(a.parziale?'var(--warn)':'var(--ok)',`${e_(a._pcod)} · ${e_(a._pdesc)}`,`<span><b>${fd(a.chiusa)}</b></span>${a._imp?`<span>${e_(a._imp)}</span>`:''}<span>👤 ${e_(a.esec)}</span>${a.parziale?'<span style="color:var(--warn);font-weight:600">chiusa in parte</span>':''}`,`<button class="btn sm" onclick="MNX.pdf('${cy}','${a.id}')">PDF</button>${isR()?`${!a.np?`<button class="btn sm" onclick="MNX.modFatta('${cy}','${a.id}')">Modifica</button>`:''}<button class="btn sm" onclick="MNX.riapri('${cy}','${a.id}')">${a.np?'Apri / modifica':'Riapri'}</button><button class="btn sm" onclick="MNX.elFatta('${cy}','${a.id}')">Elimina</button>`:''}`)),'Nessuna attività completata questo mese.')}
 return anomH()+(M.cat.length?`<div class="row" style="margin-bottom:10px">${fTree('pz','Zona','cat','Tutte')}</div>`:'')+`<div class="mn-kpis mn-k5 mn-k6">${k('pian','Da pianificare',pianR.length,'var(--accent)','impianti')}${k('rip','Da ripianificare',ripA.length,'#b4235a','tolte da te o con passi mancanti')}${k('late','In ritardo',late.length,'var(--warn)','data passata, non concluse')}${k('plan','Pianificate',plan.length,'var(--info)','da oggi in poi')}${k('prox','Prossime scadenze',nextL.length+docS.length,'#2f7d6d','nei prossimi '+win+' giorni')}${k('done','Fatte',done.length,'var(--ok)','questo mese')}</div>
 <div class="mn-calw" style="margin-bottom:14px">${cal()}</div>
 <div class="mn-calw" style="margin-bottom:14px"><div class="mn-calh"><button class="btn" onclick="MNX.anno2(-1)" aria-label="Anno precedente">‹</button><h3>Pianificate e fatte per mese · ${y}</h3><button class="btn" onclick="MNX.anno2(1)" aria-label="Anno successivo">›</button></div>${yearGrid(y,MN.pz?zOk:null,'meseSel',MN.mese)}</div>
 <div><h3 style="margin-bottom:8px">${tit}</h3>${lst}</div>`}
function cal(){const m=MN.mese||(MN.mese=tdy().slice(0,7));const [Y,Mo]=m.split('-').map(Number);
 const first=new Date(Y,Mo-1,1),start=new Date(first);start.setDate(1-((first.getDay()+6)%7));
 const ev={};M.vis.filter(v=>zOk(v.imp)).forEach(v=>(ev[v.data]=ev[v.data]||[]).push(v));
 const loose={};M.att.filter(a=>!a.vis&&a.due&&zOk(a.imp)).forEach(a=>{const k=a.due+'|'+(a.imp||a.id);loose[k]=loose[k]||{data:a.due,imp:a.imp,n:0,man:a.man,tit:a.free?a.free.titolo:null,aid:a.id};loose[k].n++});
 Object.values(loose).forEach(x=>(ev[x.data]=ev[x.data]||[]).push({loose:1,...x}));
 cpL().filter(x=>!x.chiusa&&/^\d{4}-\d{2}-\d{2}$/.test(x.ini||'')).forEach(x=>(ev[x.ini]=ev[x.ini]||[]).push({cpx:x}));
 if(isR()){const t0=tdy(),lim=addD(t0,+M.winDays||90),sg={};M.ass.forEach(s=>{const p=P(s.proc),i=I(s.imp);if(!p||p._miss||p.tipo==='evento'||!s.next||s.next>lim||planned(s)||pend(s)||!i||i.dism||i.guasto||!zOk(s.imp))return;const d=s.next<t0?t0:s.next,k=d+'|'+s.imp;(sg[k]=sg[k]||{sug:1,data:d,imp:s.imp,ids:[]}).ids.push(s.id)});
  Object.values(sg).forEach(x=>(ev[x.data]=ev[x.data]||[]).push(x))}
 const chip=v=>{if(v.cpx){const x=v.cpx;return `<button class="mn-chip" ${canCPM()?`draggable="true" ondragstart="event.dataTransfer.setData('text/plain','cp|${x.id}')"`:''} style="--c:#6a1b9a;background:#f3e8fb" onclick="event.stopPropagation();MNX.cpApri('${x.id}')" title="Cambio produzione: ${e_(x.prod||'')}${canCPM()?' · trascina per ripianificare':''}">🏭 <b>L.${e_(cpR(x.ris))}</b> <span>${e_(x.prod||'')}${x.per?' · '+e_(x.per.split(' ')[0]):''}</span></button>`}if(v.sug){const i=I(v.imp);return `<button class="mn-chip" draggable="true" ondragstart="event.dataTransfer.setData('text/plain','sug|${v.imp}|${v.ids.join(',')}')" style="--c:#c07a00;background:#fff4dc;border:1px dashed #c07a00" onclick="event.stopPropagation();MNX.plan('${v.imp}','${v.data}')" title="Consigliata: trascina sul giorno per pianificarla"><b>${e_(i.cod)}</b> <span>${v.ids.length} da pian.</span></button>`}const i=I(v.imp)||{cod:v.tit||'Attività',nome:''};if(!v.loose&&!v.imp&&!v.tit){const a0=M.att.find(a=>a.vis===v.id);if(a0&&a0.free)i.cod=a0.free.titolo}const n=v.loose?v.n:M.att.filter(a=>a.vis===v.id).length;const late=v.data<tdy();
  return `<button class="mn-chip" ${!isRM()?'':v.loose?`draggable="true" ondragstart="event.dataTransfer.setData('text/plain','loose|${v.data}|${v.imp||''}|${v.aid}')"`:`draggable="true" ondragstart="event.dataTransfer.setData('text/plain','${v.id}')"`} style="--c:${late?'var(--accent)':'var(--info)'}" onclick="event.stopPropagation();${v.loose?(v.imp?`MNX.impDett('${v.imp}')`:`MNX.esegui('${v.aid}')`):`MNX.visDett('${v.id}')`}" title="${e_(i.cod+' '+i.nome)}"><b>${e_(i.cod)}</b> <span>${n} att.${v.man?' · '+e_(v.man.split(' ')[0]):''}</span></button>`};
 let cells='',agenda='';const t=tdy();
 for(let d=0;d<42;d++){const x=new Date(start);x.setDate(start.getDate()+d);const iso=isoL(x),inM=x.getMonth()===Mo-1;
  cells+=`<div class="mn-day${inM?'':' out'}${iso===t?' today':''}" ondragover="event.preventDefault();this.classList.add('drop')" ondragleave="this.classList.remove('drop')" ondrop="event.preventDefault();MNX.drop(event.dataTransfer.getData('text/plain'),'${iso}')" onclick="MNX.plan(null,'${iso}')" title="Pianifica il ${fd(iso)}"><span class="mn-dn">${x.getDate()}</span>${(ev[iso]||[]).map(chip).join('')}</div>`;
  if(inM&&ev[iso])agenda+=`<div class="mn-ag"><b>${x.toLocaleDateString('it-IT',{weekday:'short',day:'numeric'})}</b>${ev[iso].map(chip).join('')}</div>`}
 const mn=new Date(Y,Mo-1,1).toLocaleDateString('it-IT',{month:'long',year:'numeric'});
 return `<div class="mn-calh"><button class="btn" onclick="MNX.mese(-1)" aria-label="Mese precedente">‹</button><h3>${mn}</h3><button class="btn" onclick="MNX.mese(1)" aria-label="Mese successivo">›</button><button class="btn sm" onclick="MNX.mese(0)">Oggi</button></div>
 <div class="mn-cal"><div class="mn-wd">${['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(x=>`<span>${x}</span>`).join('')}</div><div class="mn-grid">${cells}</div></div>
 <div class="mn-agenda">${agenda||'<div class="muted">Nessuna manutenzione pianificata questo mese.</div>'}</div>
 <div class="muted" style="font-size:12px;margin-top:6px">Clicca un giorno per pianificare una manutenzione · trascina una manutenzione su un altro giorno per spostarla (o aprila e cambia la data).</div>`}

function planPreview(imp,d){return M.ass.filter(s=>s.imp===imp&&P(s.proc)).map(s=>{const p=P(s.proc),pa=planned(s);
 if(pa)return{s,p,inc:false,why:'già pianificata il '+fd(pa.due)};
 if(pend(s))return{s,p,inc:true,why:pend(s).sub?'passi mancanti da completare':'non completata, da rifare'};
 if(dueOn(s,d))return{s,p,inc:true,why:(s.incompleto?'da concludere ('+s.incompleto.passi.length+' passi mancanti dal '+fd(s.incompleto.data)+') · ':'')+p.tipo==='evento'?'evento registrato':!s.next?'mai eseguita':'scaduta il '+fd(s.next)};
 return{s,p,inc:false,why:p.tipo==='evento'?'in attesa di evento':'non ancora: prossima dal '+fd(s.next)}})}
function drawPlan(){const P_=MN.pl;const i=P_.imp&&I(P_.imp);const pv=i?planPreview(i.id,P_.data).filter(x=>!planned(x.s)):[];
 if(P_.sel==null)P_.sel=pv.filter(x=>x.inc).map(x=>x.s.id);const sel=new Set(P_.sel);
 const comps=i?(i.comps||[]):[];const first=i&&!i.avviato;
 const row=x=>`<label class="mn-chk${x.inc?'':' mn-nd'}"><input type="checkbox" ${sel.has(x.s.id)?'checked':''} onchange="MNX.plSel(['${x.s.id}'],this.checked)"> <span><b>${e_(x.p.cod)}</b> ${e_(x.p.desc)}${ESTI(x.p)} <span class="${x.inc?'mn-due':'muted'}">· ${x.why}</span></span>${isR()&&!planned(x.s)?PIL(x.s,';margin-left:auto'):''}</label>`;
 const cids=new Set(comps.map(c=>c.id)),orf=pv.filter(x=>!cids.has(x.s.comp));
 const blocks=[...comps,...(orf.length?[{id:'__orf',sigla:'Procedure dell\'impianto',tipo:null}]:[])].map(c=>{const l=c.id==='__orf'?orf:pv.filter(x=>x.s.comp===c.id);if(!l.length)return'';const all=l.every(x=>sel.has(x.s.id)),some=l.some(x=>sel.has(x.s.id));
  return `<div class="mn-step"><label class="mn-chk"><input type="checkbox" ${all?'checked':''} ${!all&&some?'data-mixed="1"':''} onchange="MNX.plSel(['${l.map(x=>x.s.id).join("','")}'],this.checked)"> <span><b>${e_(c.sigla)}</b> <span class="muted">· ${e_(T(c.tipo)?.nome||'')} · tutto il componente</span></span></label><div class="mn-checks" style="padding-left:32px">${l.map(row).join('')}</div></div>`}).join('');
 const n=sel.size;
 const yy=P_.data.slice(0,4);
 ovl(`<div class="mn-oh"><h2>Pianifica manutenzione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div><div class="mn-calh"><button class="btn sm" onclick="MNX.plAnno(-1)" aria-label="Anno precedente">‹</button><h3>${yy}${i?' · '+e_(i.cod):' · tutti gli impianti'}</h3><button class="btn sm" onclick="MNX.plAnno(1)" aria-label="Anno successivo">›</button></div>${yearGrid(yy,P_.imp||null,'plMese',P_.data.slice(0,7))}<div class="muted" style="font-size:12px;margin-top:4px">Tocca un mese per spostare lì la data, poi scegli il giorno.</div></div>
 <div class="evf">${impTree('Impianto','mnPlI',P_.imp,v=>MNX.pl('imp',v))}
 <label>Data<input type="date" value="${P_.data}" onchange="MNX.pl('data',this.value)"></label>
 <label>Manutentore<select onchange="MNX.pl('man',this.value,1)"><option value="">Da assegnare</option>${PERS().map(p=>`<option ${P_.man===p?'selected':''}>${e_(p)}</option>`).join('')}</select></label></div>
 ${i?`${first?'<div class="mn-info">Prima manutenzione di questo impianto: dopo averla pianificata, le procedure non scelte verranno richieste in base alla loro frequenza a partire da questa data.</div>':''}
 <div class="muted" style="font-size:13px">Scegli un componente intero o le singole procedure. Sono già spuntate quelle scadute a questa data; puoi aggiungere anche le altre.</div>
 ${blocks||(M.ass.some(x=>x.imp===i.id&&P(x.proc)&&planned(x))?'<div class="muted">Le procedure di questo impianto sono già tutte pianificate: le trovi nel calendario.</div>':`<div class="mn-info" style="border-left-color:var(--warn)">Questo impianto non ha ancora procedure: aggiungi i componenti in Impostazioni → Impianti → Configura.${isR()?` <button class="btn sm" onclick="MNX.config('${i.id}')">Configura ora</button>`:''}</div>`)}`:'<div class="muted">Scegli l\'impianto.</div>'}
 <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" ${n?'':'disabled'} onclick="MNX.planOk()">Pianifica ${n?n+' attività':''}</button></div>`);
 document.querySelectorAll('#mnOvl [data-mixed]').forEach(x=>x.indeterminate=true)}
function visDett(id){const v=M.vis.find(x=>x.id===id);if(!v)return closeO();const i=I(v.imp)||{cod:v.tit||'Attività',nome:''},l=M.att.filter(a=>a.vis===id);
 ovl(`<div class="mn-oh"><h2>Manutenzione ${e_(i.cod)} · ${e_(i.nome)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 ${isR()?`<div class="evf"><label>Data<input type="date" value="${v.data}" onchange="MNX.visSet('${id}','data',this.value)"></label><label>Manutentore<select onchange="MNX.visSet('${id}','man',this.value)"><option value="">Da assegnare</option>${PERS().map(p=>`<option ${v.man===p?'selected':''}>${e_(p)}</option>`).join('')}</select></label></div>`:`<div class="muted">${fd(v.data)} · ${e_(v.man||'da assegnare')}</div>`}
 ${list(l.map(a=>{const p=P(a.proc);return item('var(--info)',`${e_(p.cod)} · ${e_(p.desc)}`,`<span>${e_(CMP(a))}</span><span class="mn-who${a.man?'':' none'}">👤 ${e_(a.man||'senza nome')}</span><span>${a.ok.filter(Boolean).length}/${a.ok.length} passi</span>`,`<button class="btn pri" onclick="MNX.esegui('${a.id}')">Apri</button>`)}),'Tutte le attività sono state chiuse.')}
 <div class="row" style="justify-content:space-between">${isR()?`<button class="btn" onclick="MNX.visDel('${id}')">Annulla manutenzione</button>`:'<span></span>'}<button class="btn" onclick="MNX.close()">Chiudi</button></div>`)}

function attList(l,man){return list(l.sort((a,b)=>(a.due||'0')<(b.due||'0')?-1:1).map(a=>{const i=IA(a),p=PA(a),st=status(a),nd=a.ok.filter(Boolean).length;
 return item(st[1],`${e_(p.cod)} · ${e_(p.desc)}`,`${dot(st[0]+(a.due?' · '+fd(a.due):''),st[1])}<span class="mn-who${a.man?'':' none'}">👤 ${e_(a.man||'senza nome')}</span>${EST(p)}${a.sub?'<span>solo passi mancanti</span>':''}${a.riaperta?'<span style="color:var(--warn);font-weight:600">riaperta</span>':''}${a.com?'<span style="color:var(--info);font-weight:600">👥 attività comune</span>':''}${nd?`<span class="mn-prog">${nd}/${a.ok.length} passi fatti</span>`:''}${INOME(a)?`<span>${e_(INOME(a))}</span>`:''}${CMP(a)?`<span>${e_(CMP(a))}</span>`:''}${!man?'':''}`,`${man?manSel(a):''}${isR()?`<button class="btn" title="${a.com?'Togli dalle attività comuni':'Metti nelle attività comuni: la fa il primo libero'}" onclick="event.stopPropagation();MNX.comTog('${a.id}',${a.com?0:1})">${a.com?'👥 Togli da comuni':'👥 In comuni'}</button>`:''}${man&&isR()?`<button class="btn" onclick="event.stopPropagation();MNX.elimina('${a.id}')">Elimina</button>`:''}<button class="btn pri" onclick="MNX.esegui('${a.id}')">Apri</button>`,`MNX.esegui('${a.id}')`)}),'Nessuna attività.')}
const manSel=a=>`<select class="mn-man" aria-label="Manutentore" onchange="MNX.setMan('${a.id}',this.value)"><option value="">— Da assegnare —</option>${[...PERS(),...(a.man&&!PERS().includes(a.man)?[a.man]:[])].map(p=>`<option ${a.man===p?'selected':''}>${e_(p)}</option>`).join('')}</select>`;
function split(l,assign){const pr=l.filter(a=>!a.free),al=l.filter(a=>a.free);
 return (pr.length?`<h3 class="mn-sec">Attività preventive <span class="mn-n">${pr.length}</span></h3><div class="mn-list">${grouped(pr,assign)}</div>`:'')+(al.length?`<h3 class="mn-sec">Altre attività <span class="mn-n">${al.length}</span></h3>${attList(al,assign)}`:'')||'<div class="mn-empty muted">Nessuna attività.</div>'}
function grouped(l,assign){const g={};l.forEach(a=>(g[a.imp||'']=g[a.imp||'']||[]).push(a));
 const ids=Object.keys(g).sort((x,y)=>{const m=k=>g[k].map(a=>a.due).sort()[0];return m(x)<m(y)?-1:1});
 return ids.map(id=>{const i=I(id)||{cod:'—',nome:'',cli:''},arr=g[id],mans=[...new Set(arr.map(a=>a.man||''))];
  const k=(assign?'a':'m')+id,dm=arr.map(a=>a.due).filter(Boolean).sort()[0];MN._go=MN._go||{};
  return `<details class="mn-grp" ${MN._go[k]?'open':''} ontoggle="MN._go['${k}']=this.open"><summary class="mn-gh"><div><h3>${e_(i.cod)} · ${e_(i.nome)}</h3><div class="muted" style="font-size:13px">${i.cli?e_(i.cli)+' · ':''}${arr.length} attività${dm?' · prima il '+fd(dm):''}${mans.length===1&&mans[0]?' · tutte a '+e_(mans[0]):''}</div></div>
  ${assign&&id?`<label onclick="event.stopPropagation()" class="mn-fs" style="display:grid;gap:4px;font-size:12px;color:var(--muted)">Assegna tutto l'impianto a<select onchange="MNX.setManImp('${id}',this.value,'${arr.map(a=>a.id).join(',')}')"><option value="">— scegli —</option>${PERS().map(p=>`<option>${e_(p)}</option>`).join('')}<option value="-">Nessuno (togli)</option></select></label>`:''}
  </summary>${attList(arr,assign)}</details>`}).join('')||'<div class="mn-empty muted">Nessuna attività.</div>'}
function vAtt(){const l=M.att.filter(attOk);return fBox(fStato()+fMan()+fImp(),l.length+' attività in '+new Set(l.map(a=>a.imp)).size+' impianti · assegna la singola attività o tutto l\'impianto')+`<div class="mn-list">${grouped(l,true)}</div>`}
function vMie(){const l=M.att.filter(a=>mine(a)&&attOk(a));return fBox(fStato(),l.length+' attività assegnate a te')+`<div class="mn-list">${grouped(l,false)}</div>`}

const tipiOf=i=>[...new Set((i.comps||[]).map(c=>(T(c.tipo)||{}).nome||c.sigla))].sort().join(', ');
const sortI=l=>{const k=MN.sortI||'cod',c=(a,b)=>String(a||'~').localeCompare(String(b||'~'),'it',{numeric:true});return l.slice().sort((a,b)=>k==='nome'?c(a.nome,b.nome)||c(a.cod,b.cod):k==='zona'?c(catPath(a.cat),catPath(b.cat))||c(a.cod,b.cod):k==='tipo'?c(tipiOf(a),tipiOf(b))||c(a.cod,b.cod):c(a.cod,b.cod))};
const fSortI=()=>`<label class="mn-fs">Ordina per<select onchange="MNX.sortI(this.value)">${[['cod','Nome'],['nome','Commessa'],['zona','Zona'],['tipo','Tipo componente']].map(([v,t])=>`<option value="${v}" ${(MN.sortI||'cod')===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
function vImp(){const ds=MN.f.cat?catDesc(MN.f.cat):null;const l=sortI(M.imp.filter(i=>(MN.showD||!i.dism)&&(!ds||ds.has(i.cat))&&qm(i.cod,i.nome,i.cli,i.desc,catPath(i.cat),(i.comps||[]).map(c=>c.sigla).join(' '))));
 return fBox((M.cat.length?fTree('cat','Zona','cat','Tutte'):'')+fSortI()+`<label class="mn-chk" style="font-size:13px"><input type="checkbox" ${MN.showD?'checked':''} onchange="MNX.showD(this.checked)"> Mostra dismessi</label>`,`${l.length} impianti`)+list(l.map(i=>item(i.dism?'var(--off)':'var(--info)',`${e_(i.cod)} · ${e_(i.nome)}`,`${i.dism?`<span style="font-weight:600">dismesso il ${fd(i.dism)}</span>`:''}${i.desc?`<span>${e_(i.desc)}</span>`:''}${i.cat?`<span>${e_(catPath(i.cat))}</span>`:''}<span>${e_(i.cli||'—')}</span><span>${(i.comps||[]).map(c=>e_(c.sigla)).join(', ')||'nessun componente'}</span>${MN.sortI==='tipo'?`<span>tipi: ${e_(tipiOf(i)||'—')}</span>`:''}<span>${M.ass.filter(a=>a.imp===i.id).length} procedure</span>`,`<button class="btn pri" onclick="MNX.config('${i.id}')">Configura</button>`,`MNX.config('${i.id}')`)),'Nessun impianto: crea il primo con «+ Nuovo impianto».')}

function vTipi(){return list(M.tipi.map(t=>item('var(--hi)',e_(t.nome),`<span>${t.procs.map(id=>P(id)?.cod).filter(Boolean).join(', ')||'nessuna procedura standard'}</span><span>usato in ${M.imp.reduce((n,i)=>n+(i.comps||[]).filter(c=>c.tipo===t.id).length,0)} componenti</span>`,`<button class="btn" onclick="MNX.editTipo('${t.id}')">Modifica</button>`,`MNX.editTipo('${t.id}')`)),'Nessun tipo di componente.')}

const procItem=p=>item('var(--ink)',`${e_(p.cod)} · ${e_(p.desc)}`,`${EST(p)}<span>${freq(p)}</span><span>${p.steps.length} passi</span>${p.min?`<span>⏱ ${p.min} min</span>`:''}${p.tipo!=='evento'?`<span>🔔 avviso ${avvOf(p)} gg prima</span>`:''}${p.doc?`<span>📄 ${e_(p.doc.name||'documento')}</span>`:''}<span>usata ${M.ass.filter(a=>a.proc===p.id).length} volte</span>`,`<button class="btn" onclick="MNX.procPdf('${p.id}')">PDF</button><button class="btn" onclick="MNX.editProc('${p.id}')">Modifica</button>`,`MNX.editProc('${p.id}')`);
const byCod=(a,b)=>String(a.cod).localeCompare(String(b.cod),'it',{numeric:true});
// procedure raggruppate per tipo componente; si apre toccando il gruppo
function vProc(){const q=(MN.f.q||'').toLowerCase(),hit=p=>!q||(p.cod+' '+p.desc).toLowerCase().includes(q);const op=MN.procOpen||(MN.procOpen={});
 const G=M.tipi.map(t=>({id:t.id,nome:t.nome,l:t.procs.map(id=>M.proc.find(p=>p.id===id)).filter(Boolean).sort(byCod)}));
 const inT=new Set(M.tipi.flatMap(t=>t.procs));G.push({id:'_altre',nome:'Altre procedure (non legate a un tipo)',l:M.proc.filter(p=>!inT.has(p.id)).sort(byCod)});
 const gs=G.filter(g=>g.l.length||g.id!=='_altre').map(g=>({...g,f:g.l.filter(hit)})).filter(g=>!q||g.f.length);
 const dl=docList(),od=op._doc!==false;
 const docs=dl.length?`<div class="mn-grp" style="padding:0;gap:0;margin-bottom:12px;border-color:var(--info)"><button class="mn-cfgc" aria-expanded="${od}" onclick="MNX.procOpen('_doc')"><span>${od?'▾':'▸'}</span><b style="flex:1;text-align:left">📄 Documenti comuni</b><span class="muted" style="font-size:12px">${dl.length} documenti</span></button>
  ${od?list(dl.map(d=>{const n=M.proc.filter(p=>p.doc&&p.doc.id===d.id).length;return item('var(--info)',e_(d.name),`<span>usato in ${n} procedure</span>${d.size?`<span>${Math.round(d.size/1024)} KB</span>`:''}`,`<button class="btn" onclick="MNX.viewDocId('${d.id}')">Apri</button><label class="btn pri" style="cursor:pointer">Carica nuova versione<input type="file" accept="application/pdf,image/*" hidden onchange="MNX.docRepl('${d.id}',this)"></label>`,`MNX.viewDocId('${d.id}')`)}),''):''}</div>`:'';
 return fBox('',`${M.proc.length} procedure in ${gs.length} gruppi`)+docs+`
 <div class="mn-list">${gs.map(g=>{const o=q||op[g.id];const mins=g.l.reduce((n,p)=>n+(p.min||0),0);
  return `<div class="mn-grp" style="padding:0;gap:0"><button class="mn-cfgc" aria-expanded="${!!o}" onclick="MNX.procOpen('${g.id}')"><span>${o?'▾':'▸'}</span><b style="flex:1;text-align:left">${e_(g.nome)}</b><span class="muted" style="font-size:12px">${g.l.length} procedure${mins?' · '+mins+' min':''}</span></button>
  ${o?`<div style="padding:0 0 8px">${list(g.f.map(procItem),'Nessuna procedura in questo gruppo.')}<div class="row" style="padding:8px 12px 0">${g.f.length?`<button class="btn sm" onclick="MNX.procPdfG('${g.id}')">⇩ PDF gruppo</button>`:''}${g.id!=='_altre'?`<button class="btn sm" onclick="MNX.editProc(null,'${g.id}')">+ Procedura per ${e_(g.nome)}</button>`:''}</div></div>`:''}</div>`}).join('')||'<div class="mn-empty muted">Nessuna procedura.</div>'}</div>`}

async function vSto(){
 const y=MN.anno,list_=(await storico(y)).filter(a=>{const f=MN.f;
  return (isR()||sameP(a.esec,me())||sameP(a.man,me()))&&(!f.imp||a.imp===f.imp)&&(!f.proc||a.proc===f.proc)&&(!f.man||a.esec===f.man)&&(!f.da||a.chiusa>=f.da)&&(!f.a||a.chiusa<=f.a)&&qm(a._imp,a._cmp,a._pcod,a._pdesc,a.note)}).sort((a,b)=>a.chiusa<b.chiusa?1:-1);
 MN._sto=list_;
 const anni=[...new Set([...(M.anni||[]),String(new Date().getFullYear())])].sort().reverse();
 return fBox(`<label class="mn-fs">Anno<select onchange="MNX.anno(this.value)">${anni.map(a=>`<option ${a===y?'selected':''}>${a}</option>`).join('')}</select></label>`+fImp()+(isR()?fMan('Eseguita da',false):'')+`<label class="mn-fs">Dal<input type="date" value="${MN.f.da}" onchange="MNX.f('da',this.value)"></label><label class="mn-fs">Al<input type="date" value="${MN.f.a}" onchange="MNX.f('a',this.value)"></label>`,
  `${list_.length} interventi nel ${y} · <button class="btn sm" onclick="MNX.xls()">Esporta Excel</button>`)+
 (()=>{const C=(M.cp||[]).filter(x=>x.chiusa&&cpOk(x)&&x.chiusa.slice(0,4)===y&&(isR()||sameP(x.chDa,me()))&&(!MN.f.man||x.chDa===MN.f.man)&&(!MN.f.da||x.chiusa>=MN.f.da)&&(!MN.f.a||x.chiusa<=MN.f.a)).sort((a,b)=>b.chiusa.localeCompare(a.chiusa));return C.length?`<details class="panel" style="margin:8px 0"><summary style="cursor:pointer"><b>🏭 Cambi produzione chiusi</b> <span class="mn-n">${C.length}</span></summary>${list(C.map(x=>item('var(--ok)',cpLbl(x),`<span><b>${fd(x.chiusa)}</b></span><span>${e_(x.chDa||x.per||'')}</span>${cpSub(x)}`,cpEdOk(x)?`<button class="btn sm" onclick="MNX.cpFin('${x.id}','man',1)">Modifica</button>`:'')),'')}</details>`:''})()+
 list(list_.map(a=>{const ok=a.ok.filter(Boolean).length;return item('var(--ok)',`${e_(a._pcod)} · ${e_(a._pdesc)}`,`<span><b>${fd(a.chiusa)}</b></span><span>${e_(a._imp)}${a._cmp?' › '+e_(a._cmp):''}</span><span>${e_(a.esec)}</span>${a.np?`<span>${hOre(a.ore)}</span>${a.ric&&a.ric.length?`<span>ricambi: ${e_(a.ric.map(r=>(r.cod?r.cod+' ':'')+r.desc+' ×'+r.q).join(', '))}</span>`:''}`:`<span>${ok}/${a.ok.length} passi</span>`}${a.parziale?'<span style="color:var(--accent);font-weight:600">chiusa in parte</span>':''}${a.foto.flat().length?`<span>${a.foto.flat().length} foto</span>`:''}${detH(a)}`,`<button class="btn" onclick="MNX.pdf('${y}','${a.id}')">PDF</button>${isR()?`${!a.np?`<button class="btn" onclick="MNX.modFatta('${y}','${a.id}')">Modifica</button>`:''}<button class="btn" onclick="MNX.riapri('${y}','${a.id}')">${a.np?'Apri / modifica':'Riapri'}</button><button class="btn" onclick="MNX.elFatta('${y}','${a.id}')">Elimina</button>`:''}`)}),'Nessun intervento con questi filtri.')}


// --- Cambi produzione (da Excel): ogni riga è un'attività comune
const CPC=[['ris','Risorsa (linea)'],['prod','Prodotto'],['ini','Inizio Previsto'],['fin','Data Fine Prevista'],['qta','Qtà Richiesta'],['kit','codkit'],['pred','Kit/Predisp.'],['stato','Stato'],['ins','INSERTO'],['mpp','MPP'],['note','NOTE']];
const cpQ=v=>{if(v===''||v==null)return '';if(isNaN(Number(v)))return e_(v);const [a,b]=Math.abs(Number(v)).toFixed(1).split('.');return (Number(v)<0?'-':'')+a.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+b};
// cambio incluso solo se la linea (impianto) ha un robot cartesiano o 6 assi; linea non trovata → incluso

// --- Scheda EOAT: stato indicato dal manutentore, note, montaggi, attività
function eoFind(imp,comp,cod){const i=imp&&I(imp),c=i&&comp?(i.comps||[]).find(z=>z.id===comp):null;if(c)return{i,c,cod:c.sigla||c.cod||cod||''};
 const k=String(cod||'').trim().toLowerCase();if(k)for(const j of M.imp){const z=(j.comps||[]).find(z=>String(z.sigla||'').toLowerCase()===k||String(z.cod||'').toLowerCase()===k);if(z)return{i:j,c:z,cod:z.sigla||z.cod||cod}}
 return{i:null,c:null,cod:cod||''}}
async function eoScheda(imp,comp,cod){const E=eoFind(imp,comp,cod),k=String(E.cod).trim().toLowerCase(),mine=m=>m&&((E.c&&m.comp===E.c.id)||String(m.cod||m.mano||'').trim().toLowerCase()===k);
 const ys=[...new Set([...(M.anni||[]),tdy().slice(0,4)])].sort().slice(-3);await Promise.all(ys.map(y=>storico(y)));
 const st=E.c?eoS(E.i.id+'|'+E.c.id)||eoS('c:'+k):eoS('c:'+k),sm=st?MST.find(z=>z[0]===st.st)||[]:[];
 const CP=(M.cp||[]).filter(x=>x.chiusa&&!x.avR&&mine(x.mano)).sort((a,b)=>a.chiusa<b.chiusa?1:-1);
 const AO=E.c?M.att.filter(a=>a.comp===E.c.id):[],AF=E.c?ys.flatMap(y=>(H[y]||[]).filter(a=>a.comp===E.c.id).map(a=>({...a,_y:y}))).sort((a,b)=>a.chiusa<b.chiusa?1:-1):[];
 const RQ=M.ric.filter(r=>(E.c&&r.comp===E.c.id)||(r.mano&&String(r.mano).trim().toLowerCase()===k)).sort((a,b)=>a.data<b.data?1:-1);
 const NT=[...CP.filter(x=>x.noteM).map(x=>({d:x.chiusa,chi:x.chDa,t:x.noteM,w:'cambio L.'+cpR(x.ris)+' '+(x.prod||'')})),...AF.filter(a=>a.note).map(a=>({d:a.chiusa,chi:a.esec,t:a.note,w:a._pcod||'attività'}))].sort((a,b)=>a.d<b.d?1:-1);
 const lastF=AF[0],dopo=lastF&&st&&lastF.chiusa>=st.d;
 const U=E.i||E.c?Object.entries(M.eoU||{}).map(([im,o])=>{const e=Object.entries(o).find(([kk,v])=>(E.c&&kk===E.i.id+'|'+E.c.id)||String(v.cod||'').trim().toLowerCase()===k);return e?{im,n:e[1].n,last:e[1].last}:null}).filter(Boolean):[];
 const sec=(t,n,b)=>`<h3 style="margin:14px 0 6px">${t}${n!=null?` <span class="mn-n">${n}</span>`:''}</h3>${b}`;
 ovl(`<div class="mn-oh"><h2>🦾 EOAT ${e_(E.cod)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 ${E.c?`<div class="muted" style="font-size:13px">${e_((T(E.c.tipo)||{}).nome||'')}${E.c.cod&&E.c.cod!==E.c.sigla?' · '+e_(E.c.cod):''}</div>`:'<div class="muted" style="font-size:13px">EOAT non presente tra i componenti: dati raccolti dal codice.</div>'}
 <div class="mn-info" style="margin-top:10px;border-left:4px solid ${sm[2]||'var(--off)'}"><div class="muted" style="font-size:12px">Stato indicato dal manutentore</div>${st?`<div style="font-size:18px;font-weight:700;color:${sm[2]}">${sm[1]}</div><div style="font-size:13px">${fd(st.d)}${st.da?' · '+e_(st.da):''} · cambio L.${e_(st.lin||'')} ${e_(st.prod||'')}</div>${st.note?`<div style="font-size:13px;margin-top:4px">📝 ${e_(st.note)}</div>`:''}`:'<div>Nessuno stato registrato</div>'}
 ${dopo?`<div style="font-size:13px;margin-top:6px;color:var(--ok);font-weight:600">✓ Dopo l'ultimo controllo: manutenzione eseguita il ${fd(lastF.chiusa)}${lastF.esec?' da '+e_(lastF.esec):''}</div>`:''}</div>
 ${U.length?`<div class="muted" style="font-size:13px;margin-top:8px">Montata su: ${U.sort((a,b)=>a.last<b.last?1:-1).map(u=>`<b>${e_((I(u.im)||{}).cod||'?')}</b> (${u.n} ${u.n>1?'volte':'volta'}, ultima ${fd(u.last)})`).join(' · ')}</div>`:''}
 ${sec('Attività del manutentore',AO.length+AF.length,list([...AO.map(a=>item(a.man?'var(--info)':'var(--warn)',e_(PA(a).cod?PA(a).cod+' · '+PA(a).desc:(a.free&&a.free.titolo)||'Attività'),`${dot(a.man?'In carico a '+a.man:'Da pianificare',a.man?'var(--info)':'var(--warn)')}${a.due?`<span>${fd(a.due)}</span>`:''}`,'')),...AF.slice(0,30).map(a=>item('var(--ok)',e_((a._pcod?a._pcod+' · ':'')+(a._pdesc||'')),`${dot('✓ Fatta il '+fd(a.chiusa),'var(--ok)')}<span>${e_(a.esec||'')}</span>${a.np?`<span>${hOre(a.ore)}</span>`:''}${a.note?`<span>📝 ${e_(a.note)}</span>`:''}`,''))],'Nessuna attività sulla EOAT.'))}
 ${sec('Note',NT.length,NT.length?`<div class="mn-notes">${NT.slice(0,50).map(n=>`<div class="mn-nt"><div class="muted" style="font-size:12px">${fd(n.d)} · ${e_(n.chi||'')} · ${e_(n.w)}</div><div>${e_(n.t)}</div></div>`).join('')}</div>`:'<div class="mn-empty muted">Nessuna nota.</div>')}
 ${sec('Segnalazioni',RQ.length,ricList(RQ,false))}
 ${sec('Cambi produzione',CP.length,list(CP.slice(0,30).map(x=>{const m=MST.find(z=>z[0]===(x.mano||{}).st)||[];return item(m[2]||'var(--ok)',`${fd(x.chiusa)} · Linea ${e_(cpR(x.ris))} · ${e_(x.prod||'')}`,`<span>${e_(x.chDa||x.per||'')}</span><span style="color:${m[2]};font-weight:600">${m[1]||''}</span>${x.oreM?`<span>${hOre(x.oreM)}</span>`:''}${x.noteM?`<span>📝 ${e_(x.noteM)}</span>`:''}`,'')}),'Nessun cambio chiuso con questa EOAT.'))}
 ${E.i&&typeof isR==='function'&&isR()?`<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" onclick="MNX.close();MNX.apriImp('${E.i.id}')">Apri impianto ${e_(E.i.cod)}</button></div>`:''}`)}
function eoLista(){const q=String(MN.eoQ||'').trim().toLowerCase(),seen=new Set(),L=eoatL().filter(e=>{const c=String(e.c.sigla||e.c.cod||'').toLowerCase();if(seen.has(c))return false;seen.add(c);return !q||c.includes(q)||String(e.c.cod||'').toLowerCase().includes(q)});
 const body=list(L.slice(0,300).map(e=>{const o=eoS(e.i.id+'|'+e.c.id)||eoS('c:'+String(e.c.sigla||'').toLowerCase()),m=o?MST.find(z=>z[0]===o.st)||[]:[];return item(m[2]||'var(--off)',`🦾 ${e_(e.c.sigla||e.c.cod||'')}`,o?`${eoStL(o)}<span>${fd(o.d)}${o.da?' · '+e_(o.da):''}</span>`:'<span class="muted">nessuno stato registrato</span>',`<button class="btn sm" onclick="MNX.cpEoat('${e.i.id}','${e.c.id}')">Scheda</button>`)}),'Nessuna EOAT trovata.');
 const b=document.getElementById('mnEoLB');if(b){b.innerHTML=body;return}
 ovl(`<div class="mn-oh"><h2>🦾 Schede EOAT</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><input type="search" placeholder="🔍 cerca la EOAT" value="${e_(MN.eoQ||'')}" oninput="MNX.cpEoQ(this.value)" style="width:100%;margin-bottom:8px"><div id="mnEoLB">${body}</div>`)}
const cpEdOk=x=>isRM()||sameP(x.chDa||x.per,me());
const MST=[['ok','Buono stato','var(--ok)'],['man','Da manutenere','var(--warn)'],['deg','In forte degrado','var(--accent)']];
const eoatL=()=>{const o=[];M.imp.forEach(i=>{if(i.dism)return;(i.comps||[]).forEach(c=>{const t=T(c.tipo),n=((t&&t.nome)||'')+' '+(c.sigla||'');if(/eoat|mano(?!m)|\bmani\b|pinz|gripper|end.?of.?arm/i.test(n))o.push({i,c})})});return o.sort((a,b)=>String(a.c.sigla||'').localeCompare(String(b.c.sigla||'')))};
const cpImps=x=>{const n=cpN(x&&x.ris);return n?M.imp.filter(i=>!i.dism&&cpN(i.cod)===n):[]};
// EOAT montate sugli impianti (M.eoU[impianto][chiave] = {cod,imp,comp,n,last}): suggerite al cambio successivo
const eoK=m=>m.comp?m.imp+'|'+m.comp:'c:'+String(m.cod||'').trim().toLowerCase();
function eoatRec(x,m,prev){if(!m||!(m.comp||m.cod)||(prev&&eoK(prev)===eoK(m)))return;const L=cpImps(x);if(!L.length)return;M.eoU=M.eoU||{};
 L.forEach(i=>{const o=M.eoU[i.id]=M.eoU[i.id]||{},k=eoK(m),e=o[k]=o[k]||{n:0};Object.assign(e,{cod:m.cod,imp:m.imp||null,comp:m.comp||null,n:e.n+1,last:x.chiusa||tdy()})})}
// stato attuale di ogni EOAT: M.eoS[chiave] = {st,d,da,lin,prod,note,cod,cp}
function eoSet(x){const m=x.mano;if(!m||!m.st)return;M.eoS=M.eoS||{};const k=eoK(m),o=M.eoS[k];if(o&&o.d&&(x.chiusa||'')<o.d&&o.cp!==x.id)return;M.eoS[k]={st:m.st,d:x.chiusa||tdy(),da:x.chDa||x.per||null,lin:cpR(x.ris),prod:x.prod||'',note:x.noteM||null,cod:m.cod,cp:x.id}}
function eoS(k){if(!M.eoS){M.eoS={};(M.cp||[]).filter(x=>x.mano&&x.chiusa).sort((a,b)=>a.chiusa<b.chiusa?-1:1).forEach(eoSet)}return M.eoS[k]||null}
const eoStL=o=>{if(!o)return '';const m=MST.find(z=>z[0]===o.st)||[];return `<b style="color:${m[2]}">${m[1]||''}</b>`};
function eoatSug(IL){if(!M.eoU){M.eoU={};(M.cp||[]).filter(x=>x.mano&&x.chiusa).sort((a,b)=>a.chiusa<b.chiusa?-1:1).forEach(x=>eoatRec(x,x.mano))}
 const m=new Map();IL.forEach(i=>Object.entries(M.eoU[i.id]||{}).forEach(([k,e])=>{const o=m.get(k);if(!o)m.set(k,{...e,k});else{o.n+=e.n;if(e.last>o.last)o.last=e.last}}));
 return[...m.values()].map(e=>{const c=e.comp&&((I(e.imp)||{}).comps||[]).find(c=>c.id===e.comp);return c?{...e,cod:c.sigla||c.cod||e.cod,v:e.imp+'|'+e.comp}:{...e,v:'_'}}).sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:b.n-a.n)}
function eoPickH(IL,m0,kit){const EL=eoatL(),own=new Set(IL.map(i=>i.id));MN._eoL=[...EL.filter(e=>own.has(e.i.id)),...EL.filter(e=>!own.has(e.i.id))];MN._eoU=eoatSug(IL);
 return `<div class="evf"><label>Codice mano (EOAT) *<input id="mnCFet" type="search" autocomplete="off" placeholder="🔍 cerca la EOAT" value="${e_(m0?m0.cod:(kit||''))}" oninput="MNX.cpEoF(this.value)"></label><input type="hidden" id="mnCFe" value="${m0?(m0.comp?m0.imp+'|'+m0.comp:'_'):(kit?'_':'')}"></div>
  <div id="mnCFel" style="max-height:230px;overflow:auto;border:1px solid var(--line);border-radius:8px;margin:-2px 0 8px">${eoRows('')}</div>`}
function eoRows(q){q=String(q||'').trim().toLowerCase();const U=MN._eoU||[],L=MN._eoL||[],sel=(document.getElementById('mnCFe')||{}).value||'',txt=String((document.getElementById('mnCFet')||{}).value||'').trim().toLowerCase();
 const uk=new Set(U.filter(u=>u.v!=='_').map(u=>u.v)),hit=t=>!q||t.toLowerCase().includes(q);
 const on=(v,c)=>v===sel&&(v!=='_'||String(c).toLowerCase()===txt);
 const row=(v,c,sub,k,j)=>`<button type="button" class="mn-eor" onclick="MNX.eoPick('${k}',${j})" style="display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:7px 10px;border:0;border-bottom:1px solid var(--line);background:${on(v,c)?'var(--hi)':'transparent'};color:var(--fg);cursor:pointer;font:inherit"><b>${on(v,c)?'✓ ':''}${e_(c)}</b><span class="muted" style="font-size:12px">${sub}</span></button>`;
 const ukc=new Set(U.map(u=>String(u.cod||'').trim().toLowerCase())),seen=new Set(),u=U.map((e,j)=>({e,j})).filter(({e})=>hit(String(e.cod||''))),l=L.map((e,j)=>({e,j})).filter(({e})=>{const c=String(e.c.sigla||e.c.cod||'').trim().toLowerCase();if(uk.has(e.i.id+'|'+e.c.id)||ukc.has(c)||seen.has(c))return false;seen.add(c);return hit((e.c.sigla||'')+' '+(e.c.cod||''))});
 const h=t=>`<div class="muted" style="font-size:12px;font-weight:600;padding:6px 10px;background:var(--soft)">${t}</div>`;
 return(u.length?h('⭐ Già usate su questo impianto')+u.map(({e,j})=>row(e.v,e.cod,(e.n>1?e.n+' volte · ':'')+'ultima '+fd(e.last)+(eoS(e.k)?' · '+eoStL(eoS(e.k)):''),'u',j)).join(''):'')
  +(l.length?h(U.length?'Tutte le EOAT':'EOAT')+l.slice(0,200).map(({e,j})=>row(e.i.id+'|'+e.c.id,e.c.sigla||e.c.cod||'',eoStL(eoS(e.i.id+'|'+e.c.id)),'l',j)).join(''):'')
  +(!u.length&&!l.length?`<div class="muted" style="padding:8px 10px;font-size:13px">${q?'Nessuna EOAT trovata: verrà usato il codice scritto.':'Nessuna EOAT negli impianti: scrivi il codice.'}</div>`:'')}

const hOre=v=>{if(v==null||v===''||isNaN(+v))return '-';const t=Math.round(+v*60),h=Math.floor(t/60),m=t%60;return h&&m?h+' h '+m+' min':m?m+' min':h+' h'};
// tempo impiegato: due caselle (ore e minuti); il valore resta in ore decimali
const hmIn=(id,v,on)=>{const t=v!=null&&v!==''&&+v>0?Math.round(+v*60):null,oc=on?` onchange="${on}"`:'',st='style="width:auto;flex:1;min-width:0"';
 return `<span class="mn-hm" style="display:flex;gap:6px;align-items:center"><input id="${id}H" type="number" min="0" step="1" inputmode="numeric" placeholder="0" aria-label="Ore" value="${t!=null?Math.floor(t/60):''}" ${st}${oc}><span>ore</span><input id="${id}M" type="number" min="0" max="59" step="5" inputmode="numeric" placeholder="0" aria-label="Minuti" value="${t!=null?t%60:''}" ${st}${oc}><span>min</span></span>`};
const hmGet=id=>{const h=String(document.getElementById(id+'H').value).trim(),m=String(document.getElementById(id+'M').value).trim();if(h===''&&m==='')return null;const H=Number(h.replace(',','.')),Mi=Number(m||0);if(isNaN(H)||isNaN(Mi)||H<0||Mi<0||Mi>59)return NaN;return (H*60+Mi)/60};
// valore per npSet dalle due caselle (stringa vuota se entrambe vuote)
const HMV="(([h,m])=>h===''&&m===''?'':String(((+h.replace(',','.')||0)*60+(+m||0))/60))([...this.closest('.mn-hm').querySelectorAll('input')].map(e=>e.value.trim()))";
const cpN=v=>String(v==null?'':v).replace(/\D/g,'').replace(/^0+/,'');
const cpRob=i=>(i.comps||[]).some(c=>{const t=T(c.tipo),n=((t&&t.nome)||'')+' '+(c.sigla||'');return /robot/i.test(n)&&/cartesian|6\s*assi|antropomorf/i.test(n)});
const cpOk=x=>{const n=cpN(x&&x.ris);if(!n)return true;const L=M.imp.filter(i=>!i.dism&&cpN(i.cod)===n);return !L.length||L.some(cpRob)};
const cpL=()=>(M.cp||[]).filter(cpOk);
const cpR=v=>/^\d{1,3}$/.test(String(v||''))?String(v).padStart(4,'0'):String(v||'');
const cpV=(x,k)=>k==='prod'&&x.avR?'<b>▶ Avviamento</b> · '+e_(x.prod||''):k==='ris'?e_(cpR(x.ris)):k==='ini'||k==='fin'?(x[k]?fd(x[k]):''):k==='qta'?cpQ(x[k]):e_(x[k]||'');
function cpSt(x){return x.chiusa?['✓ Chiusa il '+fd(x.chiusa)+(x.chDa?' da '+x.chDa:''),'var(--ok)']:x.per?['In carico a '+x.per,'var(--info)']:['Da prendere in carico','var(--warn)']}
const MANE=()=>(S.enti||[]).find(e=>/manut/i.test(e)&&!/stamp/i.test(e))||(S.enti||[]).find(e=>/manut/i.test(e))||'Manutenzione';
const XE=own=>(S.enti||[]).filter(e=>e!==own);
const xaFind=r=>{if(!r||!r.xa)return null;const c=(S.commesse||[]).find(c=>c.id===r.xa.cid);const a=c&&(c.att||[]).find(a=>String(a.id)===String(r.xa.aid));return a?{c,a}:null};
const xrInfo=r=>{if(r.xr){const q=M.ric.find(x=>x.id===r.xr);return `<span style="color:#7b1fa2"><b>→ ${e_(r.ente)}</b>: ${!q?'eliminata':q.arch?'✓ archiviata il '+fd(q.arch):q.per?'in carico a '+e_(q.per):'aperta, non ancora in carico'}</span>`}if(r.xp){const q=(M.pseg||[]).find(x=>x.id===r.xp);return `<span style="color:#7b1fa2"><b>→ ${e_(r.ente)}</b>: ${!q?'eliminata':q.arch?'✓ archiviata il '+fd(q.arch)+(q.archDa?' da '+e_(q.archDa):''):'aperta'}</span>`}return null};
const xaInfo=r=>{if(!r)return '';const src=r.src?`<span>da ${e_(r.src)}</span>`:'';const xi=xrInfo(r);if(xi)return src+xi;if(!r.ente)return src;const f=xaFind(r),a=f&&f.a,nt=(a&&a.nt)||[],ln=nt[nt.length-1];
 return src+`<span style="color:#7b1fa2"><b>→ ${e_(r.ente)}</b>: ${a?`${a.stato==='conclusa'?'✓ conclusa':a.stato==='in corso'?'in corso':'da fare'} · 👤 ${e_(a.pers||'—')}${nt.length?` · 📝 ${nt.length} note (ultima: «${e_(String(ln.t).slice(0,80))}» ${e_(ln.by)})`:''}${(a.ft||[]).length?` · 📷 ${a.ft.length}`:''}`:'in attesa di assegnazione'}</span>`};
const xaSel=(cur,own)=>XE(own).length?`<label>Assegnata a reparto<select id="mnXE"><option value="">— nessuno (resta qui) —</option>${XE(own).map(e=>`<option ${e===cur?'selected':''}>${e_(e)}</option>`).join('')}</select></label>`:'';
const xaGet=(old)=>{const el=document.getElementById('mnXE');return el?(el.value||null):(old||null)};
function xRoute(src,ente,o){const base={desc:o.desc,urg:o.urg||'media',da:me(),data:tdy(),src};
 if(ente===MANE()){if(!o.imp){mt('Scegli l\'impianto per la manutenzione');return null}const q={id:nid('r'),tipo:'rich',imp:o.imp,comp:null,att:null,proc:null,pcod:null,qta:'',buy:false,dest:null,stato:'da',...base};M.ric.push(q);return {xr:q.id}}
 if(ente===PRODE()){const q={id:nid('ps'),lin:o.lin||((I(o.imp)||{}).cod?cpR((I(o.imp)||{}).cod):''),arch:null,...base};(M.pseg=M.pseg||[]).push(q);return {xp:q.id}}
 return {}}
const canAs=()=>isR()||isRM()||canCP()||(typeof isResp==='function'&&isResp());
const cpSel=(fn,id,cur)=>!canAs()?'':`<select class="btn sm" aria-label="Assegna a" onchange="MNX.${fn}('${id}',this.value)"><option value="">👤 ${cur?'Togli nome':'Assegna a…'}</option>${[...new Set([...PERS(),...(cur?[cur]:[])])].map(p=>`<option ${sameP(p,cur)?'selected':''}>${e_(p)}</option>`).join('')}</select>`;
function cpBtn(x){const R=isR(),my=sameP(x.per,me());if(x.chiusa)return R||my?`<button class="btn sm" onclick="MNX.cpRiapri('${x.id}')">Riapri</button>`:'';
 return !x.per?`${cpSel('cpPer',x.id,null)}<button class="btn pri sm" onclick="MNX.cpPrendi('${x.id}')">Prendi in carico</button>`:(my||R?`<button class="btn pri sm" onclick="MNX.cpChiudi('${x.id}')">✓ Chiudi</button><button class="btn sm" onclick="MNX.cpLascia('${x.id}')">Rilascia</button>`:'')}
function cpItem(x){const [t,c]=cpSt(x),o=avOf(x);return item(c,cpLbl(x),`${dot(t,c)}${x.avR?`<span style="color:var(--warn);font-weight:600">Setup fatto${o&&o.chiusa?' il '+fd(o.chiusa):''}${o&&o.chDa?' da '+e_(o.chDa):''}, da verificare in avviamento</span>`:''}${avInfo(x)}<span>${x.ini?fd(x.ini):x.avR?'data da pianificare':''}${x.fin&&x.fin!==x.ini?' → '+fd(x.fin):''}</span>${x.qta!==''&&x.qta!=null?`<span>Qtà ${cpQ(x.qta)}</span>`:''}${x.stato?`<span>${e_(x.stato)}</span>`:''}${x.mpp?`<span>MPP ${e_(x.mpp)}</span>`:''}${x.ins?`<span>Inserto ${e_(x.ins)}</span>`:''}${x.note?`<span>${e_(x.note)}</span>`:''}`,cpBtn(x))}
function atItem(a){const i=IA(a),p=PA(a),st=status(a),R=isR(),my=mine(a);
 return item(a.man?'var(--info)':'var(--warn)',`🔧 ${e_(p.cod)} · ${e_(p.desc)}`,`${dot(a.man?'In carico a '+a.man:'Da prendere in carico',a.man?'var(--info)':'var(--warn)')}${a.due?`<span>${fd(a.due)}</span>`:''}${INOME(a)?`<span>${e_(INOME(a))}</span>`:''}${CMP(a)?`<span>${e_(CMP(a))}</span>`:''}<span>${e_(st[0])}</span>`,
 `${!a.man?`${cpSel('atPer',a.id,null)}<button class="btn pri sm" onclick="MNX.atPrendi('${a.id}')">Prendi in carico</button>`:(my||R?`${R?cpSel('atPer',a.id,a.man):''}<button class="btn sm" onclick="MNX.atPer('${a.id}','')">Rilascia</button>`:'')}${a.man&&(my||R)?`<button class="btn pri sm" onclick="MNX.esegui('${a.id}')">Apri</button>`:''}${R?`<button class="btn sm" title="Togli dalle attività comuni" onclick="MNX.comTog('${a.id}',0)">Togli da comuni</button>`:''}`)}
function rqItem(r){const i=I(r.imp),my=sameP(r.per,me()),R=isR(),RO=isRO();
 return item(r.per?'var(--info)':'#7b1fa2',`🙋 ${e_(r.desc)}`,`${urgB(r)}${dot(r.per?'In carico a '+r.per:'Da prendere in carico',r.per?'var(--info)':'var(--warn)')}${i?`<span>${e_(i.cod)} ${e_(i.nome)}${r.comp?' › '+e_((i.comps||[]).find(c=>c.id===r.comp)?.sigla||''):''}</span>`:''}<span>richiesta da ${e_(r.da||'—')} il ${fd(r.data)}</span>`,
 RO?'':`${!r.per?`${cpSel('rqPer',r.id,null)}<button class="btn pri sm" onclick="MNX.rqPrendi('${r.id}')">Prendi in carico</button>`:(my||R?`${R?cpSel('rqPer',r.id,r.per):''}<button class="btn sm" onclick="MNX.rqPer('${r.id}','')">Rilascia</button><button class="btn pri sm" onclick="MNX.segChiudi('${r.id}')">✓ Chiudi → attività</button>`:'')}`)}
function cpBar(){const op=MN.cpOpen||'',CP_=cpL().filter(x=>!x.chiusa),AT=M.att.filter(a=>a.com),RQ=M.ric.filter(r=>isRich(r)&&!r.arch).sort(urgSort),cf=MN.comF||'';
 const l1=CP_.filter(x=>!x.per).length,l2=AT.filter(a=>!a.man).length+RQ.filter(r=>!r.per).length;
 const b=(k,lb,n,tot)=>`<button class="btn ${n?'pri':''}" aria-pressed="${op===k}" onclick="MNX.cpTog('${k}')">${lb} <span class="mn-n">${n}</span> ${op===k?'▴':'▾'}</button>`;
 let body='';if(op==='cp')body=list(CP_.sort((a,b)=>(a.per?1:0)-(b.per?1:0)||(b.urg?1:0)-(a.urg?1:0)||(a.ord||0)-(b.ord||0)).map(cpItem),'Nessun cambio produzione aperto.');
 const fb=(v,lb,n)=>`<button class="btn sm ${cf===v?'pri':''}" aria-pressed="${cf===v}" onclick="MNX.comF('${v}')">${lb} <span class="mn-n">${n}</span></button>`;
 if(op==='com')body=`<div class="row" role="group" aria-label="Filtro" style="gap:6px;margin-bottom:8px">${fb('','Tutte',AT.length+RQ.length)}${fb('att','🔧 Attività',AT.length)}${fb('rich','🙋 Richieste di intervento',RQ.length)}</div>`+list([...(cf!=='rich'?AT.sort((a,b)=>(a.man?1:0)-(b.man?1:0)||String(a.due||'').localeCompare(String(b.due||''))).map(atItem):[]),...(cf!=='att'?RQ.sort((a,b)=>(a.per?1:0)-(b.per?1:0)||urgSort(a,b)).map(rqItem):[])],'Nessuna attività comune.');
 const L=op==='com'?[l2,AT.length+RQ.length]:[l1,CP_.length];
 return `<div class="panel" style="margin-bottom:12px"><div class="mn-oh"><div class="row" style="gap:8px">${b('cp','🏭 Cambi produzione',l1)}${b('com','👥 Attività comuni',l2)}</div>${op?`<span class="muted" style="font-size:13px">${L[0]} da prendere in carico · ${L[1]-L[0]} in carico</span>`:''}</div>${op?`<div style="margin-top:10px">${body}</div>`:''}</div>`}
function vCP(){const R=canCP(),all=cpL(),f=MN.cpF||'aperte',L=all.filter(x=>f==='tutte'||(f==='chiuse'?x.chiusa:!x.chiusa));
 const th='style="text-align:left;padding:5px 7px;border:1px solid var(--line);font-size:12px;background:var(--bg2,transparent);white-space:nowrap"',td='style="padding:4px 7px;border:1px solid var(--line);white-space:nowrap"';
 const tab=(k,lb,n)=>`<button aria-current="${f===k?'page':'false'}" onclick="MNX.cpF('${k}')">${lb} <span class="mn-n">${n}</span></button>`;
 const PL=(typeof visPers==='function'?S.persone.filter(n=>!isOsp(n)&&repSez(((S.pInfo||{})[n]||{}).ente||'').includes('manut')):PERS());
 const inf=M.cpInfo||{};let g=null;
 const rows=L.map(x=>{const [t,c]=cpSt(x),sep=g!==null&&x.grp!==g?`<tr><td colspan="${CPC.length+4}" ${td}>&nbsp;</td></tr>`:'';g=x.grp;
  return sep+`<tr style="${x.chiusa?'opacity:.55':''}">${CPC.map(([k])=>`<td ${td}${k==='ris'&&x.urg?' style="padding:4px 7px;border:1px solid var(--line);background:#e53935;color:#fff"':''}${k==='qta'?' align="right"':''}>${cpV(x,k)}</td>`).join('')}
  <td ${td}>${!cpOk(x)?'<span class="muted" title="Linea senza robot">— senza robot</span>':R&&!x.chiusa?`<select class="btn sm" aria-label="Manutentore" onchange="MNX.cpPer('${x.id}',this.value)"><option value="">—</option>${PL.map(p=>`<option ${p===x.per?'selected':''}>${e_(p)}</option>`).join('')}</select>`:e_(x.per||'')}</td>
  <td ${td}>${x.avR?'—':R&&!x.mch?`<select class="btn sm" aria-label="Montastampi" onchange="MNX.cpMon('${x.id}',this.value)"><option value="">—</option>${[...new Set([...MSP(),...(x.mon?[x.mon]:[])])].map(p=>`<option ${p===x.mon?'selected':''}>${e_(p)}</option>`).join('')}</select>`:e_(x.mon||'')}</td>
  <td ${td}><span style="color:${c};font-weight:600;font-size:12px">${e_(t)}</span></td><td ${td}><div class="row" style="gap:4px;flex-wrap:nowrap">${cpBtn(x)}${canCP()?`<button class="btn sm" onclick="MNX.cpEd('${x.id}')">Modifica</button><button class="btn sm" onclick="MNX.cpDel('${x.id}')" aria-label="Elimina">✕</button>`:''}</div></td></tr>`}).join('');
 return `<div class="mn-oh" style="margin-bottom:10px"><div class="mn-seg">${tab('aperte','Aperte',all.filter(x=>!x.chiusa).length)}${tab('chiuse','Chiuse',all.filter(x=>x.chiusa).length)}${tab('tutte','Tutte',all.length)}</div>${inf.data||inf.file?`<span class="muted" style="font-size:13px">${inf.data?'Piano del <b>'+fd(inf.data)+'</b> · ':''}${inf.file?e_(inf.file)+' · ':''}caricato il ${fd(inf.car)}${inf.da?' da '+e_(inf.da):''}</span>`:''}</div>`+
 (L.length?`<div style="overflow:auto"><table style="border-collapse:collapse;font-size:13px;min-width:100%"><thead><tr>${CPC.map(([,h])=>`<th ${th}>${h}</th>`).join('')}<th ${th}>Manutentore</th><th ${th}>Montastampi</th><th ${th}>Attività</th><th ${th}></th></tr></thead><tbody>${rows}</tbody></table></div>`:`<div class="mn-empty muted">${all.length?'Nessuna riga con questo filtro.':'Nessun cambio produzione. Carica il file Excel.'}</div>`)}
// --- Produzione: viste sui cambi (tutte le linee, anche senza robot)
const CPA=()=>(M.cp||[]).filter(x=>!x.avR);
const avInfo=x=>x.avS==='rip'?`<span style="color:var(--warn);font-weight:600">⚠ Setup fatto, da verificare in avviamento</span>`:x.avS==='fatto'?`<span style="color:var(--ok);font-weight:600">✓ Avviamento verificato${x.avD?' il '+fd(x.avD):''}${x.avDa?' da '+e_(x.avDa):''}</span>`:x.avS==='ok'?`<span style="color:var(--ok)">✓ Setup fatto, avviamento eseguito</span>`:'';
function cpAvNew(x){if((M.cp||[]).some(y=>y.avR===x.id&&!y.chiusa))return;M.cp.push({id:nid('cp'),avR:x.id,ris:x.ris,prod:x.prod,ini:null,fin:null,qta:x.qta,kit:x.kit,stato:'',ins:x.ins,mpp:x.mpp,note:'',grp:x.grp,ord:(x.ord||0)+0.5,urg:x.urg||undefined,per:null,presa:null,mon:null,mch:null,chiusa:null,chDa:null,car:tdy(),da:me()})}
const avOf=x=>x&&x.avR?(M.cp||[]).find(y=>y.id===x.avR):null;
const cpLbl=x=>`${x.avR?'▶ Avviamento':'🏭'} ${x.urg?'🔴 ':''}Linea ${e_(cpR(x.ris))} · ${e_(x.prod||'')}`;
const cpSub=x=>`${avInfo(x)}<span>${x.ini?fd(x.ini):'senza data'}${x.fin&&x.fin!==x.ini?' → '+fd(x.fin):''}</span>${x.qta!==''&&x.qta!=null?`<span>Qtà ${cpQ(x.qta)}</span>`:''}${x.stato?`<span>${e_(x.stato)}</span>`:''}${x.ins?`<span>Inserto ${e_(x.ins)}</span>`:''}${x.note?`<span>${e_(x.note)}</span>`:''}<span>${cpOk(x)?'manutentore: '+e_(x.per||'—'):'senza robot'}</span>${x.mano?`<span>mano <a href="#" onclick="event.preventDefault();event.stopPropagation();MNX.cpEoatX('${x.id}')">${e_(x.mano.cod)}</a>: <b style="color:${(MST.find(m=>m[0]===x.mano.st)||[])[2]}">${(MST.find(m=>m[0]===x.mano.st)||[])[1]}</b></span>`:''}${x.chiusa&&x.oreM?`<span>manut. ${hOre(x.oreM)}${x.noteM?' · '+e_(x.noteM):''}</span>`:''}${x.mch&&x.oreP?`<span>montastampi ${hOre(x.oreP)}${x.noteP?' · '+e_(x.noteP):''}</span>`:''}`;
function vPPian(){const m=MN.pm||(MN.pm=tdy().slice(0,7));const [Y,Mo]=m.split('-').map(Number);const first=new Date(Y,Mo-1,1),st=new Date(first);st.setDate(1-((first.getDay()+6)%7));
 const ev={};CPA().filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.ini||'')).forEach(x=>(ev[x.ini]=ev[x.ini]||[]).push(x));const D=canCPM(),t=tdy();
 const chip=x=>`<button class="mn-chip" ${D&&!x.mch?`draggable="true" ondragstart="event.dataTransfer.setData('text/plain','cp|${x.id}')"`:''} style="--c:${x.mch?'var(--ok)':x.mon?'#6a1b9a':'var(--warn)'};${x.mch?'opacity:.6':''}" onclick="event.stopPropagation();MNX.cpApri('${x.id}')" title="${e_(x.prod||'')}${x.avS==='rip'?' · Setup fatto, da verificare in avviamento':''}"><b>${x.avS==='rip'?'⚠ ':''}L.${e_(cpR(x.ris))}</b> <span>${e_(x.prod||'')}${x.mon?' · '+e_(x.mon.split(' ')[0]):''}</span></button>`;
 let cells='',ag='';for(let d=0;d<42;d++){const x=new Date(st);x.setDate(st.getDate()+d);const iso=isoL(x),inM=x.getMonth()===Mo-1;
  cells+=`<div class="mn-day${inM?'':' out'}${iso===t?' today':''}" ${D?`ondragover="event.preventDefault();this.classList.add('drop')" ondragleave="this.classList.remove('drop')" ondrop="event.preventDefault();MNX.drop(event.dataTransfer.getData('text/plain'),'${iso}')"`:''}><span class="mn-dn">${x.getDate()}</span>${(ev[iso]||[]).map(chip).join('')}</div>`;
  if(inM&&ev[iso])ag+=`<div class="mn-ag"><b>${x.toLocaleDateString('it-IT',{weekday:'short',day:'numeric'})}</b>${ev[iso].map(chip).join('')}</div>`}
 const mn=first.toLocaleDateString('it-IT',{month:'long',year:'numeric'}),nd=CPA().filter(x=>!x.mch&&!x.ini).length;
 return `<div class="mn-calh"><button class="btn" onclick="MNX.pMese(-1)" aria-label="Mese precedente">‹</button><h3>${mn}</h3><button class="btn" onclick="MNX.pMese(1)" aria-label="Mese successivo">›</button><button class="btn sm" onclick="MNX.pMese(0)">Oggi</button></div>
 <div class="mn-cal"><div class="mn-wd">${['Lun','Mar','Mer','Gio','Ven','Sab','Dom'].map(x=>`<span>${x}</span>`).join('')}</div><div class="mn-grid">${cells}</div></div><div class="mn-agenda">${ag||'<div class="muted">Nessun cambio questo mese.</div>'}</div>
 <div class="muted" style="font-size:12px;margin-top:6px">${D?'Trascina un cambio su un altro giorno per ripianificarlo · aprilo per cambiare data o eliminarlo.':'Apri un cambio per vederne i dettagli.'}${nd?` · ${nd} cambi senza data in «Cambi produzione».`:''}</div>`}
function vPCar(){const t=new Date(tdy()+'T12:00:00');t.setDate(t.getDate()-((t.getDay()+6)%7));const W=[...Array(8)].map((_,i)=>{const a=new Date(t);a.setDate(t.getDate()+7*i);return isoL(a)});
 const op=CPA().filter(x=>!x.mch&&x.ini),wk=x=>W.findIndex((w,i)=>x.ini>=w&&x.ini<addD(w,7)),P_=[...new Set([...MSP(),...op.map(x=>x.mon).filter(Boolean)])];
 const th='style="padding:5px 8px;border:1px solid var(--line);font-size:12px;text-align:center"',row=(n,f)=>`<tr><td ${th.replace('center','left')}><b>${n}</b></td>${W.map((w,i)=>{const k=op.filter(x=>f(x)&&wk(x)===i).length;return `<td ${th}${k>=5?' class="warn"':''}>${k||''}</td>`}).join('')}<td ${th}><b>${op.filter(x=>f(x)&&wk(x)>=0).length}</b></td></tr>`;
 return `<div style="overflow:auto"><table style="border-collapse:collapse;min-width:100%;font-size:13px"><thead><tr><th ${th}>Montastampi</th>${W.map(w=>`<th ${th}>sett. ${fd(w).slice(0,5)}</th>`).join('')}<th ${th}>Totale</th></tr></thead><tbody>${P_.map(p=>row(e_(p),x=>sameP(x.mon,p))).join('')}${row('<span style="color:var(--warn)">Da assegnare</span>',x=>!x.mon)}</tbody></table></div><div class="muted" style="font-size:12px;margin-top:6px">Cambi aperti per settimana di inizio. Montastampi = persone del reparto ${e_(PRODE())}.</div>`}
function vPPers(){const RA=canCP()||canCPM()||(typeof isAdm_==='function'&&isAdm_())||(typeof isResp==='function'&&isResp()),R=RA||!MSP().some(p=>sameP(p,me()));
 const A=CPA(),op=A.filter(x=>!x.mch).sort((a,b)=>String(a.ini||'9').localeCompare(String(b.ini||'9'))||(a.ord||0)-(b.ord||0));
 const PL=R?[...new Set([...MSP(),...A.map(x=>x.mon).filter(Boolean)])]:[me()];if(R)PL.push('');MN._ppL=PL;
 if(!PL.includes(MN.ppSel))MN.ppSel=R?PL[0]:me();const sel=MN.ppSel,nm=p=>p||'Da assegnare',cnt=p=>op.filter(x=>(x.mon||'')===p).length;
 const btn=x=>{const my=sameP(x.mon,me());return x.mon?(my||RA?`${canAs()?cpMonSel(x,PL):''}<button class="btn pri sm" onclick="MNX.cpMonChiudi('${x.id}')">✓ Chiudi</button><button class="btn sm" onclick="MNX.cpMonLascia('${x.id}')">Rilascia</button>`:''):`${canAs()?cpMonSel(x,PL):''}<button class="btn pri sm" onclick="MNX.cpMonPrendi('${x.id}')">Prendi in carico</button>`};
 const side=R?`<aside class="panel pside"><h3 style="margin-bottom:8px">Persone</h3><div class="list">${PL.map((p,k)=>`<button class="pbtn ${p===sel?'sel':''}" onclick="MNX.pPSel(${k})"><span class="av">${p?e_(p.split(' ').map(x=>x[0]).join('').slice(0,2)):'?'}</span><span style="min-width:0"><span class="cn">${e_(nm(p))}</span><span class="muted" style="font-size:12px;display:block">${cnt(p)} cambi</span></span></button>`).join('')}</div></aside>`:'';
 const chips=R?`<div class="pchips" role="group" aria-label="Persona">${PL.map((p,k)=>`<button aria-pressed="${p===sel}" onclick="MNX.pPSel(${k})">${e_(nm(p))} <span class="mn-n">${cnt(p)}</span></button>`).join('')}</div>`:'';
 const free=op.filter(x=>!x.mon),o=MN.ppOpen;
 const bar=`<div class="panel" style="margin-bottom:12px"><div class="mn-oh"><div class="row" style="gap:8px"><button class="btn ${free.length?'pri':''}" aria-pressed="${!!o}" onclick="MNX.ppTog()">🏭 Cambi da prendere in carico <span class="mn-n">${free.length}</span> ${o?'▴':'▾'}</button></div></div>${o?`<div style="margin-top:10px">${list(free.map(x=>item('var(--warn)',cpLbl(x),cpSub(x),btn(x))),'Nessun cambio da prendere in carico.')}</div>`:''}</div>`;
 const l=op.filter(x=>(x.mon||'')===(sel||'')),F=A.filter(x=>x.mch&&sameP(x.mon||x.mchDa,sel)).sort((a,b)=>b.mch.localeCompare(a.mch)).slice(0,30);
 const fh=F.length?`<div class="mn-oh mn-sec"><h3>Completati <span class="mn-n">${F.length}</span></h3></div>${list(F.map(x=>item('var(--ok)',cpLbl(x),`${dot('✓ Chiuso il '+fd(x.mch),'var(--ok)')}${cpSub(x)}`,RA||sameP(x.mon,me())?`<button class="btn sm" onclick="MNX.cpMonRiapri('${x.id}')">Riapri</button>`:'')),'')}`:'';
 return `${bar}<div class="${R?'grid2':''}">${side}<section>${chips}<h3 style="margin-bottom:10px">${e_(nm(sel))} <span class="mn-n">${l.length}</span></h3>${list(l.map(x=>item(x.mon?'var(--info)':'var(--warn)',cpLbl(x),cpSub(x),btn(x))),'Nessun cambio.')}${fh}</section></div>`}
const cpMonSel=(x,PL)=>`<select class="btn sm" aria-label="Assegna a" onchange="MNX.cpMon('${x.id}',this.value)"><option value="">👤 ${x.mon?'Togli nome':'Assegna a…'}</option>${PL.filter(Boolean).map(p=>`<option ${sameP(p,x.mon)?'selected':''}>${e_(p)}</option>`).join('')}</select>`;
function vPSeg(){const f=MN.psF||'aperte',A=(M.pseg||[]),L=A.filter(r=>f==='arch'?r.arch:!r.arch).sort((a,b)=>String(b.data).localeCompare(String(a.data)));
 const tab=(k,lb,n)=>`<button aria-current="${f===k?'page':'false'}" onclick="MNX.psF('${k}')">${lb} <span class="mn-n">${n}</span></button>`,G=canCP()||canCPM();
 return `<div class="mn-oh" style="margin-bottom:10px"><div class="mn-seg">${tab('aperte','Aperte',A.filter(r=>!r.arch).length)}${tab('arch','Archiviate',A.filter(r=>r.arch).length)}</div></div>`+
 list(L.map(r=>item(r.arch?'var(--ok)':'var(--warn)',`${r.lin?'Linea '+e_(r.lin)+' · ':''}${e_(r.desc)}`,`<span>da ${e_(r.da||'—')} il ${fd(r.data)}</span>${xaInfo(r)}${r.arch?`<span>archiviata il ${fd(r.arch)}${r.archDa?' da '+e_(r.archDa):''}</span>`:''}`,
  (G||sameP(r.da,me()))?`<button class="btn sm" onclick="MNX.psArch('${r.id}')">${r.arch?'Riapri':'✓ Archivia'}</button><button class="btn sm" onclick="MNX.psDel('${r.id}')" aria-label="Elimina">✕</button>`:'')),'Nessuna segnalazione.')}
function vISG(){const E=(typeof curEnte==='function'&&curEnte())||(typeof myEnte==='function'&&myEnte())||'';const RS=(typeof isAdm_==='function'&&isAdm_())||(typeof isResp==='function'&&isResp())||can('edit');
 const it=[...M.ric.filter(r=>r.ente&&(!E||r.ente===E)&&!r.xp).map(r=>({k:'ric',r,o:r.src||'Manutenzione',w:(I(r.imp)||{}).cod||'',d:r.desc})),...(M.pseg||[]).filter(r=>r.ente&&(!E||r.ente===E)&&!r.xr).map(r=>({k:'ps',r,o:r.src||'Produzione',w:r.lin?'Linea '+r.lin:'',d:r.desc})),...(M.xseg||[]).filter(r=>r.ente&&r.ente===E&&!r.xr&&!r.xp).map(r=>({k:'xs',r,o:r.src||'',w:(I(r.imp)||{}).cod||(r.lin?'Linea '+r.lin:''),d:r.desc}))];
 const OUT=(M.xseg||[]).filter(r=>r.src===E).sort((a,b)=>String(b.data).localeCompare(String(a.data)));
 const f=MN.isgF||'aperte',op=x=>!x.r.arch&&!(xaFind(x.r)&&xaFind(x.r).a.stato==='conclusa'),L=it.filter(x=>f==='aperte'?op(x):!op(x)).sort((a,b)=>String(b.r.data).localeCompare(String(a.r.data)));
 const PL=typeof visPers==='function'?visPers().filter(p=>!((S.pInfo||{})[p]||{}).ospite):[];
 const tab=(k,lb,n)=>`<button aria-current="${f===k?'page':'false'}" onclick="MNX.isgF('${k}')">${lb} <span class="mn-n">${n}</span></button>`;
 const TB=`<div class="mn-oh" style="margin-bottom:10px"><div class="mn-seg">${tab('aperte','Aperte',it.filter(op).length)}${tab('chiuse','Concluse / archiviate',it.filter(x=>!op(x)).length)}${tab('inv','Inviate ad altri',OUT.length)}</div></div>`;
 if(f==='inv')return TB+list(OUT.map(r=>item('#7b1fa2',`${e_(r.desc)}`,`${urgB(r)}<span>${e_(r.da||'—')} il ${fd(r.data)}</span>${xaInfo({...r,src:null})}`,(r.da===me()||RS)?`<button class="btn sm" onclick="MNX.xsDel('${r.id}')" aria-label="Elimina">✕</button>`:'')),'Nessuna segnalazione inviata.');
 return TB+
 list(L.map(x=>{const a=xaFind(x.r);return item(a?(a.a.stato==='conclusa'?'var(--ok)':'var(--info)'):'#7b1fa2',`${x.r.tipo==='rich'?'🙋 ':'📝 '}${e_(x.d)}`,`${x.r.urg?urgB(x.r):''}<span>da ${e_(x.o)}${x.w?' · '+e_(x.w):''}</span><span>${e_(x.r.da||'—')} il ${fd(x.r.data)}</span>${xaInfo(x.r)}`,
  !a&&RS&&!x.r.arch?`<select class="btn sm" aria-label="Assegna a" onchange="MNX.isgAs('${x.k}','${x.r.id}',this.value)"><option value="">👤 Assegna a…</option>${PL.map(p=>`<option>${e_(p)}</option>`).join('')}</select>`:'')}),'Nessuna segnalazione.')}
function vPSto(){const L=CPA().filter(x=>x.mch).sort((a,b)=>b.mch.localeCompare(a.mch));
 return list(L.slice(0,300).map(x=>item('var(--ok)',cpLbl(x),`<span><b>${fd(x.mch)}</b></span><span>montastampi: ${e_(x.mchDa||x.mon||'—')}</span>${cpSub(x)}`,canCP()||sameP(x.mon,me())?`<button class="btn sm" onclick="MNX.cpMonRiapri('${x.id}')">Riapri</button>`:'')),'Nessun cambio chiuso.')}
function cpDate(v){if(v==null||v==='')return null;if(v instanceof Date&&!isNaN(v))return isoL(new Date(v.getTime()+43200000));if(typeof v==='number'){const d=new Date(Math.round((v-25569)*864e5));return isNaN(d)?null:d.toISOString().slice(0,10)}
 const m=String(v).trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);if(m){const y=m[3].length===2?'20'+m[3]:m[3];return `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`}const m2=String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);return m2?m2[0]:null}
function cpNum(v){if(typeof v==='number')return v;const t=String(v||'').trim();if(!t)return '';const n=Number(t.replace(/\./g,'').replace(',','.'));return isNaN(n)?t:n}
const cpRed=c=>{const r=c&&c.s&&(c.s.fgColor&&c.s.fgColor.rgb||c.s.bgColor&&c.s.bgColor.rgb);if(!r)return false;const h=String(r).slice(-6);const R_=parseInt(h.slice(0,2),16),G=parseInt(h.slice(2,4),16),B=parseInt(h.slice(4,6),16);return R_>180&&G<110&&B<110};
async function cpParse(file){const wb=XLSX.read(await file.arrayBuffer(),{cellDates:true,cellStyles:true}),ws=wb.Sheets[wb.SheetNames[0]];const A=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:'',blankrows:true});
 const nz=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');const hi=A.findIndex(r=>r.some(c=>nz(c)==='risorsa')&&r.some(c=>nz(c).startsWith('prodott')));if(hi<0)throw new Error('intestazione «Risorsa / Prodotto» non trovata');
 const H_=A[hi].map(nz),col=t=>H_.findIndex(t);
 const C={ris:col(h=>h==='risorsa'),prod:col(h=>h.startsWith('prodott')),ini:col(h=>h.startsWith('inizio')),fin:col(h=>h.includes('fine')),qta:col(h=>h.startsWith('qt')),kit:col(h=>h==='codkit'),pred:col(h=>h.startsWith('kit')&&h!=='codkit'),stato:col(h=>h==='stato'),ins:col(h=>h.startsWith('insert')),mpp:col(h=>h==='mpp'),note:col(h=>h.startsWith('note'))};
 let data=null;for(let i=0;i<hi&&!data;i++)for(const c of A[i]){const d=c instanceof Date||/^\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}$/.test(String(c).trim())?cpDate(c):null;if(d){data=d;break}}
 const rng=XLSX.utils.decode_range(ws['!ref']);const out=[];let grp=0,prev=true;
 for(let i=hi+1;i<A.length;i++){const r=A[i],v=k=>C[k]>=0?r[C[k]]:'';const t=k=>String(v(k)==null?'':v(k)).trim();
  if(!t('ris')&&!t('prod')){if(!prev)grp++;prev=true;continue}prev=false;
  const cell=C.ris>=0?ws[XLSX.utils.encode_cell({r:rng.s.r+i,c:rng.s.c+C.ris})]:null;
  out.push({ris:cpR(t('ris')),prod:t('prod'),ini:cpDate(v('ini')),fin:cpDate(v('fin')),qta:cpNum(v('qta')),kit:t('kit'),pred:t('pred')==='.'?'':t('pred'),stato:t('stato'),ins:t('ins'),mpp:t('mpp'),note:t('note'),urg:cpRed(cell)?1:0,grp})}
 return {rows:out,data}}
const CPX={
 cpMon(id,v){if(!canAs())return mt('Solo pianificatori e responsabili possono assegnare');const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;x.mon=v||null;x.monP=v?tdy():null;saveM();refresh();mt(v?'Montastampi: '+v:'Tolto il montastampi')},
 cpMonPrendi(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(x.mon&&!sameP(x.mon,me()))return mt('Già in carico a '+x.mon);x.mon=me();x.monP=tdy();saveM();refresh();mt('Preso in carico')},
 cpMonLascia(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;x.mon=null;x.monP=null;saveM();refresh();mt('Cambio rilasciato')},
 cpMonChiudi(id){MNX.cpFin(id,'mon')},
 cpMonRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;x.mch=null;x.mchDa=null;x.oreP=null;if(!cpOk(x)){x.chiusa=null;x.chDa=null}saveM();refresh();mt('Cambio riaperto')},
 cpApri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(canCP())return MNX.cpEd(id);
  ovl(`<div class="mn-oh"><h2>Cambio produzione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>Linea ${e_(cpR(x.ris))} · ${e_(x.prod||'')}</b><div class="muted">${x.ini?fd(x.ini):''}${x.fin&&x.fin!==x.ini?' → '+fd(x.fin):''}${x.per?' · manutentore '+e_(x.per):''}${x.mon?' · montastampi '+e_(x.mon):''}</div>${x.avS?`<div class="row" style="margin-top:4px">${avInfo(x)}</div>`:''}</div>${canCPM()?`<div class="evf"><label>Data inizio<input type="date" id="mnCPd" value="${x.ini||''}"></label></div>`:''}<div class="row" style="justify-content:flex-end">${canCPM()?`<button class="btn" onclick="MNX.cpDel('${x.id}')">Elimina</button><button class="btn pri" onclick="(v=>v&&MNX.drop('cp|${x.id}',v))(document.getElementById('mnCPd').value);MNX.close()">Salva data</button>`:`<button class="btn" onclick="MNX.close()">Chiudi</button>`}</div>`)},
 pMese(k){const m=MN.pm||tdy().slice(0,7);if(!k){MN.pm=tdy().slice(0,7)}else{const [y,mo]=m.split('-').map(Number);const d=new Date(y,mo-1+k,1);MN.pm=isoL(d).slice(0,7)}draw()},
 isgF(k){MN.isgF=k;draw()},
 xsDel(id){if(!confirm('Eliminare la segnalazione inviata?'))return;M.xseg=(M.xseg||[]).filter(x=>x.id!==id);saveM();refresh()},
 isgNew(){const E=(typeof curEnte==='function'&&curEnte())||'';ovl(`<div class="mn-oh"><h2>Nuova segnalazione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="evf"><label>Assegnata a reparto *<select id="mnXE"><option value="">— scegli —</option>${XE(E).map(e=>`<option>${e_(e)}</option>`).join('')}</select></label>
  <label>Impianto (obbligatorio per la manutenzione)<select id="mnXI"><option value="">—</option>${M.imp.filter(i=>!i.dism).sort((a,b)=>(a.cod||'').localeCompare(b.cod||'')).map(i=>`<option value="${i.id}">${e_(i.cod)} · ${e_(i.nome)}</option>`).join('')}</select></label></div>
  <div class="row" role="radiogroup" aria-label="Urgenza" style="margin:4px 0 8px;gap:6px"><span class="muted" style="font-size:13px">Urgenza:</span>${['bassa','media','alta'].map(k=>`<label class="mn-chk" style="border:1px solid ${URG[k][2]};border-radius:8px;padding:4px 10px"><input type="radio" name="mnXU" value="${k}" ${k==='media'?'checked':''}> ${URG[k][1]}</label>`).join('')}</div>
  <div class="evf"><label>Segnalazione *<textarea id="mnXD" rows="3"></textarea></label></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.isgOk()">Invia</button></div>`)},
 isgOk(){const E=(typeof curEnte==='function'&&curEnte())||'',g=k=>document.getElementById(k),en=g('mnXE').value,d=g('mnXD').value.trim(),imp=g('mnXI').value||null,u=(document.querySelector('input[name=mnXU]:checked')||{}).value||'media';
  if(!en)return mt('Scegli il reparto');if(!d)return mt('Scrivi la segnalazione');const k=xRoute(E,en,{desc:d,imp,urg:u});if(!k)return;
  (M.xseg=M.xseg||[]).push({id:nid('xs'),src:E,ente:en,imp,desc:d,urg:u,da:me(),data:tdy(),arch:null,...k});saveM();closeO();MN.isgF='inv';mt('Segnalazione inviata a '+en)},
 isgAs(k,id,p){if(!p)return;const r=(k==='ps'?(M.pseg||[]):k==='xs'?(M.xseg||[]):M.ric).find(x=>x.id===id);if(!r||r.xa)return;const E=r.ente;let c=S.commesse.find(c=>c.trasv&&(c.ente||'')===E);
  if(!c){c={id:'SEG-'+String(S.nextId++).padStart(3,'0'),prio:S.commesse.length+1,nome:'Segnalazioni da altri reparti',cliente:'Interno',master:'',ente:E,resp:{},att:[],trasv:1};S.commesse.push(c)}
  const aid=S.nextId++,o=r.src||(k==='ps'?'Produzione':'Manutenzione'),w=k==='ps'?(r.lin?'Linea '+r.lin:''):((I(r.imp)||{}).cod||'');
  c.att.push({id:aid,nome:'['+o+(w?' · '+w:'')+'] '+r.desc,pers:p,by:me(),ini:tdy(),fin:(typeof wdEnd==='function'?wdEnd(tdy(),1):tdy()),attiva:true,stato:'da fare',prio:9,bud:null,cons:null,src:{k,id:r.id}});
  r.xa={cid:c.id,aid};saveM();if(typeof render==='function')render();mt('Assegnata a '+p+': è nelle sue attività')},
 psF(k){MN.psF=k;draw()},
 psNew(){ovl(`<div class="mn-oh"><h2>Nuova segnalazione produzione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="evf"><label>Linea<input id="mnPSl" placeholder="es. 0007"></label><label>Impianto (per la manutenzione)<select id="mnPSi"><option value="">—</option>${M.imp.filter(i=>!i.dism).sort((a,b)=>(a.cod||'').localeCompare(b.cod||'')).map(i=>`<option value="${i.id}">${e_(i.cod)} · ${e_(i.nome)}</option>`).join('')}</select></label><label>Segnalazione<textarea id="mnPSd" rows="3"></textarea></label>${xaSel(null,PRODE())}</div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.psOk()">Salva</button></div>`)},
 psOk(){const d=document.getElementById('mnPSd').value.trim();if(!d)return mt('Scrivi la segnalazione');M.pseg=M.pseg||[];const en=xaGet(null),lin=cpR(document.getElementById('mnPSl').value.trim());let imp=document.getElementById('mnPSi').value;if(!imp&&lin){const L=cpImps({ris:lin});imp=L[0]?L[0].id:''}
  let k={};if(en===MANE()){k=xRoute('Produzione',en,{desc:d,imp,lin});if(!k)return}
  M.pseg.push({id:nid('ps'),ente:en,lin,desc:d,da:me(),data:tdy(),arch:null,...k});saveM();closeO();mt('Segnalazione salvata')},
 psArch(id){const r=(M.pseg||[]).find(x=>x.id===id);if(!r)return;if(r.arch){r.arch=null;r.archDa=null}else{r.arch=tdy();r.archDa=me()}saveM();refresh()},
 psDel(id){if(!confirm('Eliminare la segnalazione?'))return;M.pseg=(M.pseg||[]).filter(x=>x.id!==id);saveM();refresh()},
 ppTog(){MN.ppOpen=!MN.ppOpen;draw()},
 pPSel(i){MN.ppSel=(MN._ppL||[])[i]||null;draw()},
 cpTog(k){MN.cpOpen=MN.cpOpen===k?'':k;refresh()},comF(v){MN.comF=v;refresh()},
 rqPrendi(id){const r=M.ric.find(x=>x.id===id);if(!r)return;if(r.per&&!sameP(r.per,me()))return mt('Già in carico a '+r.per);r.per=me();r.mod=tdy();r.modDa=me();saveM();refresh();mt('Richiesta presa in carico')},
 rqPer(id,v){const r=M.ric.find(x=>x.id===id);if(!r)return;if(v&&!sameP(v,me())&&!canAs())return mt('Solo pianificatori e responsabili possono assegnare');if(!isR()&&r.per&&!sameP(r.per,me()))return mt('Già in carico a '+r.per);r.per=v||null;r.mod=tdy();r.modDa=me();saveM();refresh();mt(v?'Assegnata a '+v:'Richiesta rilasciata')},
 atPrendi(id){const a=M.att.find(x=>x.id===id);if(!a)return;if(a.man&&!sameP(a.man,me()))return mt('Già in carico a '+a.man);LOG('Presa in carico',a,'da '+me()+' (attività comuni)');a.man=me();saveM();refresh();mt('Presa in carico')},
 atPer(id,v){const a=M.att.find(x=>x.id===id);if(!a)return;if(v&&!sameP(v,me())&&!canAs())return mt('Solo pianificatori e responsabili possono assegnare');if(!isR()&&a.man&&!sameP(a.man,me()))return mt('Già in carico a '+a.man);LOG(v?'Assegnata':'Rilasciata',a,v?'a '+v+' (attività comuni)':'tornata nelle attività comuni');a.man=v||null;saveM();refresh();mt(v?'Assegnata a '+v:'Attività rilasciata')},
 comTog(id,on){if(!isR())return;const a=M.att.find(x=>x.id===id);if(!a)return;a.com=on?1:null;if(on){LOG('In attività comuni',a,a.man?'tolto '+a.man+': la fa il primo libero':'la fa il primo libero');a.man=null}saveM();refresh();mt(on?'Messa in attività comuni':'Tolta dalle attività comuni')},cpF(k){MN.cpF=k;draw()},
 async cpFile(file){if(!canCP())return mt('Solo responsabile o pianificatore possono caricare il piano');if(!window.XLSX)return mt('Excel non disponibile');let P_;try{P_=await cpParse(file)}catch(er){return mt('File non leggibile: '+(er.message||er))}
  if(!P_.rows.length)return mt('Nessuna riga trovata nel file');MN._cpN={...P_,file:file.name};
  if(!(M.cp||[]).length)return MNX.cpLoad('sov');
  ovl(`<div class="mn-oh"><h2>Nuovo piano cambi produzione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><p>Il file contiene <b>${P_.rows.length}</b> righe${P_.data?' (piano del '+fd(P_.data)+')':''}. Ci sono già <b>${M.cp.length}</b> righe caricate (${M.cp.filter(x=>!x.chiusa).length} aperte).</p><p class="muted">«Metti in coda» aggiunge le nuove righe a quelle esistenti. «Sovrascrivi» cancella tutto e inserisce il nuovo piano.</p><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn" onclick="MNX.cpLoad('coda')">Metti in coda</button><button class="btn pri" onclick="MNX.cpLoad('sov')">Sovrascrivi</button></div>`)},
 cpLoad(m){const N=MN._cpN;if(!N)return;MN._cpN=null;if(m==='sov')M.cp=(M.cp||[]).filter(x=>x.avR&&!x.chiusa);M.cp=M.cp||[];const g0=M.cp.length?Math.max(...M.cp.map(x=>x.grp||0))+1:0,o0=M.cp.length;
  const NX=N.rows.filter(r=>!cpOk(r)).length;N.rows.forEach((r,k)=>M.cp.push({id:nid('cp'),...r,grp:g0+r.grp,ord:o0+k,per:null,mon:null,mch:null,presa:null,chiusa:null,chDa:null,car:tdy()}));
  M.cpInfo={data:N.data||null,file:N.file,car:tdy(),da:me()};saveM();closeO();mt((m==='sov'?'Piano sovrascritto: ':'Messe in coda: ')+N.rows.length+' attività'+(NX?' ('+NX+' su linee senza robot: solo montastampi)':''))},
 cpPrendi(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(x.per&&!sameP(x.per,me()))return mt('Già in carico a '+x.per);x.per=me();x.presa=tdy();saveM();refresh();mt('Presa in carico')},
 cpLascia(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;x.per=null;x.presa=null;saveM();refresh();mt('Attività rilasciata')},
 cpPer(id,v){if(!canAs())return mt('Solo pianificatori e responsabili possono assegnare');const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;x.per=v||null;x.presa=v?tdy():null;saveM();refresh();mt(v?'Assegnata a '+v:'Tolto il nome')},
 cpChiudi(id){MNX.cpFin(id,'man')},
 cpEoat(imp,comp,cod){eoScheda(imp||null,comp||null,cod||'')},
 cpEoatX(id){const x=(M.cp||[]).find(y=>y.id===id);if(x&&x.mano)eoScheda(x.mano.imp,x.mano.comp,x.mano.cod)},
 cpEoL(){MN.eoQ='';eoLista()},cpEoQ(v){MN.eoQ=v;eoLista()},
 cpEoF(v){const e=document.getElementById('mnCFe');if(e)e.value=String(v).trim()?'_':'';const l=document.getElementById('mnCFel');if(l)l.innerHTML=eoRows(v)},
 eoPick(k,j){const e=k==='u'?(MN._eoU||[])[j]:(MN._eoL||[])[j];if(!e)return;const v=k==='u'?e.v:e.i.id+'|'+e.c.id,c=k==='u'?e.cod:(e.c.sigla||e.c.cod||'');document.getElementById('mnCFe').value=v;document.getElementById('mnCFet').value=c;document.getElementById('mnCFel').innerHTML=eoRows('')},
 cpFin(id,r,ed){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(ed&&!cpEdOk(x))return mt('Solo i responsabili o chi ha eseguito l\'intervento');const IL=cpImps(x),i0=IL[0],AL=M.imp.filter(i=>!i.dism).sort((a,b)=>(a.cod||'').localeCompare(b.cod||''));
  ovl(`<div class="mn-oh"><h2>${x.avR?(ed?'Modifica avviamento':'Chiudi avviamento'):ed?'Modifica cambio chiuso':'Chiudi cambio produzione'}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div><b>Linea ${e_(cpR(x.ris))} · ${e_(x.prod||'')}</b><div class="muted">${x.avR?'Verifica in avviamento (setup già fatto)':r==='man'?'Parte manutenzione (robot)':'Parte montastampi'}${x.ini?' · '+fd(x.ini):''}</div></div>
  ${r==='man'&&!ed&&!x.avR?`<div role="radiogroup" aria-label="Avviamento" style="margin:6px 0 4px"><div class="muted" style="font-size:13px;margin-bottom:4px">Avviamento *</div><div class="row" style="gap:6px"><label class="mn-chk" style="border:1px solid var(--ok);border-radius:8px;padding:6px 10px"><input type="radio" name="mnCFa" value="ok"> Procedo con l'avviamento</label><label class="mn-chk" style="border:1px solid var(--warn);border-radius:8px;padding:6px 10px"><input type="radio" name="mnCFa" value="rip"> Da ripianificare</label></div><div class="muted" style="font-size:12px;margin-top:4px">«Da ripianificare» apre un'attività di avviamento da assegnare in «Cambi produzione»; la produzione vede «Setup fatto, da verificare in avviamento».</div></div>`:''}
  ${ed?`<div class="evf"><label>Chiuso il<input id="mnCFd" type="date" value="${x.chiusa||tdy()}"></label>${isRM()?`<label>Eseguito da<select id="mnCFp">${[...new Set([...PERS(),...(x.chDa?[x.chDa]:[])])].map(p=>`<option ${p===x.chDa?'selected':''}>${e_(p)}</option>`).join('')}</select></label>`:''}</div>`:''}
  <div class="evf"><label>Tempo impiegato *${hmIn('mnCFo',ed?x.oreM:null)}</label></div>
  ${r==='man'&&!x.avR?(()=>{return eoPickH(IL,ed&&x.mano?x.mano:null,x.kit)+`
  <div class="row" role="radiogroup" aria-label="Stato della mano" style="gap:6px;margin:4px 0 8px"><span class="muted" style="font-size:13px">Stato mano *</span>${MST.map(([k,l,c])=>`<label class="mn-chk" style="border:1px solid ${c};border-radius:8px;padding:4px 10px"><input type="radio" name="mnCFs" value="${k}" ${ed&&x.mano&&x.mano.st===k?'checked':''}> ${l}</label>`).join('')}</div>`})():''}
  <div class="evf"><label>Note (facoltative)<textarea id="mnCFn" rows="3" placeholder="es. pinza da registrare, ventosa usurata…">${ed?e_(x.noteM||''):''}</textarea></label></div>
  ${r!=='man'?`<div id="mnCFmw">${eoPickH(IL,null,x.kit)}</div>`:''}<div class="evf" ${r==='man'?'hidden':''}><label>La nota riguarda<select id="mnCFr" onchange="document.getElementById('mnCFmw').hidden=this.value!=='mano'"><option value="mano">Codice mano</option><option value="imp">Impianto</option></select></label>
  <label ${i0?'hidden':''}>Impianto<select id="mnCFi"><option value="">— scegli —</option>${AL.map(i=>`<option value="${i.id}" ${i0&&i.id===i0.id?'selected':''}>${e_(i.cod)} · ${e_(i.nome)}</option>`).join('')}</select></label></div>
  <div class="muted" style="font-size:12px" ${x.avR?'hidden':''}>${r==='man'?'Se la mano è «da manutenere» o «in forte degrado» viene creata una segnalazione e un\'attività da pianificare sulla mano. Le note vanno sulla mano.':'La nota diventa una segnalazione sull\'impianto (o sul componente con quel codice mano) e può essere trasformata in attività.'}</div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.cpFinOk('${x.id}','${r}',${ed?1:0})">${ed?'Salva':'✓ Chiudi'}</button></div>`)},
 cpFinOk(id,r,ed){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(ed&&!cpEdOk(x))return;const g=k=>document.getElementById(k),o=hmGet('mnCFo');if(!(o>0))return mt('Inserisci il tempo impiegato (ore e minuti)');
  const av=r==='man'&&!ed&&!x.avR?(document.querySelector('input[name=mnCFa]:checked')||{}).value:null;if(r==='man'&&!ed&&!x.avR&&!av)return mt('Indica se procedi con l\'avviamento o se va ripianificato');
  if(r==='man'&&x.avR){const n=g('mnCFn').value.trim(),org=avOf(x);
   if(ed){const dd=g('mnCFd'),pp=g('mnCFp');if(dd&&dd.value)x.chiusa=dd.value;if(pp&&pp.value){x.chDa=pp.value;x.per=pp.value}x.mod=tdy();x.modDa=me()}else{if(!x.per)x.per=me();x.chiusa=tdy();x.chDa=me()}
   x.oreM=o;x.noteM=n||null;if(org){org.avS='fatto';org.avD=x.chiusa;org.avDa=x.chDa}saveM();closeO();return mt(ed?'Avviamento aggiornato':'✓ Avviamento chiuso')}
  if(r==='man'){const se=g('mnCFe'),sv=se?se.value:'_',st=(document.querySelector('input[name=mnCFs]:checked')||{}).value;let ei=null,ec=null,cod=g('mnCFet').value.trim();
   if(sv&&sv!=='_'){[ei,ec]=sv.split('|');const c=((I(ei)||{}).comps||[]).find(c=>c.id===ec);cod=c?(c.sigla||c.cod||''):cod}
   if(!sv||(!ec&&!cod))return mt('Scegli il codice della mano');if(!st)return mt('Indica lo stato della mano');
   if(!ei){const k=cod.toLowerCase();for(const i of M.imp){if(i.dism)continue;const c=(i.comps||[]).find(c=>String(c.sigla||'').toLowerCase()===k||String(c.cod||'').toLowerCase()===k);if(c){ei=i.id;ec=c.id;break}}if(!ei){const L=cpImps(x);ei=L[0]?L[0].id:null}}
   if(st!=='ok'&&!ei)return mt('Mano non trovata negli impianti: scegli il codice dall\'elenco');
   const n=g('mnCFn').value.trim(),SL=MST.find(m=>m[0]===st)[1],ref=' — cambio L.'+cpR(x.ris)+' '+(x.prod||'');
   const ps=ed&&x.mano?x.mano.st:null,same=ed&&x.mano&&x.mano.comp===(ec||null)&&ps===st;
   if(st!=='ok'&&!same&&!(ed&&ps&&ps!=='ok'&&x.mano.comp===(ec||null))){M.ric.push({id:nid('r'),tipo:'nota',imp:ei,comp:ec||null,mano:cod,cp:x.id,att:null,proc:null,pcod:null,desc:'Mano '+cod+': '+SL+(n?' · '+n:'')+ref,qta:'',buy:false,dest:null,urg:st==='deg'?'alta':'media',stato:'da',da:me(),data:tdy()});
    const steps=[{t:'Manutenzione mano (EOAT) eseguita',foto:false},{t:'Foto della mano dopo l\'intervento',foto:true}];M.att.push({id:nid('a'),vis:null,ass:null,imp:ei,comp:ec||null,proc:null,free:{titolo:'Manutenzione mano '+cod+' ('+SL+')',desc:(n?n+' · ':'')+'segnalata alla chiusura del cambio L.'+cpR(x.ris)+' '+(x.prod||'')+' da '+me(),steps},due:null,man:null,ok:steps.map(()=>false),foto:steps.map(()=>[]),note:'',cp:x.id})}
   else if(!ed&&n&&ei)M.ric.push({id:nid('r'),tipo:'nota',imp:ei,comp:ec||null,mano:cod,cp:x.id,att:null,proc:null,pcod:null,desc:'Mano '+cod+': '+n+ref,qta:'',buy:false,dest:null,urg:'bassa',stato:'da',da:me(),data:tdy()});
   if(ed){const dd=g('mnCFd'),pp=g('mnCFp');if(dd&&dd.value)x.chiusa=dd.value;if(pp&&pp.value){x.chDa=pp.value;x.per=pp.value}x.mod=tdy();x.modDa=me()}else{if(!x.per)x.per=me();x.chiusa=tdy();x.chDa=me()}x.oreM=o;x.noteM=n||null;const pm=ed?x.mano:null;x.mano={cod,imp:ei,comp:ec||null,st};eoatRec(x,x.mano,pm);eoSet(x);if(av){x.avS=av;if(av==='rip')cpAvNew(x)}saveM();closeO();return mt(ed?'Cambio aggiornato':'✓ Cambio chiuso'+(st!=='ok'?' · segnalazione e attività da pianificare create':'')+(av==='rip'?' · avviamento da assegnare in «Cambi produzione»':''))}
  const n=g('mnCFn').value.trim(),ref=g('mnCFr').value,mano=g('mnCFet')?g('mnCFet').value.trim():'',sv=(g('mnCFe')||{}).value||'';let imp=g('mnCFi').value,comp=null;
  if(n){if(ref==='mano'){if(!mano)return mt('Scegli il codice mano');if(sv.includes('|'))[imp,comp]=sv.split('|');else{const k=mano.toLowerCase(),cand=imp?[I(imp),...M.imp.filter(i=>i.id!==imp)]:M.imp;for(const i of cand){if(!i||i.dism)continue;const c=(i.comps||[]).find(c=>String(c.sigla||'').toLowerCase()===k||String(c.cod||'').toLowerCase()===k);if(c){imp=i.id;comp=c.id;break}}}}
   if(!imp)return mt('Scegli l\'impianto a cui registrare la nota');
   M.ric.push({id:nid('r'),tipo:'nota',imp,comp,mano:ref==='mano'?mano:null,cp:x.id,att:null,proc:null,pcod:null,desc:(ref==='mano'?'[Mano '+mano+'] ':'')+n+' — cambio L.'+cpR(x.ris)+' '+(x.prod||''),qta:'',buy:false,dest:null,urg:'media',stato:'da',da:me(),data:tdy()})}
  if(r==='man'){if(!x.per)x.per=me();x.chiusa=tdy();x.chDa=me();x.oreM=o;x.noteM=n||null}
  else{if(!x.mon)x.mon=me();x.mch=tdy();x.mchDa=me();x.oreP=o;x.noteP=n||null;if(!cpOk(x)&&!x.chiusa){x.chiusa=x.mch;x.chDa=x.mchDa}}
  saveM();closeO();mt('✓ Cambio chiuso'+(n?' · nota registrata':''))},
 cpRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;x.chiusa=null;x.chDa=null;x.oreM=null;x.mano=null;if(x.avR){const o=avOf(x);if(o){o.avS='rip';o.avD=null;o.avDa=null}}else if(x.avS){const k=M.cp.filter(y=>y.avR===x.id&&!y.chiusa).length;M.cp=M.cp.filter(y=>!(y.avR===x.id&&!y.chiusa));x.avS=null;if(k)mt('Tolta l\'attività di avviamento collegata')}saveM();refresh();mt('Attività riaperta')},
 cpEd(id){if(!canCP())return;const x=id?(M.cp||[]).find(y=>y.id===id):null;const fv=k=>x?(k==='ini'||k==='fin'?(x[k]||''):String(x[k]==null?'':x[k])):'';
  ovl(`<div class="mn-oh"><h2>${x?'Modifica cambio produzione':'Nuovo cambio produzione'}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="evf" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">${CPC.map(([k,l])=>`<label>${l}<input id="mnCP_${k}" ${k==='ini'||k==='fin'?'type="date"':''} value="${e_(fv(k))}"></label>`).join('')}<label class="mn-chk"><input type="checkbox" id="mnCP_urg" ${x&&x.urg?'checked':''}> 🔴 Evidenziata</label></div><div class="row" style="justify-content:flex-end">${x?`<button class="btn" onclick="MNX.cpDel('${x.id}')">Elimina</button><span style="flex:1"></span>`:''}<button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.cpEdOk(${x?`'${x.id}'`:''})">Salva</button></div>`)},
 cpEdOk(id){if(!canCP())return;const g=k=>document.getElementById('mnCP_'+k);const o={};CPC.forEach(([k])=>{const v=g(k).value.trim();o[k]=k==='qta'?cpNum(v):k==='ris'?cpR(v):(k==='ini'||k==='fin'?v||null:v)});o.urg=g('urg').checked?1:0;if(!o.prod&&!o.ris)return mt('Scrivi almeno risorsa o prodotto');
  M.cp=M.cp||[];if(id){const x=M.cp.find(y=>y.id===id);if(!x)return mt('Riga non trovata');Object.assign(x,o,{mod:tdy(),modDa:me()})}else M.cp.push({id:nid('cp'),...o,grp:M.cp.length?Math.max(...M.cp.map(x=>x.grp||0)):0,ord:M.cp.length,per:null,presa:null,chiusa:null,chDa:null,car:tdy(),da:me()});saveM();closeO();refresh();mt(id?'Riga modificata':'Riga aggiunta')},
 cpDel(id){if(!canCPM())return;if(!confirm('Eliminare il cambio produzione?'))return;M.cp=(M.cp||[]).filter(y=>y.id!==id);saveM();closeO();mt('Cambio eliminato')}
};
// --- Attività assegnate (manutenzione)
function vPers(){const RA=isR()||(typeof isAdm_==='function'&&isAdm_())||(typeof isResp==='function'&&isResp()),R=RA||isOsp(me());
 const PL=R?[...new Set([...PERS().filter(p=>typeof repSez==='function'&&repSez(pEnte(p)).includes('mpers')),...M.att.map(a=>a.man).filter(Boolean),...M.ric.filter(r=>r.per&&!r.arch&&isSeg(r)).map(r=>r.per)])]:[me()];
 if(R)PL.push('');
 if(!PL.includes(MN.pSel))MN.pSel=R?PL[0]:me();
 const l=M.att.filter(a=>a.due&&(R?(a.man||'')===(MN.pSel||''):mine(a)));
 const nm=p=>p||'Da assegnare';
 const side=R?`<aside class="panel pside"><h3 style="margin-bottom:8px">Persone</h3><div class="list">${PL.map(p=>`<button class="pbtn ${p===MN.pSel?'sel':''}" onclick="MNX.pSel('${e_(p)}')"><span class="av">${p?e_(p.split(' ').map(x=>x[0]).join('').slice(0,2)):'?'}</span><span style="min-width:0"><span class="cn">${e_(nm(p))}</span><span class="muted" style="font-size:12px;display:block">${M.att.filter(a=>a.due&&(a.man||'')===p).length} attività</span></span></button>`).join('')}</div></aside>`:'';
 const sel=R?`<div class="pchips" role="group" aria-label="Persona">${PL.map(p=>`<button aria-pressed="${p===MN.pSel}" onclick="MNX.pSel('${e_(p)}')">${e_(nm(p))} <span class="mn-n">${M.att.filter(a=>a.due&&(a.man||'')===p).length}</span></button>`).join('')}</div>`:'';
 const F=(M.fatte||[]).filter(x=>R?(x.man||'')===(MN.pSel||''):sameP(x.man,me())||sameP(x.esec,me())).sort((a,b)=>a.chiusa<b.chiusa?1:-1);
 const FC=(M.cp||[]).filter(x=>x.chiusa&&cpOk(x)&&(R?(x.chDa||x.per||'')===(MN.pSel||''):sameP(x.chDa||x.per,me()))).sort((a,b)=>b.chiusa.localeCompare(a.chiusa)).slice(0,30);
 const fcp=FC.length?`<div class="mn-oh mn-sec"><h3>Cambi produzione chiusi <span class="mn-n">${FC.length}</span></h3></div>${list(FC.map(x=>item('var(--ok)',cpLbl(x),`${dot('✓ Chiuso il '+fd(x.chiusa),'var(--ok)')}${cpSub(x)}`,cpEdOk(x)?`<button class="btn sm" onclick="MNX.cpFin('${x.id}','man',1)">Modifica</button><button class="btn sm" onclick="MNX.cpRiapri('${x.id}')">Riapri</button>`:'')),'')}`:'';
 const fh=F.length?`<div class="mn-oh mn-sec"><h3>Completate <span class="mn-n">${F.length}</span></h3>${RA?`<button class="btn sm" onclick="MNX.togliFatte('${e_(MN.pSel||'')}')">Togli tutte</button>`:''}</div>${list(F.map(x=>item(x.parziale?'var(--warn)':'var(--ok)',`${e_(x.cod)} · ${e_(x.desc)}`,`${dot((x.parziale?'Chiusa in parte':'✓ Completata')+' il '+fd(x.chiusa),x.parziale?'var(--warn)':'var(--ok)')}${x.imp&&I(x.imp)?`<span>${e_(I(x.imp).cod)}${x.cmp?' › '+e_(x.cmp):''}</span>`:''}${x.esec&&x.esec!==x.man?`<span>da ${e_(x.esec)}</span>`:''}`,`<button class="btn sm" onclick="MNX.pdf('${x.y}','${x.id}')">PDF</button>${RA?`${!x.np?`<button class="btn sm" onclick="MNX.modFatta('${x.y}','${x.id}')">Modifica</button>`:''}<button class="btn sm" onclick="MNX.riapri('${x.y}','${x.id}')">${x.np?'Apri / modifica':'Riapri'}</button><button class="btn sm" onclick="MNX.togliFatta('${x.id}')">Togli</button>`:''}`)),'')}`:'';
 const SG0=M.ric.filter(r=>isSeg(r)&&!r.arch&&r.per&&(R?r.per===MN.pSel:sameP(r.per,me()))).sort(urgSort),SG=urgF(SG0,1);const sgh=SG0.length?`<div class="mn-oh mn-sec"><h3>Segnalazioni assegnate <span class="mn-n">${SG0.length}</span></h3></div>${urgBar(SG0)}${ricList(SG,true)}`:'';
 const CPm=cpL().filter(x=>!x.chiusa&&x.per&&(R?x.per===MN.pSel:sameP(x.per,me()))),cpm=CPm.length?`<div class="mn-oh mn-sec"><h3>Attività comuni in carico <span class="mn-n">${CPm.length}</span></h3></div>${list(CPm.map(cpItem),'')}`:'';
 return `${cpBar()}<div class="${R?'grid2':''}">${side}<section>${sel}${cpm}<h3 style="margin-bottom:10px">${e_(nm(MN.pSel))} <span class="mn-n">${l.length}</span></h3>${l.length?split(l,RA):(F.length||SG.length||FC.length?'':split(l,RA))}${sgh}${fh}${fcp}</section></div>`}

// --- Impianti (matrice e scheda)
const lastOf=id=>M.ass.filter(s=>s.imp===id&&s.last).map(s=>s.last).sort().pop()||null;
const nextVis=id=>{const d=[...M.vis.filter(v=>v.imp===id).map(v=>v.data),...M.att.filter(a=>a.imp===id&&!a.vis&&a.due).map(a=>a.due)].sort();return d[0]||null};
function vImpM(){if(MN.impSel&&I(MN.impSel))return impPage(MN.impSel);
 const ds=MN.f.cat?catDesc(MN.f.cat):null;const l=M.imp.filter(i=>(MN.showD||!i.dism)&&(!ds||ds.has(i.cat))&&qm(i.cod,i.nome,i.cli,i.desc,catPath(i.cat),(i.comps||[]).map(c=>c.sigla).join(' ')));const gz=!MN.sortI||MN.sortI==='cod'||MN.sortI==='zona';const l2=gz?l.sort((a,b)=>(catPath(a.cat)||'~').localeCompare(catPath(b.cat)||'~')||a.cod.localeCompare(b.cod,'it',{numeric:true})):sortI(l);
 let lastP=null;
 return fBox((M.cat.length?fTree('cat','Categoria','cat','Tutte'):'')+fSortI()+`<label class="mn-chk" style="font-size:13px"><input type="checkbox" ${MN.showD?'checked':''} onchange="MNX.showD(this.checked)"> Mostra dismessi</label><button class="btn" onclick="MNX.cpEoL()">🦾 Schede EOAT</button>`,null)+`<div class="mn-imps">${l2.map(i=>{const cp=catPath(i.cat)||'Senza categoria';const h=gz&&cp!==lastP&&M.cat.length?`<h3 class="mn-cath">${e_(cp)}</h3>`:'';lastP=cp;return h+(()=>{const st=impStatus(i.id),lt=lastOf(i.id),nx=nextVis(i.id),rc=M.ric.filter(r=>r.imp===i.id&&r.buy&&r.stato!=='ok').length;
  if(i.dism)return `<button class="mn-ib" style="--c:var(--off);opacity:.7" onclick="MNX.apriImp('${i.id}')"><span class="mn-ibh"><b>${e_(i.cod)}</b>${dot('Dismesso il '+fd(i.dism),'var(--off)')}</span><span class="muted">${e_(i.nome)}${i.cli?' · '+e_(i.cli):''}</span><span class="mn-ibr"><span>Ultima</span><b>${lt?fd(lt):'—'}</b></span></button>`;
  return `<button class="mn-ib" style="--c:${st.w[1]}" onclick="MNX.apriImp('${i.id}')"><span class="mn-ibh"><b>${e_(i.cod)}</b>${dot(st.w[0],st.w[1])}</span><span class="muted">${e_(i.nome)}${i.cli?' · '+e_(i.cli):''}</span>
  <span class="mn-ibr"><span>Ultima</span><b>${lt?fd(lt):'—'}</b></span><span class="mn-ibr"><span>Prossima</span><b>${nx?fd(nx):st.toPlan?'<span style="color:var(--accent)">da pianificare</span>':(st.next?'dal '+fd(st.next):'—')}</b></span>${st.inc?`<span class="mn-ibr"><span>Da concludere</span><b style="color:var(--warn)">${st.inc}</b></span>`:''}${rc?`<span class="mn-ibr"><span>Ricambi da acquistare</span><b style="color:var(--warn)">${rc}</b></span>`:''}</button>`})()}).join('')||'<div class="mn-empty muted">Nessun impianto. Si aggiungono da Impostazioni → Impianti.</div>'}</div>`}
const DZ=k=>isR()?` ondragover="event.preventDefault();this.style.outline='2px dashed var(--accent)'" ondragleave="this.style.outline=''" ondrop="this.style.outline='';MNX.dgD(event,'${k}')"`:'';
// scheda impianto: procedure in forma compatta, si aprono con un tocco
const cpI=(c,t,d,full)=>`<details class="mn-cpi" style="--c:${c}"><summary><span style="flex:1;min-width:0"><span class="t"><b>${t}</b></span>${d?`<span class="muted" style="display:block;font-size:12px;margin-top:2px">${d}</span>`:''}</span></summary><div class="mn-cpb">${full}</div></details>`;
const CPCSS='<style>.mn-det .panel,.mn-det .panel *{min-width:0}.mn-det .panel>div,.mn-det .panel>div>div{max-width:100%}.mn-cpi{display:block;box-sizing:border-box;width:100%;max-width:100%;overflow:hidden;border:1px solid var(--line,#ddd);border-left:4px solid var(--c);border-radius:10px;margin:6px 0;background:var(--card,#fff)}.mn-cpi>summary{cursor:pointer;padding:9px 12px;display:flex;gap:10px;align-items:center;list-style:none;font-size:14px}.mn-cpi>summary::-webkit-details-marker{display:none}.mn-cpi>summary .t{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.3;word-break:break-word}.mn-cpi>summary b{font-weight:600}.mn-cpi>summary::after{content:"▸";color:var(--muted,#888);transition:transform .15s}.mn-cpi[open]>summary::after{transform:rotate(90deg)}.mn-cpb{padding:0 6px 6px}</style>';
async function impPage(id){const i=I(id),R=isR();const ys=[...new Set([...(M.anni||[]),tdy().slice(0,4)])];await Promise.all(ys.map(storico));
 const done0=ys.flatMap(y=>(H[y]||[]).filter(a=>a.imp===id).map(a=>({...a,_y:y}))).sort((a,b)=>a.chiusa<b.chiusa?1:-1);
 const ass0=i.dism?[]:M.ass.filter(a=>a.imp===id),st=impStatus(id);
 const note=[...M.att.filter(a=>a.imp===id&&a.note).map(a=>({d:a.due,chi:a.man,t:a.note,p:PA(a)?.cod,c:CMP(a),aperta:1})),...done0.filter(a=>a.note&&!a.xls).map(a=>({d:a.chiusa,chi:a.esec,t:a.note,p:a._pcod,c:a._cmp}))].sort((a,b)=>a.d<b.d?1:-1);
 const ric=M.ric.filter(r=>r.imp===id&&isSeg(r)&&!r.arch).sort((a,b)=>a.data<b.data?1:-1);
 const F=MN.iF||(MN.iF={k:'',t:''}),TI=[...new Set((i.comps||[]).map(c=>c.tipo).filter(t=>T(t)))].map(T).sort((a,b)=>a.nome.localeCompare(b.nome));if(F.t&&!TI.some(t=>t.id===F.t))F.t='';
 const okT=c=>!F.t||((i.comps||[]).find(x=>x.id===c)||{}).tipo===F.t,okK=np=>!F.k||(F.k==='np'?np:!np);
 const fbar=`<div class="mn-fb" style="margin-bottom:14px"><label class="mn-fs">Manutenzioni<select onchange="MNX.iF('k',this.value)"><option value="">Tutte</option><option value="p" ${F.k==='p'?'selected':''}>Programmate</option><option value="np" ${F.k==='np'?'selected':''}>Non programmate</option></select></label>${TI.length?`<label class="mn-fs">Tipo componente<select onchange="MNX.iF('t',this.value)"><option value="">Tutti</option>${TI.map(t=>`<option value="${t.id}" ${F.t===t.id?'selected':''}>${e_(t.nome)}</option>`).join('')}</select></label>`:''}${F.k||F.t?`<button class="btn" onclick="MNX.iF()">Azzera</button>`:''}</div>`;
 const ass=ass0.filter(s=>okK(0)&&okT(s.comp)),done=done0.filter(a=>okK(!!a.np)&&okT(a.comp));
 return CPCSS+`<div class="mn-oh" style="margin-bottom:14px"><div><button class="btn sm" onclick="MNX.impBack()">‹ Tutti gli impianti</button><h2 style="margin-top:8px">${e_(i.cod)} · ${e_(i.nome)}</h2><div class="muted">${i.desc?e_(i.desc)+'<br>':''}${i.cat?e_(catPath(i.cat))+' · ':''}${e_(i.cli||'')} · ${(i.comps||[]).map(c=>e_(c.sigla)+(c.ore!=null?' ('+c.ore+' h)':'')).join(', ')||'nessun componente'}${i.oreImp!=null?' · ore impianto <b>'+i.oreImp+'</b>'+(i.oreImpD?' al '+fd(i.oreImpD):''):''}</div></div>
 <div class="row">${i.dism?(R?`<button class="btn pri" onclick="MNX.ripristina('${id}')">Ripristina impianto</button>`:''):`<button class="btn" onclick="MNX.np('${id}')">+ Intervento non programmato</button>${R?(i.guasto?`<button class="btn pri" style="background:#2e7d32;border-color:#2e7d32" onclick="MNX.gOk('${id}')">✓ Impianto agibile</button>`:`<button class="btn" style="color:#c62828;border-color:#c62828" onclick="MNX.gOn('${id}')">⚠ Guasto / in riparazione</button>`)+`<button class="btn" onclick="MNX.config('${id}')">Configura</button><button class="btn pri" onclick="MNX.plan('${id}')">Pianifica manutenzione</button>`:''}`}</div></div>${i.guasto?`<div class="mn-info" style="margin-bottom:14px;border-left:4px solid #c62828"><b>⚠ Impianto guasto / in riparazione dal ${fd(i.guasto.dal)}</b><div style="font-size:13px">${i.guasto.mot?e_(i.guasto.mot)+' · ':''}Manutenzioni sospese: ripartono quando l'impianto torna agibile.</div></div>`:''}${(i.fermi||[]).length?`<section class="panel" style="margin-bottom:14px"><h3>Fermi per guasto / riparazione</h3>${(i.fermi||[]).slice().sort((a,b)=>a.dal<b.dal?1:-1).map(f=>`<div class="mn-nt"><div class="muted" style="font-size:12px">dal ${fd(f.dal)} al ${fd(f.al)} · ${f.gg} giorni${f.chi?' · '+e_(f.chi):''}</div><div>${e_(f.mot||'—')}</div></div>`).join('')}</section>`:''}${i.dism?`<div class="mn-info" style="margin-bottom:14px"><b>Impianto dismesso il ${fd(i.dism)}</b><div style="font-size:13px">Nessuna manutenzione viene più proposta. Restano visibili le manutenzioni fatte.</div></div>`:''}
 <div class="mn-kpis"><div class="mn-kpi" style="--c:var(--ok)"><b style="font-size:20px">${lastOf(id)?fd(lastOf(id)):'—'}</b><span>Ultima manutenzione</span></div><div class="mn-kpi" style="--c:var(--info)"><b style="font-size:20px">${nextVis(id)?fd(nextVis(id)):'—'}</b><span>Prossima pianificata</span></div><div class="mn-kpi" style="--c:${st.w[1]}"><b style="font-size:20px">${st.toPlan}</b><span>Procedure da pianificare</span></div><div class="mn-kpi" style="--c:var(--warn)"><b style="font-size:20px">${ric.filter(r=>r.buy&&r.stato!=='ok').length}</b><span>Ricambi da acquistare</span></div></div>
 ${fbar}<div class="mn-det">
 ${(()=>{const row=s=>{const p=P(s.proc),x=assStatus(s),a=planned(s);return cpI(x[1],`${e_(p.cod)} · ${e_(p.desc)}`,a?'pianificata '+fd(a.due):s.next?'prossima '+fd(s.next):'',item(x[1],`${e_(p.cod)} · ${e_(p.desc)}${ESTI(p)}`,`${dot(x[0],x[1])}<span>🔁 ${freq(p)}</span><span>${e_(CMP(s))}</span>${s.last?`<span>ultima ${fd(s.last)}</span>`:''}${s.incompleto?`<span style="color:var(--warn)">mancano: ${e_(s.incompleto.passi.join(', '))}</span>`:''}`,a?`<span class="muted" style="font-size:12px">pianificata il ${fd(a.due)}</span>${R?manSel(a):''}<button class="btn" onclick="MNX.esegui('${a.id}')">Apri</button>`:p.tipo!=='evento'&&R?`<label class="muted" style="font-size:11px;display:grid" onclick="event.stopPropagation()">Assegna a<select onchange="MNX.setManS('${s.id}',this.value)"><option value="">— Da assegnare —</option>${[...PERS(),...(s.man&&!PERS().includes(s.man)?[s.man]:[])].map(n=>`<option ${n===s.man?'selected':''}>${e_(n)}</option>`).join('')}</select></label><label class="muted" style="font-size:11px;display:grid" onclick="event.stopPropagation()">Ultima esecuzione<input type="date" value="${s.last||''}" onchange="MNX.setLast('${s.id}',this.value)"></label>${s.next?`<button class="btn pri" onclick="event.stopPropagation();MNX.planNext('${s.id}')">Pianifica ${fd(s.next)}</button>`:''}${PIL(s)}`:p.tipo==='evento'&&R&&!s.evt?`<button class="btn" onclick="MNX.evento('${s.id}')">Registra evento</button>`:''))};const XA=M.att.filter(a=>a.imp===id&&a.due&&a.proc&&okK(0)&&okT(a.comp)&&(()=>{const s0=a.ass&&M.ass.find(q=>q.id===a.ass);return !s0||s0.imp!==id||planned(s0)!==a})()).sort((a,b)=>a.due<b.due?-1:1),DG=R&&!i.dism,dr=s=>DG?`<div draggable="true" style="cursor:grab" ondragstart="MNX.dgS(event,'a:${s.id}')">${row(s)}</div>`:row(s);const pl=ass.filter(s=>planned(s)).sort((a,b)=>planned(a).due<planned(b).due?-1:1),df=ass.filter(s=>!planned(s));return `<section class="panel"${DZ('df')}><h3>Da fare</h3>${list(df.map(dr),ass.length?'Niente da fare.':'Nessuna procedura assegnata.')}</section><section class="panel"${DZ('pl')}><h3>Pianificate</h3>${list([...pl.map(dr),...XA.map(a=>{const p=PA(a)||{};return (DG?`<div draggable="true" style="cursor:grab" ondragstart="MNX.dgS(event,'x:${a.id}')">`:'<div>')+cpI('var(--warn)',`${e_(p.cod||'')} · ${e_(p.desc||'')}`,'pianificata '+fd(a.due),item('var(--warn)',`${e_(p.cod||'')} · ${e_(p.desc||'')}`,`${dot(a.riaperta?'Riaperta il '+fd(a.riaperta):'Pianificata','var(--warn)')}<span>${e_(CMP(a)||'')}</span><span>👤 ${e_(a.man||'senza nome')}</span><span style="color:var(--warn)">altra attività della stessa procedura</span>`,`<span class="muted" style="font-size:12px">pianificata il ${fd(a.due)}</span>${R?manSel(a):''}<button class="btn" onclick="MNX.esegui('${a.id}')">Apri</button>`))+'</div>'})],'Nessuna attività pianificata.')}</section>`})()}
 <section class="panel"${DZ('ft')}><h3>Fatte</h3>${R&&!i.dism?'<div class="muted" style="font-size:12px;margin-bottom:6px">Trascina le procedure tra le colonne per pianificarle, completarle o riaprirle.</div>':''}${list([...done.slice(0,30).map(a=>({d:a.chiusa,h:(R&&!i.dism&&!a.np&&a.ass?`<div draggable="true" style="cursor:grab" ondragstart="MNX.dgS(event,'f:${a._y}:${a.id}')">`:'<div>')+cpI('var(--ok)',`${e_(a._pcod)} · ${e_(a._pdesc)}`,'effettuata il '+fd(a.chiusa),item('var(--ok)',`${e_(a._pcod)} · ${e_(a._pdesc)}`,`<span><b>${fd(a.chiusa)}</b></span><span>${e_(a._cmp)}</span><span>${e_(a.esec)}</span>${a.np?`<span>${hOre(a.ore)}</span>${a.ric&&a.ric.length?`<span>${a.ric.length} ricambi</span>`:''}`:`<span>${a.ok.filter(Boolean).length}/${a.ok.length} passi</span>`}${detH(a)}`,`<button class="btn sm" onclick="MNX.pdf('${a._y}','${a.id}')">PDF</button>${R?`${!a.np?`<button class="btn sm" onclick="MNX.modFatta('${a._y}','${a.id}')">Modifica</button>`:''}<button class="btn sm" onclick="MNX.riapri('${a._y}','${a.id}')">${a.np?'Apri / modifica':'Riapri'}</button><button class="btn sm" onclick="MNX.elFatta('${a._y}','${a.id}')" aria-label="Elimina">✕</button>`:''}`))+'</div>'})),...M.ric.filter(r=>r.imp===id&&isSeg(r)&&r.arch&&!r.chAtt&&okK(1)&&okT(r.comp)).map(r=>({d:r.arch,h:cpI('var(--ok)',`${isNt(r)?'📝':isMag(r)?'📦':'🔧'} ${e_(r.desc)}`,(isMag(r)&&r.stato==='ok'?'ricambio acquistato il ':'effettuata il ')+fd(r.arch),item('var(--ok)',`${isNt(r)?'📝':isMag(r)?'📦':'🔧'} ${isMag(r)&&r.stato==='ok'?'Ricambio acquistato (magazzino)':'Segnalazione'} · ${e_(r.desc)}${r.qta&&!isNt(r)?` <span class="muted">× ${e_(r.qta)}</span>`:''}`,`<span><b>${fd(r.arch)}</b></span>${r.comp?`<span>${e_((i.comps||[]).find(c=>c.id===r.comp)?.sigla||'')}</span>`:''}<span>${e_(r.per||r.archDa||'')}</span><span class="muted">segnalata da ${e_(r.da||'—')} il ${fd(r.data)}</span>`,R?`<button class="btn sm" onclick="MNX.segArch('${r.id}',0)">Ripristina</button>`:''))}))].sort((a,b)=>a.d<b.d?1:-1).map(x=>x.h),'Nessuna manutenzione eseguita.')}</section>
 <section class="panel"><h3>Note delle manutenzioni</h3>${note.length?`<div class="mn-notes">${note.map(n=>`<div class="mn-nt"><div class="muted" style="font-size:12px">${fd(n.d)} · ${e_(n.chi||'')} · ${e_(n.p||'')}${n.c?' · '+e_(n.c):''}${n.aperta?' · in corso':''}</div><div>${e_(n.t)}</div></div>`).join('')}</div>`:'<div class="mn-empty muted">Nessuna nota.</div>'}</section>
 <section class="panel"><div class="mn-oh"><h3>Segnalazioni</h3>${i.dism?'':`<button class="btn sm" onclick="MNX.segNew('${id}')">+ Segnalazione</button>`}</div>${ricList(ric,false)}</section>
 ${(()=>{const E=eoatL().filter(e=>e.i.id===id);return E.length?`<section class="panel"><h3>EOAT</h3>${list(E.map(e=>{const o=eoS(e.i.id+'|'+e.c.id),m=o?MST.find(z=>z[0]===o.st)||[]:[];return item(m[2]||'var(--off)',`🦾 ${e_(e.c.sigla||e.c.cod||'')}`,o?`${eoStL(o)}<span>${fd(o.d)}${o.da?' · '+e_(o.da):''}</span>`:'<span class="muted">nessuno stato registrato</span>',`<button class="btn sm" onclick="MNX.cpEoat('${e.i.id}','${e.c.id}')">Scheda</button>`)}),'')}</section>`:''})()}
 <section class="panel"><div class="mn-oh"><h3>Documenti</h3>${R?`<button class="btn sm" onclick="MNX.idocNew('${id}')">+ Carica documento</button>`:''}</div>${idocList(i,R)}</section>
 </div>${R&&!i.dism?`<div class="row" style="justify-content:flex-end;margin-top:28px;padding-top:14px;border-top:1px solid var(--line)"><button class="btn" style="background:#c62828;border-color:#c62828;color:#fff" onclick="MNX.dismetti('${id}')">Dismetti impianto</button></div>`:''}`}

// --- Pareto interventi non programmati
const pzN=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const PZSW=new Set('il lo la i gli le un uno una di da in con su per tra fra e ed o del dello della dei degli delle al allo alla ai agli alle dal dalla dai nel nella nei sul sulla sui che non si ok fatto fatta eseguito eseguita sostituito sostituita sostituzione controllo verifica intervento lavoro'.split(' '));
const pzX=d=>{const X=MN.pzX||(MN.pzX={});return X[d]||(X[d]=[])};
function pzChart(tit,rows,met,d){(MN._pzK=MN._pzK||{})[d]=rows.map(r=>r.k);const ex=new Set(pzX(d)),on=rows.filter(r=>!ex.has(r.k)),off=rows.filter(r=>ex.has(r.k)),tot=on.reduce((s,r)=>s+r.v,0);
 const ck=(r,c)=>`<input type="checkbox" ${c?'checked':''} onchange="MNX.pzX('${d}',this.dataset.k,this.checked)" data-k="${e_(r.k)}" aria-label="${e_(r.k)}">`;
 const hd=`<div class="mn-oh"><h3>${tit}</h3>${rows.length?`<span style="font-size:12px"><button class="btn sm" onclick="MNX.pzAll('${d}',1)">Tutte</button> <button class="btn sm" onclick="MNX.pzAll('${d}',0)">Nessuna</button></span>`:''}</div>`;
 if(!rows.length)return `<section class="panel">${hd}<div class="mn-empty muted">Nessun dato.</div></section>`;
 const L=on.slice(0,15),mx=L.length?L[0].v:1;let cum=0;const u=met==='ore'?' h':'',g='display:grid;grid-template-columns:auto minmax(120px,32%) 1fr auto auto;gap:5px 10px;align-items:center;font-size:13px';
 return `<section class="panel">${hd}${L.length?`<div style="${g}">${L.map(r=>{cum+=r.v;const pc=Math.round(cum/tot*100);return `${ck(r,1)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${e_(r.k)}">${e_(r.k)}${r.s?`<span class="muted" style="font-size:11px"> · ${e_(r.s)}</span>`:''}</span><span style="background:var(--line,#eee);border-radius:4px;height:16px;position:relative"><span style="position:absolute;inset:0 auto 0 0;width:${r.v/mx*100}%;background:${pc<=80||cum-r.v<tot*.8?'var(--accent)':'var(--off)'};border-radius:4px"></span></span><b style="text-align:right">${String(Math.round(r.v*10)/10).replace('.',',')}${u}</b><span class="muted" style="text-align:right;font-size:12px">${pc}%</span>`}).join('')}</div>`:'<div class="mn-empty muted">Nessuna voce spuntata.</div>'}
 ${on.length>15?`<details style="margin-top:6px;font-size:13px"><summary class="muted">Altre ${on.length-15} voci spuntate</summary>${on.slice(15).map(r=>`<label class="mn-chk">${ck(r,1)} ${e_(r.k)} <span class="muted">${String(Math.round(r.v*10)/10).replace('.',',')}${u}</span></label>`).join('')}</details>`:''}
 ${off.length?`<details style="margin-top:6px;font-size:13px"><summary class="muted">Tolte dal grafico (${off.length})</summary>${off.map(r=>`<label class="mn-chk" style="opacity:.7">${ck(r,0)} ${e_(r.k)} <span class="muted">${String(Math.round(r.v*10)/10).replace('.',',')}${u}</span></label>`).join('')}</details>`:''}
 <div class="muted" style="font-size:11px;margin-top:6px">Totale spuntate ${String(Math.round(tot*10)/10).replace('.',',')}${u} · % cumulata; in evidenza le voci fino all'80%. Togli la spunta per escludere la voce.</div></section>`}
async function vPar(){const ys=[...new Set([...(M.anni||[]),tdy().slice(0,4)])];await Promise.all(ys.map(storico));
 const F=MN.pzS||(MN.pzS={da:'',a:'',met:'n'});const met=F.met==='ore'?'ore':'n';
 const tipoK=a=>{const i=I(a.imp),c=(i.comps||[]).find(x=>x.id===a.comp);return c?((T(c.tipo)||{}).nome||c.sigla||'(senza tipo)'):'(tutto l\'impianto)'};
 const zonaK=a=>catPath(I(a.imp).cat)||'(senza zona)';
 const L0=ys.flatMap(y=>(H[y]||[]).filter(a=>a.np)).filter(a=>{const i=I(a.imp);if(!i)return false;if(F.da&&a.chiusa<F.da)return false;if(F.a&&a.chiusa>F.a)return false;return true});
 const val=a=>met==='ore'?(Number(a.ore)||0):1;
 const grpL=(LL,kf,sf)=>{const m=new Map();LL.forEach(a=>{const ks=[].concat(kf(a)).filter(Boolean);ks.forEach(k=>{const o=m.get(k)||{k,v:0,s:''};o.v+=val(a);if(sf)o.s=sf(a);m.set(k,o)})});return [...m.values()].sort((a,b)=>b.v-a.v)};
 const xT=new Set(pzX('tipo')),xZ=new Set(pzX('zona'));const L=L0.filter(a=>!xT.has(tipoK(a))&&!xZ.has(zonaK(a)));const grp=(kf,sf)=>grpL(L,kf,sf);
 const elK=a=>{const i=I(a.imp);const c=(i.comps||[]).find(x=>x.id===a.comp);return i.cod+(c?' › '+c.sigla:' › (tutto l\'impianto)')};
 const desc=a=>(a.note||(a._free&&a._free.desc)||'').trim();
 const dk=a=>{const d=pzN(desc(a));return d?d.slice(0,60):''};
 const kw=a=>[...new Set(pzN(desc(a)).split(' ').filter(w=>w.length>3&&!PZSW.has(w)&&!/^\d+$/.test(w)))];
 const rk=a=>(a.ric||[]).map(r=>((r.cod?r.cod+' ':'')+r.desc).trim());
 const tip=grpL(L0.filter(a=>!xZ.has(zonaK(a))),tipoK),zon=grpL(L0.filter(a=>!xT.has(tipoK(a))),zonaK);
 const mac=grp(a=>I(a.imp).cod,a=>I(a.imp).nome),el=grp(elK),cau=grp(a=>a.caus||'(senza causale)'),dsc=grp(dk),kwr=grp(kw).filter(r=>met==='ore'||r.v>1),ric=grp(rk);
 const xM=new Set(pzX('mac')),xC=new Set(pzX('cau')),Lk=L.filter(a=>!xM.has(I(a.imp).cod)&&!xC.has(a.caus||'(senza causale)'));
 const tot=Lk.length,ore=Lk.reduce((s,a)=>s+(Number(a.ore)||0),0),nm=new Set(Lk.map(a=>a.imp)).size;
 const so=(k,l,o)=>`<label class="mn-fs">${l}<select onchange="MNX.pzS('${k}',this.value)">${o.map(([v,t])=>`<option value="${e_(v)}" ${(F[k]||'')===v?'selected':''}>${e_(t)}</option>`).join('')}</select></label>`;
 return `<div class="mn-fb"><label class="mn-fs">Dal<input type="date" value="${F.da||''}" onchange="MNX.pzS('da',this.value)"></label><label class="mn-fs">Al<input type="date" value="${F.a||''}" onchange="MNX.pzS('a',this.value)"></label>${so('met','Misura',[['n','Numero interventi'],['ore','Ore impiegate']])}${Object.values(MN.pzX||{}).some(x=>x.length)?`<button class="btn" onclick="MNX.pzReset()">Rimetti tutte le spunte</button>`:''}</div>
 <div class="mn-kpis"><div class="mn-kpi" style="--c:var(--accent)"><b style="font-size:20px">${tot}</b><span>Interventi non programmati</span></div><div class="mn-kpi" style="--c:var(--warn)"><b style="font-size:20px">${String(Math.round(ore*10)/10).replace('.',',')} h</b><span>Ore impiegate</span></div><div class="mn-kpi" style="--c:var(--info)"><b style="font-size:20px">${nm}</b><span>Macchine coinvolte</span></div></div>
 <div class="muted" style="font-size:12px;margin:8px 0">Le spunte su Tipo componente e Zona valgono per tutti i grafici; negli altri grafici togliere una spunta toglie la voce da quel grafico (macchine e causali tolte escono anche dai totali).</div>
 <div class="mn-det">${pzChart('Tipo componente',tip,met,'tipo')}${pzChart('Zona',zon,met,'zona')}${pzChart('Per macchina',mac,met,'mac')}${pzChart('Per elemento',el,met,'el')}${pzChart('Per causale',cau,met,'cau')}${pzChart('Problemi comuni (parole ricorrenti)',kwr,met,'kw')}${pzChart('Per ricambio utilizzato',ric,met,'ric')}</div>`}

// --- Registro
const LCOL={Tolta:'var(--accent)',Ripristinata:'var(--info)',Pianificata:'var(--info)',Ripianificata:'var(--info)',Assegnata:'var(--ink)',Spostata:'var(--hi)',Completata:'var(--ok)','Chiusa in parte':'var(--warn)','Non completata':'var(--accent)',Annullata:'var(--off)',Riaperta:'var(--warn)',Creata:'var(--info)',Eliminata:'#b4235a',Saltata:'var(--off)','Non programmato':'var(--hi)',Modificata:'var(--warn)'};
function logItem(l){return item(LCOL[l.az]||'var(--off)',`${e_(l.az)} · ${e_(l.cod)}`,`<span><b>${e_(l.t.split(' ')[0].split('-').reverse().join('/'))} ${e_(l.t.split(' ')[1]||'')}</b></span>${l.imp&&I(l.imp)?`<span>${e_(I(l.imp).cod)}</span>`:''}<span>${e_(l.txt)}</span><span class="muted">da ${e_(l.chi)}</span>`,M.att.some(a=>a.id===l.att)?`<button class="btn sm" onclick="MNX.esegui('${l.att}')">Apri</button>`:'')}
function vLog(){const f=MN.f,L=(M.log||[]).filter(l=>(!f.man||l.man===f.man||l.txt.includes(f.man))&&(!f.imp||l.imp===f.imp)&&(!f.stato||l.az===f.stato)&&qm(l.cod,l.txt,l.chi,l.man)).slice().reverse();
 return fBox(sel('stato','Evento',Object.keys(LCOL).map(k=>[k,k]))+fMan('Persona',false)+fImp(),L.length+' eventi')+list(L.slice(0,300).map(logItem),'Nessun evento registrato. Il registro parte da questa versione.')}

// --- Categorie
function vCat(){const used=id=>M.imp.filter(i=>i.cat===id).length;
 const node=(c,d)=>{const k=catKids(c.id).sort((a,b)=>a.nome.localeCompare(b.nome));return `<div class="mn-cat" style="--d:${d}"><div class="mn-catr"><input value="${e_(c.nome)}" aria-label="Nome categoria" onchange="MNX.catRen('${c.id}',this.value)"><span class="muted" style="font-size:12px">${used(c.id)} impianti</span><button class="btn sm" onclick="MNX.catAdd('${c.id}')">+ Sotto-livello</button><button class="btn sm" onclick="MNX.catDel('${c.id}')" aria-label="Elimina">✕</button></div>${k.map(x=>node(x,d+1)).join('')}</div>`};
 const roots=catKids(null).sort((a,b)=>a.nome.localeCompare(b.nome));
 return roots.length?`<div class="panel">${roots.map(c=>node(c,0)).join('')}</div>`:'<div class="mn-empty muted">Nessuna categoria. Crea il primo livello (es. il Plant) con «+ Livello principale».</div>'}

// --- Segnalazioni (note e ricambi necessari)
const isSeg=r=>isNt(r)||r.buy;
const URG={alta:[3,'🔴 Alta','#d32f2f'],media:[2,'🟠 Media','#ef6c00'],bassa:[1,'🟢 Bassa','#2e7d32']},urgK=r=>URG[r.urg]?r.urg:'media',urgN=r=>URG[urgK(r)][0];
const urgSort=(a,b)=>urgN(b)-urgN(a)||(a.data<b.data?1:-1);
const urgB=r=>{const u=URG[urgK(r)];return `<span style="color:${u[2]};font-weight:700">${u[1]}</span>`};
const urgF=(L,vis)=>{const k=MN.uF||'';return vis?L.filter(r=>!k||urgK(r)===k):L};
function urgBar(L){const k=MN.uF||'',b=(v,lb)=>`<button aria-pressed="${k===v}" class="btn sm ${k===v?'pri':''}" onclick="MNX.uF('${v}')">${lb} <span class="mn-n">${v?L.filter(r=>urgK(r)===v).length:L.length}</span></button>`;return `<div class="row" role="group" aria-label="Filtro urgenza" style="gap:6px;margin:6px 0 10px;flex-wrap:wrap"><span class="muted" style="font-size:13px">Urgenza:</span>${b('','Tutte')}${b('alta',URG.alta[1])}${b('media',URG.media[1])}${b('bassa',URG.bassa[1])}</div>`}
function segDup(imp,ex){if(!imp)return '';const L=M.ric.filter(r=>r.imp===imp&&!r.arch&&r.id!==ex&&isSeg(r)).sort(urgSort);if(!L.length)return `<div class="muted" style="font-size:12px;margin:-4px 0 8px">Nessuna richiesta o segnalazione aperta su questo impianto.</div>`;
 return `<div style="border:1px solid var(--warn);border-radius:8px;padding:6px 10px;margin:0 0 10px;font-size:13px"><b>⚠ Già aperte su questo impianto (${L.length})</b> <span class="muted">· controlla di non inserire un doppione</span>${L.map(r=>`<div style="margin-top:4px">${isRich(r)?'🙋':isNt(r)?'📝':'🔧'} ${urgB(r)} ${e_(r.desc)} <span class="muted">· ${e_(r.da||'')} ${fd(r.data)}${r.per?' · in carico a '+e_(r.per):''}</span></div>`).join('')}</div>`}
const isMag=r=>!isNt(r)&&r.dest==='mag';
function ricItem(r,showImp){const i=I(r.imp),ok=r.stato==='ok',R=isR(),nota=isNt(r),ar=!!r.arch;
 const col=ar?'var(--off)':nota?'var(--info)':!r.buy?'var(--off)':ok?'var(--ok)':'var(--warn)';
 const stt=ar?(isMag(r)&&ok?'Acquistato per magazzino il '+fd(r.acqData||r.arch)+(r.acqDa?' da '+r.acqDa:''):'Archiviata il '+fd(r.arch)+(r.archDa?' da '+r.archDa:'')):isRich(r)?(r.per?'Richiesta intervento · in carico a '+r.per:'Richiesta intervento'):nota?'Nota':!r.buy?'Utilizzato':ok?'Acquistato'+(r.acqData?' il '+fd(r.acqData):'')+(r.acqDa?' da '+r.acqDa:'')+(isMag(r)?'':' · intervento da completare'):'Da acquistare';
 const src=r.att?(M.att.find(a=>a.id===r.att)?`<button class="btn sm" onclick="MNX.esegui('${r.att}')">Apri attività</button>`:`<span>da attività ${e_(r.pcod||(P(r.proc)||{}).cod||'')}</span>`):'';
 return item(isRich(r)&&!ar?'#7b1fa2':col,`${isRich(r)?'🙋 ':nota?'📝 ':'🔧 '}${e_(r.desc)}${r.qta&&!nota?` <span class="muted">× ${e_(r.qta)}</span>`:''}`,`${ar?'':urgB(r)}${dot(stt,col)}${!nota&&r.buy?`<span>${isMag(r)?'📦 per magazzino':'🛠 per chiudere l\'intervento'}</span>`:''}${showImp&&i?`<span>${e_(i.cod)}${r.comp?' › '+e_((i.comps||[]).find(c=>c.id===r.comp)?.sigla||''):''}</span>`:''}<span>${isRich(r)?'richiesta':nota?'scritta':'chiesto'} da ${e_(r.da||'—')} il ${fd(r.data)}</span>${xaInfo(r)}${r.per&&!(R&&!ar)?`<span>👤 ${e_(r.per)}</span>`:''}`,
 isRO()?(!ar&&r.da===me()&&isRich(r)?`<button class="btn sm" onclick="MNX.segEd('${r.id}')">Modifica</button>`:''):`${src}${!ar&&isSeg(r)&&!r.xa&&!r.xp?`<select class="btn sm" title="Assegna a un altro reparto" aria-label="Reparto" onchange="MNX.segEnte('${r.id}',this.value)"><option value="">🏢 ${r.ente?'Togli reparto':'Reparto…'}</option>${XE(MANE()).map(e=>`<option ${e===r.ente?'selected':''}>${e_(e)}</option>`).join('')}</select>`:''}${R&&!ar?`<select class="btn sm" title="Persona incaricata" aria-label="Persona incaricata" onchange="MNX.segPer('${r.id}',this.value)"><option value="">👤 Nessuno</option>${[...new Set([...PERS(),...(r.per?[r.per]:[])])].map(n=>`<option ${n===r.per?'selected':''}>${e_(n)}</option>`).join('')}</select>`:''}${R&&!ar&&!nota&&r.buy?(ok?`<button class="btn sm" onclick="MNX.ricStato('${r.id}','da')">Riporta da acquistare</button>`:`<button class="btn pri sm" onclick="MNX.ricStato('${r.id}','ok')">Segna acquistato</button>`):''}${R&&isSeg(r)?(ar?`<button class="btn sm" onclick="MNX.segArch('${r.id}',0)">Ripristina</button>`:`<button class="btn sm" onclick="MNX.segArch('${r.id}',1)">Archivia</button>`):''}${!ar&&isSeg(r)&&!isMag(r)&&(R||sameP(r.per,me())||r.da===me())?`<button class="btn pri sm" onclick="MNX.segChiudi('${r.id}')">✓ Chiudi → attività</button>`:''}${!ar&&isSeg(r)&&(R||r.da===me())?`<button class="btn sm" onclick="MNX.segEd('${r.id}')">Modifica</button>`:''}${!ar&&(R||r.da===me())?`<button class="btn sm" onclick="MNX.ricDel('${r.id}')" aria-label="Elimina">✕</button>`:''}`)}
function ricList(l,showImp){return list(l.map(r=>ricItem(r,showImp)),'Nessuna segnalazione.')}
// fornitore esterno: procedure con intervento esterno obbligatorio (finché non hanno un'ultima esecuzione non vengono pianificate)
function estL(f,ds){return M.ass.filter(a=>{const p=P(a.proc),i=I(a.imp);return p&&p.est&&!p._miss&&i&&!i.dism&&(!ds||ds.has(i.cat))&&(!f.imp||a.imp===f.imp)&&qm(p.cod,p.desc,i.cod,i.nome,CMP(a))})}
function vEst(f,ds,head){const mai=f.per!=='tutte',all=estL(f,ds),l=all.filter(a=>!mai||!a.last).sort((a,b)=>(a.last?1:0)-(b.last?1:0)||(a.next||'').localeCompare(b.next||'')||(I(a.imp).cod||'').localeCompare(I(b.imp).cod||''));
 return head+fBox((M.cat.length?fTree('cat','Zona','cat','Tutte'):'')+fImp()+`<label class="mn-fs">Mostra<select onchange="MNX.f('per',this.value)"><option value="">Mai eseguite (da richiedere)</option><option value="tutte" ${f.per==='tutte'?'selected':''}>Tutte</option></select></label>`,`${l.length} procedure con fornitore esterno${mai?' mai eseguite: finché non inserisci la prima esecuzione non vengono pianificate':''}`)+
 list(l.map(a=>{const p=P(a.proc),i=I(a.imp),pa=planned(a),[st,col]=a.last?assStatus(a):['Mai eseguita · da richiedere','var(--accent)'];
  return item(a.last?col:'var(--accent)',`${e_(p.cod)} · ${e_(p.desc)}`,`${dot(st,col)}<span>${e_(i.cod)} ${e_(i.nome)}${CMP(a)?' › '+e_(CMP(a)):''}</span><span>${freq(p)}</span>${a.last?`<span>ultima ${fd(a.last)}</span>`:''}${pa?`<span>pianificata il ${fd(pa.due)}</span>`:a.next?`<span>prossima ${fd(a.next)}</span>`:''}`,
  `${isR()?`<label class="btn sm" style="display:inline-flex;gap:6px;align-items:center">Eseguita il<input type="date" value="${a.last||''}" style="padding:2px 4px" onchange="MNX.setLast('${a.id}',this.value)"></label>${!pa?`${a.next?`<button class="btn sm" onclick="MNX.planNext('${a.id}')">Pianifica ${fd(a.next)}</button>`:''}<label class="btn sm" style="display:inline-flex;gap:6px;align-items:center">Pianifica il<input type="date" min="${tdy()}" style="padding:2px 4px" onchange="if(this.value)MNX.planOn('${a.id}',this.value)"></label>`:''}<button class="btn sm" onclick="MNX.config('${a.imp}')">Configura</button>`:''}`)}),'Nessuna procedura con fornitore esterno da richiedere.')}
// statistica ricambi (utilizzati e da acquistare), raggruppati per descrizione
function vRicStat(f,ds,head){const per=f.per||'12',from=per==='tutto'?'':per==='12'?addM(tdy(),-12):per+'-01-01',to=per==='tutto'||per==='12'?'9999':per+'-12-31';
 const R_=M.ric.filter(r=>!isNt(r)&&(r.data||'')>=from&&(r.data||'')<=to&&(!ds||ds.has(I(r.imp)?.cat))&&(!f.imp||r.imp===f.imp)&&qm(r.desc,I(r.imp)?.cod,I(r.imp)?.nome));
 const g={};R_.forEach(r=>{const k=(r.desc||'').trim().toLowerCase();const x=g[k]=g[k]||{desc:(r.desc||'').trim(),n:0,q:0,da:0,ok:0,imp:new Set(),last:''};const q=Number(String(r.qta||'1').replace(',','.'));x.n++;x.q+=isNaN(q)?1:q;if(r.buy&&r.stato!=='ok'&&!r.arch)x.da++;if(r.buy&&r.stato==='ok')x.ok++;if(r.imp)x.imp.add(r.imp);if((r.data||'')>x.last)x.last=r.data});
 const L=Object.values(g).sort((a,b)=>b.q-a.q||b.n-a.n),yrs=[...new Set(M.ric.map(r=>(r.data||'').slice(0,4)).filter(Boolean))].sort().reverse(),nf=x=>String(Math.round(x*100)/100).replace('.',',');
 const th='style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);font-size:12px;color:var(--muted)"',td='style="padding:6px 8px;border-bottom:1px solid var(--line)"';
 return head+fBox((M.cat.length?fTree('cat','Zona','cat','Tutte'):'')+fImp()+`<label class="mn-fs">Periodo<select onchange="MNX.f('per',this.value)"><option value="12">Ultimi 12 mesi</option>${yrs.map(y=>`<option ${per===y?'selected':''}>${y}</option>`).join('')}<option value="tutto" ${per==='tutto'?'selected':''}>Tutto</option></select></label>`,`${L.length} ricambi diversi · ${R_.length} registrazioni · quantità totale ${nf(L.reduce((t,x)=>t+x.q,0))}`)+
 (L.length?`<div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:14px"><thead><tr><th ${th}>Ricambio</th><th ${th}>Volte</th><th ${th}>Quantità</th><th ${th}>Da acquistare</th><th ${th}>Acquistati</th><th ${th}>Impianti</th><th ${th}>Ultimo</th></tr></thead><tbody>${L.map(x=>`<tr><td ${td}><b>${e_(x.desc)}</b></td><td ${td}>${x.n}</td><td ${td}>${nf(x.q)}</td><td ${td}>${x.da?`<span style="color:var(--warn);font-weight:600">${x.da}</span>`:'—'}</td><td ${td}>${x.ok||'—'}</td><td ${td} title="${e_([...x.imp].map(id=>I(id)?.cod||'').join(', '))}">${x.imp.size}</td><td ${td}>${fd(x.last)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="mn-empty muted">Nessun ricambio nel periodo.</div>')}
function vRic(){const f=MN.f,st=f.stato||'aperte',ds=f.cat?catDesc(f.cat):null;
 const base=M.ric.filter(r=>isSeg(r)&&(!ds||ds.has(I(r.imp)?.cat))&&(!f.imp||r.imp===f.imp)&&qm(r.desc,I(r.imp)?.cod,I(r.imp)?.nome,r.da));
 const flt={aperte:r=>!r.arch,rich:r=>!r.arch&&isRich(r),note:r=>!r.arch&&r.tipo==='nota',da:r=>!r.arch&&!isNt(r)&&r.stato!=='ok',ok:r=>!r.arch&&!isNt(r)&&r.stato==='ok',arch:r=>!!r.arch};
 const l0=base.filter(flt[st]||flt.aperte).sort(st==='arch'?(a,b)=>a.data<b.data?1:-1:urgSort),l=urgF(l0,1);
 const tab=(k,lb)=>`<button aria-current="${st===k?'page':'false'}" onclick="MNX.f('stato','${k}')">${lb} <span class="mn-n">${base.filter(flt[k]).length}</span></button>`;
 const xtab=(k,lb,n)=>`<button aria-current="${st===k?'page':'false'}" onclick="MNX.tabS('${k}')">${lb}${n!==''?` <span class="mn-n">${n}</span>`:''}</button>`;
 const head=`<div class="mn-oh" style="margin-bottom:10px"><div class="mn-seg">${tab('aperte','Aperte')}${tab('rich','🙋 Richieste intervento')}${tab('note','Note')}${tab('da','Ricambi da acquistare')}${tab('ok','Ricambi acquistati')}${tab('arch','Archiviate')}${xtab('est','🏢 Fornitore esterno',estL(f,ds).filter(a=>!a.last).length)}${isRO()?'':xtab('stat','Statistica ricambi','')}</div><button class="btn pri" onclick="MNX.segNew()">${isRO()?'+ Richiesta intervento':'+ Nuova segnalazione'}</button></div>`;if(st==='est')return vEst(f,ds,head);if(st==='stat')return vRicStat(f,ds,head);return head+fBox((M.cat.length?fTree('cat','Zona','cat','Tutte'):'')+fImp(),`${l.length} voci`)+urgBar(l0)+ricList(l,true)}

// ---------- finestre ----------
function ovl(h){let o=document.getElementById('mnOvl');if(!o){o=document.createElement('div');o.id='mnOvl';o.className='mn-ovl';o.onpointerdown=e=>{o._d=e.target===o};o.onclick=e=>{const d=o._d;o._d=false;if(e.target===o&&d&&!o.querySelector('.mn-qi'))closeO()};document.body.appendChild(o)}
 const fu=h.includes('<h2>Pianificazione automatica</h2>');o.style.padding=fu?'0':'';const h2=(h.match(/<h2>([\s\S]*?)<\/h2>/)||[])[1]||'',keep=!o.hidden&&o._h2===h2,st=o.scrollTop;o._h2=h2;o.innerHTML=`<div class="mn-box${fu?' mn-full':''}" role="dialog" aria-modal="true">${h}</div>`;o.hidden=false;o.scrollTop=keep?st:0}
function closeO(){const o=document.getElementById('mnOvl');if(o)o.hidden=true;refresh()}
function refresh(){if(LEAF.includes(S.tab))draw();else if(typeof render==='function'&&S.user&&(S.tab==='persone'||MN._myN!==myCount())){MN._myN=myCount();render()}}
const myCount=()=>M.att.filter(a=>a.due&&mine(a)).length;
window.MNP_mine=()=>{start();return MN.ready?myCount():0};

function impDett(id){const i=I(id),ass=M.ass.filter(a=>a.imp===id);
 ovl(`<div class="mn-oh"><h2>${e_(i.cod)} · ${e_(i.nome)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="muted">${e_(i.cli||'')}</div>
 ${list(ass.map(s=>{const p=P(s.proc),st=assStatus(s),a=planned(s);
  return item(st[1],`${e_(p.cod)} · ${e_(p.desc)}`,`${dot(st[0],st[1])}${CMP(s)?`<span>${e_(CMP(s))}</span>`:''}<span>${freq(p)}</span>${s.last?`<span>ultima ${fd(s.last)}</span>`:''}`,a?`<button class="btn" onclick="MNX.esegui('${a.id}')">Apri</button>`:p.tipo==='evento'&&isR()&&!s.evt?`<button class="btn" onclick="MNX.evento('${s.id}')">Registra evento</button>`:'')}),'Nessuna procedura assegnata.')}
 <div class="row" style="justify-content:space-between">${isR()?`<button class="btn" onclick="MNX.config('${id}')">Configura impianto</button><button class="btn pri" onclick="MNX.plan('${id}')">Pianifica manutenzione</button>`:''}</div>`)}

function drawCfg(){const i=I(MN.cfgImp);if(!MN.cfgTipo&&M.tipi[0])MN.cfgTipo=M.tipi[0].id;const t=T(MN.cfgTipo);
 const pl=p=>`${e_(p.cod)} – ${e_(p.desc)}${ESTI(p)} <span class="muted">(${freq(p)})</span>`;
 ovl(`<div class="mn-oh"><h2>Configura ${e_(i.cod)} · ${e_(i.nome)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="evf"><label>Categoria<select onchange="MNX.impSet('cat',this.value)">${catOpts(i.cat)}</select></label><label>Nome<input value="${e_(i.cod)}" onchange="MNX.impSet('cod',this.value)"></label><label>Commessa<input value="${e_(i.nome)}" onchange="MNX.impSet('nome',this.value)"></label><label>Cliente<input value="${e_(i.cli)}" onchange="MNX.impSet('cli',this.value)"></label><label style="grid-column:1/-1">Descrizione<input value="${e_(i.desc||'')}" onchange="MNX.impSet('desc',this.value)"></label></div>
 <h3>Elementi presenti</h3><div class="muted" style="font-size:13px">Per ogni tipo scrivi la quantità e i nomi: ogni elemento riceve le procedure del tipo.</div>
 <div class="mn-ell">${M.tipi.map(t=>{const cs=(i.comps||[]).filter(c=>c.tipo===t.id);return `<div class="mn-elr${cs.length?'':' mn-el0'}"><b>${e_(t.nome)}</b><input type="number" min="0" max="50" step="1" inputmode="numeric" aria-label="Quantità ${e_(t.nome)}" value="${cs.length}" onchange="MNX.elQty('${t.id}',this.value)"><div class="mn-eln">${cs.map(c=>`<input value="${e_(c.sigla)}" aria-label="Nome elemento" onchange="MNX.compRen('${c.id}',this.value)">`).join('')}</div></div>`}).join('')||'<span class="muted">Crea prima i tipi in «Tipi componente»</span>'}</div>
 <h3>Componenti dell'impianto</h3>
 ${(i.comps||[]).map(c=>{const ass=M.ass.filter(a=>a.comp===c.id),op=(MN.cfgOpen||{})[c.id];return `<div class="mn-step" style="padding:0"><button class="mn-cfgc" aria-expanded="${!!op}" onclick="MNX.cfgOpen('${c.id}')"><span>${op?'▾':'▸'}</span><b style="flex:1;text-align:left">${e_(c.sigla)}</b><span class="muted" style="font-size:12px">${ass.length} procedure</span></button>
 ${op?`<div style="padding:0 12px 12px;display:grid;gap:8px"><div class="row"><label style="flex:1;display:grid;gap:4px;font-size:12px;color:var(--muted)">Descrizione<input value="${e_(c.sigla)}" onchange="MNX.compRen('${c.id}',this.value)"></label><span class="pill" style="color:var(--info)">${e_(T(c.tipo)?.nome||'')}</span><button class="btn sm" onclick="MNX.delComp('${c.id}')">Rimuovi</button></div>
 ${ass.map(a=>`<div class="row" style="font-size:13px"><span style="flex:1">${pl(P(a.proc))}<br>${dot(assStatus(a)[0],assStatus(a)[1])}</span>${P(a.proc).tipo!=='evento'?`<label class="muted" style="font-size:11px;display:grid">Ultima esecuzione<input type="date" value="${a.last||''}" onchange="MNX.setLast('${a.id}',this.value)"></label>${(()=>{const pa=planned(a);return pa?`<span class="muted" style="font-size:11px;align-self:end">pianificata il ${fd(pa.due)}</span>`:(a.next?`<button class="btn sm" style="align-self:end" title="Pianifica il prossimo intervento in base alla cadenza" onclick="MNX.planNext('${a.id}')">Pianifica ${fd(a.next)}</button>`:'')+PIL(a)})()}`:''}${isStd(a)?'<span class="pill" style="color:var(--off)">dal tipo</span>':''}<button class="btn sm" onclick="if(confirm('Togliere questa procedura da questo componente? Lo storico resta.'))MNX.delAss('${a.id}')">Togli</button></div>`).join('')||'<span class="muted">Nessuna procedura</span>'}
 <div class="row"><select id="mnXp_${c.id}" aria-label="Procedura aggiuntiva" style="flex:1">${M.proc.filter(p=>!ass.some(a=>a.proc===p.id)).map(p=>`<option value="${p.id}">${e_(p.cod)} – ${e_(p.desc)}</option>`).join('')}</select><button class="btn sm" onclick="MNX.addExtra('${c.id}')">+ Procedura</button></div></div>`:''}</div>`}).join('')||'<p class="muted">Nessun componente: spuntali sopra.</p>'}
 <details><summary class="muted" style="cursor:pointer">Aggiungi un altro componente (es. un secondo robot)</summary>
 <div class="evf"><label>Tipo<select onchange="MN_setTipo(this.value)">${M.tipi.map(x=>`<option value="${x.id}" ${x.id===MN.cfgTipo?'selected':''}>${e_(x.nome)}</option>`).join('')}</select></label><label>Sigla / descrizione<input id="mnCSigla" placeholder="es. R3 Robot pallettizzatore"></label></div>
 <div class="muted">Il componente riceve tutte le procedure del tipo; se le modifichi nel tipo, cambiano su tutti gli impianti:</div><div class="mn-checks">
 ${t?t.procs.map(pid=>{const p=P(pid);return p?`<div class="mn-chk">✓ <span>${pl(p)}</span></div>`:''}).join('')||'<span class="muted">Nessuna procedura standard</span>':'<span class="muted">Crea prima un tipo in «Componenti»</span>'}</div>
 <div class="row"><button class="btn pri" onclick="MNX.addComp()" ${t?'':'disabled'}>Aggiungi componente</button><span class="muted" style="font-size:12px">Le procedure entrano nella prima manutenzione che pianifichi.</span></div></details>
 <div class="row" style="justify-content:space-between"><button class="btn" onclick="MNX.delImp()">Elimina impianto</button><button class="btn pri" onclick="MNX.close()">Fine</button></div>`)}
const DTIP={vpv:'Verbale di prima verifica',ce:'Dichiarazione CE / libretto',tar:'Certificato di taratura',vper:'Verbale di verifica periodica',alt:'Altro'};
const scadCol=d=>{if(!d)return '';const t=tdy();return d<t?'var(--accent)':d<=addD(t,60)?'var(--warn)':''};
function idocList(i,R){const l=(i.docs||[]).slice().sort((a,b)=>(a.data||'')<(b.data||'')?1:-1);return list(l.map(d=>{const c=(i.comps||[]).find(x=>x.id===d.comp),sc=scadCol(d.scad);
 return item(sc||'var(--info)',`${e_(DTIP[d.tipo]||'Documento')}${c?' · '+e_(c.sigla):''}`,`<span>📄 ${e_(d.name)}</span>${d.data?`<span>del ${fd(d.data)}</span>`:''}${d.scad?`<span style="${sc?'color:'+sc+';font-weight:600':''}">scade il ${fd(d.scad)}</span>`:''}${d.size?`<span>${Math.round(d.size/1024)} KB</span>`:''}${d.note?`<span style="flex-basis:100%">📝 ${e_(d.note)}</span>`:''}`,`<button class="btn sm" onclick="MNX.viewBlob('${d.id}')">Apri</button>${R?`<label class="btn sm" style="cursor:pointer">Nuova versione<input type="file" accept="application/pdf,image/*" hidden onchange="MNX.idocRepl('${i.id}','${d.id}',this)"></label><button class="btn sm" onclick="MNX.idocEd('${i.id}','${d.id}')">Modifica</button><button class="btn sm" onclick="MNX.idocDel('${i.id}','${d.id}')">Elimina</button>`:''}`)}),'Nessun documento (verbali, dichiarazioni CE, tarature…).')}
function idocForm(imp,d){const i=I(imp);ovl(`<div class="mn-oh"><h2>${d?'Modifica documento':'Carica documento'} · ${e_(i.cod)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="evf"><label>Tipo<select id="mnDT">${Object.entries(DTIP).map(([k,v])=>`<option value="${k}" ${(d?d.tipo:'vpv')===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Componente (facoltativo)<select id="mnDC"><option value="">— tutto l'impianto —</option>${(i.comps||[]).map(c=>`<option value="${c.id}" ${d&&d.comp===c.id?'selected':''}>${e_(c.sigla)}</option>`).join('')}</select></label></div>
 <div class="evf"><label>Data documento<input type="date" id="mnDD" value="${d?d.data||'':''}"></label><label>Scadenza (facoltativa)<input type="date" id="mnDS" value="${d?d.scad||'':''}"></label></div>
 <div class="evf"><label>Note (di che allegato si tratta)<textarea id="mnDN" rows="2" placeholder="es. verbale verifica periodica ascensore, schema elettrico quadro Q1…">${d?e_(d.note||''):''}</textarea></label></div>
 ${d?'':`<div class="evf"><label>File (PDF o immagine, max 700 KB)<input type="file" id="mnDF" accept="application/pdf,image/*"></label></div>`}
 <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" id="mnDOk" onclick="MNX.idocOk('${imp}',${d?`'${d.id}'`:'null'})">Salva</button></div>`)}
const cfgOrRef=()=>{const o=document.getElementById('mnOvl');if(o&&!o.hidden&&MN.cfgImp&&o.querySelector('.mn-cfgc'))drawCfg();else refresh()};
window.MN_setTipo=v=>{MN.cfgTipo=v;drawCfg()};

const nextCod=()=>{const n=M.proc.map(p=>/^PM0*(\d+)$/i.exec(String(p.cod||'').trim())).filter(Boolean).map(m=>+m[1]);return 'PM'+String((n.length?Math.max(...n):0)+1).padStart(3,'0')};
function editProc(id,forTipo){const t0=forTipo&&T(forTipo);const p=id?P(id):{cod:nextCod(),desc:t0?t0.nome+' – ':'',norma:'',tipo:'cal',int:6,min:'',mat:'',steps:[],doc:null};MN.newTipo=id?null:(t0?t0.id:null);
 MN.tmpSteps=p.steps.map(s=>({...s}));MN.tmpDoc=p.doc;MN.editId=id||null;
 ovl(`<div class="mn-oh"><h2>${id?'Modifica':'Nuova'} procedura</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="evf"><label>Codice${id?'':' <span class="muted" style="font-weight:400">(proposto, modificabile)</span>'}<input id="mnPCod" value="${e_(p.cod)}" placeholder="PM001"></label><label>Riferimento normativo<input id="mnPNorma" value="${e_(p.norma)}"></label></div>
 <div class="evf"><label>Descrizione<input id="mnPDesc" value="${e_(p.desc)}"></label></div>
 <div class="evf"><label>Frequenza<select id="mnPTipo">${Object.entries(TIPI).map(([k,v])=>`<option value="${k}" ${p.tipo===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Ogni (mesi)<input id="mnPInt" type="number" min="1" value="${p.int||6}"></label><label>Tempo stimato (minuti)<input id="mnPMin" type="number" min="0" value="${p.min||''}"></label><label>Avviso (giorni prima della scadenza)<input id="mnPAvv" type="number" min="0" value="${id?avvOf(p):15}"></label></div>
 <div class="evf"><label>Materiali, attrezzature e DPI<textarea id="mnPMat" rows="4">${e_(p.mat||'')}</textarea></label></div>
 <label class="mn-chk" style="margin:4px 0 10px"><input type="checkbox" id="mnPEst" ${p.est?'checked':''}> 🏢 Intervento fornitore esterno obbligatorio</label>
 <h3>Passi da confermare</h3><div id="mnSteps"></div>
 <div class="mn-step"><label>Nuovo passo<input id="mnNS" placeholder="Descrizione del passo"></label><label>Istruzioni del passo<textarea id="mnNI" rows="3" placeholder="Come eseguire il passo (una riga per istruzione)"></textarea></label><div class="row"><label class="mn-chk"><input type="checkbox" id="mnNF"> Foto obbligatoria</label><button class="btn" onclick="MNX.addStep()">Aggiungi passo</button></div></div>
 <h3>Documento (PDF o immagine, max 700 KB)</h3>${docOpts()}<input type="file" accept="application/pdf,image/*" onchange="MNX.loadDoc(this)"><div id="mnDocI" class="muted">${MN.tmpDoc?'Allegato: '+e_(MN.tmpDoc.name):'Nessun documento'}</div>
 ${p.doc&&p.doc.id?(()=>{const n=M.proc.filter(x=>x.doc&&x.doc.id===p.doc.id).length;return `<div class="mn-info"><b>Modificare il documento per tutte le procedure?</b><div style="font-size:13px">Carica la nuova versione di «${e_(p.doc.name)}»: sostituisce il file in tutte le ${n} procedure che lo usano (resta un solo file).</div><label class="btn sm" style="width:fit-content;cursor:pointer;margin-top:6px">Carica nuova versione<input type="file" accept="application/pdf,image/*" hidden onchange="MNX.docRepl('${p.doc.id}',this)"></label></div>`})():''}
 <div class="row" style="justify-content:space-between">${id?`<button class="btn" onclick="MNX.delProc()">Elimina</button>`:'<span></span>'}<div class="row"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.saveProc()">Salva</button></div></div>`);drawSteps()}
function drawSteps(){const b=document.getElementById('mnSteps');if(b)b.innerHTML=MN.tmpSteps.map((s,k)=>`<div class="mn-srow" style="display:grid;gap:4px;padding:6px 0"><div class="row"><span class="mono">${k+1}.</span><input style="flex:1" value="${e_(s.t)}" aria-label="Passo ${k+1}" onchange="MNX.stSet(${k},'t',this.value)"><label class="mn-chk" style="font-size:12px!important"><input type="checkbox" ${s.foto?'checked':''} onchange="MNX.stSet(${k},'foto',this.checked)"> Foto</label><button class="btn sm" onclick="MNX.mvStep(${k},-1)" aria-label="Su">↑</button><button class="btn sm" onclick="MNX.rmStep(${k})">Rimuovi</button></div><textarea rows="${Math.min(8,Math.max(2,(s.i||'').split('\n').length))}" aria-label="Istruzioni passo ${k+1}" placeholder="Istruzioni del passo" onchange="MNX.stSet(${k},'i',this.value)">${e_(s.i||'')}</textarea></div>`).join('')||'<p class="muted">Nessun passo</p>'}
// documenti già caricati: si collegano senza ricaricarli
const docList=()=>{const m={};M.proc.forEach(p=>{if(p.doc&&p.doc.id)m[p.doc.id]=p.doc});return Object.values(m)};
const docUsed=(id,except)=>M.proc.some(p=>p!==except&&p.doc&&p.doc.id===id);
function docOpts(){const l=docList();return l.length?`<label class="muted" style="display:grid;gap:4px;font-size:12px">Usa un documento già caricato<select onchange="MNX.pickDoc(this.value)"><option value="">—</option>${l.map(d=>`<option value="${d.id}" ${MN.tmpDoc&&MN.tmpDoc.id===d.id?'selected':''}>${e_(d.name)}</option>`).join('')}</select></label><div class="muted" style="font-size:12px">oppure carica un nuovo file:</div>`:''}

async function drawEx(){const a=M.att.find(x=>x.id===MN.ex);if(!a)return closeO();const p=PA(a),i=IA(a),st=status(a);
 const done=p.steps.filter((s,k)=>a.ok[k]&&(!s.foto||(a.foto[k]||[]).length)).length;
 const thumbs=await Promise.all(p.steps.map((s,k)=>Promise.all((a.foto[k]||[]).map(id=>blob('manutFoto',id)))));
 const canDo=isR()||mine(a);
 ovl(`<div class="mn-oh"><h2>${e_(p.cod)} · ${e_(p.desc)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="muted">👤 ${e_(a.man||'senza nome')} · ${a.free?'Altra attività':'Attività preventiva'}${a.sub?' (solo passi mancanti)':''}${INOME(a)?' · '+e_(INOME(a)):''}${CMP(a)?' › '+e_(CMP(a)):''} · ${fd(a.due)} ${pill(st)}</div>${p._d?`<div class="mn-info" style="white-space:pre-line">${e_(p._d)}</div>`:''}${(()=>{const s0=M.ass.find(x=>x.id===a.ass);return s0&&s0.incompleto?`<div class="mn-info" style="border-left-color:var(--warn)">Da concludere: la volta precedente (${fd(s0.incompleto.data)}) mancavano ${e_(s0.incompleto.passi.join(', '))}.</div>`:''})()}
 ${p.min||p.mat?`<div class="mn-info" style="white-space:pre-line">${p.min?`<b>Tempo stimato:</b> ${p.min} minuti\n`:''}${e_(p.mat||'')}</div>`:''}
 ${p.doc?`<div><button class="btn" onclick="MNX.viewDoc('${p.id}')">📄 Apri ${e_(p.doc.name||'documento procedura')}</button></div>`:''}
 ${!canDo?'<div class="muted">Attività assegnata a '+e_(a.man||'nessuno')+': puoi solo consultarla.</div>':''}
 ${p.steps.map((s,k)=>`<div class="mn-step"><label class="mn-chk"><input type="checkbox" ${a.ok[k]?'checked':''} ${canDo?'':'disabled'} onchange="MNX.tick(${k},this.checked)"> <span>${e_(s.t)}</span></label>${s.i?`<details class="mn-ist"><summary>Istruzioni</summary><div style="white-space:pre-line">${e_(s.i)}</div></details>`:''}
 ${s.foto||(a.foto[k]||[]).length?`<div class="row mn-ph">${canDo?`<label class="btn sm">📷 Aggiungi foto<input type="file" accept="image/*" capture="environment" hidden onchange="MNX.foto(${k},this)"></label>`:''}${thumbs[k].map((d,j)=>d?`<span class="mn-th"><img src="${d.data}" alt="Foto passo ${k+1}">${canDo?`<button class="btn sm" aria-label="Elimina foto" onclick="MNX.delFoto(${k},${j})">✕</button>`:''}</span>`:'').join('')}${s.foto&&!(a.foto[k]||[]).length?'<span class="muted">Foto obbligatoria</span>':''}</div>`:''}</div>`).join('')}
 <div class="mn-step"><b>Ricambi utilizzati</b>${M.ric.filter(r=>r.att===a.id&&!isNt(r)).map(r=>`<div class="row" style="font-size:13px"><span style="flex:1">${e_(r.desc)}${r.qta?' × '+e_(r.qta):''}</span>${canDo?`<label class="mn-chk" style="font-size:12px!important"><input type="checkbox" ${r.buy?'checked':''} onchange="MNX.ricBuy('${r.id}',this.checked)"> Da riacquistare</label>`:`<span class="muted">${r.buy?'da riacquistare':''}</span>`}${r.buy&&r.stato==='ok'?`<span style="color:var(--ok);font-weight:600;font-size:12px">acquistato${r.acqData?' il '+fd(r.acqData):''}${r.acqDa?' da '+e_(r.acqDa):''}</span>`:''}${canDo?`<button class="btn sm" onclick="MNX.ricDel('${r.id}',1)" aria-label="Elimina">✕</button>`:''}</div>`).join('')||'<span class="muted" style="font-size:13px">Nessun ricambio utilizzato.</span>'}
 ${canDo?`<div class="evf"><label>Ricambio utilizzato<input id="mnRD" placeholder="es. Cartuccia grasso, guarnizione…"></label><label>Quantità<input id="mnRQ" placeholder="1"></label><label class="mn-chk" title="Spunta se il ricambio va riacquistato"><input type="checkbox" id="mnRB"> Da riacquistare</label><button class="btn" onclick="MNX.ricAdd()">+ Aggiungi ricambio</button></div>`:''}</div>
 <div class="mn-step"><div class="mn-oh"><b>Segnalazioni per l'impianto</b>${canDo?`<button class="btn sm" onclick="MNX.segNew(null,'${a.id}')">+ Segnala nota</button>`:''}</div>${(()=>{const L=M.ric.filter(r=>r.att===a.id&&isNt(r));return L.length?L.map(r=>`<div style="font-size:13px;margin-top:4px">📝 ${e_(r.desc)} <span class="muted">· ${e_(r.da||'')} ${fd(r.data)}${r.arch?' · archiviata':''}</span>${!r.arch&&(isR()||r.da===me())?` <button class="btn sm" onclick="MNX.segEd('${r.id}',1)">Modifica</button>`:''}</div>`).join(''):'<div class="muted" style="font-size:13px">Usa «Segnala nota» per un problema da far vedere a tutti (resta nelle Segnalazioni). Le note sotto restano solo in questa attività.</div>'})()}</div>
 ${(()=>{const L=(M.log||[]).filter(l=>l.att===a.id||l.att===a.orig).slice().reverse();return L.length?`<details class="mn-step"><summary><b>Cronologia</b> <span class="muted">${L.length} eventi</span></summary><div class="mn-checks" style="margin-top:6px">${L.map(l=>`<div style="font-size:13px"><b>${e_(l.t.split(' ')[0].split('-').reverse().join('/'))}</b> · ${e_(l.az)} · ${e_(l.txt)} <span class="muted">(${e_(l.chi)})</span></div>`).join('')}</div></details>`:''})()}
 <div class="evf"><label>Note<textarea id="mnNote" rows="3" ${canDo?'':'disabled'} oninput="MNX.noteT(this.value)" onchange="MNX.note(this.value)">${e_(a.note)}</textarea></label></div>
 <div class="row" style="justify-content:space-between"><span class="muted">${done}/${p.steps.length} passi completati${isR()&&canDo?` · <label>eseguita il <input type="date" id="mnExD" value="${tdy()}" max="${tdy()}" style="padding:2px 4px"></label> · <label>da <select id="mnExE" style="padding:2px 4px"><option value="">${e_(me())}</option>${PERS().filter(n=>n!==me()).map(n=>`<option ${n===a.man?'selected':''}>${e_(n)}</option>`).join('')}<option>Fornitore esterno</option></select></label>`:''}</span><div class="row"><button class="btn" onclick="MNX.pdfOpen()">PDF</button>${isR()&&a.due?`<button class="btn" onclick="MNX.togli('${a.id}')" title="Toglie l'attività dal calendario e dalla persona: va in Da ripianificare">Togli e ripianifica</button>`:''}<button class="btn" onclick="MNX.close()">Esci</button>${canDo&&done>0&&done<p.steps.length?`<button class="btn" onclick="MNX.chiudi(1)" title="I passi non fatti restano da ripianificare">Chiudi con passi mancanti</button>`:''}${canDo?`<button class="btn pri mn-done" ${done<p.steps.length?'disabled title="Conferma prima tutti i passi"':''} onclick="MNX.chiudi()">✓ Attività completata</button>`:''}</div></div>`)}

// ---------- foto ----------
function compress(file){return new Promise((res,rej)=>{const r=new FileReader();r.onerror=rej;r.onload=()=>{const img=new Image();img.onerror=rej;img.onload=()=>{
 let q=.75,m=STEP_FOTO_MAX,out;const c=document.createElement('canvas');
 for(let n=0;n<6;n++){const sc=Math.min(1,m/Math.max(img.width,img.height));c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);out=c.toDataURL('image/jpeg',q);if(out.length<650000)break;q-=.1;m=Math.round(m*.8)}
 res(out)};img.src=r.result};r.readAsDataURL(file)})}

// ---------- PDF ----------
const PT=x=>String(x==null?'':x).replace(/[•●▪]/g,'-').replace(/[–—]/g,'-').replace(/[‘’]/g,"'").replace(/[“”«»]/g,'"').replace(/›/g,'>').replace(/…/g,'...').replace(/[^\x00-\xFF\n]/g,'');
const pBox=(doc,x,y,ok)=>{doc.setDrawColor(90);doc.setLineWidth(.3);doc.rect(x,y-3.6,4.2,4.2);if(ok){doc.setDrawColor(47,125,79);doc.setLineWidth(.7);doc.line(x+.8,y-1.5,x+1.8,y-.3);doc.line(x+1.8,y-.3,x+3.6,y-3);doc.setLineWidth(.2)}doc.setDrawColor(210)};
async function procPdf(L,nome){
 if(!window.jspdf)return mt('Generatore PDF non caricato');if(!L.length)return mt('Nessuna procedura da esportare');
 const doc=new jspdf.jsPDF({unit:'mm',format:'a4'}),W=210,Mg=15;let y=18;
 const need=h=>{if(y+h>280){doc.addPage();y=18}},line=()=>{doc.setDrawColor(210);doc.line(Mg,y,W-Mg,y);y+=6};
 const txt=(t,x,w,lh=5)=>{const r=doc.splitTextToSize(PT(t),w);for(const l of r){need(lh);doc.text(l,x,y);y+=lh}};
 L.forEach((p,n)=>{if(n)doc.addPage();y=18;
  const tp=M.tipi.filter(t=>t.procs.includes(p.id)).map(t=>t.nome).join(', ');
  doc.setFillColor(21,39,79);doc.rect(0,0,W,28,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('Procedura di manutenzione',Mg,13);
  doc.setFontSize(10);doc.setFont('helvetica','normal');doc.text(doc.splitTextToSize(PT((p.cod||'')+' - '+(p.desc||'')),150)[0],Mg,21);doc.text('Ergo Plan',W-Mg,13,{align:'right'});y=38;doc.setTextColor(29,35,33);
  const kv=[['Codice',p.cod],['Descrizione',p.desc],['Tipo componente',tp||'-'],['Frequenza',freq(p)],['Tempo stimato',p.min?p.min+' min':'-'],['Fornitore esterno',p.est?'Obbligatorio':'No'],['Riferimento normativo',p.norma||'-'],['Documento',p.doc?(p.doc.name||'allegato'):'-']];
  doc.setFontSize(10);kv.forEach(([k,v])=>{doc.setFont('helvetica','bold');need(6);doc.text(k,Mg,y);doc.setFont('helvetica','normal');const t=doc.splitTextToSize(PT(v||'-'),125);doc.text(t,Mg+50,y);y+=6*t.length});
  if(p.mat){y+=2;line();doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Materiali necessari',Mg,y);y+=7;doc.setFont('helvetica','normal');doc.setFontSize(10);txt(p.mat,Mg,W-2*Mg)}
  y+=2;need(14);line();doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Passi della procedura',Mg,y);y+=7;
  (p.steps||[]).forEach((s,k)=>{doc.setFontSize(10);doc.setFont('helvetica','bold');const t=doc.splitTextToSize(PT((k+1)+'. '+s.t),W-2*Mg-10);need(5*t.length+2);pBox(doc,Mg,y,0);doc.text(t,Mg+7,y);y+=5*t.length;
   if(s.i){doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(70);txt(s.i,Mg+7,W-2*Mg-7,4.4);doc.setTextColor(29,35,33)}y+=3});});
 const n=doc.getNumberOfPages();for(let k=1;k<=n;k++){doc.setPage(k);doc.setFontSize(8);doc.setTextColor(120);doc.text('Generato il '+fd(tdy())+' - pagina '+k+'/'+n,W-Mg,290,{align:'right'})}
 doc.save(PT(nome||'procedure').replace(/[^\w.-]+/g,'_')+'.pdf')}
async function pdf(a,p,i,cmp){
 if(!window.jspdf)return mt('Generatore PDF non caricato');
 const doc=new jspdf.jsPDF({unit:'mm',format:'a4'}),W=210,Mg=15;let y=18;
 const need=h=>{if(y+h>280){doc.addPage();y=18}},line=()=>{doc.setDrawColor(210);doc.line(Mg,y,W-Mg,y);y+=6};
 doc.setFillColor(21,39,79);doc.rect(0,0,W,28,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('Rapporto di intervento',Mg,13);
 doc.setFontSize(10);doc.setFont('helvetica','normal');doc.text(PT((p.cod||'')+' - '+(p.desc||'')),Mg,21);doc.text('Ergo Plan',W-Mg,13,{align:'right'});y=38;doc.setTextColor(29,35,33);
 const dsA=(p._d||(a.free&&a.free.desc)||(a._free&&a._free.desc)||'').trim();const kv=[['Impianto',i],['Componente',cmp||'-'],['Procedura',(p.cod||'')+' - '+(p.desc||'')],...(dsA&&!a.np?[['Descrizione',dsA]]:[]),['Riferimento normativo',p.norma||'-'],['Scadenza prevista',fd(a.due)],['Data esecuzione',a.chiusa?fd(a.chiusa):'Non ancora eseguita'],['Eseguita da',a.esec||a.man||'-'],['Esito',a.chiusa?'Completata':'Aperta'],...(a.np?[['Causale',a.caus||'-'],['Tempo impiegato',hOre(a.ore)],['Ricambi',(a.ric||[]).map(r=>(r.cod?r.cod+' ':'')+r.desc+' x'+r.q).join(', ')||'-']]:[])];
 doc.setFontSize(10);kv.forEach(([k,v])=>{doc.setFont('helvetica','bold');doc.text(k,Mg,y);doc.setFont('helvetica','normal');const t=doc.splitTextToSize(PT(v),125);doc.text(t,Mg+50,y);y+=6*t.length});
 if(p.steps.length){y+=2;line();doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Passi della procedura',Mg,y);y+=7}doc.setFontSize(10);
 for(let k=0;k<p.steps.length;k++){const s=p.steps[k],t=doc.splitTextToSize(PT((k+1)+'. '+s.t),128);need(6*t.length+2);
  pBox(doc,Mg,y,a.ok[k]);doc.setFont('helvetica','bold');doc.text(t,Mg+7,y);doc.setFont('helvetica','bold');a.ok[k]?doc.setTextColor(47,125,79):doc.setTextColor(196,66,26);
  doc.text(a.ok[k]?'CONFERMATO':'NON CONFERMATO',W-Mg,y,{align:'right'});doc.setTextColor(29,35,33);y+=6*t.length;
  if(s.i){doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(70);for(const l of doc.splitTextToSize(PT(s.i),W-2*Mg-7)){need(4.4);doc.text(l,Mg+7,y-1.5);y+=4.4}doc.setTextColor(29,35,33);doc.setFontSize(10);y+=1}
  const imgs=(await Promise.all((a.foto[k]||[]).map(id=>blob('manutFoto',id)))).filter(Boolean);
  if(imgs.length){let x=Mg+5;need(42);for(const im of imgs){const pr=doc.getImageProperties(im.data),h=38,w=Math.min(60,h*pr.width/pr.height);if(x+w>W-Mg){x=Mg+5;y+=42;need(42)}doc.addImage(im.data,'JPEG',x,y,w,h);x+=w+4}y+=42}y+=1}
 y+=2;need(20);line();doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Note',Mg,y);y+=7;doc.setFont('helvetica','normal');doc.setFontSize(10);
 const SG=(M.ric||[]).filter(r=>r.att===a.id);const nt=doc.splitTextToSize(PT(a.note||(SG.length?'':'Nessuna nota')),W-2*Mg);need(6*nt.length);doc.text(nt,Mg,y);y+=6*nt.length+2;
 for(const r of SG){const t=doc.splitTextToSize(PT((isNt(r)?'- Nota: ':'- Ricambio: ')+r.desc+(r.qta&&!isNt(r)?' x'+r.qta:'')+' ('+(r.da||'')+' '+fd(r.data)+')'),W-2*Mg);need(6*t.length);doc.text(t,Mg,y);y+=6*t.length}y+=12;
 const n=doc.getNumberOfPages();for(let k=1;k<=n;k++){doc.setPage(k);doc.setFontSize(8);doc.setTextColor(120);doc.text('Generato il '+fd(tdy())+' - pagina '+k+'/'+n,W-Mg,290,{align:'right'})}
 doc.save(`${(i.split(' ')[0]||'impianto')}_${p.cod}_${a.chiusa||a.due}.pdf`.replace(/[^\w.-]+/g,'_'))}

// ---------- azioni ----------
window.__MNT={get M(){return M},MN,saveM,storico,saveYm,H};// solo per test/diagnostica
window.MNP={
 count(p){start();return M.att.filter(a=>a.due&&sameP(a.man,p)).length},
 html(p){start();if(MN.err)return `<div class="mn-pers mn-info" style="border-left-color:var(--accent)">🔧 Manutenzioni non leggibili: ${e_(MN.err)}. Avvisa l'amministratore (regole di Firestore).</div>`;if(!MN.ready)return '';const l=M.att.filter(a=>a.due&&sameP(a.man,p));if(!l.length)return '';
  return `<div class="mn-pers"><h3>🔧 Manutenzioni <span class="mn-n">${l.length}</span></h3><div class="muted" style="font-size:13px">Apri un'attività per vedere i passi da eseguire, confermarli e chiuderla.</div>${split(l,false)}</div>`}
};
// --- filtri ad albero (v3.1.6): casella che apre l'albero di zone/impianti
function fTree(key,lab,mode,none){const PZ=key==='pz',fn=v=>PZ?`MNX.pz('${v}')`:`MNX.f('${key}','${v}')`,sel=(PZ?MN.pz:MN.f[key])||'',IM=M.imp.filter(x=>!x.dism||x.id===sel),srt=l=>l.slice().sort((a,b)=>String(a.cod).localeCompare(String(b.cod),'it',{numeric:true}));
 const cur=mode==='cat'?CAT(sel):I(sel),txt=cur?(mode==='cat'?catPath(sel):cur.cod+' '+cur.nome):(sel==='_none'?'Senza zona':none),anc=new Set();{let c=cur&&CAT(mode==='cat'?cur.par:cur.cat),g=0;while(c&&g++<20){anc.add(c.id);c=CAT(c.par)}}
 const cnt=id=>{const ds=catDesc(id);return IM.filter(x=>ds.has(x.cat)).length},hs=v=>v===sel?'background:var(--info);color:#fff;font-weight:600;':'';
 const pk=(v,t)=>`<div onclick="${fn(v)}" style="cursor:pointer;padding:5px 8px;border-radius:6px;${hs(v)}">${t}</div>`;
 const imp=x=>pk(x.id,'🔧 '+e_(x.cod)+' · '+e_(x.nome));
 const node=(id,nome,inner,tot,op)=>`<div><div style="display:flex;align-items:center;gap:2px"><span onclick="MNX.itOp(this.parentNode)" style="cursor:pointer;padding:5px 6px;width:14px">${op?'▾':'▸'}</span><span ${mode==='cat'&&id!=='_none'?`onclick="${fn(id)}"`:`onclick="MNX.itOp(this.parentNode)"`} style="cursor:pointer;padding:5px 8px;border-radius:6px;font-weight:600;${mode==='cat'?hs(id):''}">📁 ${e_(nome)} <span style="font-weight:400;opacity:.7">(${tot})</span></span></div><div style="display:${op?'block':'none'};margin-left:14px;border-left:1px solid var(--line);padding-left:6px">${inner}</div></div>`;
 const walk=(par,d)=>catKids(par).sort((a,b)=>a.nome.localeCompare(b.nome,'it',{numeric:true})).map(c=>{const t=cnt(c.id);if(!t&&mode!=='cat')return '';return node(c.id,c.nome,walk(c.id,d+1)+(mode==='cat'?'':srt(IM.filter(x=>x.cat===c.id)).map(imp).join('')),t,d<2||anc.has(c.id))}).join('');
 const nz=mode==='cat'?[]:srt(IM.filter(x=>!x.cat||!CAT(x.cat)));
 return `<div class="mn-fs" style="display:grid;gap:4px;font-size:12px;color:var(--muted);position:relative">${lab}<button type="button" class="btn" style="justify-content:space-between;text-align:left;width:100%;font-weight:400" onclick="MNX.itTg('mnFT_${key}')"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e_(txt)}</span> <span>▾</span></button><div id="mnFT_${key}_t" style="display:none;position:absolute;top:100%;left:0;z-index:60;margin-top:4px;width:max(100%,340px);max-width:90vw;max-height:60vh;overflow:auto;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:8px;box-shadow:0 6px 24px rgb(0 0 0/.18);padding:6px;font-size:14px;text-align:left">${pk('',e_(none))}${PZ?pk('_none','Senza zona'):''}${walk(null,0)}${nz.length?node('_none','Senza zona',nz.map(imp).join(''),nz.length,false):''}</div></div>`}
// --- scelta impianto ad albero (v3.1.5): cartelle zone aperte sui primi due livelli
const ITCB={};
function impTree(lab,hid,sel,cb,none,all){ITCB[hid]=cb||null;const IM=(all||M.imp).filter(x=>!x.dism||x.id===sel),cur=I(sel),srt=l=>l.slice().sort((a,b)=>String(a.cod).localeCompare(String(b.cod),'it',{numeric:true}));
 const anc=new Set();{let c=cur&&CAT(cur.cat),g=0;while(c&&g++<20){anc.add(c.id);c=CAT(c.par)}}
 const cnt=id=>{const ds=catDesc(id);return IM.filter(x=>ds.has(x.cat)).length};
 const leaf=(id,txt,b)=>`<div data-it="${id}" onclick="MNX.itPk('${hid}',this)" style="cursor:pointer;padding:5px 8px;border-radius:6px;${id===(sel||'')?'background:var(--info);color:#fff;font-weight:600':''}">${b} ${e_(txt)}</div>`;
 const imp=x=>leaf(x.id,x.cod+' · '+x.nome,'🔧');
 const node=(nome,inner,tot,op)=>`<div><div onclick="MNX.itOp(this)" style="cursor:pointer;padding:5px 8px;font-weight:600"><span>${op?'▾':'▸'}</span> 📁 ${e_(nome)} <span class="muted" style="font-weight:400">(${tot})</span></div><div style="display:${op?'block':'none'};margin-left:18px;border-left:1px solid var(--line);padding-left:6px">${inner}</div></div>`;
 const walk=(par,d)=>catKids(par).sort((a,b)=>a.nome.localeCompare(b.nome,'it',{numeric:true})).map(c=>{const t=cnt(c.id);return t?node(c.nome,walk(c.id,d+1)+srt(IM.filter(x=>x.cat===c.id)).map(imp).join(''),t,d<2||anc.has(c.id)):''}).join('');
 const nz=srt(IM.filter(x=>!x.cat||!CAT(x.cat)));
 const txt=cur?cur.cod+' · '+cur.nome:(none||'— scegli —');
 return `<label>${lab}<button type="button" class="btn" id="${hid}_b" style="justify-content:space-between;text-align:left;width:100%" onclick="MNX.itTg('${hid}')"><span>${e_(txt)}</span> <span>▾</span></button><input type="hidden" id="${hid}" value="${e_(sel||'')}"></label><div id="${hid}_t" style="grid-column:1/-1;display:${cur?'none':'block'};border:1px solid var(--line);border-radius:8px;padding:6px;max-height:340px;overflow:auto;font-size:14px;text-align:left">${none?leaf('',none,'∅'):''}${walk(null,0)}${nz.length?node('Senza zona',nz.map(imp).join(''),nz.length,false):''}${IM.length?'':'<div class="muted">Nessun impianto</div>'}</div>`}
// --- Intervento non programmato
// ricambi dell'intervento → elenco ricambi (da acquistare / utilizzati); quelli già acquistati o archiviati restano
function npRicSync(c){M.ric=M.ric||[];const keep=M.ric.filter(r=>r.att===c.id&&(r.stato==='ok'||r.arch));M.ric=M.ric.filter(r=>r.att!==c.id||keep.includes(r));
 (c.ric||[]).forEach(r=>{const d=(r.cod?r.cod+' ':'')+r.desc;if(keep.some(x=>x.desc===d))return;M.ric.push({id:nid('r'),tipo:'ric',imp:c.imp,comp:c.comp||null,att:c.id,proc:c.proc||null,desc:d,qta:String(r.q),buy:!!r.buy,dest:'mag',stato:'da',da:me(),data:c.chiusa||tdy()})})}
const NPC=['Manutenzione preventiva','Manutenzione straordinaria','Manutenzione predittiva','Assistenza produzione','Setup/Messa a punto','Costruzione/montaggio/cablaggio','Supporto fornitore','Programmazione','Gestione RDA/ricambi e documentazione manutenzione'];
function drawNP(){const n=MN.np,i=I(n.imp);const ass=i?M.ass.filter(s=>s.imp===i.id&&(!n.el||s.comp===n.el)&&P(s.proc)&&!P(s.proc)._miss):[];const el=i&&n.el&&(i.comps||[]).find(c=>c.id===n.el);
 ovl(`<div class="mn-oh"><h2>${n.seg?'Chiusura segnalazione':'Intervento non programmato'}${n.edit?' · modifica':''}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="evf">${impTree('Impianto','mnNpI',n.imp,v=>MNX.npSet('imp',v))}${i&&(i.comps||[]).length?`<label>Elemento (facoltativo)<select onchange="MNX.npSet('el',this.value)"><option value="">— tutto l'impianto —</option>${i.comps.map(c=>`<option value="${c.id}" ${c.id===n.el?'selected':''}>${e_(c.sigla)}</option>`).join('')}</select></label>`:''}<label>Data<input type="date" value="${n.data}" onchange="MNX.npSet('data',this.value||'${tdy()}')"></label>
 <label>Causale<select onchange="MNX.npSet('caus',this.value)"><option value="">— scegli —</option>${NPC.map(x=>`<option ${x===n.caus?'selected':''}>${e_(x)}</option>`).join('')}</select></label>
 ${isR()?`<label>Eseguito da<select onchange="MNX.npSet('esec',this.value)">${[...new Set([...PERS(),...(n.esec?[n.esec]:[]),me(),'Fornitore esterno'])].filter(Boolean).map(x=>`<option ${x===(n.esec||me())?'selected':''}>${e_(x)}</option>`).join('')}</select></label>`:''}<label>Tempo impiegato (min 30 min)${hmIn('mnNPo',n.ore,"MNX.npSet('ore',"+HMV+")")}</label></div>
 ${n.edit&&n.edit.ass?`<div class="muted" style="font-size:13px">Preventiva collegata: ${(()=>{const s0=M.ass.find(x=>x.id===n.edit.ass),p0=s0&&P(s0.proc);return p0?e_(p0.cod+' · '+p0.desc):'—'})()} (non modificabile)</div>`:''}${n.caus===NPC[0]&&!(n.edit&&n.edit.ass)?`<div class="evf"><label>Preventiva eseguita<select onchange="MNX.npSet('ass',this.value)"><option value="">${i?(ass.length?'— scegli —':'nessuna preventiva su questo impianto'):'scegli prima l\'impianto'}</option>${ass.map(s=>{const p=P(s.proc);return `<option value="${s.id}" ${s.id===n.ass?'selected':''}>${e_(p.cod)} · ${e_(p.desc)}${CMP(s)?' · '+e_(CMP(s)):''}${s.next?' (scad. '+fd(s.next)+')':''}</option>`}).join('')}</select></label></div>`:''}
 <div class="evf"><label>Descrizione<textarea rows="3" placeholder="Cosa è stato fatto" onchange="MNX.npSet('desc',this.value)">${e_(n.desc)}</textarea></label></div>
 <div><div class="mn-oh"><b>Ricambi utilizzati</b><button class="btn sm" onclick="MNX.npRic(-1)">+ Ricambio</button></div>${n.ric.map((r,k)=>`<div class="row" style="gap:6px;margin-top:6px"><input style="width:110px" placeholder="Codice" value="${e_(r.cod)}" onchange="MNX.npRic(${k},'cod',this.value)"><input style="flex:1;min-width:120px" placeholder="Descrizione" value="${e_(r.desc)}" onchange="MNX.npRic(${k},'desc',this.value)"><input type="number" min="0" step="any" style="width:70px" aria-label="Quantità" value="${e_(r.q)}" onchange="MNX.npRic(${k},'q',this.value)"><label class="mn-chk" style="font-size:12px!important;align-items:center" title="Spunta se il ricambio va riacquistato"><input type="checkbox" ${r.buy?'checked':''} onchange="MNX.npRic(${k},'buy',this.checked)"> Da riacquistare</label><button class="btn sm" onclick="MNX.npRic(${k},'del')">✕</button></div>`).join('')||'<div class="muted" style="font-size:13px">Nessun ricambio</div>'}</div>
 ${i?`<div class="evf"><label>Ore lavorate impianto (facoltativo)${i.oreImp!=null?` · ultime ${i.oreImp}${i.oreImpD?' il '+fd(i.oreImpD):''}`:''}<input type="number" min="0" step="any" inputmode="decimal" value="${e_(n.oreImp)}" onchange="MNX.npSet('oreImp',this.value)"></label>${el?`<label>Ore ${e_(el.sigla)} (facoltativo)${el.ore!=null?` · attuali ${el.ore}`:''}<input type="number" min="0" step="any" inputmode="decimal" value="${e_(n.oreEl)}" onchange="MNX.npSet('oreEl',this.value)"></label>`:''}</div><div class="muted" style="font-size:12px">Le ore impianto aggiornano tutti gli elementi con la differenza; le ore scritte sull'elemento diventano il suo riferimento.</div>`:''}
 <div class="row" style="justify-content:flex-end">${n.edit&&isR()?`<button class="btn" style="color:#b4235a;border-color:#b4235a;margin-right:auto" onclick="MNX.elFatta('${n.edit.y}','${n.edit.id}')">Elimina intervento</button>`:''}<button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.npOk()">${n.edit?'Salva modifiche':'Registra'}</button></div>`)}
function qiEx(){const q=MN.qi,fz=q.fz||'';const IM=M.imp.filter(i=>!i.dism);if(fz==='_all')return sortI(IM.slice());if(fz==='_none')return sortI(IM.filter(i=>!i.cat||!M.cat.some(c=>c.id===i.cat)));if(fz){const ds=catDesc(fz);return sortI(IM.filter(i=>ds.has(i.cat)))}return sortI(IM.filter(i=>!q.cat||q.cat==='_new'?q.cat!=='_new':i.cat===q.cat))}
function drawQI(){const q=MN.qi,T_=M.tipi,EX=qiEx();const sc0=document.getElementById('mnQiS'),st0=sc0?sc0.scrollTop:0,o0=document.getElementById('mnOvl'),ot0=o0?o0.scrollTop:0;
 ovl(`<div class="mn-oh"><h2>Inserimento rapido impianti</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="evf"><label>Zona (per tutti gli impianti)<select onchange="MNX.qiSet('cat',this.value)">${catOpts(q.cat==='_new'?'':q.cat).replace('</option>','</option><option value="_new" '+(q.cat==='_new'?'selected':'')+'>+ Nuova zona…</option>')}</select></label>${q.cat==='_new'?`<label>Nome nuova zona<input value="${e_(q.nc)}" onchange="MNX.qiSet('nc',this.value)"></label>`:''}</div>
 <style>.mn-qi td input:not([type=checkbox]),.mn-qi td select{border:1px solid var(--line)!important;background:var(--surface)!important;padding:5px 7px}.mn-qi td input[type=checkbox]{width:20px!important;height:20px}.mn-qi td select{width:150px!important;min-width:150px}.mn-qi td{padding:3px 4px}.mn-qi th{vertical-align:bottom}</style><div id="mnQiS" style="overflow:auto;max-height:calc(100vh - 230px)"><table class="mn-qi" style="border-collapse:collapse;font-size:13px;min-width:100%"><thead><tr style="position:sticky;top:0;background:var(--surface)"><th style="text-align:left;padding:4px">Nome</th><th style="text-align:left;padding:4px">Descrizione</th><th style="text-align:left;padding:4px">Commessa</th><th style="text-align:left;padding:4px">Zona</th><th style="text-align:left;padding:4px">Cliente</th>${T_.map(t=>`<th style="padding:4px;font-weight:600;writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap" title="Clic per spuntare tutta la colonna">${e_(t.nome)} <input type="checkbox" aria-label="Tutti ${e_(t.nome)}" onchange="MNX.qiCol('${t.id}',this.checked)"></th>`).join('')}<th></th></tr></thead>
 <tbody>${q.rows.map((r,k)=>`<tr><td style="padding:2px"><input style="width:100px" value="${e_(r.cod)}" onchange="MNX.qiRow(${k},'cod',this.value)" onpaste="MNX.qiGrid(event,${k},'cod')"></td><td style="padding:2px"><input style="width:320px" value="${e_(r.desc||'')}" onchange="MNX.qiRow(${k},'desc',this.value)" onpaste="MNX.qiGrid(event,${k},'desc')"></td><td style="padding:2px"><input style="width:120px" value="${e_(r.nome)}" onchange="MNX.qiRow(${k},'nome',this.value)" onpaste="MNX.qiGrid(event,${k},'nome')"></td><td style="padding:2px"><select aria-label="Zona" style="max-width:150px" onchange="MNX.qiRow(${k},'cat',this.value)">${catOpts(r.cat||'','↑ come in alto')}</select></td><td style="padding:2px"><input style="width:110px" value="${e_(r.cli)}" onchange="MNX.qiRow(${k},'cli',this.value)" onpaste="MNX.qiGrid(event,${k},'cli')"></td>${T_.map(t=>`<td style="text-align:center"><input type="checkbox" ${r.t[t.id]?'checked':''} aria-label="${e_(t.nome)}" onchange="MNX.qiRow(${k},'t',['${t.id}',this.checked])"></td>`).join('')}<td><button class="btn sm" onclick="MNX.qiRow(${k},'del')" aria-label="Togli riga">✕</button></td></tr>`).join('')}${M.imp.length?`<tr><td colspan="${T_.length+6}" style="padding:10px 4px 4px;font-weight:600">Già inseriti · <select aria-label="Filtro zona già inseriti" style="font-weight:400" onchange="MNX.qiSet('fz',this.value)"><option value="" ${!q.fz?'selected':''}>come zona in alto</option><option value="_all" ${q.fz==='_all'?'selected':''}>Tutte le zone</option><option value="_none" ${q.fz==='_none'?'selected':''}>Senza zona</option>${catOpts(q.fz||'').replace(/^<option value="">[^<]*<\/option>/,'')}</select> <span class="muted" style="font-weight:400">${EX.length} impianti · spunta per aggiungere</span></td></tr>`:''}${EX.map(i=>`<tr style="background:var(--hover,rgb(0 0 0/.03))"><td style="padding:2px"><input style="width:100px;font-weight:600" value="${e_(i.cod)}" aria-label="Nome" onchange="MNX.qiEd('${i.id}','cod',this.value)"></td><td style="padding:2px"><input style="width:320px" value="${e_(i.desc||'')}" aria-label="Descrizione" onchange="MNX.qiEd('${i.id}','desc',this.value)"></td><td style="padding:2px"><input style="width:120px" value="${e_(i.nome)}" aria-label="Commessa" onchange="MNX.qiEd('${i.id}','nome',this.value)"></td><td style="padding:2px"><select aria-label="Zona" style="max-width:150px" onchange="MNX.qiEd('${i.id}','cat',this.value)">${catOpts(i.cat||'','— senza zona —')}</select></td><td style="padding:2px"><input style="width:110px" value="${e_(i.cli||'')}" aria-label="Cliente" onchange="MNX.qiEd('${i.id}','cli',this.value)"></td>${T_.map(t=>{const has=(i.comps||[]).some(c=>c.tipo===t.id);return `<td style="text-align:center">${has?`<button type="button" title="Presente · clic per togliere" aria-label="Togli ${e_(t.nome)}" onclick="MNX.qiDel('${i.id}','${t.id}')" style="cursor:pointer;border:0;padding:0;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:5px;background:var(--ok);color:#fff;font-weight:700">✓</button>`:`<input type="checkbox" aria-label="Aggiungi ${e_(t.nome)}" onchange="MNX.qiAdd('${i.id}','${t.id}',this.checked)">`}</td>`}).join('')}<td></td></tr>`).join('')}</tbody></table></div>
 ${q.paste?`<div class="evf"><label>Incolla l'elenco, una riga per impianto. Da Excel (colonne separate) o con «;»: Nome | Descrizione | Commessa | Cliente. Testo semplice: il primo pezzo è il nome, il resto la descrizione<textarea id="mnQiP" rows="10"></textarea></label></div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.qiPaste(false)">Annulla</button><button class="btn pri" onclick="MNX.qiPasteOk()">Aggiungi righe</button></div>`:''}<div class="row" style="justify-content:space-between"><div class="row"><button class="btn" onclick="MNX.qiRow(-1)">+ Riga</button><button class="btn" onclick="MNX.qiPaste(true)">Incolla elenco</button></div><div class="row"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.qiOk()">Crea impianti</button></div></div>
 <div class="muted" style="font-size:12px">Ogni spunta aggiunge un componente di quel tipo con le sue procedure. Sugli impianti già inseriti la spunta aggiunge subito il componente (✓ verde = presente: cliccalo per toglierlo con le sue procedure); per togliere o duplicare usa «Configura».</div>`);
 const o=document.getElementById('mnOvl');const box=o&&o.firstElementChild;if(box){box.style.width='100%';box.style.maxWidth='none';box.style.minHeight='calc(100vh - 24px)';box.style.alignContent='start'}if(o){o.style.padding='12px'}const sc=document.getElementById('mnQiS');if(sc)sc.scrollTop=st0;if(o)o.scrollTop=ot0}
// ---------- turni da «Turni e ferie» + pianificazione automatica + carico persone (v2.23.0) ----------
// Il riepilogo turni lo scrive l'app Turni e ferie (ergoplan/rep_<id>, un doc per reparto di ingegneria e manutenzione).
// «Sincronizza turni» lo legge con un utente di Turni e ferie e lo copia in Ergo Plan (manutDoc/_turni), visibile a tutti.
const AP_WORK=['M','P','N','G'],AP_SV={MSV:'M',SV:'G'},AP_LAB={M:'Mattina',P:'Pomeriggio',N:'Notte',G:'Giornata'},AP_GG=['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
const AP={step:'par',res:null};
const apNk=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
function apGuess(n){const L=S.persone||[],k=apNk(n),w=k.split(' ').sort().join(' ');return L.find(p=>apNk(p)===k)||L.find(p=>apNk(p).split(' ').sort().join(' ')===w)||L.find(p=>{const q=apNk(p).split(' ');return q.length>1&&q.every(x=>k.split(' ').includes(x))})||''}
// --- riepilogo turni (cache condivisa) ---
const EPT={d:null,ld:0,
 async load(force){if(this.d&&!force&&Date.now()-this.ld<300000)return this.d;try{const x=await window.FBM.getBlob('manutDoc','_turni');this.d=x||null;this.ld=Date.now()}catch(e){}return this.d},
 rows(){const T=this.d;if(!T||!T.p)return[];return Object.entries(T.p).map(([k,x])=>({k,n:x.n,rep:x.rep,ep:({...((M.autoP||{}).map||{}),...((AP.p||{}).map||{})})[x.n]||x.ep||apGuess(x.n),s:String(x.s||'').split(','),t:String(x.t||'').split(',')}))},
 idx(d){const T=this.d;if(!T)return -1;const i=Math.round((new Date(d+'T12:00:00')-new Date(T.da+'T12:00:00'))/864e5);return i>=0&&i<T.n?i:-1},
 row(ep){return this.rows().find(r=>r.ep&&sameP(r.ep,ep))},
 // turno lavorato (M/P/N/G) o '' se assente/riposo/fuori periodo
 work(r,d){const i=this.idx(d);if(!r||i<0)return'';const s=r.s[i]||'',t=r.t[i]||'';if(AP_SV[s])return t.startsWith(s)?AP_SV[s]:'';return AP_WORK.includes(s)&&t.startsWith(s)?s:''},
 // MSV/SV: turno nello stabilimento di Settimo Vittone
 sv(r,d){const i=this.idx(d);return !!(r&&i>=0&&AP_SV[r.s[i]||'']&&(r.t[i]||'').startsWith(r.s[i]))},
 // assenza da mostrare (ferie, mutua, corso…): testo o ''
 abs(r,d){const i=this.idx(d);if(!r||i<0)return'';const s=r.s[i]||'',t=r.t[i]||'';if(!t||(AP_SV[s]||AP_WORK.includes(s))&&t.startsWith(s))return'';return t}};
window.EPT={abs:(p,d)=>EPT.abs(EPT.row(p),d),load:f=>EPT.load(f),ready:()=>!!EPT.d};
async function tfLogin(){const u=prompt('Utente dell\'app Turni e ferie (serve solo per leggere i turni):');if(!u)return false;const pw=prompt('Password di '+u+':');if(!pw)return false;
 try{await window.FBM.tfLogin(u.trim(),pw);return true}catch(er){mt('Accesso a Turni e ferie non riuscito: '+FB.err(er));return false}}
async function syncTurni(){if(!isR())return mt('Solo il responsabile può sincronizzare');mt('Leggo i turni…');let x;
 try{x=await window.FBM.tfRead()}catch(er){if(er&&er.code==='tf-login'){if(!await tfLogin())return;try{x=await window.FBM.tfRead()}catch(e2){return mt('Turni non leggibili: '+FB.err(e2))}}else return mt('Turni non leggibili: '+FB.err(er))}
 if(!x||!x.p)return mt('Riepilogo non trovato: in Turni e ferie un responsabile o l\'admin deve salvare una modifica (serve la Rev. 15.9.1)');
 const map=(M.autoP||{}).map||{};Object.values(x.p).forEach(r=>{r.ep=map[r.n]||apGuess(r.n)});
 try{await window.FBM.putBlob('manutDoc','_turni',{...x,sinc:new Date().toISOString(),da_chi:me()||''});EPT.d=x;EPT.ld=Date.now()}catch(er){return mt('Turni non salvati in Ergo Plan: '+FB.err(er))}
 mt('Turni sincronizzati: '+Object.keys(x.p).length+' persone, aggiornati in Turni e ferie il '+new Date(x.agg).toLocaleString('it-IT'));refresh();if(document.getElementById('mnOvl')&&!document.getElementById('mnOvl').hidden&&AP.p)drawAP()}
const tAge=()=>{const T=EPT.d;if(!T)return'<span style="color:var(--accent)">Turni mai sincronizzati</span>';const h=(Date.now()-new Date(T.sinc||T.agg))/36e5;
 return `<span class="muted" style="${h>24?'color:var(--accent)':''}">Turni sincronizzati il ${new Date(T.sinc||T.agg).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})}${h>24?' · da aggiornare':''}</span>`};
// --- parametri ---
function apDef(){const t=tdy(),o=M.autoP||{};return{da:o.da&&o.da>=t?o.da:t,a:o.a&&o.a>t?o.a:addM(t,2),cat:o.cat!=null?o.cat:(MN.pz&&MN.pz!=='_none'?MN.pz:''),rep:o.rep||'',
 pm:o.pm!=null?o.pm:50,maxT:o.maxT||1,maxF:o.maxF||3,tol:o.tol!=null?o.tol:15,turni:o.turni||['N','P','M','G'],gg:o.gg||[0,1,2,3,4,5,6],ggPref:o.ggPref||[6,0],
 est:!!o.est,evt:o.evt!==false,map:o.map||{},pp:o.pp||{},minDef:o.minDef||30,prioZ:o.prioZ||[],prioI:o.prioI||[],excI:o.excI||[],excC:o.excC||[],unFermo:!!o.unFermo,pctT:o.pctT||60,xPrio:o.xPrio!=null?o.xPrio:1,maxW:o.maxW!=null?o.maxW:1,imp:'',soloAuto:o.soloAuto!==false}}
const cNome=c=>c?(c.nome||(T(c.tipo)||{}).nome||'Componente'):'';
// priorità: 0 impianto prioritario, 1 zona prioritaria, 2 gli altri
const prioOf=(o,i)=>(o.prioI||[]).includes(i.id)?0:(o.prioZ||[]).some(z=>catDesc(z).has(i.cat))?1:2;
const PPof=(o,ep)=>{const x=(o.pp||{})[ep]||{};return{pm:x.pm!=null?x.pm:o.pm,prev:x.prev!==false,off:!!x.off,zone:Array.isArray(x.zone)?x.zone:[],ded:Array.isArray(x.ded)?x.ded:[]}};
// impianti su cui la persona può fare manutenzione: zone scelte (con le sottozone); nessuna zona = tutti
const canImp=(q,i)=>!q.zone.length||q.zone.some(z=>catDesc(z).has(i.cat));
const zTop=z=>z.filter(id=>{const c=CAT(id);return c&&!(c.par&&z.includes(c.par))});
const zoneTxt=q=>!q.zone.length?'Tutti':zTop(q.zone).map(z=>catPath(z)).filter(Boolean).join(', ')||'Tutti';
const isManR=r=>/manutenz/i.test(r.rep||'')&&!/stamp/i.test(r.rep||'');
const repRows=o=>EPT.rows().filter(r=>isManR(r)&&(!o.rep||r.rep===o.rep)&&r.ep);
const minOf=(p,o)=>+p.min||(o||M.autoP||{}).minDef||30;
// --- simulazione: non scrive nulla ---
function apSim(o){const res={vis:[],skip:[],carico:{},pers:[]};const svC=M.cat.find(c=>!c.par&&/settimo/i.test(c.nome||'')),svZ=svC?catDesc(svC.id):new Set();
 const zone=o.cat?catDesc(o.cat):null,imps=M.imp.filter(i=>!i.dism&&!i.guasto&&(o.imp?i.id===o.imp:(!zone||zone.has(i.cat))&&!(o.excI||[]).includes(i.id)));
 const pers=repRows(o).filter(r=>{const q=PPof(o,r.ep);return !q.off&&q.prev&&q.pm>0}).map(r=>({r,ep:r.ep,q:PPof(o,r.ep),cap:Math.round(8*60*PPof(o,r.ep).pm/100)}));res.pers=pers;
 const wkC={},dPr={},wkOf=d=>{const x=new Date(d+'T12:00:00');return addD(d,-((x.getDay()+6)%7))},used={},cntT={},cntF={},TMAX=480,usedT={},capT={},allM=repRows(o).filter(r=>!PPof(o,r.ep).off);const capTurno=(d,t)=>{const k=d+'|'+t;if(capT[k]==null)capT[k]=allM.filter(r=>EPT.work(r,d)===t).length*480*Math.min(100,Math.max(0,+o.pctT||0))/100;return capT[k]};
 // ore già occupate da manutenzioni pianificate prima (non toccate)
 M.att.forEach(a=>{if(!a.due||a.chiusa||!a.man||a.due<o.da||a.due>o.a)return;const k=a.man+'|'+a.due;used[k]=(used[k]||0)+minOf(PA(a)||{},o)});
 const dueOf=s=>{const p=P(s.proc);if(pend(s))return tdy();if(p.tipo==='evento')return s.evt?tdy():null;return s.next||tdy()};
 const days=[];for(let d=o.da;d<=o.a;d=addD(d,1))days.push(d);
 const groups=[];
 imps.forEach(i=>{let it=M.ass.filter(s=>s.imp===i.id&&P(s.proc)&&!P(s.proc)._miss&&!planned(s)).map(s=>({s,p:P(s.proc),due:dueOf(s)})).filter(x=>x.due&&x.due<=o.a&&!(x.s.comp&&(o.excC||[]).includes(i.id+'|'+x.s.comp)));
  it.filter(x=>x.p.est&&!o.est).forEach(x=>res.skip.push({i,p:x.p,why:'fornitore esterno'}));it=it.filter(x=>!x.p.est||o.est);
  it.filter(x=>x.p.tipo==='evento'&&!o.evt).forEach(x=>res.skip.push({i,p:x.p,why:'a evento'}));it=it.filter(x=>x.p.tipo!=='evento'||o.evt);
  it.sort((a,b)=>a.due<b.due?-1:1);while(it.length){const d0=it[0].due,lim=addD(d0<o.da?o.da:d0,o.unFermo&&!it[0].p.est?Math.max(15,+o.tol||0):o.tol);const ex=!!it[0].p.est,sel=x=>x.due<=lim&&(!o.unFermo||!!x.p.est===ex);const g=it.filter(sel);it=it.filter(x=>!sel(x));const TMAX=480,ch=[];g.slice().sort((a,b)=>minOf(b.p,o)-minOf(a.p,o)).forEach(x=>{const m=minOf(x.p,o),c=ch.find(c=>c.min+m<=TMAX);if(c){c.it.push(x);c.min+=m}else ch.push({it:[x],min:m})});const sib={};const nF=groups.filter(x=>x.i===i).length;ch.forEach(c=>groups.push({i,nF,pr:prioOf(o,i),it:c.it,due:d0,min:c.min,sib,parti:ch.length}))}});
 // prima gli impianti prioritari, poi le zone prioritarie, poi gli altri; a pari priorità la scadenza più vicina
 // equilibrio: giro = n° del fermo sull'impianto; i prioritari possono avere al massimo xPrio passaggi in più degli altri
 const giro=g=>Math.max(0,g.nF-(g.pr<2?Math.max(0,+o.xPrio||0):0));
 groups.sort((a,b)=>giro(a)-giro(b)||a.pr-b.pr||(a.due<b.due?-1:a.due>b.due?1:b.min-a.min));
 const tOrd=t=>{const k=o.turni.indexOf(t);return k<0?99:k};
 groups.forEach(g=>{const from=addD(g.due,-o.tol)<o.da?o.da:addD(g.due,-o.tol),to=addD(g.due,o.tol);let best=null;
  const dedP=pers.filter(x=>x.q.ded.includes(g.i.id));g.dedN=dedP.map(x=>x.ep);
  // impianto dedicato: prima solo le persone dedicate, entro la finestra; se nessuna è libera, tutti gli altri
  for(const PL of dedP.length?[dedP,pers]:[pers]){best=null;
  for(const d of days){if(PL===dedP&&d>to)break;if(d<from)continue;if(g.pr<2){const W=wkC[wkOf(d)],D=dPr[d];if(D&&D.size&&!D.has(g.i.id))continue;if(+o.maxW>0&&W&&!W.has(g.i.id)&&W.size>=+o.maxW)continue}const wd=new Date(d+'T12:00:00').getDay();if(!o.gg.includes(wd)||(!(cntF[d]&&cntF[d].has(g.i.id))&&(cntF[d]?cntF[d].size:0)>=o.maxF))continue;
   for(const x of PL){if(!canImp(x.q,g.i))continue;// zone della persona: vincolo rigido, anche per gli impianti dedicati
const t=EPT.work(x.r,d);if(!t||!o.turni.includes(t))continue;if(EPT.sv(x.r,d)!==svZ.has(g.i.cat))continue;const k=d+'|'+t,u=used[x.ep+'|'+d]||0,nT=cntT[k]||new Set();
    if(!nT.has(x.ep)&&nT.size>=o.maxT)continue;// la % è un'indicazione: un lavoro iniziato si finisce anche se occupa tutto il turno; non se ne aggiunge un altro oltre la quota
    if(u>0&&(u+g.min>x.cap||u+g.min>TMAX))continue;if((usedT[k]||0)+g.min>capTurno(d,t))continue;
    const sc=(d>to?1000:0)+(g.min>x.cap?Math.min(20,(g.min-x.cap)/30):0)+(o.ggPref.includes(wd)?0:40)+tOrd(t)*10+((res.carico[x.ep]||0)/Math.max(x.cap,1))*5+days.indexOf(d)*0.5+(d<g.due?3:0)-(g.sib[d]?6:0);
    if(!best||sc<best.sc)best={sc,d,t,x}}
   if(best&&best.sc<40&&d>=g.due)break}
  if(best)break}
  if(best&&!canImp(best.x.q,g.i))best=null;
  if(!best){g.it.forEach(x=>res.skip.push({i:g.i,p:x.p,why:!pers.some(y=>canImp(y.q,g.i))?'nessun manutentore abilitato a questo impianto':'nessun manutentore libero nel periodo'}));return}
  const k=best.d+'|'+best.t;(cntT[k]=cntT[k]||new Set()).add(best.x.ep);used[best.x.ep+'|'+best.d]=(used[best.x.ep+'|'+best.d]||0)+g.min;usedT[k]=(usedT[k]||0)+g.min;(cntF[best.d]=cntF[best.d]||new Set()).add(g.i.id);if(g.pr<2){const wk=wkOf(best.d);(wkC[wk]=wkC[wk]||new Set()).add(g.i.id);(dPr[best.d]=dPr[best.d]||new Set()).add(g.i.id)}g.sib[best.d]=1;
  res.carico[best.x.ep]=(res.carico[best.x.ep]||0)+g.min;
  res.vis.push({pr:g.pr,ded:g.dedN.length?(g.dedN.includes(best.x.ep)?1:-1):0,dedN:g.dedN,imp:g.i.id,data:best.d,turno:best.t,man:best.x.ep,min:g.min,due:g.due,late:best.d>g.due,ids:g.it.map(x=>x.s.id)})});
 res.vis.sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:a.turno<b.turno?-1:1);return res}
// --- pianificazioni esistenti nel periodo (da oggi), stessa zona/impianto: per cancellarle e rifare ---
function apEsist(o){const t=tdy(),da=o.da>t?o.da:t,zone=o.cat?catDesc(o.cat):null;const L=[],bloc=[];
 M.vis.forEach(v=>{if(!v.data||v.data<da||v.data>o.a)return;const i=I(v.imp);if(!i)return;if(o.imp?v.imp!==o.imp:zone&&!zone.has(i.cat))return;if(o.soloAuto&&!v.auto)return;
  const aa=M.att.filter(a=>a.vis===v.id);(aa.some(a=>a.chiusa||(a.ok||[]).some(Boolean))?bloc:L).push(v)});return{L,bloc,da}}
// --- maschera parametri ---
function drawAP(){const ov=document.getElementById('mnOvl'),sc=ov&&!ov.hidden?[ov.scrollTop,ov.querySelector('.mn-box')?.scrollTop||0,ov.querySelector('.aptab')?.parentNode.scrollLeft||0]:null;drawAP0();if(sc){const o2=document.getElementById('mnOvl');o2.scrollTop=sc[0];const b=o2.querySelector('.mn-box');if(b)b.scrollTop=sc[1];const t=o2.querySelector('.aptab');if(t)t.parentNode.scrollLeft=sc[2]}}
function drawAP0(){const o=AP.p;if(AP.step==='res')return drawAPres();
 const reps=[...new Set(EPT.rows().filter(isManR).map(r=>r.rep))],rows=EPT.rows().filter(r=>isManR(r)&&(!o.rep||r.rep===o.rep));
 const chk=(v,l,arr)=>`<label class="mn-chk" style="display:inline-flex!important;margin-right:10px"><input type="checkbox" ${o[arr].includes(v)?'checked':''} onchange="MNX.apArr('${arr}',${typeof v==='number'?v:`'${v}'`},this.checked)"> ${l}</label>`;
 const num=(k,l,min,max,s)=>`<label>${l}<input type="number" min="${min}" max="${max}" value="${o[k]}" onchange="MNX.apSet('${k}',+this.value)">${s?`<span class="muted" style="font-size:12px">${s}</span>`:''}</label>`;
 const q_=s=>e_(s).replace(/'/g,"\\'");
 const prow=r=>{const ep=r.ep,q=PPof(o,ep||'');return `<tr><td class="l">${e_(r.n)}</td><td class="l"><select onchange="MNX.apMap('${q_(r.n)}',this.value)"><option value="">— non abbinata —</option>${(S.persone||[]).map(p=>`<option ${p===ep?'selected':''}>${e_(p)}</option>`).join('')}</select></td>
  ${ep?`<td class="c"><input type="number" min="0" max="100" step="5" value="${q.pm}" ${q.off||!q.prev?'disabled':''} onchange="MNX.apPP('${q_(ep)}','pm',+this.value)"><span class="muted"> / ${100-q.pm}</span></td>
  <td class="c"><input type="checkbox" ${q.prev&&!q.off?'checked':''} ${q.off?'disabled':''} onchange="MNX.apPP('${q_(ep)}','prev',this.checked)"></td><td class="l" style="font-size:12px"><button class="btn sm" style="width:100%;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${e_(zoneTxt(q))}" ${q.off||!q.prev?'disabled':''} onclick="MNX.apZ('${q_(ep)}')">${q.zone.length?zTop(q.zone).length+' zone':'Tutti'} ✎</button></td><td class="l" style="font-size:12px"><button class="btn sm" style="width:100%;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${e_(q.ded.map(x=>I(x)).filter(Boolean).map(i=>i.cod).join(', '))}" ${q.off||!q.prev?'disabled':''} onclick="MNX.apD('${q_(ep)}')">${q.ded.length?q.ded.length+' imp.':'—'} ✎</button></td><td class="c"><input type="checkbox" ${q.off?'checked':''} onchange="MNX.apPP('${q_(ep)}','off',this.checked)"></td>`:'<td colspan="5" class="muted">abbina a una persona</td>'}</tr>${ep&&AP.dOpen===ep?`<tr><td colspan="7" style="background:var(--bg);padding:8px 12px"><b>Impianti dedicati a ${e_(ep)}</b> <span class="muted">(quando sono da fare li fa lui/lei, se in turno nella finestra di tolleranza)</span>
  <input type="search" placeholder="Cerca impianto…" style="width:100%;margin:6px 0" oninput="const q=this.value.toLowerCase();this.nextElementSibling.querySelectorAll('[data-q]').forEach(r=>r.hidden=!!q&&!r.dataset.q.includes(q))">
  <div style="max-height:220px;overflow:auto;font-size:13px">${M.imp.filter(i=>!i.dism).sort((a,b)=>(a.cod||'').localeCompare(b.cod||'')).map(i=>`<label class="mn-chk" data-q="${e_((i.cod+' '+i.nome+' '+(catPath(i.cat)||'')).toLowerCase())}"><input type="checkbox" ${q.ded.includes(i.id)?'checked':''} onchange="MNX.apDset('${q_(ep)}','${i.id}',this.checked)"> <span><b>${e_(i.cod)}</b> ${e_(i.nome)} <span class="muted">${e_(catPath(i.cat)||'')}</span></span></label>`).join('')}</div>
  <div class="row" style="justify-content:flex-end;margin-top:4px"><button class="btn sm pri" onclick="MNX.apD('${q_(ep)}')">Fatto</button></div></td></tr>`:''}${ep&&AP.zOpen===ep?`<tr><td colspan="7" style="background:var(--bg);padding:8px 12px"><b>Impianti di ${e_(ep)}</b> <span class="muted">(nessuna zona scelta = tutti gli impianti)</span><div style="columns:2;font-size:13px;margin-top:4px">${zoneTree().map(c=>`<label class="mn-chk" style="padding-left:${c.d*16}px"><input type="checkbox" ${q.zone.includes(c.id)?'checked':''} onchange="MNX.apZset('${q_(ep)}','${c.id}',this.checked)"> ${e_(c.nome)}</label>`).join('')||'<span class="muted">Nessuna zona definita</span>'}</div><div class="row" style="justify-content:flex-end;margin-top:4px"><button class="btn sm" onclick="MNX.apZset('${q_(ep)}','*',false)">Tutti</button><button class="btn sm pri" onclick="MNX.apZ('${q_(ep)}')">Fatto</button></div></td></tr>`:''}`};
 function zoneTree(){const out=[];const walk=(par,d)=>catKids(par).sort((a,b)=>a.nome.localeCompare(b.nome)).forEach(c=>{out.push({id:c.id,nome:c.nome,d});walk(c.id,d+1)});walk(null,0);return out}
 ovl(`<div class="mn-oh"><h2>Pianificazione automatica</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="muted" style="font-size:13px">Scegli i parametri e premi «Simula»: vedi la proposta, poi decidi se confermarla o rifarla. Finché non confermi non viene salvato nulla.</div>
 <div class="mn-step"><b>1 · Manutentori e turni</b>
  <div class="row"><button class="btn" onclick="MNX.syncT()">🔄 Sincronizza turni</button>${tAge()}</div>
  ${EPT.d?`<div class="evf"><label>Reparto<select onchange="MNX.apSet('rep',this.value)">${reps.length>1?'<option value="">Tutti i reparti di manutenzione</option>':''}${reps.map(r=>`<option ${o.rep===r?'selected':''}>${e_(r)}</option>`).join('')}</select></label>
  ${num('pm','% del turno per manutenzione (predefinita)',0,100,'indicativa: il resto è supporto al plant; un lavoro iniziato si finisce anche oltre la quota')}</div>
  <style>.aptab{width:100%;min-width:760px;border-collapse:collapse;table-layout:fixed;font-size:13px}.aptab th{font-size:11px;font-weight:700;text-transform:uppercase;color:var(--muted);padding:6px 4px;text-align:center;vertical-align:bottom}.aptab th.l,.aptab td.l{text-align:left}.aptab td{padding:6px 4px;border-top:1px solid var(--line);vertical-align:middle}.aptab td.c{text-align:center;white-space:nowrap}.aptab select{width:100%;min-width:0}.aptab select.apsv{width:auto}.aptab input[type=number]{width:56px}.aptab input[type=checkbox]{width:18px;height:18px;margin:0}</style>
  <div style="overflow-x:auto"><table class="aptab"><colgroup><col style="width:17%"><col style="width:20%"><col style="width:14%"><col style="width:10%"><col style="width:14%"><col style="width:14%"><col style="width:11%"></colgroup><thead><tr><th class="l">Turni e ferie</th><th class="l">Persona Ergo Plan</th><th>% manut. / supporto</th><th>Preventiva</th><th class="l">Impianti</th><th class="l">Dedicato a</th><th>Escludi da tutto</th></tr></thead><tbody>${rows.map(prow).join('')||'<tr><td colspan="7" class="muted">Nessuna persona</td></tr>'}</tbody></table></div>
  <div class="muted" style="font-size:12px">Preventiva tolta: la persona non riceve manutenzioni programmate ma resta nel carico come supporto. Escludi da tutto: nessuna attività automatica e fuori dal carico. Impianti: le zone su cui la persona può fare manutenzione (✎ per sceglierle); senza zone, tutti gli impianti. Dedicato a: impianti che, quando sono da fare, vanno a quella persona (se non è in turno entro la tolleranza li fa un altro, segnalato).</div>`:''}
 </div>
 <div class="mn-step"><b>2 · Cosa pianificare</b><div class="evf">
  <label>Dal<input type="date" value="${o.da}" onchange="MNX.apSet('da',this.value)"></label><label>Al<input type="date" value="${o.a}" onchange="MNX.apSet('a',this.value)"></label>
  <label>Impianti (zona)<select onchange="MNX.apSet('cat',this.value)">${catOpts(o.cat,'Tutti gli impianti')}</select></label>
  ${impTree('Solo un impianto','mnApI',o.imp,v=>MNX.apSet('imp',v),'— tutti quelli della zona —')}
  ${num('tol','Tolleranza sulla scadenza (± giorni)',0,60,'raggruppa le procedure vicine in un solo fermo')}
  ${num('maxW','Impianti prioritari fermi max a settimana',0,20,'0 = nessun limite; mai due impianti prioritari fermi lo stesso giorno; vale per impianti e zone prioritarie')}
  ${num('xPrio','Passaggi in più per gli impianti prioritari',0,20,'nel periodo: un impianto non torna una volta in più finché gli altri non hanno avuto il loro passaggio; i prioritari possono averne fino a questo numero in più')}
  ${num('minDef','Durata se la procedura non la indica (min)',5,480)}</div>
  <label class="mn-chk"><input type="checkbox" ${o.unFermo?'checked':''} onchange="MNX.apSet('unFermo',this.checked)"> Un solo fermo per macchina: insieme le manutenzioni interne che scadono entro 15 giorni (le altre in un fermo successivo)</label>
  <label class="mn-chk"><input type="checkbox" ${o.est?'checked':''} onchange="MNX.apSet('est',this.checked)"> Includi gli interventi con fornitore esterno</label>
  <details ${AP.prOpen==='x'?'open':''} ontoggle="MNX.apPr('x',this.open)"><summary style="cursor:pointer">Esclusi dal giro: <b id="apXs">${o.excI.length+o.excC.length?o.excI.length+' impianti, '+o.excC.length+' macchine':'nessuno'}</b></summary>
   <div style="font-size:13px;margin-top:6px"><b>Zone intere</b><div style="columns:2;margin-top:4px">${zoneTree().map(c=>{const L=M.imp.filter(i=>!i.dism&&catDesc(c.id).has(i.cat));const on=L.length&&L.every(i=>o.excI.includes(i.id));return `<label class="mn-chk" style="padding-left:${c.d*16}px"><input type="checkbox" ${on?'checked':''} ${L.length?'':'disabled'} onchange="MNX.apXZ('${c.id}',this.checked)"> ${e_(c.nome)} <span class="muted">(${L.length})</span></label>`}).join('')||'<span class="muted">Nessuna zona definita</span>'}</div></div>
   <input type="search" placeholder="Cerca impianto o macchina…" style="width:100%;margin:6px 0" oninput="const q=this.value.toLowerCase();this.nextElementSibling.querySelectorAll('[data-q]').forEach(r=>r.hidden=!!q&&!r.dataset.q.includes(q))">
   <div style="max-height:260px;overflow:auto;font-size:13px">${M.imp.filter(i=>!i.dism).sort((a,b)=>(a.cod||'').localeCompare(b.cod||'')).map(i=>{const ex=o.excI.includes(i.id),k=(i.cod+' '+i.nome+' '+(catPath(i.cat)||'')).toLowerCase();return `<div data-q="${e_(k+' '+(i.comps||[]).map(cNome).join(' ').toLowerCase())}"><label class="mn-chk"><input type="checkbox" ${ex?'checked':''} onchange="MNX.apX('${i.id}','',this.checked,this)"> <span><b>${e_(i.cod)}</b> ${e_(i.nome)} <span class="muted">${e_(catPath(i.cat)||'')}</span></span></label>${(i.comps||[]).map(c=>`<label class="mn-chk" style="padding-left:24px"><input type="checkbox" ${ex||o.excC.includes(i.id+'|'+c.id)?'checked':''} ${ex?'disabled':''} onchange="MNX.apX('${i.id}','${c.id}',this.checked)"> ${e_(cNome(c))}</label>`).join('')}</div>`}).join('')}</div></details>
  <label class="mn-chk"><input type="checkbox" ${o.evt?'checked':''} onchange="MNX.apSet('evt',this.checked)"> Includi le procedure a evento già segnalate</label>
 </div>
 ${(()=>{const E=apEsist(o);return `<div class="mn-step" style="border-left:3px solid var(--accent)"><b>Pianificazioni già presenti</b> <span class="muted" style="font-size:12px">dal ${fd(E.da)} al ${fd(o.a)}, ${o.imp?'impianto '+e_((I(o.imp)||{}).cod||''):o.cat?'zona '+e_(catPath(o.cat)):'tutti gli impianti'}</span>
  <div>${E.L.length} manutenzioni pianificate${E.bloc.length?` · <span class="muted">${E.bloc.length} già iniziate (non si cancellano)</span>`:''}</div>
  <label class="mn-chk"><input type="checkbox" ${o.soloAuto?'checked':''} onchange="MNX.apSet('soloAuto',this.checked)"> Solo quelle create dalla pianificazione automatica</label>
  <div class="row"><button class="btn" style="color:var(--accent)" ${E.L.length?'':'disabled'} onclick="MNX.apDel()">🗑 Cancella queste ${E.L.length} pianificazioni</button><span class="muted" style="font-size:12px">le procedure tornano da pianificare; poi puoi rifare «Simula»</span></div></div>`})()}
 <div class="mn-step"><b>3 · Supporto alla produzione e fermi</b><div class="evf">
  ${num('maxT','Manutentori in programmata per turno (max)',1,10,'gli altri del turno restano su guasti e cambi')}
  ${num('pctT','Ore di manutenzione per turno (% delle ore disponibili)',0,100,'ore disponibili = manutentori in turno × 8 h; il resto resta per guasti, cambi e supporto')}
  ${num('maxF','Impianti fermi per manutenzione al giorno (max)',1,20)}</div>
  <div>Turni utilizzabili <span class="muted" style="font-size:12px">(preferenza: ${o.turni.map(t=>AP_LAB[t]).join(' › ')})</span><br>${AP_WORK.map(t=>chk(t,AP_LAB[t],'turni')).join('')}</div>
  <div>Giorni utilizzabili<br>${[1,2,3,4,5,6,0].map(d=>chk(d,AP_GG[d],'gg')).join('')}</div>
  <div>Giorni preferiti per i fermi <span class="muted" style="font-size:12px">(meno produzione)</span><br>${[1,2,3,4,5,6,0].map(d=>chk(d,AP_GG[d],'ggPref')).join('')}</div>
 </div>
 <div class="mn-step"><b>4 · Priorità</b> <span class="muted" style="font-size:12px">pianificate per prime, quando i manutentori non bastano per tutto</span>
  <details ${AP.prOpen==='z'?'open':''} ontoggle="MNX.apPr('z',this.open)"><summary style="cursor:pointer">Zone prioritarie: <b>${zTop(o.prioZ).length?e_(zTop(o.prioZ).map(z=>catPath(z)).join(', ')):'nessuna'}</b></summary><div style="columns:2;font-size:13px;margin-top:4px">${zoneTree().map(c=>`<label class="mn-chk" style="padding-left:${c.d*16}px"><input type="checkbox" ${o.prioZ.includes(c.id)?'checked':''} onchange="MNX.apPZ('${c.id}',this.checked)"> ${e_(c.nome)}</label>`).join('')||'<span class="muted">Nessuna zona definita</span>'}</div></details>
  <details ${AP.prOpen==='i'?'open':''} ontoggle="MNX.apPr('i',this.open)"><summary style="cursor:pointer">Impianti prioritari: <b id="apPIs">${o.prioI.length?o.prioI.map(id=>I(id)).filter(Boolean).map(i=>e_(i.cod)).join(', '):'nessuno'}</b></summary>
   <input type="search" placeholder="Cerca impianto…" style="width:100%;margin:6px 0" oninput="const q=this.value.toLowerCase();this.nextElementSibling.querySelectorAll('[data-q]').forEach(r=>r.hidden=!!q&&!r.dataset.q.includes(q))">
   <div style="max-height:240px;overflow:auto;font-size:13px">${M.imp.filter(i=>!i.dism).sort((a,b)=>(a.cod||'').localeCompare(b.cod||'')).map(i=>`<label class="mn-chk" data-q="${e_((i.cod+' '+i.nome+' '+(catPath(i.cat)||'')).toLowerCase())}"><input type="checkbox" ${o.prioI.includes(i.id)?'checked':''} onchange="MNX.apPI('${i.id}',this.checked)"> <span><b>${e_(i.cod)}</b> ${e_(i.nome)} <span class="muted">${e_(catPath(i.cat)||'')}</span></span></label>`).join('')}</div></details>
 </div>
 <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn" onclick="MNX.apSave()">Salva parametri</button><button class="btn pri" ${EPT.d?'':'disabled'} onclick="MNX.apRun()">Simula</button></div>`)}
function drawAPres(){const r=AP.res,o=AP.p;const by={};r.vis.forEach(v=>(by[v.data]=by[v.data]||[]).push(v));
 const tot=r.vis.reduce((t,v)=>t+v.ids.length,0),late=r.vis.filter(v=>v.late).length,sk={};r.skip.forEach(x=>(sk[x.why]=sk[x.why]||[]).push(x));
 ovl(`<div class="mn-oh"><h2>Proposta di pianificazione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="mn-info">${r.vis.length} fermi impianto · ${tot} procedure · dal ${fd(o.da)} al ${fd(o.a)}${late?` · <b style="color:var(--accent)">${late} oltre la scadenza</b>`:''}<br><span class="muted" style="font-size:12px">${o.maxT} per turno in programmata; max ${o.maxF} fermi al giorno. Il carico completo è nella pagina «Carico persone».</span></div>
 <div><b>Manutenzione aggiunta per persona</b><div class="row" style="gap:6px 14px;font-size:13px">${r.pers.map(x=>`<span>${e_(x.ep)} (${PPof(o,x.ep).pm}%): <b>${hh(r.carico[x.ep]||0)}</b></span>`).join('')}</div></div>
 <div class="mn-list">${Object.keys(by).sort().map(d=>`<div style="padding:6px 0;border-top:1px solid var(--line)"><b>${AP_GG[new Date(d+'T12:00:00').getDay()]} ${fd(d)}</b>${by[d].map(v=>{const i=I(v.imp);return `<div style="display:grid;grid-template-columns:90px 1fr auto;gap:8px;font-size:13px;padding:2px 0"><span>${AP_LAB[v.turno]}</span><span>${v.pr<2?'<b style="color:var(--warn)" title="'+(v.pr?'zona':'impianto')+' prioritario">★</b> ':''}${e_(i.cod)} · ${e_(i.nome)} <span class="muted">· ${e_(catPath(i.cat)||'senza zona')} · ${v.ids.length} proc. · ${v.min} min · scad. ${fd(v.due)}</span>${v.late?' <span style="color:var(--accent)">dopo la scadenza</span>':''}${v.ded<0?' <span style="color:var(--accent)">dedicato a '+e_(v.dedN.join(', '))+' (non disponibile)</span>':''}</span><span>${v.ded>0?'👤 ':''}${e_(v.man)}</span></div>`}).join('')}</div>`).join('')||'<div class="mn-empty muted">Niente da pianificare con questi parametri</div>'}</div>
 ${r.skip.length?`<details><summary style="cursor:pointer;color:var(--accent)">${r.skip.length} procedure non pianificate</summary><div style="font-size:13px">${Object.entries(sk).map(([k,l])=>`<div style="margin-top:6px"><b>${e_(k)}</b> (${l.length})<br><span class="muted">${l.slice(0,40).map(x=>e_(x.i.cod+' '+x.p.cod)).join(', ')}${l.length>40?'…':''}</span></div>`).join('')}</div></details>`:''}
 <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.apBack()">↺ Rifai con altri parametri</button><button class="btn pri" ${r.vis.length?'':'disabled'} onclick="MNX.apOk()">Conferma e pianifica</button></div>`)}
const hh=m=>(Math.round(m/6)/10).toString().replace('.',',')+' h';
// --- anomalie: manutenzioni pianificate con persona non in turno ---
function anomalie(){if(!EPT.d)return[];const t=tdy();return M.vis.filter(v=>v.data>=t&&v.man).map(v=>{const r=EPT.row(v.man);if(!r||EPT.idx(v.data)<0)return null;
 if(!M.att.some(a=>a.vis===v.id&&!a.chiusa))return null;const w=EPT.work(r,v.data);if(w&&(!v.turno||v.turno===w))return null;
 return{v,why:w?'in turno '+AP_LAB[w]+' invece di '+AP_LAB[v.turno]:(EPT.abs(r,v.data)||'riposo')}}).filter(Boolean)}
function anomH(){const L=anomalie();if(!L.length)return'';return `<div class="mn-info" style="border-left-color:var(--accent)"><b>${L.length} manutenzioni con il manutentore non disponibile</b>${L.slice(0,15).map(x=>{const i=I(x.v.imp);return `<div style="font-size:13px;cursor:pointer" onclick="MNX.visDett('${x.v.id}')">${fd(x.v.data)} · ${e_(i?i.cod+' '+i.nome:'')} · ${e_(x.v.man)}: <b>${e_(x.why)}</b></div>`}).join('')}${L.length>15?'<div class="muted">…</div>':''}</div>`}
// --- pagina «Carico persone» ---
async function vCar(){if(!isVw())return '<div class="panel muted">Pagina riservata al responsabile della manutenzione.</div>';await EPT.load();
 const o=apDef(),t=tdy();MN.car=MN.car||{da:t,sett:8};const C=MN.car;const lun=d=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()-((x.getDay()+6)%7));return isoL(x)};
 const w0=lun(C.da),W=[...Array(C.sett)].map((_,k)=>addD(w0,k*7));
 const rows=repRows(o).filter(r=>!PPof(o,r.ep).off);
 const cell=(r,w)=>{let ore=0,man=0,ass=0;for(let k=0;k<7;k++){const d=addD(w,k);if(EPT.work(r,d))ore+=8;else if(EPT.abs(r,d))ass++}
  M.att.forEach(a=>{if(a.due&&!a.chiusa&&a.due>=w&&a.due<=addD(w,6)&&sameP(a.man,r.ep))man+=minOf(PA(a)||{},o)/60});
  const q=PPof(o,r.ep),tg=ore*q.pm/100,pc=ore?Math.round(man/ore*100):0,col=!ore?'var(--off)':man>tg*1.1?'var(--accent)':man<tg*0.5&&q.prev?'var(--warn)':'var(--ok)';
  return `<td style="padding:4px 6px;border-left:1px solid var(--line);font-size:12px;white-space:nowrap"><div><b style="color:${col}">${String(Math.round(man*10)/10).replace('.',',')} h</b> manut.</div><div class="muted">${String(Math.round((ore-man)*10)/10).replace('.',',')} h supporto</div><div class="muted">${ore} h turno · ${pc}%${ass?` · <span style="color:var(--accent)">${ass} gg assente</span>`:''}</div></td>`};
 return `<div class="row" style="margin-bottom:10px"><button class="btn" onclick="MNX.syncT()">🔄 Sincronizza turni</button>${tAge()}</div>
 <div class="row" style="margin-bottom:10px"><label>Dalla settimana del <input type="date" value="${C.da}" onchange="MNX.car('da',this.value)"></label><label>Settimane <input type="number" min="1" max="26" value="${C.sett}" style="width:60px" onchange="MNX.car('sett',+this.value)"></label><span class="muted" style="font-size:12px">Reparto: ${e_(o.rep||'manutenzione')} · obiettivo per persona dai parametri della pianificazione automatica</span></div>
 ${!EPT.d?'<div class="mn-empty muted">Sincronizza i turni per vedere il carico.</div>':`<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%"><thead><tr><th style="text-align:left;padding:4px 6px">Persona</th>${W.map(w=>`<th style="padding:4px 6px;font-size:12px;border-left:1px solid var(--line)">${fd(w).slice(0,5)}</th>`).join('')}</tr></thead>
 <tbody>${rows.map(r=>{const q=PPof(o,r.ep);return `<tr style="border-top:1px solid var(--line)"><td style="padding:4px 6px"><b>${e_(r.ep)}</b><div class="muted" style="font-size:12px">${q.prev?q.pm+'% manut. / '+(100-q.pm)+'% supporto':'solo supporto'}${q.zone.length?' · '+e_(zoneTxt(q)):''}</div></td>${W.map(w=>cell(r,w)).join('')}</tr>`}).join('')||`<tr><td class="muted">Nessuna persona</td></tr>`}</tbody></table></div>
 <div class="muted" style="font-size:12px;margin-top:6px">Ore turno = giorni lavorati × 8 h. Manutenzione = durata delle procedure pianificate nella settimana. Supporto = il resto (guasti, cambi modello, produzione). Rosso: oltre l'obiettivo; giallo: meno della metà.</div>`}`}
const APX={
 async auto(){AP.p=apDef();AP.step='par';AP.res=null;AP.zOpen=null;await EPT.load(true);drawAP0()},
 syncT(){return syncTurni()},
 apSet(k,v){AP.p[k]=v;drawAP()},
 apArr(k,v,on){const l=AP.p[k].filter(x=>x!==v);if(on)l.push(v);if(k==='turni')l.sort((a,b)=>AP_WORK.indexOf(a)-AP_WORK.indexOf(b));AP.p[k]=l;drawAP()},
 apMap(n,v){AP.p.map={...AP.p.map,[n]:v};drawAP()},
 apX(i,c,on,el){const o=AP.p;if(c){const k=i+'|'+c;o.excC=o.excC.filter(x=>x!==k);if(on)o.excC.push(k)}else{o.excI=o.excI.filter(x=>x!==i);if(on)o.excI.push(i);const d=el&&el.closest('[data-q]');if(d)d.querySelectorAll('label+label input').forEach(x=>{x.disabled=on;if(on)x.checked=true;else x.checked=o.excC.includes(i+'|'+x.getAttribute('onchange').split("'")[3])})}
  const b=document.getElementById('apXs');if(b)b.textContent=o.excI.length+o.excC.length?o.excI.length+' impianti, '+o.excC.length+' macchine':'nessuno'},
 apDel(){const o=AP.p,E=apEsist(o);if(!E.L.length)return;if(MN.old||MN.noProc)return mt('Dati non modificabili ora: riprova');
  if(!confirm('Cancellare '+E.L.length+' manutenzioni pianificate dal '+fd(E.da)+' al '+fd(o.a)+'?\n\nLe procedure tornano da pianificare (le eventuali chiusure già fatte non vengono toccate).'))return;
  const ids=new Set(E.L.map(v=>v.id));M.att.filter(a=>ids.has(a.vis)).forEach(a=>LOG('Annullata',a,'manutenzione del '+fd(a.due)+' annullata · cancellazione pianificazione'));
  M.att=M.att.filter(a=>!ids.has(a.vis));M.vis=M.vis.filter(v=>!ids.has(v.id));saveM();mt('Cancellate '+E.L.length+' pianificazioni');drawAP()},
 apPr(k,on){if(on)AP.prOpen=k;else if(AP.prOpen===k)AP.prOpen=null},
 apXZ(id,on){const o=AP.p,ids=M.imp.filter(i=>!i.dism&&catDesc(id).has(i.cat)).map(i=>i.id);o.excI=o.excI.filter(x=>!ids.includes(x));if(on)o.excI.push(...ids);AP.prOpen='x';drawAP()},
 apPZ(id,on){const fam=[...catDesc(id)];let z=AP.p.prioZ.filter(y=>!fam.includes(y));if(on)z.push(...fam);else{let c=CAT(id);while(c&&c.par){const p_=c.par;z=z.filter(y=>y!==p_);c=CAT(p_)}}AP.p.prioZ=z;drawAP()},
 apPI(id,on){const l=AP.p.prioI.filter(x=>x!==id);if(on)l.push(id);AP.p.prioI=l;const s=document.getElementById('apPIs');if(s){s.textContent=l.length?l.map(x=>I(x)).filter(Boolean).map(i=>i.cod).join(', '):'nessuno'}else drawAP()},
 apD(ep){AP.dOpen=AP.dOpen===ep?null:ep;AP.zOpen=null;drawAP()},
 apDset(ep,id,on){const pp={...AP.p.pp},x={...(pp[ep]||{})};const l=(Array.isArray(x.ded)?x.ded:[]).filter(y=>y!==id);if(on)l.push(id);x.ded=l;pp[ep]=x;AP.p.pp=pp;
  const b=document.querySelector(`[onclick="MNX.apD('${ep.replace(/'/g,"\\'")}')"]`);if(b)b.textContent=(l.length?l.length+' imp.':'—')+' ✎'},
 apZ(ep){AP.dOpen=null;AP.zOpen=AP.zOpen===ep?null:ep;drawAP()},
 apZset(ep,id,on){const pp={...AP.p.pp},x={...(pp[ep]||{})};const fam=id==='*'?[]:[...catDesc(id)];let z=Array.isArray(x.zone)?x.zone.filter(y=>!fam.includes(y)):[];if(id==='*')z=[];else if(on)z.push(...fam);else{let c=CAT(id);while(c&&c.par){const p_=c.par;z=z.filter(y=>y!==p_);c=CAT(p_)}}x.zone=z;pp[ep]=x;AP.p.pp=pp;drawAP()},
 apPP(ep,k,v){const pp={...AP.p.pp},x={...(pp[ep]||{})};x[k]=v;pp[ep]=x;AP.p.pp=pp;drawAP()},
 apSave(){M.autoP=JSON.parse(JSON.stringify(AP.p));saveM();mt('Parametri salvati')},
 apRun(){const o=AP.p;if(!EPT.d)return mt('Sincronizza prima i turni');if(o.a<o.da)return mt('Il periodo non è valido');if(!o.turni.length||!o.gg.length)return mt('Scegli almeno un turno e un giorno');
  const r=apSim(o);if(!r.pers.length)return mt('Nessun manutentore disponibile per la preventiva');AP.res=r;AP.step='res';drawAP0()},
 apBack(){AP.step='par';drawAP0()},
 apOk(){const r=AP.res;if(!r||!r.vis.length)return;if(MN.old||MN.noProc)return mt('Dati non modificabili ora: riprova');let n=0,f=0;
  let fz=0;r.vis.forEach(x=>{const i=I(x.imp);if(!i||i.dism)return;if(!canImp(PPof(AP.p||M.autoP||{},x.man),i)){fz++;return}const ss=M.ass.filter(s=>x.ids.includes(s.id)&&!planned(s));if(!ss.length)return;
   const v={id:nid('v'),imp:x.imp,data:x.data,man:x.man,turno:x.turno,auto:true};M.vis.push(v);f++;
   ss.forEach(s=>{const p0=pend(s);let a;if(p0){p0.due=x.data;p0.vis=v.id;p0.man=x.man;a=p0}else a=newAtt(s,x.data,v.id,x.man);s.man=x.man;LOG(p0?'Ripianificata':'Pianificata',a,'il '+fd(x.data)+' ('+AP_LAB[x.turno]+') a '+x.man+' · pianificazione automatica');n++});
   if(!i.avviato)i.avviato=x.data});
  M.autoP=JSON.parse(JSON.stringify(AP.p));saveM();closeO();mt('Pianificati '+f+' fermi con '+n+' procedure'+(fz?' · '+fz+' fermi scartati: manutentore fuori dalle sue zone, rigenera la proposta':''))},
 car(k,v){MN.car[k]=v;draw()}
};
// ===== Simula manutenzioni passate (5 tocchi sul titolo; admin o responsabile manutenzione) =====
const offP=d=>[0,6].includes(new Date(d+'T12:00:00').getDay())||((typeof S!=='undefined'&&S.fest)||[]).includes(d);
const wkP=d=>{let x=d,g=0;while(g++<30&&offP(x))x=addD(x,1);return x};
// chi ha eseguito: la persona scelta, altrimenti un manutentore in turno quel giorno (stabilimento giusto), altrimenti uno a caso
function spMan(i,d,man){if(man)return man;const o=M.autoP||{},svC=M.cat.find(c=>!c.par&&/settimo/i.test(c.nome||'')),sv=!!(svC&&catDesc(svC.id).has(i.cat));
 const R=EPT.rows().filter(r=>isManR(r)&&r.ep&&!PPof(o,r.ep).off),rn=L=>L[Math.floor(Math.random()*L.length)];
 const L=R.filter(r=>EPT.work(r,d)&&EPT.sv(r,d)===sv&&canImp(PPof(o,r.ep),i));if(L.length)return rn(L).ep;
 const L2=R.filter(r=>canImp(PPof(o,r.ep),i));if(L2.length)return rn(L2).ep;const P2=PERS()||[];return P2.length?rn(P2):(me()||'Manutentore')}
function spTree(){const kids=par=>M.cat.filter(c=>(c.par||null)===(par||null)).sort((a,b)=>a.nome.localeCompare(b.nome));
 const imps=cid=>M.imp.filter(i=>!i.dism&&(i.cat||null)===(cid||null)).sort((a,b)=>String(a.cod).localeCompare(String(b.cod),'it',{numeric:true}));
 const imp=i=>`<label class="mn-chk" style="margin:2px 0"><input type="checkbox" data-i="${i.id}"> <span>🔧 <b>${e_(i.cod)}</b> ${e_(i.nome)}</span></label>`;
 const node=(c,d)=>{const inner=kids(c.id).map(k=>node(k,d+1)).join('')+imps(c.id).map(imp).join('');if(!inner)return'';
  return `<details ${d<1?'open':''} style="margin-left:${d?14:0}px"><summary style="cursor:pointer;padding:3px 0"><input type="checkbox" data-z="1" onclick="event.stopPropagation()" onchange="this.closest('details').querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=this.checked)"> 📁 ${e_(c.nome)}</summary><div style="margin-left:14px">${inner}</div></details>`};
 return kids(null).map(c=>node(c,0)).join('')+imps(null).map(imp).join('')}
async function spRun(){if(!isR())return mt('Solo admin o responsabile manutenzione');if(MN._sp)return;if(!MN.base||!M.proc.length)return mt('Dati non ancora caricati: riprova tra qualche secondo');
 const v=id=>(document.getElementById(id)||{}).value||'',da=v('spDa'),a=v('spA'),man=v('spMan'),est=!!(document.getElementById('spEst')||{}).checked,t=tdy();
 if(!da||!a||da>a)return mt('Date non valide');if(a>t)return mt('La data «al» non può essere dopo oggi');
 const ids=[...document.querySelectorAll('#mnOvl input[data-i]:checked')].map(x=>x.dataset.i);if(!ids.length)return mt('Scegli almeno un impianto');
 if(!confirm('Registrare come eseguite dal '+fd(da)+' al '+fd(a)+' le manutenzioni previste su '+ids.length+' impianti?'))return;
 MN._sp=1;mt('Simulazione in corso…');try{await EPT.load().catch(()=>{});
  const add={},upd=[],drop=new Set(),fI={};let n=0;
  for(const s of M.ass){if(!ids.includes(s.imp))continue;const p=P(s.proc);if(!p||p._miss||p.tipo==='evento'||!(+p.int)||(p.est&&!est))continue;const i=I(s.imp);if(!i||i.dism)continue;
   let d=!s.next||s.next<da?da:s.next,last=s.last,next=s.next,g=0,k=0;
   while(d<=a&&g++<400){const ch=wkP(d);if(ch>a)break;const mn=spMan(i,ch,man);
    (add[ch.slice(0,4)]=add[ch.slice(0,4)]||[]).push({id:nid('a'),sim:1,vis:null,ass:s.id,imp:s.imp,comp:s.comp||null,proc:s.proc,due:d,man:mn,ok:p.steps.map(()=>true),foto:p.steps.map(()=>[]),note:'Simulata (manutenzioni passate)',chiusa:ch,esec:mn,parziale:0,_imp:i.cod+' '+i.nome,_cat:null,_cmp:CMP(s),_pcod:p.cod,_pdesc:p.desc,_norma:p.norma||'',_steps:p.steps.map(x=>({t:x.t,foto:x.foto,i:x.i||''}))});
    last=ch;next=addM(p.tipo==='cal'?d:ch,p.int);d=next;k++;n++;if(!fI[i.id]||fI[i.id]>ch)fI[i.id]=ch}
   if(k){upd.push({id:s.id,last,next});M.att.forEach(x=>{if(x.ass===s.id&&!x.chiusa&&(!x.due||x.due<=a)&&!(x.ok||[]).some(Boolean))drop.add(x.id)})}}
  if(!n){MN._sp=0;return mt('Nessuna manutenzione da registrare nel periodo (procedure non ancora scadute o a evento)')}
  for(const y of Object.keys(add)){const arr=await storico(y,true);if(!arr)throw new Error('storico '+y+' non leggibile');if(JSON.stringify(arr.concat(add[y])).length>900000)throw new Error('lo storico del '+y+' supererebbe 1 MB')}
  for(const y of Object.keys(add).sort()){H[y].push(...add[y]);await saveYm(y);if(!(M.anni||[]).includes(y))(M.anni=M.anni||[]).push(y)}
  upd.forEach(u=>{const s=M.ass.find(x=>x.id===u.id);if(s){s.last=u.last;s.next=u.next;s.incompleto=null}});
  Object.entries(fI).forEach(([id,d])=>{const i=I(id);if(i&&(!i.avviato||i.avviato>d))i.avviato=d});
  if(drop.size){const vs=new Set(M.att.filter(x=>drop.has(x.id)&&x.vis).map(x=>x.vis));M.att=M.att.filter(x=>!drop.has(x.id));M.vis=M.vis.filter(v=>!vs.has(v.id)||M.att.some(x=>x.vis===v.id))}
  (M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Simulazione',att:null,imp:null,cod:'',man:null,txt:n+' manutenzioni registrate come eseguite dal '+fd(da)+' al '+fd(a)+' su '+ids.length+' impianti'+(drop.size?' · tolte '+drop.size+' attività aperte':'')});
  saveM();closeO();mt('✓ '+n+' manutenzioni registrate come eseguite'+(drop.size?' · '+drop.size+' attività aperte tolte':''))}
 catch(er){mt('Simulazione NON riuscita: '+(er.message||FB.err(er)))}finally{MN._sp=0}}
// ===== Excel «mai fatte»: esporta, compila fino a 5 date, reimporta =====
const MX_D=['Data 1','Data 2','Data 3','Data 4','Data 5'];
function mxDate(v){if(v==null||v==='')return null;if(v instanceof Date&&!isNaN(v))return isoL(new Date(v.getFullYear(),v.getMonth(),v.getDate(),12));
 if(typeof v==='number'){const d=new Date(Math.round((v-25569)*864e5));return isoL(new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),12))}
 const t=String(v).trim();let m=t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);if(m){const y=m[3].length===2?'20'+m[3]:m[3];return y+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')}
 m=t.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:'X'}
function mxRows(){return M.ass.filter(s=>{const p=P(s.proc),i=I(s.imp);return p&&!p._miss&&i&&!i.dism&&!s.last})}
async function mxImp(f){if(!isR())return mt('Solo admin o responsabile manutenzione');if(MN._mx)return;if(MN.old||MN.noProc||!MN.base||!M.proc.length)return mt('Dati non ancora caricati: riprova tra qualche secondo');
 let rows;try{const wb=XLSX.read(await f.arrayBuffer(),{cellDates:true});rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{raw:true,defval:''})}catch(er){return mt('File non leggibile: '+er.message)}
 const t=tdy(),add={},upd=[],err=[];let n=0;
 rows.forEach((r,k)=>{const s=M.ass.find(x=>x.id===String(r.ID||'').trim());const ds=MX_D.map(c=>mxDate(r[c])).filter(Boolean);if(!ds.length)return;
  if(!s){err.push('riga '+(k+2)+': ID non trovato');return}if(s.last){err.push('riga '+(k+2)+': già eseguita in Ergo Plan');return}
  if(ds.includes('X')){err.push('riga '+(k+2)+': data non valida');return}if(ds.some(d=>d>t)){err.push('riga '+(k+2)+': data futura');return}
  const p=P(s.proc),i=I(s.imp);if(!p||!i)return;const L=[...new Set(ds)].sort();const mn=String(r.Manutentore||'').trim()||null;
  L.forEach(ch=>{(add[ch.slice(0,4)]=add[ch.slice(0,4)]||[]).push({id:nid('a'),xls:1,vis:null,ass:s.id,imp:s.imp,comp:s.comp||null,proc:s.proc,due:ch,man:mn,ok:p.steps.map(()=>true),foto:p.steps.map(()=>[]),note:'',chiusa:ch,esec:mn||'',parziale:0,_imp:i.cod+' '+i.nome,_cat:null,_cmp:CMP(s),_pcod:p.cod,_pdesc:p.desc,_norma:p.norma||'',_steps:p.steps.map(x=>({t:x.t,foto:x.foto,i:x.i||''}))});n++});
  const last=L[L.length-1];upd.push({id:s.id,last,next:p.tipo==='evento'?s.next:addM(last,p.int),evt:p.tipo==='evento'?false:s.evt,first:L[0]})});
 if(!n)return mt('Nessuna data da importare'+(err.length?' · '+err.length+' righe scartate':''));
 if(!confirm('Importare '+n+' manutenzioni eseguite su '+upd.length+' procedure?'+(err.length?'\n\nScartate '+err.length+' righe:\n'+err.slice(0,12).join('\n'):'')+'\n\nLe scadenze vengono ricalcolate; le attività non iniziate pianificate prima della nuova scadenza vengono tolte (ripianificale con «Pianificazione automatica»).'))return;
 MN._mx=1;mt('Importazione in corso…');try{
  for(const y of Object.keys(add)){const arr=await storico(y,true);if(!arr)throw new Error('storico '+y+' non leggibile');if(JSON.stringify(arr.concat(add[y])).length>900000)throw new Error('lo storico del '+y+' supererebbe 1 MB')}
  for(const y of Object.keys(add).sort()){H[y].push(...add[y]);await saveYm(y);if(!(M.anni||[]).includes(y))(M.anni=M.anni||[]).push(y)}
  const drop=new Set();upd.forEach(u=>{const s=M.ass.find(x=>x.id===u.id);if(!s)return;s.last=u.last;s.next=u.next;s.evt=u.evt;s.incompleto=null;
   M.att.forEach(x=>{if(x.ass===s.id&&!x.chiusa&&!(x.ok||[]).some(Boolean)&&(!x.due||!s.next||x.due<s.next))drop.add(x.id)});const i=I(s.imp);if(i&&(!i.avviato||i.avviato>u.first))i.avviato=u.first});
  if(drop.size){const vs=new Set(M.att.filter(x=>drop.has(x.id)&&x.vis).map(x=>x.vis));M.att=M.att.filter(x=>!drop.has(x.id));M.vis=M.vis.filter(v=>!vs.has(v.id)||M.att.some(x=>x.vis===v.id))}
  (M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Import Excel',att:null,imp:null,cod:'',man:null,txt:n+' manutenzioni eseguite importate su '+upd.length+' procedure'+(drop.size?' · tolte '+drop.size+' attività aperte':'')});
  saveM();closeO();draw();mt('✓ '+n+' manutenzioni importate su '+upd.length+' procedure'+(drop.size?' · '+drop.size+' attività tolte':'')+' · ora lancia la Pianificazione automatica')}
 catch(er){mt('Importazione NON riuscita: '+(er.message||FB.err(er)))}finally{MN._mx=0}}

// ===== Ergo Plan Beta: simulazione =====
const offB=d=>typeof offD==='function'?offD(d):[0,6].includes(new Date(d+'T12:00:00').getDay());
const wkB=d=>{let x=d;while(offB(x))x=addD(x,1);return x};
const nxB=d=>wkB(addD(d,1));
const poolB=()=>{let p=(PERS()||[]).filter(x=>x&&!/yassine|alessandro/i.test(x));if(!p.length)p=[...new Set([...M.att.map(a=>a.man),...(M.fatte||[]).map(a=>a.esec||a.man)].filter(x=>x&&!/yassine|alessandro/i.test(x)))];return p.length?p:[me()||'Manutentore']};
const MINB=p=>(+p.min>0?+p.min:60);let CAPMIN=16*60;const capB=()=>CAPMIN=Math.round((+M.oreG>0?+M.oreG:16)*60);
const okB=()=>isR()&&MN.base&&MN.mainL&&!MN.noProc&&M.proc.length&&!MN.old;
// futuro: ogni procedura ha la sua prossima esecuzione pianificata. Una visita per impianto e mese, max 16 ore di lavoro al giorno (tempo stimato delle procedure, 60 min se manca; festivi esclusi)
function pianSim(){if(!okB())return -1;if(!EPT.d&&!MN._eptT){MN._eptT=1;EPT.load();return -1}capB();const t=tdy(),cnt={},cP={},oP=M.autoP||{},svC=M.cat.find(c=>!c.par&&/settimo/i.test(c.nome||'')),svZ=svC?catDesc(svC.id):new Set();
 const RW=EPT.d?EPT.rows().filter(r=>isManR(r)&&r.ep&&!PPof(oP,r.ep).off&&PPof(oP,r.ep).prev&&!/yassine|alessandro/i.test(r.ep)):[];
 // persona in turno quel giorno, nello stabilimento dell'impianto, abilitata alla zona, entro 8 ore
 const who=(i,d,mins)=>{const L=RW.filter(r=>{const w=EPT.work(r,d);if(!w||EPT.sv(r,d)!==svZ.has(i.cat)||!canImp(PPof(oP,r.ep),i))return false;const u=cP[r.ep+'|'+d]||0;return !u||u+mins<=480});if(!L.length)return null;const mn=Math.min(...L.map(r=>cP[r.ep+'|'+d]||0)),L2=L.filter(r=>(cP[r.ep+'|'+d]||0)===mn),r=L2[Math.floor(Math.random()*L2.length)];return{ep:r.ep,t:EPT.work(r,d)}};
 M.vis.forEach(v=>{if(v.data>t&&v.man){const m=M.att.filter(a=>a.vis===v.id).reduce((s,a)=>{const p=PA(a);return s+(p?MINB(p):60)},0);cP[v.man+'|'+v.data]=(cP[v.man+'|'+v.data]||0)+m}});
 M.att.forEach(a=>{if(a.due&&a.due>t){const p=PA(a);cnt[a.due]=(cnt[a.due]||0)+(p?MINB(p):60)}});
 const L=[];let n=0;
 for(const s of M.ass){const p=P(s.proc);if(!p||p._miss)continue;const i=I(s.imp);if(!i||i.dism||planned(s))continue;
  if(p.tipo==='evento'){if(!s.evt)continue;L.push({s,d:nxB(t)});continue}if(!(+p.int))continue;
  L.push({s,d:wkB(s.next&&s.next>t?s.next:addD(t,1))})}
 const G={};L.forEach(x=>{const k=x.s.imp+'|'+x.d.slice(0,7);(G[k]=G[k]||[]).push(x)});
 Object.values(G).map(g=>({g,d:g.map(x=>x.d).sort()[0]})).sort((a,b)=>a.d<b.d?-1:1).forEach(({g,d})=>{
  const mins=g.reduce((a,x)=>a+MINB(P(x.s.proc)),0),im=I(g[0].s.imp);let w=null,k=0;while(k++<120){if(!((cnt[d]||0)>0&&(cnt[d]||0)+mins>CAPMIN)&&(!RW.length||(w=who(im,d,mins))))break;d=nxB(d)}
  cnt[d]=(cnt[d]||0)+mins;if(w)cP[w.ep+'|'+d]=(cP[w.ep+'|'+d]||0)+mins;const v={id:nid('v'),imp:g[0].s.imp,data:d,man:w?w.ep:(RW.length?null:poolB()[Math.floor(Math.random()*poolB().length)]),turno:w?w.t:undefined};if(!v.turno)delete v.turno;M.vis.push(v);
  v.sim=1;g.forEach(({s})=>{const r=pend(s);if(r){r.due=d;r.vis=v.id;r.man=v.man;r.sim=1}else newAtt(s,d,v.id,v.man).sim=1;s.man=v.man;n++})});
 M.imp.forEach(i=>{if(!i.dism&&!i.avviato)i.avviato=M.simDa||t});
 M.planD=t;(M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Simulazione',att:null,imp:null,cod:'',man:null,txt:n+' attività pianificate'});return n}
// passato: chiusure simulate fino a oggi, distribuite in modo uniforme sui giorni lavorativi (escluse fornitore ed evento)
async function simula(man){const sA=M.noSim?null:M.simA;
 if(MN._sim)return;if(!isR())return man&&mt('Solo il responsabile manutenzione può aggiornare la simulazione');
 if(!okB())return man&&mt('Dati non ancora caricati: riprova tra qualche secondo');
 const t=tdy();if(man){const o=prompt('Ore di manutenzione al giorno (attuale: '+(+M.oreG>0?M.oreG:16)+')',String(+M.oreG>0?M.oreG:16));if(o===null)return;const h=parseFloat(String(o).replace(',','.'));if(!(h>0&&h<=200))return mt('Numero di ore non valido');M.oreG=h;
  const fut=confirm('Pianificare anche le manutenzioni future?\n\nOK = sì, con i manutentori in turno (turni e ferie)\nAnnulla = no, solo le manutenzioni passate');
  if(!fut){M.simFut=0;const n0=M.att.length;M.att=M.att.filter(a=>!(a.sim&&a.due&&a.due>t&&!a.ok.some(Boolean)));M.vis=M.vis.filter(v=>!v.sim||M.att.some(a=>a.vis===v.id));if(sA===t){saveM();refresh();return mt('Futuro non pianificato'+(n0-M.att.length?': tolte '+(n0-M.att.length)+' attività simulate':''))}}else M.simFut=1;
  await EPT.load().catch(()=>{});
  if(fut&&sA===t&&M.planD===t&&confirm('Ripianificare il futuro con '+h+' ore al giorno?\n(le attività pianificate dalla simulazione vengono ricalcolate)')){M.att=M.att.filter(a=>!(a.sim&&a.due&&a.due>t&&!a.ok.some(Boolean)));M.vis=M.vis.filter(v=>!v.sim||M.att.some(a=>a.vis===v.id));const k=pianSim();saveM();refresh();return mt('Ripianificate '+k+' attività con '+h+' ore al giorno')}
  if(sA===t&&M.planD===t&&fut){if(confirm('Simulazione già aggiornata a oggi.\n\nVuoi RIPARTIRE DA ZERO? La Beta viene cancellata e ricopiata da Ergo Plan, poi la simulazione viene rifatta.'))(FB.betaReset?FB.betaReset():Promise.reject(new Error('pagina non aggiornata, ricaricala e riprova'))).catch(er=>alert('Reset non riuscito: '+(er.message||FB.err(er))));return}
  if(sA!==t&&!confirm(sA?'Aggiornare la simulazione dal '+fd(sA)+' a oggi?':'Eseguire la simulazione degli ultimi 12 mesi?'))return}
 MN._sim=1;try{
 if(sA===t){const k=pianSim();saveM();refresh();return mt('Simulazione: '+k+' attività pianificate (manutentori in turno)')}
 capB();const first=!sA,from=first?addM(t,-12):addD(sA,1),pool=poolB(),rnd=()=>pool[Math.floor(Math.random()*pool.length)];
 const AS=JSON.parse(JSON.stringify(M.ass)),IM=JSON.parse(JSON.stringify(M.imp)),II=id=>IM.find(x=>x.id===id);
 const Q=[];
 for(const s of AS){const p=P(s.proc);if(!p||p._miss||p.est||p.tipo==='evento'||!(+p.int))continue;const i=II(s.imp);if(!i||i.dism)continue;
  const pa=M.att.find(a=>a.ass===s.id);if(pa&&pa.due&&pa.due>=t)continue;
  let d=s.next&&s.next>=from?s.next:null;
  if(!d){const span=Math.max(1,Math.min(Math.round(p.int*30.4),365));d=first?addD(from,Math.floor(Math.random()*span)):from}
  if(d<=t)Q.push({s,p,i,d,pa})}
 // capacità giornaliera: quanto basta per distribuire il carico in modo uniforme
 const cnt={},add={},drop=new Set();let n=0;
 while(Q.length){Q.sort((a,b)=>a.d<b.d?-1:1);const q=Q[0];const mi=MINB(q.p);let ch=wkB(q.d<from?from:q.d);while((cnt[ch]||0)+mi>CAPMIN)ch=nxB(ch);
  if(ch>t){Q.shift();continue}cnt[ch]=(cnt[ch]||0)+mi;const {s,p,i}=q,mn=rnd();
  (add[ch.slice(0,4)]=add[ch.slice(0,4)]||[]).push({id:nid('a'),sim:1,vis:null,ass:s.id,imp:s.imp,comp:s.comp||null,proc:s.proc,due:q.d,man:mn,ok:p.steps.map(()=>true),foto:p.steps.map(()=>[]),note:'',chiusa:ch,esec:mn,parziale:0,_imp:i.cod+' '+i.nome,_cat:null,_cmp:CMP(s),_pcod:p.cod,_pdesc:p.desc,_norma:p.norma||''});
  s.last=ch;s.incompleto=null;s.next=addM(p.tipo==='cal'?q.d:ch,p.int);if(!i.avviato||i.avviato>ch)i.avviato=ch;if(q.pa)drop.add(q.pa.id);n++;
  if(s.next<=t)q.d=s.next;else Q.shift()}
 for(const y of Object.keys(add)){const arr=await storico(y,true);if(!arr)throw new Error('storico '+y+' non leggibile');
  {const all=arr.concat(add[y]),g={};all.forEach(a=>{const k=String(a.chiusa).slice(5,7);g[k]=(g[k]||0)+JSON.stringify(a).length});if(Math.max(...Object.values(g))>900000)throw new Error('lo storico di un mese del '+y+' supererebbe 1 MB')}}
 for(const y of Object.keys(add).sort()){const arr=H[y];arr.push(...add[y]);await saveYm(y);if(!(M.anni||[]).includes(y))(M.anni=M.anni||[]).push(y)}
 M.ass=AS;M.imp=IM;if(first)M.simDa=from;
 if(drop.size){M.att=M.att.filter(a=>!drop.has(a.id));M.vis=M.vis.filter(v=>M.att.some(a=>a.vis===v.id))}
 M.simA=t;delete M.noSim;(M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Simulazione',att:null,imp:null,cod:'',man:null,txt:n+' attività simulate dal '+fd(from)+' al '+fd(t)+' (max '+(CAPMIN/60)+' ore al giorno)'});
 const np=M.simFut?pianSim():-1;saveM();refresh();mt('Simulazione: '+n+' attività fatte dal '+fd(from)+' a oggi'+(M.simFut?', '+Math.max(np,0)+' pianificate':', futuro non pianificato'))}
 catch(er){mt('Simulazione NON riuscita: '+(er.message||FB.err(er)))}finally{MN._sim=0}}
window.MNX={betaMenu(){if(!isR())return mt('Solo il responsabile manutenzione');ovl('<div class="mn-oh"><h2>Ergo Plan Beta</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><button class="btn" onclick="MNX.close();MNX.simula(true)">Simulazione ultimi 12 mesi: aggiorna a oggi (futuro facoltativo)</button><button class="btn" onclick="MNX.spOpen()">Simula manutenzioni passate (date e impianti)</button><button class="btn" onclick="MNX.close();MNX.betaBack()">↺ Torna a Ergo Plan (senza simulazione)</button>')},betaBack(){if(!isR())return mt('Solo il responsabile manutenzione');if(!confirm('Tornare alla situazione attuale di Ergo Plan?\n\nTutti i dati della Beta (pianificazioni, chiusure, prove) vengono cancellati e ricopiati da Ergo Plan, senza simulazione. Ergo Plan non viene toccato.'))return;try{localStorage.setItem('epBetaNoSim','1')}catch(e){}(FB.betaReset?FB.betaReset():Promise.reject(new Error('ricarica la pagina e riprova'))).catch(er=>alert('Non riuscito: '+(er.message||FB.err(er))))},simula,mxOpen(){if(!isR())return mt('Solo admin o responsabile manutenzione');const n=mxRows().length;
  ovl(`<div class="mn-oh"><h2>Esportazione / Importazione Excel</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="muted" style="font-size:13px">1) Scarica l'elenco delle ${n} procedure mai eseguite. 2) Compila fino a 5 date di manutenzione già fatte (Data 1…Data 5, gg/mm/aaaa; le vuote si ignorano; non modificare la colonna ID). 3) Importa il file: le date vanno nello storico, le scadenze si ricalcolano e la Pianificazione automatica pianifica le prossime.</div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.mxXls()">⇩ Scarica Excel</button><label class="btn pri" style="cursor:pointer">⇧ Importa Excel compilato<input type="file" accept=".xlsx,.xls" hidden onchange="this.files[0]&&MNX.mxImp(this.files[0]);this.value=''"></label></div>`)},
 async mxXls(){if(!isR())return mt('Solo admin o responsabile manutenzione');
  if(!window.ExcelJS){try{await new Promise((ok,ko)=>{const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';sc.onload=ok;sc.onerror=ko;document.head.appendChild(sc)})}catch(e){return mt('Excel non disponibile')}}
  const L=mxRows().map(s=>{const p=P(s.proc),i=I(s.imp);return{ID:s.id,Zona:catPath(i.cat)||'',Impianto:i.cod,'Nome impianto':i.nome,Componente:CMP(s),Procedura:p.cod,Descrizione:p.desc,Frequenza:p.tipo==='evento'?'a evento':p.int+' mesi'}})
  .sort((a,b)=>(a.Zona+a.Impianto).localeCompare(b.Zona+b.Impianto,'it',{numeric:true})||String(a.Procedura).localeCompare(String(b.Procedura)));
  if(!L.length)return mt('Nessuna manutenzione mai fatta');
  const man=[...new Set(PERS()||[])].sort(),wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Mai fatte'),el=wb.addWorksheet('Manutentori');el.state='hidden';man.forEach((m,k)=>el.getCell('A'+(k+1)).value=m);
  const H=['ID','Zona','Impianto','Nome impianto','Componente','Procedura','Descrizione','Frequenza','Manutentore',...MX_D],W=[8,28,10,28,14,10,40,10,18,12,12,12,12,12];
  ws.columns=H.map((h,k)=>({header:h,key:h,width:W[k]}));ws.getColumn(1).hidden=true;ws.getRow(1).font={bold:true};ws.views=[{state:'frozen',ySplit:1}];
  L.forEach(o=>ws.addRow(o));const f='Manutentori!$A$1:$A$'+Math.max(1,man.length);
  for(let r=2;r<=L.length+1;r++){if(man.length)ws.getCell(r,9).dataValidation={type:'list',allowBlank:true,formulae:[f]};for(let c=10;c<=14;c++){const x=ws.getCell(r,c);x.numFmt='dd/mm/yyyy';x.dataValidation={type:'date',operator:'greaterThan',allowBlank:true,formulae:[new Date(2000,0,1)]}}}
  const b=await wb.xlsx.writeBuffer(),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([b],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download='Manutenzioni_mai_fatte_'+tdy()+'.xlsx';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)},mxImp,
 tapMenu(){if(!isR())return mt('Solo admin o responsabile manutenzione');MNX.spOpen()},
 spOpen(){if(!isR())return;const t=tdy(),q=s=>e_(s);
  ovl(`<div class="mn-oh"><h2>Simula manutenzioni passate</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="muted" style="font-size:13px">Gli impianti scelti risultano manutenuti nel periodo con le procedure previste (ogni procedura alla sua frequenza, giorni lavorativi). Le procedure a evento non sono incluse.</div>
  <div class="evf"><label>Dal<input type="date" id="spDa" max="${t}" value="${addM(t,-12)}"></label><label>Al<input type="date" id="spA" max="${t}" value="${t}"></label>
  <label>Eseguite da<select id="spMan"><option value="">Manutentore in turno quel giorno</option>${(PERS()||[]).map(p=>`<option>${q(p)}</option>`).join('')}</select></label></div>
  <label class="mn-chk"><input type="checkbox" id="spEst"> <span>Includi le procedure con fornitore esterno 🏢</span></label>
  <div class="row"><b>Impianti</b><button class="btn sm" onclick="document.querySelectorAll('#spTr input').forEach(x=>x.checked=true)">Tutti</button><button class="btn sm" onclick="document.querySelectorAll('#spTr input').forEach(x=>x.checked=false)">Nessuno</button></div>
  <div id="spTr" style="max-height:340px;overflow:auto;font-size:14px;border:1px solid var(--line,#ddd);border-radius:8px;padding:6px">${spTree()||'<span class="muted">Nessun impianto</span>'}</div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.spRun()">Simula</button></div>`)},spRun,

 // --- eliminazioni dalla pianificazione
 elimina(id){const a=M.att.find(x=>x.id===id);if(!a)return;const p=PA(a),s0=a.ass&&M.ass.find(x=>x.id===a.ass),pp=s0&&P(s0.proc);
  ovl(`<div class="mn-oh"><h2>Eliminare l'attività?</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(p.cod)} · ${e_(p.desc)}</b><div class="muted">${INOME(a)?e_(INOME(a))+' · ':''}${a.due?fd(a.due):'da ripianificare'} · 👤 ${e_(a.man||'senza nome')}</div></div>
  <div class="muted" style="font-size:13px">L'attività viene tolta da calendario, liste e persone, con passi spuntati, foto e note.</div>
  ${pp&&pp.tipo!=='evento'?`<label class="mn-chk"><input type="checkbox" id="mnElSk" checked> <span>Salta anche questa scadenza: la procedura tornerà da pianificare tra ${pp.int} mesi (${fd(addM(tdy(),pp.int))}). Se togli la spunta torna subito in «Da pianificare».</span></label>`:''}
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" style="background:#b4235a;border-color:#b4235a" onclick="MNX.eliminaOk('${id}')">Elimina</button></div>`)},
 eliminaOk(id){const a=M.att.find(x=>x.id===id);if(!a)return closeO();const sk=document.getElementById('mnElSk');const s0=a.ass&&M.ass.find(x=>x.id===a.ass);
  LOG('Eliminata',a,(a.due?'era pianificata il '+fd(a.due):'era da ripianificare')+(a.man?' (di '+a.man+')':'')+(sk&&sk.checked?' · scadenza saltata':''));
  if(s0&&sk&&sk.checked)skipAss(s0);
  (a.foto||[]).flat().forEach(f=>window.FBM.delBlob&&window.FBM.delBlob('manutFoto',f).catch(()=>{}));
  M.att=M.att.filter(x=>x.id!==id);if(a.vis&&!M.att.some(x=>x.vis===a.vis))M.vis=M.vis.filter(v=>v.id!==a.vis);
  M.ric=(M.ric||[]).filter(r=>r.att!==id||r.buy||isNt(r));saveM();closeO();mt('Attività eliminata')},
 salta(imp){const i=I(imp),st=impStatus(imp);const l=M.ass.filter(s=>s.imp===imp&&!planned(s)&&!pend(s)&&(st.mai||['r','g'].includes(assStatus(s)[2])));
  if(!l.length)return mt('Nessuna procedura da pianificare su questo impianto');
  ovl(`<div class="mn-oh"><h2>Eliminare da «Da pianificare»</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(i.cod)} · ${e_(i.nome)}</b></div>
  <div class="muted" style="font-size:13px">Le procedure scelte saltano questa scadenza: tornano da pianificare alla prossima (procedure «a evento»: al prossimo evento registrato). Le procedure restano sui componenti.</div>
  <div class="mn-checks">${l.map(s=>{const p=P(s.proc);return `<label class="mn-chk"><input type="checkbox" data-sk="${s.id}" checked> <span>${e_(p.cod)} · ${e_(p.desc)}${CMP(s)?' · '+e_(CMP(s)):''} <span class="muted">(${p.tipo==='evento'?'a evento':'prossima: '+fd(addM(tdy(),p.int))})</span></span></label>`}).join('')}</div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" style="background:#b4235a;border-color:#b4235a" onclick="MNX.saltaOk('${imp}')">Elimina le scelte</button></div>`)},
 saltaOk(imp){const ids=[...document.querySelectorAll('[data-sk]')].filter(x=>x.checked).map(x=>x.dataset.sk);if(!ids.length)return closeO();const i=I(imp);
  ids.forEach(id=>{const s=M.ass.find(x=>x.id===id);if(!s)return;skipAss(s);const p=P(s.proc);(M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Saltata',att:null,imp,cod:p.cod+' '+p.desc,man:null,txt:'scadenza eliminata da «Da pianificare»'})});
  if(i&&!i.avviato)i.avviato=tdy();saveM();closeO();mt(ids.length+' procedure tolte da «Da pianificare»')},
 async modFatta(y,id){const arr=await storico(y,true),c=arr.find(x=>x.id===id);if(!c)return mt('Intervento non trovato');const st=c._steps||P(c.proc)?.steps||[];
  ovl(`<div class="mn-oh"><h2>Modifica intervento fatto</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(c._pcod)} · ${e_(c._pdesc)}</b><div class="muted">eseguito il ${fd(c.chiusa)}${c._imp?' · '+e_(c._imp):''} (la data non cambia)</div></div>
  <div class="evf"><label>Eseguita da<select id="mnMfE">${[...new Set([...PERS(),c.esec,'Fornitore esterno'])].filter(Boolean).map(n=>`<option ${n===c.esec?'selected':''}>${e_(n)}</option>`).join('')}</select></label></div>
  ${st.length?`<div><b>Passi</b>${st.map((x,k)=>`<label class="mn-chk" style="display:flex;margin-top:4px"><input type="checkbox" class="mnMfK" ${c.ok[k]?'checked':''}> ${k+1}. ${e_(x.t)}</label>`).join('')}</div>`:''}
  <div class="evf"><label>Note<textarea id="mnMfN" rows="4">${e_(c.note||'')}</textarea></label></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.modFattaOk('${y}','${id}')">Salva</button></div>`)},
 async modFattaOk(y,id){const g=x=>document.getElementById(x),esec=g('mnMfE').value,note=g('mnMfN').value,ks=[...document.querySelectorAll('.mnMfK')].map(x=>x.checked);
  const arr=await storico(y,true),c=arr.find(x=>x.id===id);if(!c)return closeO();
  c.esec=esec;c.note=note;if(ks.length)c.ok=c.ok.map((v,k)=>k<ks.length?ks[k]:v);c.mod=tdy();c.modDa=me();
  try{await saveYm(y)}catch(er){return mt('Modifica non salvata: '+FB.err(er))}
  const f=(M.fatte||[]).find(x=>x.id===id);if(f)f.esec=esec;(M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Modificata',att:id,imp:c.imp||null,cod:(c._pcod||'')+' '+(c._pdesc||''),man:c.man||null,txt:'intervento del '+fd(c.chiusa)+' modificato (data invariata)'});
  saveM();closeO();mt('Intervento modificato')},
 async elFatta(y,id){const arr=await storico(y,true),c=arr.find(x=>x.id===id);if(!c)return mt('Intervento non trovato');
  ovl(`<div class="mn-oh"><h2>Eliminare l'intervento fatto?</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(c._pcod)} · ${e_(c._pdesc)}</b><div class="muted">${fd(c.chiusa)}${c._imp?' · '+e_(c._imp):''} · 👤 ${e_(c.esec)}</div></div>
  <div class="muted" style="font-size:13px">L'intervento sparisce dallo storico e dalle «Fatte». La procedura torna alla scadenza che aveva prima di questa chiusura.</div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" style="background:#b4235a;border-color:#b4235a" onclick="MNX.elFattaOk('${y}','${id}')">Elimina</button></div>`)},
 async elFattaOk(y,id){const arr=await storico(y,true),c=arr.find(x=>x.id===id);if(!c)return closeO();
  try{H[y]=arr.filter(x=>x.id!==id);await saveYm(y)}catch(er){return mt('Non eliminato: '+FB.err(er))}
  const s0=c.ass&&M.ass.find(x=>x.id===c.ass);if(s0&&c._prev&&s0.last===c.chiusa)Object.assign(s0,c._prev);
  M.ric=(M.ric||[]).filter(r=>!(r.att===id&&r.stato!=='ok'&&!r.arch));(M.ric||[]).forEach(r=>{if(r.chAtt===id){r.arch=null;r.archDa=null;r.chAtt=null;r.chY=null}});
  M.fatte=(M.fatte||[]).filter(x=>x.id!==id);(M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Eliminata',att:id,imp:c.imp||null,cod:(c._pcod||'')+' '+(c._pdesc||''),man:c.man||null,txt:'intervento fatto il '+fd(c.chiusa)+' eliminato dallo storico'});
  saveM();closeO();mt('Intervento eliminato'+(c.seg?' · segnalazione riaperta':''))},
 async diag(){const sz=o=>Math.round(new Blob([JSON.stringify(o||{})]).size/1024)+' KB';const {proc,...rest}=M;
  const mans={};M.att.filter(a=>a.due).forEach(a=>{const k=a.man||'(senza nome)';mans[k]=(mans[k]||0)+1});
  let srv='—';try{const d=await window.FBM.getMain();const l=(d&&d.att||[]).filter(a=>a.due);const sm={};l.forEach(a=>{const k=a.man||'(senza nome)';sm[k]=(sm[k]||0)+1});srv=`${sz(d)} · ${l.length} attività pianificate<br>${Object.entries(sm).map(([k,v])=>e_(k)+': '+v).join('<br>')||'nessuna'}`}catch(er){srv='lettura non riuscita: '+e_(FB.err(er))}
  ovl(`<div class="mn-oh"><h2>Diagnostica manutenzione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="mn-step" style="font-size:13px;line-height:1.6"><b>Versione:</b> ${e_(myV())} · <b>Utente:</b> «${e_(me())}» · <b>Responsabile manutenzione:</b> ${isR()?'sì':'no'}<br>
  <b>Dati principali in memoria:</b> ${sz(rest)} (limite 1024 KB) · <b>Procedure:</b> ${sz({proc})} (${M.proc.length}) ${MN.procErr?' · errore: '+e_(MN.procErr):''}<br>
  <b>Documenti impianti:</b> ${M.imp.reduce((n,i)=>n+(i.docs||[]).length,0)} · ${Math.round(M.imp.reduce((n,i)=>n+(i.docs||[]).reduce((m,d)=>m+(d.size||0),0),0)/1024)} KB · <b>Documenti procedure:</b> ${docList().length} · ${Math.round(docList().reduce((m,d)=>m+(d.size||0),0)/1024)} KB (spazio Firebase gratuito 1 GB)<br>
  <b>Ultimo salvataggio:</b> ${MN.sv?`${MN.sv.t} · ${Math.round(MN.sv.b/1024)} KB · ${e_(MN.sv.st)}`:'nessuno da questa apertura'}<br>
  <b>Attività pianificate qui:</b> ${M.att.filter(a=>a.due).length}<br>${Object.entries(mans).map(([k,v])=>'«'+e_(k)+'»: '+v).join('<br>')}<br>
  <b>Sul server adesso:</b> ${srv}</div><div class="muted" style="font-size:12px">Fai uno screenshot di questa finestra (sul tuo PC e sul telefono del manutentore).</div>`)},
 f(k,v){MN.f[k]=v;draw()},uF(v){MN.uF=v;draw()},pzX(d,k,on){const x=pzX(d),i=x.indexOf(k);if(on&&i>=0)x.splice(i,1);if(!on&&i<0)x.push(k);draw()},pzAll(d,on){const x=pzX(d);x.length=0;if(!on)((MN._pzK||{})[d]||[]).forEach(k=>x.push(k));draw()},pzReset(){MN.pzX={};draw()},tabS(k){MN.f.per='';MN.f.stato=k;draw()},pz(v){MN.pz=v||'';draw()},sortI(v){MN.sortI=v;draw()},q(v){MN.f.q=v;MN.focus='mnQ';draw()},reset(){MN.f={imp:'',stato:'',man:'',proc:'',q:'',da:'',a:''};draw()},
 anno(v){MN.anno=v;draw()},close:closeO,impDett,
 catAdd(par){const c={id:nid('k'),nome:par?'Nuovo sotto-livello':'Nuovo livello',par:par||null};M.cat.push(c);saveM();draw();setTimeout(()=>{const x=[...document.querySelectorAll('.mn-catr input')].find(e=>e.value===c.nome);if(x){x.focus();x.select()}},30)},
 catRen(id,v){if(v.trim()){CAT(id).nome=v.trim();saveM()}},
 catDel(id,ok){const c=CAT(id);if(!c)return;const k=catKids(id),u=M.imp.filter(i=>i.cat===id);
  if((k.length||u.length)&&!ok)return ovl(`<div class="mn-oh"><h2>Eliminare «${e_(c.nome)}»?</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="muted" style="font-size:13px">${k.length?k.length+' sotto-livelli':''}${k.length&&u.length?' e ':''}${u.length?u.length+' impianti':''} passano a «${e_(c.par?catPath(c.par):'senza zona')}». Nessun impianto viene eliminato.</div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.catDel('${id}',1)">Elimina</button></div>`);
  const par=c.par||null;k.forEach(x=>x.par=par);u.forEach(i=>i.cat=par);M.cat=M.cat.filter(x=>x.id!==id);saveM();closeO();draw();mt('Livello eliminato')},
 newLib(){ovl(`<div class="mn-oh"><h2>Altra attività</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="muted" style="font-size:13px">Riparazioni, messe a punto o lavori fuori dal piano di manutenzione. L'impianto è facoltativo.</div>
 <div class="evf"><label>Titolo<input id="mnLT" placeholder="es. Riparazione porta sezionale"></label><label>Data<input type="date" id="mnLD" value="${tdy()}"></label><label>Assegnata a<select id="mnLM"><option value="">Da assegnare</option>${PERS().map(p=>`<option>${e_(p)}</option>`).join('')}</select></label>${impTree('Impianto (facoltativo)','mnLI','',null,'— nessuno —')}</div>
 <div class="evf"><label>Descrizione<textarea id="mnLX" rows="3" placeholder="Cosa c'è da fare"></textarea></label></div>
 <div class="evf"><label>Passi da confermare (facoltativi, uno per riga)<textarea id="mnLS" rows="3"></textarea></label></div>
 <label class="mn-chk"><input type="checkbox" id="mnLF"> Richiedi una foto del lavoro eseguito</label>
 <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.newLibOk()">Crea attività</button></div>`)},
 newLibOk(){const g=k=>document.getElementById(k).value.trim();const t=g('mnLT');if(!t)return mt('Scrivi il titolo');
  let steps=g('mnLS').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>({t:x,foto:false}));if(!steps.length)steps=[{t:'Lavoro eseguito',foto:false}];if(document.getElementById('mnLF').checked)steps.push({t:'Foto del lavoro eseguito',foto:true});
  const a={id:nid('a'),vis:null,ass:null,imp:g('mnLI')||null,comp:null,proc:null,free:{titolo:t,desc:g('mnLX'),steps},due:g('mnLD')||tdy(),man:g('mnLM')||null,ok:steps.map(()=>false),foto:steps.map(()=>[]),note:''};
  M.att.push(a);LOG('Creata',a,'il '+fd(a.due)+(a.man?' a '+a.man:' senza nome'));saveM();closeO();mt('Attività creata'+(a.man?' e assegnata a '+a.man:''))},
 // --- Intervento non programmato (v2.11.0)
 segChiudi(id){const r=M.ric.find(y=>y.id===id);if(!r||r.arch)return mt('Segnalazione non trovata o già chiusa');if(!I(r.imp))return mt('Impianto della segnalazione non trovato');
  MN.np={seg:id,imp:r.imp,el:r.comp||'',data:tdy(),caus:'',ass:'',desc:'Segnalazione: '+(r.desc||'')+(r.da?' (da '+r.da+' il '+fd(r.data)+')':'')+'\n',ric:!isNt(r)?[{cod:'',desc:r.desc||'',q:Number(String(r.qta||'1').replace(',','.'))||1,buy:false}]:[],ore:'',oreImp:'',oreEl:''};drawNP()},
 np(imp){const i0=imp&&I(imp);MN.np={imp:imp||'',el:'',data:tdy(),caus:'',ass:'',desc:'',ric:[],ore:'',oreImp:'',oreEl:''};drawNP()},
 itTg(h){const t=document.getElementById(h+'_t');if(t)t.style.display=t.style.display==='none'?'block':'none'},
 itOp(el){const b=el.nextElementSibling,o=b.style.display==='none';b.style.display=o?'block':'none';el.firstElementChild.textContent=o?'▾':'▸'},
 itPk(h,el){const v=el.dataset.it||'',inp=document.getElementById(h),t=document.getElementById(h+'_t'),b=document.getElementById(h+'_b');inp.value=v;if(b)b.firstElementChild.textContent=el.textContent.replace(/^\S+\s/,'');if(t){t.style.display='none';t.querySelectorAll('[data-it]').forEach(x=>{const on=x===el;x.style.background=on?'var(--info)':'';x.style.color=on?'#fff':'';x.style.fontWeight=on?'600':''})}if(ITCB[h])ITCB[h](v)},
 npSet(k,v){const n=MN.np;n[k]=v;if(k==='imp'){n.ass='';n.el='';n.oreEl=''}if(k==='el'){n.ass='';n.oreEl=''}if(k==='imp'||k==='caus'||k==='el')drawNP()},
 npComp(id,v){MN.np.comp[id]=v},
 npRic(k,f,v){if(k<0){MN.np.ric.push({cod:'',desc:'',q:1,buy:false});return drawNP()}if(f==='del'){MN.np.ric.splice(k,1);return drawNP()}MN.np.ric[k][f]=v},
 npOk(conf){if(MN.npBusy)return;const n=MN.np,i=I(n.imp),num=x=>x===''||x==null?null:Number(String(x).replace(',','.'));
  if(!i)return mt('Scegli l\'impianto');if(!n.caus)return mt('Scegli la causale');
  const ore=num(n.ore);if(ore==null||isNaN(ore))return mt('Scrivi il tempo impiegato (ore e minuti)');if(ore<0.5)return mt('Tempo impiegato: minimo 30 minuti');
  if(n.edit)return MNX.npSave();
  const prev=MN.npS=n.caus===NPC[0]&&n.ass?M.ass.find(s=>s.id===n.ass):null;if(n.caus===NPC[0]&&!prev)return mt('Scegli la manutenzione preventiva');
  const oi=num(n.oreImp);if(oi!=null&&(isNaN(oi)||oi<0))return mt('Ore impianto non valide');
  const R=isR()||(typeof isAdm_==='function'&&isAdm_())||(typeof isResp==='function'&&isResp());
  if(oi!=null&&i.oreImp!=null&&oi<i.oreImp&&!R)return mt('Ore impianto inferiori alle precedenti ('+i.oreImp+'): può inserirle solo il responsabile o l\'admin');
  {const v=num(n.oreEl);if(v!=null&&(isNaN(v)||v<0))return mt('Ore elemento non valide')}
  const ric=n.ric.filter(r=>(r.cod||'').trim()||(r.desc||'').trim());if(ric.some(r=>!(r.desc||'').trim()))return mt('Ricambi: scrivi la descrizione');if(ric.some(r=>!(Number(r.q)>0)))return mt('Ricambi: quantità non valida');
  if(prev&&!conf){const p=P(prev.proc),nx=p.tipo==='evento'?null:addM(n.data,p.int);
   return ovl(`<div class="mn-oh"><h2>Confermi?</h2><button class="btn" onclick="MNX.npBack()" aria-label="Chiudi">✕</button></div><div><b>${e_(p.cod)} · ${e_(p.desc)}</b>${CMP(prev)?' · '+e_(CMP(prev)):''}</div><div class="muted" style="font-size:13px">La preventiva viene segnata come eseguita il ${fd(n.data)} e ${nx?'ripianificata dal '+fd(nx):'resta in attesa del prossimo evento'}.${M.att.some(a=>a.ass===prev.id)?' L\'attività già aperta per questa procedura viene tolta.':''}</div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.npBack()">Indietro</button><button class="btn pri" onclick="MNX.npSave()">Conferma</button></div>`)}
  MNX.npSave()},
 npBack(){drawNP()},
 async npEdit(y,id){if(!isR())return mt('Solo il responsabile può modificare');const arr=await storico(y,true),c=arr.find(x=>x.id===id);if(!c)return mt('Intervento non trovato');
  MN.np={edit:{y:String(y),id,ass:c.ass||null},esec:c.esec||'',imp:c.imp||'',el:c.ass?'':(c.comp||''),data:c.chiusa||c.due||tdy(),caus:c.caus||'',ass:c.ass||'',desc:c.note||'',ric:(c.ric||[]).map(r=>({cod:r.cod||'',desc:r.desc||'',q:r.q,buy:!!r.buy})),ore:c.ore!=null?String(c.ore):'',oreImp:c.oreImp!=null?String(c.oreImp):'',oreEl:c.oreEl!=null?String(c.oreEl):''};drawNP()},
 async npEditSave(){if(!isR())return mt('Solo il responsabile può modificare');const n=MN.np,E=n.edit,i=I(n.imp),num=x=>x===''||x==null?null:Number(String(x).replace(',','.'));
  if(!i)return mt('Scegli l\'impianto');if(!n.caus)return mt('Scegli la causale');if(n.caus===NPC[0]&&!E.ass)return mt('Causale «preventiva» solo per interventi registrati su una preventiva');
  const ore=num(n.ore);if(ore==null||isNaN(ore)||ore<0.5)return mt('Tempo impiegato: minimo 30 minuti');
  const oi=num(n.oreImp);if(oi!=null&&(isNaN(oi)||oi<0))return mt('Ore impianto non valide');const oe=num(n.oreEl);if(oe!=null&&(isNaN(oe)||oe<0))return mt('Ore elemento non valide');
  const ric=n.ric.filter(r=>(r.cod||'').trim()||(r.desc||'').trim());if(ric.some(r=>!(r.desc||'').trim()))return mt('Ricambi: scrivi la descrizione');if(ric.some(r=>!(Number(r.q)>0)))return mt('Ricambi: quantità non valida');
  const y0=E.y,y=n.data.slice(0,4);let c;
  try{const a0=await storico(y0,true);c=a0.find(x=>x.id===E.id);if(!c)return mt('Intervento non trovato: forse eliminato');
   const s=c.ass&&M.ass.find(x=>x.id===c.ass),p=s&&P(s.proc),el=!c.ass&&n.el?n.el:(c.ass?c.comp:null);
   Object.assign(c,{caus:n.caus,imp:i.id,comp:el||null,due:n.data,chiusa:n.data,ore,ric:ric.map(r=>({cod:(r.cod||'').trim(),desc:r.desc.trim(),q:Number(r.q),buy:!!r.buy})),note:n.desc,oreImp:oi,oreEl:!c.ass&&n.el&&oe!=null?oe:(c.oreEl??null),esec:n.esec||c.esec,man:n.esec||c.man,
    _imp:i.cod+' '+i.nome,_cmp:s?CMP(s):(el?((i.comps||[]).find(x=>x.id===el)||{}).sigla||'':''),_pdesc:n.caus+(p?' · '+p.cod+' '+p.desc:''),_free:{titolo:n.caus,desc:n.desc},mod:tdy(),modDa:me()});
   if(y!==y0){H[y0]=a0.filter(x=>x.id!==c.id);const a1=await storico(y,true);a1.push(c);await saveYm(y);await saveYm(y0);if(!(M.anni||[]).includes(y))(M.anni=M.anni||[]).push(y)}else await saveYm(y0);
  }catch(er){return mt('Modifica NON salvata: '+FB.err(er))}
  if(oi!=null&&(i.oreImpD==null||n.data>=i.oreImpD)){i.oreImp=oi;i.oreImpD=n.data}
  const f=(M.fatte||[]).find(x=>x.id===c.id);if(f)Object.assign(f,{y,esec:c.esec,man:c.man,imp:i.id,chiusa:n.data,desc:c._pdesc,cmp:c._cmp,caus:n.caus,ore});
  npRicSync(c);
  LOG('Modificata',c,n.caus+' · '+hOre(ore)+' · da '+me());saveM();closeO();mt('✓ Intervento modificato')},
 async npSave(){if(MN.npBusy)return;MN.npBusy=1;try{await MNX.npSave0()}finally{MN.npBusy=0}},
 async npSave0(){if(MN.np.edit)return MNX.npEditSave();const n=MN.np,i=I(n.imp),num=x=>x===''||x==null?null:Number(String(x).replace(',','.'));const s=n.caus===NPC[0]&&n.ass?M.ass.find(x=>x.id===n.ass):null,p=s&&P(s.proc);
  const ore=num(n.ore),oi=num(n.oreImp),pOi=i.oreImp!=null?i.oreImp:null;
  const ric=n.ric.filter(r=>(r.cod||'').trim()||(r.desc||'').trim()).map(r=>({cod:(r.cod||'').trim(),desc:r.desc.trim(),q:Number(r.q),buy:!!r.buy}));
  const compOre={},oe=num(n.oreEl);if(n.el&&oe!=null)compOre[n.el]=oe;
  const c={id:nid('a'),np:1,caus:n.caus,vis:null,ass:s?s.id:null,imp:i.id,comp:s?s.comp:(n.el||null),proc:s?s.proc:null,due:n.data,man:(isR()&&n.esec)||me(),ok:[],foto:[],note:n.desc,chiusa:n.data,esec:(isR()&&n.esec)||me(),parziale:0,ore,ric,oreImp:oi,oreImpPrec:pOi,compOre,oreEl:n.el&&oe!=null?oe:null,
   _imp:i.cod+' '+i.nome,_cmp:s?CMP(s):(n.el?((i.comps||[]).find(x=>x.id===n.el)||{}).sigla||'':''),_pcod:'Non programmato',_pdesc:n.caus+(p?' · '+p.cod+' '+p.desc:''),_free:{titolo:n.caus,desc:n.desc},_steps:[]};
  const y=n.data.slice(0,4);
  try{const arr=await storico(y,true);arr.push(c);await saveYm(y)}catch(er){return mt('Intervento NON salvato: '+FB.err(er))}
  if(!(M.anni||[]).includes(y))(M.anni=M.anni||[]).push(y);
  // ore impianto ed elementi
  const d=oi!=null&&pOi!=null?oi-pOi:0;
  (i.comps||[]).forEach(cp=>{if(compOre[cp.id]!=null)cp.ore=compOre[cp.id];else if(oi!=null)cp.ore=cp.ore!=null?Math.round((cp.ore+d)*10)/10:oi});
  if(oi!=null){i.oreImp=oi;i.oreImpD=n.data}
  if(s){c._prev={last:s.last,next:s.next,evt:s.evt,incompleto:s.incompleto||null};const me_=H[y].find(x=>x.id===c.id);if(me_){me_._prev=c._prev;saveYm(y).catch(()=>{})}
   s.last=n.data;s.incompleto=null;if(p.tipo==='evento')s.evt=false;else s.next=addM(n.data,p.int);
   const op=M.att.filter(a=>a.ass===s.id);M.att=M.att.filter(a=>a.ass!==s.id);op.forEach(a=>{if(a.vis&&!M.att.some(x=>x.vis===a.vis))M.vis=M.vis.filter(v=>v.id!==a.vis)})}
  (M.fatte=M.fatte||[]).push({id:c.id,y,imp:i.id,man:c.man,esec:c.esec,chiusa:n.data,parziale:0,cod:c._pcod,desc:c._pdesc,cmp:c._cmp,np:1,caus:n.caus,ore});
  if(n.seg){const r=M.ric.find(y=>y.id===n.seg);if(r){r.arch=n.data;r.archDa=me();r.chAtt=c.id;r.chY=y}c.seg=n.seg;const me2=H[y]&&H[y].find(x=>x.id===c.id);if(me2){me2.seg=n.seg;saveYm(y).catch(()=>{})}}
  npRicSync(c);
  LOG('Non programmato',c,n.caus+' · '+hOre(ore)+(oi!=null?' · ore impianto '+oi:'')+' · da '+me());
  saveM();closeO();mt('✓ '+(n.seg?'Segnalazione chiusa e attività registrata':'Intervento registrato')+(s?' · preventiva ripianificata'+(s.next&&p.tipo!=='evento'?' dal '+fd(s.next):''):''))},
 fatta(id){const a=M.att.find(x=>x.id===id);if(!a)return;const p=PA(a);MN.ex=id;
  const manca=p.steps.map((s_,k)=>s_.foto&&!(a.foto[k]||[]).length?s_.t:null).filter(Boolean);
  if(manca.length){drawEx();return mt('Manca la foto: '+manca.join(', '))}
  const todo=p.steps.filter((s_,k)=>!a.ok[k]);
  if(!todo.length)return MNX.chiudi();
  ovl(`<div class="mn-oh"><h2>Attività completata?</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(p.cod)} · ${e_(p.desc)}</b><div class="muted">${e_(INOME(a))}</div></div>
  <div class="muted">Verranno confermati anche questi passi:</div><div class="mn-checks">${todo.map(x=>`<div class="mn-chk">✓ <span>${e_(x.t)}</span></div>`).join('')}</div>
  <div class="evf"><label>Note (facoltative)<textarea id="mnQN" rows="2">${e_(a.note)}</textarea></label></div>
  <div class="row" style="justify-content:space-between"><button class="btn" onclick="MNX.esegui('${id}')">Apri i dettagli</button><div class="row"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri mn-done" onclick="MNX.fattaOk()">✓ Conferma e chiudi</button></div></div>`)},
 fattaOk(){const a=M.att.find(x=>x.id===MN.ex);a.ok=a.ok.map(()=>true);const n=document.getElementById('mnQN');if(n)a.note=n.value;MNX.chiudi()},
 rip(id){const a=M.att.find(x=>x.id===id),p=PA(a);ovl(`<div class="mn-oh"><h2>Ripianifica</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(p.cod)} · ${e_(p.desc)}</b><div class="muted">${e_(INOME(a))}</div></div><div class="mn-checks">${p.steps.map(x=>`<div class="mn-chk">• <span>${e_(x.t)}</span></div>`).join('')}</div>
  <div class="evf"><label>Data<input type="date" id="mnRpD" value="${tdy()}"></label><label>Manutentore<select id="mnRpM"><option value="">Senza nome (da assegnare)</option>${PERS().map(n=>`<option>${e_(n)}</option>`).join('')}</select></label></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.ripOk('${id}')">Ripianifica</button></div>`)},
 ripOk(id){const a=M.att.find(x=>x.id===id);a.due=document.getElementById('mnRpD').value||tdy();a.man=document.getElementById('mnRpM').value||null;const v={id:nid('v'),imp:a.imp||null,data:a.due,man:a.man,tit:a.free?a.free.titolo:null};M.vis.push(v);a.vis=v.id;LOG('Ripianificata',a,'il '+fd(a.due)+(a.man?' a '+a.man:' senza nome'));saveM();closeO();mt('Ripianificata il '+fd(a.due))},
 box(k){MN.box=k;draw()},
 togliFatta(id){M.fatte=M.fatte.filter(x=>x.id!==id);saveM();refresh()},
 togliFatte(p){const n=M.fatte.filter(x=>(x.man||'')===p).length;M.fatte=M.fatte.filter(x=>(x.man||'')!==p);saveM();refresh();mt(n+' completate tolte dalla lista (restano nello storico)')},
 togli(id){const a=M.att.find(x=>x.id===id);ovl(`<div class="mn-oh"><h2>Togliere l'attività?</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div>${e_(PA(a).cod)} · ${e_(PA(a).desc)} <div class="muted">${fd(a.due)} · 👤 ${e_(a.man||'senza nome')}</div></div><div class="muted" style="font-size:13px">Esce dal calendario e dalla lista della persona e va in «Da ripianificare». Passi, foto e note restano.</div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.esegui('${id}')">Annulla</button><button class="btn pri" onclick="MNX.togliOk('${id}')">Togli</button></div>`)},
 togliOk(id){const a=M.att.find(x=>x.id===id);LOG('Tolta',a,'tolta dal '+fd(a.due)+(a.man?' e da '+a.man:'')+': da ripianificare');a.due=null;const ov=a.vis;a.vis=null;if(ov&&!M.att.some(x=>x.vis===ov))M.vis=M.vis.filter(v=>v.id!==ov);saveM();closeO();mt('Attività tolta: è in Da ripianificare')},
 async riapri(y,id,clr){await storico(y);const arr=H[y]||[],c=arr.find(x=>x.id===id);if(!c)return;if(c.np)return MNX.npEdit(y,id);const p=c._steps?{desc:c._pdesc,cod:c._pcod}:PA(c);
  ovl(`<div class="mn-oh"><h2>Riaprire l'attività?</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(p.cod)} · ${e_(p.desc)}</b><div class="muted">${c._imp?e_(c._imp)+' · ':''}chiusa il ${fd(c.chiusa)} da ${e_(c.esec)}</div></div>
  <div class="muted" style="font-size:13px">${clr?'Torna tra le pianificate con i passi da confermare di nuovo (spunte tolte); foto e note restano.':'Torna tra le attività da fare con i passi già spuntati, le foto e le note.'} Lo scadenziario della procedura torna com'era prima della chiusura.</div>
  <div class="evf"><label>Nuova data<input type="date" id="mnRoD" value="${tdy()}"></label><label>Manutentore<select id="mnRoM"><option value="">Senza nome</option>${PERS().map(n=>`<option ${n===c.esec?'selected':''}>${e_(n)}</option>`).join('')}</select></label></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.riapriOk('${y}','${id}',${clr?1:0})">Riapri</button></div>`)},
 async riapriOk(y,id,clr){const arr=H[y]||[],c=arr.find(x=>x.id===id);if(!c)return;const d=document.getElementById('mnRoD').value||tdy(),m=document.getElementById('mnRoM').value||null;
  const s0=M.ass.find(x=>x.id===c.ass);if(s0&&c._prev)Object.assign(s0,c._prev);
  const a={id:c.id,vis:null,ass:c.ass,imp:c.imp,comp:c.comp,proc:c.proc,free:c.free||c._free||null,sub:c.sub||null,due:d,man:m,ok:clr?(c.ok||[]).map(()=>false):c.ok,foto:c.foto,note:c.note||'',riaperta:tdy()};
  if(a.free&&!a.free.steps&&c._steps)a.free.steps=c._steps;
  const v={id:nid('v'),imp:a.imp||null,data:d,man:m,tit:a.free?a.free.titolo:null};M.vis.push(v);a.vis=v.id;
  try{H[y]=arr.filter(x=>x.id!==id);await saveYm(y)}catch(er){return mt('Non riaperta: '+FB.err(er))}
  const dup=s0&&planned(s0);M.fatte=(M.fatte||[]).filter(x=>x.id!==id);M.att.push(a);LOG('Riaperta',a,'per il '+fd(d)+(m?' a '+m:''));saveM();closeO();mt('Attività riaperta per il '+fd(d)+(dup?' · attenzione: la stessa procedura è già pianificata il '+fd(dup.due)+', ora ci sono due attività':''))},
 meseSel(ym){MN.mese=ym;draw()},anno2(d){MN.anno2=String(+MN.anno2+d);draw()},
 async plMese(ym){const d=MN.pl.data.slice(8,10);const last=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();MN.pl.data=ym+'-'+String(Math.min(+d,last)).padStart(2,'0');MN.pl.sel=null;await storico(ym.slice(0,4));drawPlan()},
 async plAnno(d){MN.pl.data=String(+MN.pl.data.slice(0,4)+d)+MN.pl.data.slice(4);MN.pl.sel=null;await storico(MN.pl.data.slice(0,4));drawPlan()},
 pSel(p){MN.pSel=p;draw()},cpCal(){closeO();S.tab='mcp';MN.tab='mcp';render()},apriImp(id){closeO();if(MN.impSel!==id)MN.iF={k:'',t:''};MN.impSel=id;if(S.tab!=='mimp'){S.tab='mimp';MN.tab='mimp';render()}else draw()},impBack(){MN.impSel=null;draw()},iF(k,v){if(!k)MN.iF={k:'',t:''};else (MN.iF=MN.iF||{k:'',t:''})[k]=v;draw()},pzS(k,v){(MN.pzS=MN.pzS||{})[k]=v;draw()},
 ricAdd(){const d=document.getElementById('mnRD').value.trim();if(!d)return mt('Scrivi il ricambio');const a=M.att.find(x=>x.id===MN.ex);
  M.ric.push({id:nid('r'),imp:a.imp,comp:a.comp,att:a.id,proc:a.proc,desc:d,qta:document.getElementById('mnRQ').value.trim(),buy:document.getElementById('mnRB').checked,dest:'mag',stato:'da',da:me(),data:tdy()});saveM();drawEx();mt('Ricambio aggiunto')},
 ricBuy(id,v){const x=M.ric.find(y=>y.id===id);if(!x)return;x.buy=!!v;if(v&&x.stato!=='ok')x.stato='da';saveM();mt(v?'Segnato da riacquistare':'Tolto da riacquistare')},
 ricNew(imp){ovl(`<div class="mn-oh"><h2>Nuovo ricambio</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="evf">${impTree('Impianto','mnRI',imp||'',null)}<label>Ricambio<input id="mnRD"></label><label>Quantità<input id="mnRQ" placeholder="1"></label><label class="mn-chk"><input type="checkbox" id="mnRB" checked> Da acquistare</label></div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.ricNewOk()">Aggiungi</button></div>`)},
 ricNewOk(){const d=document.getElementById('mnRD').value.trim();if(!document.getElementById('mnRI').value)return mt('Scegli l\'impianto');if(!d)return mt('Scrivi il ricambio');M.ric.push({id:nid('r'),imp:document.getElementById('mnRI').value,comp:null,att:null,desc:d,qta:document.getElementById('mnRQ').value.trim(),buy:document.getElementById('mnRB').checked,stato:'da',da:me(),data:tdy()});saveM();closeO();mt('Ricambio aggiunto')},
 segEd(id,ex){const x=M.ric.find(y=>y.id===id);if(!x)return;MN._segEx=!!ex;MNX.segNew(x.imp,x.att,id)},
 segNew(imp,att,eid){const E=eid&&M.ric.find(y=>y.id===eid);const a=att&&M.att.find(x=>x.id===att);imp=imp||(a&&a.imp)||'';const IL=M.imp.filter(i=>!i.dism).sort((x,y)=>(x.cod||'').localeCompare(y.cod||''));
  const comps=id=>((I(id)||{}).comps||[]).map(c=>`<option value="${c.id}" ${(E?E.comp===c.id:a&&a.comp===c.id)?'selected':''}>${e_(c.sigla)}</option>`).join('');
  window.__segC=comps;window.__segI=z=>{const ds=z?catDesc(z):null;return '<option value="">— scegli —</option>'+IL.filter(i=>!ds||ds.has(i.cat)).map(i=>`<option value="${i.id}">${e_(i.cod)} · ${e_(i.nome)}</option>`).join('')};const RO=isRO(),T0=E?E.tipo:(RO?'rich':'nota');ovl(`<div class="mn-oh"><h2>${RO?(E?'Modifica richiesta di intervento':'Nuova richiesta di intervento'):E?'Modifica segnalazione':'Nuova segnalazione'}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="row" style="margin-bottom:10px">${RO?`<input type="radio" name="mnST" value="rich" checked hidden><b>🙋 Richiesta di intervento</b>`:`<label class="mn-chk"><input type="radio" name="mnST" value="nota" ${T0==='nota'?'checked':''} onchange="document.getElementById('mnSQw').hidden=true"> 📝 Nota</label><label class="mn-chk"><input type="radio" name="mnST" value="rich" ${T0==='rich'?'checked':''} onchange="document.getElementById('mnSQw').hidden=true"> 🙋 Richiesta intervento</label><label class="mn-chk"><input type="radio" name="mnST" value="ric" ${T0==='ric'?'checked':''} onchange="document.getElementById('mnSQw').hidden=false"> 🔧 Ricambio necessario</label>`}</div>
  <div class="row" role="radiogroup" aria-label="Urgenza" style="margin-bottom:10px;gap:6px"><span class="muted" style="font-size:13px">Urgenza:</span>${['bassa','media','alta'].map(k=>`<label class="mn-chk" style="border:1px solid ${URG[k][2]};border-radius:8px;padding:4px 10px"><input type="radio" name="mnSU" value="${k}" ${(E?urgK(E):'media')===k?'checked':''}> ${URG[k][1]}</label>`).join('')}</div>
  <div class="evf">${impTree('Impianto','mnSI',imp,v=>{document.getElementById('mnSC').innerHTML='<option value="">— tutto l\'impianto —</option>'+window.__segC(v);document.getElementById('mnSDup').innerHTML=segDup(v,E&&E.id)})}<label>Componente (facoltativo)<select id="mnSC"><option value="">— tutto l'impianto —</option>${imp?comps(imp):''}</select></label></div>
  <div id="mnSDup">${segDup(imp,E&&E.id)}</div>
  <div class="evf">${xaSel(E&&E.ente,MANE())}</div>
  <div class="evf"><label>Testo / ricambio<textarea id="mnSD" rows="3" placeholder="es. Perdita olio sotto il cilindro di chiusura">${E?e_(E.desc):''}</textarea></label></div><div class="evf" id="mnSQw" ${T0==='ric'?'':'hidden'}><label>Quantità<input id="mnSQ" placeholder="1" value="${E?e_(E.qta||''):''}"></label><label>Destinazione<select id="mnSDst"><option value="int">🛠 Serve per chiudere l'intervento</option><option value="mag" ${E&&E.dest==='mag'?'selected':''}>📦 Per magazzino</option></select></label></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.segOk(${att?`'${att}'`:'null'}${E?`,'${E.id}'`:''})">Salva</button></div>`)},
 segOk(att,eid){const g=k=>document.getElementById(k),imp=g('mnSI').value,d=g('mnSD').value.trim(),t=document.querySelector('input[name=mnST]:checked').value;if(!imp)return mt('Scegli l\'impianto');if(!d)return mt('Scrivi il testo');const TT=t==='rich'?'rich':t==='nota'?'nota':'ric',nb=t!=='ric';if(isRO()&&TT!=='rich')return mt('Puoi inserire solo richieste di intervento');if(isRO()&&eid){const x0=M.ric.find(y=>y.id===eid);if(!x0||x0.da!==me())return mt('Puoi modificare solo le tue richieste')}
  if(eid){const x=M.ric.find(y=>y.id===eid);if(x){Object.assign(x,{tipo:TT,imp,comp:g('mnSC').value||null,ente:x.xa?x.ente:xaGet(x.ente),desc:d,qta:nb?'':g('mnSQ').value.trim(),buy:!nb,dest:nb?null:g('mnSDst').value,urg:(document.querySelector('input[name=mnSU]:checked')||{}).value||'media',mod:tdy(),modDa:me()});if(!nb&&!x.stato)x.stato='da'}saveM();closeO();if(att&&MN._segEx&&M.att.find(y=>y.id===att))MNX.esegui(att);else refresh();MN._segEx=0;return mt(TT==='rich'?'Richiesta modificata':'Segnalazione modificata')}
  const a=att&&M.att.find(x=>x.id===att);M.ric.push({id:nid('r'),tipo:TT,imp,comp:g('mnSC').value||null,ente:xaGet(null),att:att||null,proc:a?a.proc:null,pcod:a?(P(a.proc)||{}).cod||null:null,desc:d,qta:nb?'':g('mnSQ').value.trim(),buy:!nb,dest:nb?null:g('mnSDst').value,urg:(document.querySelector('input[name=mnSU]:checked')||{}).value||'media',stato:'da',da:me(),data:tdy()});{const q=M.ric[M.ric.length-1];if(q.ente===PRODE()){const k=xRoute('Manutenzione',q.ente,{desc:q.desc,urg:q.urg,imp:q.imp});if(k)Object.assign(q,k)}}saveM();closeO();if(att)MNX.esegui(att);else refresh();mt(TT==='rich'?'Richiesta di intervento inserita':'Segnalazione salvata')},
 segEnte(id,v){const r=M.ric.find(x=>x.id===id);if(!r||r.xa||r.xp)return mt('Già presa in carico dall\'altro reparto');r.ente=v||null;r.mod=tdy();r.modDa=me();if(v&&v===PRODE()){const k=xRoute('Manutenzione',v,{desc:r.desc,urg:r.urg,imp:r.imp});if(k)Object.assign(r,k)}saveM();refresh();mt(v?'Assegnata al reparto '+v:'Reparto tolto')},
 segArch(id,v){if(!isR())return;const x=M.ric.find(y=>y.id===id);if(!x)return;if(v){x.arch=tdy();x.archDa=me()}else{x.arch=null;x.archDa=null}saveM();refresh();mt(v?'Archiviata':'Ripristinata')},
 ricStato(id,st){const r=M.ric.find(x=>x.id===id);r.stato=st;if(st==='ok'){r.acqData=tdy();r.acqDa=me();if(isMag(r)){r.arch=tdy();r.archDa=me();r.magAuto=1}}else{r.acqData=null;r.acqDa=null;if(r.magAuto){r.arch=null;r.archDa=null;r.magAuto=null}}saveM();refresh();mt(st==='ok'?(isMag(r)?'Acquistato per magazzino: archiviato':'Acquistato: l\'intervento resta da completare'):'Riportato da acquistare')},
 ricDel(id,ex){M.ric=M.ric.filter(x=>x.id!==id);saveM();ex?drawEx():refresh()},
 mese(d){if(!d){MN.mese=tdy().slice(0,7)}else{const [y,m]=MN.mese.split('-').map(Number);const x=new Date(y,m-1+d,1);MN.mese=isoL(x).slice(0,7)}draw()},
 async plan(imp,data){MN.pl={imp:imp||'',data:data||tdy(),man:'',sel:null};if(imp){const m=M.ass.find(s=>s.imp===imp&&s.man);if(m)MN.pl.man=m.man}await storico(MN.pl.data.slice(0,4));drawPlan()},
 pl(k,v,keep){MN.pl[k]=v;if(!keep)MN.pl.sel=null;drawPlan()},
 plSel(ids,on){const s_=new Set(MN.pl.sel||[]);ids.forEach(x=>on?s_.add(x):s_.delete(x));MN.pl.sel=[...s_];drawPlan()},
 planOk(){const {imp,data,man}=MN.pl;const set=new Set(MN.pl.sel||[]);const inc=M.ass.filter(x=>set.has(x.id)&&!planned(x));if(!inc.length)return;const i=I(imp);
  const v={id:nid('v'),imp,data,man:man||null};M.vis.push(v);inc.forEach(x=>{const r=pend(x);let a;if(r){r.due=data;r.vis=v.id;r.man=man||null;a=r}else a=newAtt(x,data,v.id,man);LOG(r?'Ripianificata':'Pianificata',a,'il '+fd(data)+(man?' a '+man:' senza nome'));if(man)x.man=man});
  if(!i.avviato){i.avviato=data;M.ass.filter(x=>x.imp===imp&&!set.has(x.id)&&!x.next&&!planned(x)).forEach(x=>{const p=P(x.proc);if(p&&p.tipo!=='evento')x.next=addM(data,p.int)})}saveM();closeO();mt('Manutenzione pianificata il '+fd(data)+' con '+inc.length+' attività')},
 drop(id,d){if(id.startsWith('cp|')){if(!canCPM())return mt('Non puoi spostare i cambi produzione');const x=(M.cp||[]).find(y=>y.id===id.slice(3));if(!x||x.ini===d)return draw();const dd=x.ini&&x.fin?Math.round((new Date(x.fin+'T12:00:00')-new Date(x.ini+'T12:00:00'))/864e5):0;x.ini=d;x.fin=x.fin?addD(d,Math.max(0,dd)):x.fin;x.mod=tdy();x.modDa=me();saveM();draw();return mt('Cambio L.'+cpR(x.ris)+' spostato al '+fd(d))}
  if(!isRM())return mt('Solo i responsabili possono spostare i lavori');
  if(id.startsWith('loose|')){const [,d0,imp,aid]=id.split('|');if(d0===d)return draw();const L=M.att.filter(a=>!a.vis&&a.due===d0&&(imp?a.imp===imp:a.id===aid));L.forEach(a=>{LOG('Spostata',a,'dal '+fd(d0)+' al '+fd(d));a.due=d});saveM();draw();return mt('Spostata al '+fd(d))}
  if(id.startsWith('sug|')){if(MN.old||MN.noProc)return mt('Dati non modificabili ora: riprova');const [,imp,l]=id.split('|'),ss=M.ass.filter(s=>l.split(',').includes(s.id)&&!planned(s));if(!ss.length)return draw();
  const v={id:nid('v'),imp,data:d,man:null};M.vis.push(v);ss.forEach(s=>{const p0=pend(s);let a;if(p0){p0.due=d;p0.vis=v.id;a=p0}else a=newAtt(s,d,v.id,null);LOG('Pianificata',a,'il '+fd(d)+' · trascinata dal calendario')});
  const i=I(imp);if(i&&!i.avviato)i.avviato=d;saveM();draw();mt('Pianificata il '+fd(d)+': assegna il manutentore');setTimeout(()=>MNX.visDett(v.id),50);return}
  const v=M.vis.find(x=>x.id===id);if(!v||v.data===d)return draw();M.att.filter(a=>a.vis===id).forEach(a=>LOG('Spostata',a,'dal '+fd(v.data)+' al '+fd(d)));v.data=d;M.att.filter(a=>a.vis===id).forEach(a=>a.due=d);saveM();draw();mt('Manutenzione spostata al '+fd(d))},
 visDett,visSet(id,k,v){const x=M.vis.find(z=>z.id===id);M.att.filter(a=>a.vis===id).forEach(a=>LOG(k==='data'?'Spostata':'Assegnata',a,k==='data'?'dal '+fd(x.data)+' al '+fd(v):(v?'a '+v:'tolto il nome')));x[k]=v||null;M.att.filter(a=>a.vis===id).forEach(a=>{if(k==='data')a.due=v;else a.man=v||null});saveM();visDett(id)},
 visDel(id){M.att.filter(a=>a.vis===id).forEach(a=>LOG('Annullata',a,'manutenzione del '+fd(a.due)+' annullata'));M.att=M.att.filter(a=>a.vis!==id);M.vis=M.vis.filter(v=>v.id!==id);saveM();closeO();mt('Manutenzione annullata: le procedure tornano da pianificare')},
 idocNew(imp){idocForm(imp,null)},idocEd(imp,did){const d=(I(imp).docs||[]).find(x=>x.id===did);if(d)idocForm(imp,d)},
 async idocOk(imp,did){const i=I(imp);if(!i)return;const g=k=>document.getElementById(k);const meta={tipo:g('mnDT').value,comp:g('mnDC').value||null,data:g('mnDD').value||null,scad:g('mnDS').value||null,note:g('mnDN').value.trim()||null};
  if(did){const d=(i.docs||[]).find(x=>x.id===did);if(d)Object.assign(d,meta);saveM();closeO();refresh();return mt('Documento aggiornato')}
  const f=g('mnDF').files[0];if(!f)return mt('Scegli il file');if(f.size>700*1024)return mt('Il file supera 700 KB: comprimilo');g('mnDOk').disabled=true;
  const data=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(f)}).catch(()=>null);if(!data){g('mnDOk').disabled=false;return mt('File non leggibile')}
  const id=nid('d');try{await window.FBM.putBlob('manutDoc',id,{name:f.name,type:f.type,data});BL[id]={name:f.name,type:f.type,data}}catch(er){g('mnDOk').disabled=false;return mt('Documento non salvato: '+FB.err(er))}
  (i.docs=i.docs||[]).push({id,...meta,name:f.name,type:f.type,size:f.size});saveM();closeO();refresh();mt('Documento caricato')},
 idocRepl(imp,did,inp){const i=I(imp),d=i&&(i.docs||[]).find(x=>x.id===did),f=inp.files[0];if(!d||!f)return;if(f.size>700*1024){inp.value='';return mt('Il file supera 700 KB: comprimilo')}
  const r=new FileReader();r.onload=async()=>{try{await window.FBM.putBlob('manutDoc',did,{name:f.name,type:f.type,data:r.result});BL[did]={name:f.name,type:f.type,data:r.result};Object.assign(d,{name:f.name,type:f.type,size:f.size});saveM();refresh();mt('Nuova versione caricata')}catch(er){mt('Documento non sostituito: '+FB.err(er))}};r.readAsDataURL(f)},
 idocDel(imp,did){const i=I(imp),d=i&&(i.docs||[]).find(x=>x.id===did);if(!d||!confirm('Eliminare il documento «'+d.name+'»?'))return;i.docs=i.docs.filter(x=>x.id!==did);saveM();window.FBM.delBlob('manutDoc',did).catch(()=>{});delete BL[did];refresh();mt('Documento eliminato')},
 async viewBlob(id){const d=await blob('manutDoc',id);if(!d)return mt('Documento non trovato');if(d.type.startsWith('image'))return ovl(`<h2>${e_(d.name)}</h2><img src="${d.data}" style="max-width:100%" alt="${e_(d.name)}"><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Chiudi</button></div>`);
  const b=await (await fetch(d.data)).blob(),u=URL.createObjectURL(b);ovl(`<h2>${e_(d.name)}</h2><iframe class="mn-doc" src="${u}" title="${e_(d.name)}"></iframe><div class="row" style="justify-content:flex-end"><a class="btn" href="${u}" target="_blank" rel="noopener">Apri a schermo intero</a><button class="btn" onclick="MNX.close()">Chiudi</button></div>`)},
 showD(v){MN.showD=!!v;draw()},
 gOn(id){const i=I(id);if(!i||!isR())return;ovl(`<div class="mn-oh"><h2>${e_(i.cod)} guasto / in riparazione</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="muted" style="font-size:13px">Le manutenzioni dell'impianto vengono sospese; le attività pianificate non ancora iniziate vengono tolte. Quando torna agibile le scadenze slittano dei giorni di fermo.</div>
  <div class="evf"><label>Dal<input type="date" id="gDal" value="${tdy()}" max="${tdy()}"></label><label style="grid-column:1/-1">Motivo<input id="gMot" placeholder="es. rottura vite plastificazione"></label></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" style="background:#c62828;border-color:#c62828" onclick="MNX.gOnOk('${id}')">Conferma guasto</button></div>`)},
 gOnOk(id){const i=I(id);if(!i)return;if(MN.old||MN.noProc)return mt('Dati non modificabili ora: riprova');const dal=document.getElementById('gDal').value||tdy(),mot=document.getElementById('gMot').value.trim();
  const tol=M.att.filter(a=>a.imp===id&&!a.chiusa&&!(a.ok||[]).some(Boolean)&&a.ass);tol.forEach(a=>LOG('Annullata',a,'impianto guasto dal '+fd(dal)));
  const ids=new Set(tol.map(a=>a.id));M.att=M.att.filter(a=>!ids.has(a.id));M.vis=M.vis.filter(v=>v.imp!==id||M.att.some(a=>a.vis===v.id));
  i.guasto={dal,mot,chi:me()||''};(M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Guasto',att:null,imp:id,cod:'',man:null,txt:'impianto guasto/in riparazione dal '+fd(dal)+(mot?' · '+mot:'')});
  saveM();closeO();draw();mt(i.cod+' guasto: manutenzioni sospese'+(tol.length?' · tolte '+tol.length+' attività':''))},
 gOk(id){const i=I(id);if(!i||!i.guasto)return;ovl(`<div class="mn-oh"><h2>${e_(i.cod)} di nuovo agibile</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="muted" style="font-size:13px">Guasto dal ${fd(i.guasto.dal)}. Le scadenze delle manutenzioni slittano dei giorni di fermo.</div>
  <div class="evf"><label>Agibile dal<input type="date" id="gAl" value="${tdy()}" min="${i.guasto.dal}" max="${tdy()}"></label><label style="grid-column:1/-1">Note (facoltative)<input id="gNt" value="${e_(i.guasto.mot||'')}"></label></div>
  <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" style="background:#2e7d32;border-color:#2e7d32" onclick="MNX.gOkOk('${id}')">Conferma</button></div>`)},
 gOkOk(id){const i=I(id);if(!i||!i.guasto)return;if(MN.old||MN.noProc)return mt('Dati non modificabili ora: riprova');const al=document.getElementById('gAl').value||tdy(),mot=document.getElementById('gNt').value.trim(),g=i.guasto;
  const gg=Math.max(0,Math.round((new Date(al+'T12:00:00')-new Date(g.dal+'T12:00:00'))/864e5));
  M.ass.filter(s=>s.imp===id&&s.next).forEach(s=>{s.next=addD(s.next,gg)});
  (i.fermi=i.fermi||[]).push({dal:g.dal,al,gg,mot,chi:g.chi||''});i.guasto=null;
  (M.log=M.log||[]).push({t:new Date().toISOString().slice(0,16).replace('T',' '),chi:me()||'sistema',az:'Agibile',att:null,imp:id,cod:'',man:null,txt:'impianto agibile dal '+fd(al)+' dopo '+gg+' giorni di fermo · scadenze slittate di '+gg+' giorni'});
  saveM();closeO();draw();mt(i.cod+' agibile: scadenze slittate di '+gg+' giorni')},
 dismetti(id){const i=I(id);if(!i)return;const att=M.att.filter(a=>a.imp===id);const vis=M.vis.filter(v=>v.imp===id);
  if(!confirm('Dismettere '+i.cod+'?\n\nVerranno eliminate '+att.length+' attività aperte o pianificate'+(vis.length?' ('+vis.length+' manutenzioni in calendario)':'')+'.\nLe manutenzioni già fatte restano nello storico.\nL\'impianto si potrà ripristinare.'))return;
  att.forEach(a=>LOG('Annullata',a,'impianto dismesso'));M.att=M.att.filter(a=>a.imp!==id);M.vis=M.vis.filter(v=>v.imp!==id);i.dism=tdy();saveM();refresh();mt(i.cod+' dismesso: '+att.length+' attività eliminate')},
 ripristina(id){const i=I(id);if(!i||!confirm('Ripristinare '+i.cod+'? Le sue procedure tornano tra quelle da pianificare.'))return;i.dism=null;saveM();refresh();mt(i.cod+' ripristinato')},
 planNext(aid,d0){const s=M.ass.find(x=>x.id===aid);if(!s)return;if(!d0&&!s.next)return mt('Inserisci prima la data dell\'ultima esecuzione');if(planned(s))return mt('Già pianificata');const d=d0||s.next;
  let v=M.vis.find(x=>x.imp===s.imp&&x.data===d&&!x.tit);if(!v){v={id:nid('v'),imp:s.imp,data:d,man:s.man||null};M.vis.push(v)}
  const r=pend(s),mm=v.man||s.man||null;let a;if(r){r.due=d;r.vis=v.id;r.man=mm;a=r}else a=newAtt(s,d,v.id,mm);LOG(r?'Ripianificata':'Pianificata',a,'il '+fd(d)+(mm?' a '+mm:' senza nome'));saveM();cfgOrRef();mt('Pianificata il '+fd(d)+(mm?' a '+mm:'')+(d<tdy()?' (data già passata: risulta in ritardo)':''))},
 planOn(aid,d){if(!isR())return mt('Solo il responsabile può pianificare');if(!d)return;MNX.planNext(aid,d);const o=document.getElementById('mnOvl');if(o&&!o.hidden&&o._h2==='Pianifica manutenzione'&&MN.pl){MN.pl.sel=(MN.pl.sel||[]).filter(x=>x!==aid);drawPlan()}},
 setLast(aid,v){const s=M.ass.find(x=>x.id===aid),p=P(s.proc);s.last=v||null;s.next=v?addM(v,p.int):null;saveM();cfgOrRef()},
 setManImp(imp,v,ids){if(!v)return;const set=ids.split(',');M.att.filter(a=>set.includes(a.id)).forEach(a=>{LOG('Assegnata',a,v==='-'?'tolto il nome':'a '+v);a.man=v==='-'?null:v});saveM();refresh();mt(v==='-'?'Assegnazioni tolte':set.length+' attività assegnate a '+v)},
 setManS(id,v){if(!isR())return mt('Solo il responsabile può assegnare');const s=M.ass.find(x=>x.id===id);if(!s)return;s.man=v||null;saveM();mt(v?'Alla pianificazione sarà assegnata a '+v:'Assegnazione tolta')},
 setMan(id,v){const a=M.att.find(x=>x.id===id);LOG('Assegnata',a,v?'a '+v:'tolto il nome'+(a.man?' (era '+a.man+')':''));a.man=v||null;saveM();mt(v?'Assegnata a '+v:'Assegnazione tolta')},
 evento(sid){const s=M.ass.find(a=>a.id===sid);s.evt=true;saveM();impDett(s.imp);mt('Evento registrato: la procedura entra nella prossima manutenzione pianificata')},
 // --- Inserimento rapido impianti (v2.12.0)
 qi(){const r=()=>({cod:'',nome:'',cli:'',t:{}});MN.qi={cat:'',nc:'',rows:[r(),r(),r(),r(),r()],add:{}};drawQI()},
 qiSet(k,v){MN.qi[k]=v;if(k==='cat'||k==='fz')drawQI()},
 qiRow(k,f,v){const q=MN.qi;if(k<0){q.rows.push({cod:'',nome:'',cli:'',t:{}});return drawQI()}if(f==='del'){q.rows.splice(k,1);return drawQI()}if(f==='t'){q.rows[k].t[v[0]]=v[1];return}q.rows[k][f]=v},
 qiCol(tid,on){MN.qi.rows.forEach(r=>{if((r.cod||'').trim())r.t[tid]=on});const t=T(tid);let n=0,np=0;
  if(on&&t){const ex=qiEx().filter(i=>!(i.comps||[]).some(c=>c.tipo===tid));if(ex.length&&!confirm('Aggiungere '+t.nome+' a '+ex.length+' impianti già inseriti mostrati in tabella?')){drawQI();return}
   const ps=(t.procs||[]).filter(x=>M.proc.some(p=>p.id===x));ex.forEach(i=>{const c={id:nid('c'),tipo:tid,sigla:t.nome};(i.comps=i.comps||[]).push(c);ps.forEach(pid=>{assign(i.id,pid,null,null,c.id);np++});n++});if(n)saveM()}
  drawQI();if(n)mt(t.nome+' aggiunto a '+n+' impianti con '+np+' procedure')},
 qiEd(id,f,v){const i=I(id);if(!i)return;if(f==='cod'){v=v.trim();if(!v){drawQI();return mt('Il nome non può essere vuoto')}if(M.imp.some(x=>x.id!==id&&(x.cod||'').toLowerCase()===v.toLowerCase())){drawQI();return mt('Nome già usato da un altro impianto')}}i[f]=f==='cat'?(v||null):v.trim();saveM();mt('Salvato')},
 qiDel(id,tid){const i=I(id),t=T(tid);if(!i||!t)return;const cs=(i.comps||[]).filter(c=>c.tipo===tid).map(c=>c.id);const ids=M.ass.filter(a=>a.imp===id&&cs.includes(a.comp)).map(a=>a.id);const op=M.att.filter(a=>ids.includes(a.ass)).length;
  if(!confirm('Togliere '+t.nome+' da '+i.cod+'?\nVengono tolte '+ids.length+' procedure'+(op?' e '+op+' attività aperte':'')+'. Lo storico resta.'))return;
  const gone=new Set(M.att.filter(a=>ids.includes(a.ass)&&a.vis).map(a=>a.vis));M.att=M.att.filter(a=>!ids.includes(a.ass));M.vis=M.vis.filter(v=>!gone.has(v.id)||M.att.some(a=>a.vis===v.id));M.ass=M.ass.filter(a=>!ids.includes(a.id));i.comps=i.comps.filter(c=>!cs.includes(c.id));saveM();drawQI();mt(t.nome+' tolto da '+i.cod)},
 qiAdd(id,tid,on){const i=I(id),t=T(tid);if(!on||!i||!t||(i.comps||[]).some(c=>c.tipo===tid))return;const c={id:nid('c'),tipo:tid,sigla:t.nome};(i.comps=i.comps||[]).push(c);const ps=(t.procs||[]).filter(x=>M.proc.some(p=>p.id===x));ps.forEach(pid=>assign(i.id,pid,null,null,c.id));saveM();drawQI();mt(t.nome+' aggiunto a '+i.cod+' con '+ps.length+' procedure')},
 qiGrid(ev,k,f){const tx=(ev.clipboardData||window.clipboardData).getData('text');if(!/[\t\n]/.test(tx.replace(/\r?\n$/,'')))return;ev.preventDefault();const F=['cod','desc','nome','cli'],c0=F.indexOf(f),q=MN.qi;
  tx.replace(/\r?\n$/,'').split(/\r?\n/).forEach((l,j)=>{const r=q.rows[k+j]||(q.rows[k+j]={cod:'',nome:'',desc:'',cli:'',t:{}});l.split('\t').forEach((v,x)=>{const ff=F[c0+x];if(ff)r[ff]=v.replace(/\s+/g,' ').trim()})});drawQI();mt('Incollate '+tx.trim().split(/\r?\n/).length+' righe')},
 qiPaste(on){MN.qi.paste=on;drawQI()},
 qiPasteOk(){const q=MN.qi,tx=(document.getElementById('mnQiP')||{}).value||'';const used=new Set([...M.imp.map(i=>nk_(i.cod)),...q.rows.filter(r=>(r.cod||'').trim()).map(r=>nk_(r.cod))]);let n=0,d=0;
  const tab=/\t/.test(tx),sc=!tab&&/;/.test(tx);const nw=tx.split(/\r?\n/).filter(l=>l.trim()).map(l=>{if(tab||sc){const f=l.split(tab?'\t':';').map(x=>x.replace(/\s+/g,' ').trim());let c=f[0]||'',c0=c,j=2;if(!c)return null;while(used.has(nk_(c)))c=c0+' ('+j+++')';if(c!==c0)d++;used.add(nk_(c));n++;return{cod:c,desc:f[1]||'',nome:f[2]||'',cli:f[3]||'',t:{}}}l=l.replace(/\s+/g,' ').trim();let k=l.indexOf(' - '),cod,rest;if(k>0){cod=l.slice(0,k).trim();rest=l.slice(k+3).trim()}else{const m=l.match(/^(\S+)\s*(.*)$/);cod=m[1];rest=m[2]}let c=cod,j=2;while(used.has(nk_(c))){c=cod+' ('+j+++')';}if(c!==cod)d++;used.add(nk_(c));n++;return{cod:c,nome:'',desc:rest,cli:'',t:{}}});
  q.rows=[...q.rows.filter(r=>(r.cod||'').trim()||(r.nome||'').trim()||(r.desc||'').trim()),...nw.filter(Boolean)];q.paste=false;drawQI();mt(n+' righe aggiunte'+(d?' · '+d+' nomi doppi rinominati con (2)':'')+': controlla e premi «Crea impianti»')},
 qiOk(){const q=MN.qi,rows=q.rows.filter(r=>(r.cod||'').trim()||(r.nome||'').trim()||(r.desc||'').trim());const adds=Object.entries(q.add).flatMap(([id,o])=>Object.keys(o).filter(t=>o[t]).map(t=>[id,t]));if(!rows.length&&!adds.length)return mt('Nessun impianto o componente da aggiungere');
  if(rows.some(r=>!(r.cod||'').trim()))return mt('Manca il nome su una riga');
  const cods=rows.map(r=>nk_(r.cod));const dup=rows.find((r,k)=>cods.indexOf(nk_(r.cod))!==k||M.imp.some(i=>nk_(i.cod)===nk_(r.cod)));if(dup)return mt('Nome già presente: '+dup.cod.trim());
  let cat=q.cat||null;if(q.cat==='_new'){const nm=(q.nc||'').trim();if(!nm)return mt('Scrivi il nome della nuova zona');const c={id:nid('k'),nome:nm,par:null};M.cat.push(c);cat=c.id}
  let nc=0,np=0;rows.forEach(r=>{const i={id:nid('i'),cod:r.cod.trim(),nome:(r.nome||'').trim(),cli:(r.cli||'').trim(),desc:(r.desc||'').trim(),cat:(r.cat&&M.cat.some(c=>c.id===r.cat))?r.cat:cat,comps:[]};M.imp.push(i);
   M.tipi.filter(t=>r.t[t.id]).forEach(t=>{const c={id:nid('c'),tipo:t.id,sigla:t.nome};i.comps.push(c);nc++;(t.procs||[]).filter(id=>M.proc.some(p=>p.id===id)).forEach(pid=>{assign(i.id,pid,null,null,c.id);np++})})});
  adds.forEach(([id,tid])=>{const i=I(id),t=T(tid);if(!i||!t||(i.comps||[]).some(c=>c.tipo===tid))return;const c={id:nid('c'),tipo:tid,sigla:t.nome};(i.comps=i.comps||[]).push(c);nc++;(t.procs||[]).filter(x=>M.proc.some(p=>p.id===x)).forEach(pid=>{assign(i.id,pid,null,null,c.id);np++})});
  saveM();closeO();mt((rows.length?rows.length+' impianti creati, ':'')+nc+' componenti e '+np+' procedure aggiunti')},
 newImp(){ovl(`<div class="mn-oh"><h2>Nuovo impianto</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="evf"><label>Categoria<select id="mnICat">${catOpts('')}</select></label><label>Nome<input id="mnICod" placeholder="es. Isola 64"></label><label>Commessa<input id="mnINome"></label><label>Cliente<input id="mnICli"></label><label>Descrizione<input id="mnIDesc"></label></div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.addImp()">Crea e configura</button></div>`)},
 newTipo(){ovl(`<div class="mn-oh"><h2>Nuovo tipo di componente</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="evf"><label>Nome<input id="mnTNome" placeholder="es. Robot, Laser, Pressa…"></label></div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.addTipo()">Crea</button></div>`)},
 editTipo(tid){const t=T(tid);ovl(`<div class="mn-oh"><h2>${e_(t.nome)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div class="evf"><label>Nome<input value="${e_(t.nome)}" onchange="MNX.tipoNome('${tid}',this.value)"></label></div><div class="muted">Procedure del tipo: le ricevono tutti i componenti di questo tipo. Se aggiungi o togli una spunta, la modifica vale subito su tutti gli impianti dove c'è questo componente.</div><div class="mn-checks">${M.proc.map(p=>`<label class="mn-chk"><input type="checkbox" ${t.procs.includes(p.id)?'checked':''} onchange="MNX.togTipo('${t.id}','${p.id}',this.checked)"> <span><b>${e_(p.cod)}</b> ${e_(p.desc)} <span class="muted">· ${freq(p)}</span></span></label>`).join('')||'<span class="muted">Crea prima le procedure</span>'}</div><div class="row" style="justify-content:space-between"><button class="btn" onclick="MNX.delTipo('${tid}')">Elimina tipo</button><button class="btn pri" onclick="MNX.close()">Fatto</button></div>`)},
 delTipo(tid){const t=T(tid);if(!t)return;const n=M.imp.reduce((k,i)=>k+(i.comps||[]).filter(c=>c.tipo===tid).length,0),alt=M.tipi.filter(x=>x.id!==tid).sort((a,b)=>a.nome.localeCompare(b.nome)),sm=alt.find(x=>x.nome.trim().toLowerCase()===t.nome.trim().toLowerCase());
  ovl(`<div class="mn-oh"><h2>Eliminare «${e_(t.nome)}»?</h2><button class="btn" onclick="MNX.editTipo('${tid}')" aria-label="Chiudi">✕</button></div><div class="muted" style="font-size:13px">${n?`Usato in ${n} componenti: scegli il tipo in cui spostarli. Le loro procedure assegnate restano.`:'Non è usato da nessun componente.'} Le procedure non vengono eliminate.</div>${n?`<div class="evf"><label>Sposta i componenti in<select id="mnTDs"><option value="">— scegli —</option>${alt.map(x=>`<option value="${x.id}" ${sm&&sm.id===x.id?'selected':''}>${e_(x.nome)}</option>`).join('')}</select></label></div>`:''}<div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.editTipo('${tid}')">Annulla</button><button class="btn pri" onclick="MNX.delTipoOk('${tid}')">Elimina</button></div>`)},
 delTipoOk(tid){const t=T(tid);if(!t)return;const el=document.getElementById('mnTDs'),to=el?el.value:'';if(el&&!to)return mt('Scegli il tipo in cui spostare i componenti');
  if(to){const d=T(to);M.imp.forEach(i=>(i.comps||[]).forEach(c=>{if(c.tipo===tid)c.tipo=to}));t.procs.forEach(p=>{if(!d.procs.includes(p))d.procs.push(p)})}
  M.tipi=M.tipi.filter(x=>x.id!==tid);saveM();closeO();draw();mt('Tipo eliminato'+(to?' · componenti spostati in '+T(to).nome:''))},
 tipoNome(tid,v){if(v.trim()){T(tid).nome=v.trim();saveM()}},
 addImp(){const v=k=>document.getElementById(k).value.trim();if(!v('mnICod'))return mt('Inserisci il nome');const i={id:nid('i'),cod:v('mnICod'),nome:v('mnINome'),cli:v('mnICli'),desc:v('mnIDesc'),cat:document.getElementById('mnICat')?.value||null,comps:[]};M.imp.push(i);saveM();MNX.config(i.id)},
 config(id){MN.cfgImp=id;MN.cfgOpen={};drawCfg()},
 cfgOpen(cid){MN.cfgOpen=MN.cfgOpen||{};MN.cfgOpen[cid]=!MN.cfgOpen[cid];drawCfg()},
 compRen(cid,v){const c=(I(MN.cfgImp).comps||[]).find(x=>x.id===cid);if(c&&v.trim()){c.sigla=v.trim();saveM();drawCfg()}},
 togEl(tid,on){const i=I(MN.cfgImp),t=T(tid);if(!i||!t)return;
  if(on){const c={id:nid('c'),tipo:tid,sigla:t.nome};(i.comps=i.comps||[]).push(c);const ps=(t.procs||[]).filter(id=>M.proc.some(p=>p.id===id));ps.forEach(pid=>assign(i.id,pid,null,null,c.id));saveM();drawCfg();return mt(t.nome+' aggiunto con '+ps.length+' procedure')}
  const cs=(i.comps||[]).filter(c=>c.tipo===tid),ids=new Set(M.ass.filter(a=>cs.some(c=>c.id===a.comp)).map(a=>a.id)),open=M.att.filter(a=>ids.has(a.ass)).length;
  ovl(`<div class="mn-oh"><h2>Togliere ${e_(t.nome)}?</h2><button class="btn" onclick="MNX.config('${i.id}')" aria-label="Chiudi">✕</button></div><div>${cs.map(c=>e_(c.sigla)).join(', ')}</div><div class="muted" style="font-size:13px">Vengono tolti ${cs.length>1?'i componenti':'il componente'} con le procedure${open?` e ${open} attività aperte`:''}. Lo storico resta.</div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.config('${i.id}')">Annulla</button><button class="btn pri" onclick="MNX.togElOk('${tid}')">Togli</button></div>`)},
 elQty(tid,v){const i=I(MN.cfgImp),t=T(tid);if(!i||!t)return;const n=Math.max(0,Math.min(50,parseInt(v,10)||0)),cs=(i.comps||[]).filter(c=>c.tipo===tid);
  if(n>cs.length){const ps=(t.procs||[]).filter(id=>M.proc.some(p=>p.id===id));i.comps=i.comps||[];
   if(cs.length===1&&cs[0].sigla===t.nome)cs[0].sigla=t.nome+' 1';
   for(let k=cs.length;k<n;k++){const c={id:nid('c'),tipo:tid,sigla:n>1?t.nome+' '+(k+1):t.nome};i.comps.push(c);ps.forEach(pid=>assign(i.id,pid,null,null,c.id))}
   saveM();drawCfg();return mt((n-cs.length)+' × '+t.nome+' aggiunti con '+ps.length+' procedure ciascuno')}
  if(n<cs.length){const rm=cs.slice(n),ids=new Set(M.ass.filter(a=>rm.some(c=>c.id===a.comp)).map(a=>a.id)),open=M.att.filter(a=>ids.has(a.ass)).length;MN.elRm=rm.map(c=>c.id);
   return ovl(`<div class="mn-oh"><h2>Togliere ${rm.length} × ${e_(t.nome)}?</h2><button class="btn" onclick="MNX.config('${i.id}')" aria-label="Chiudi">✕</button></div><div>${rm.map(c=>e_(c.sigla)).join(', ')}</div><div class="muted" style="font-size:13px">Vengono tolti con le loro procedure${open?` e ${open} attività aperte`:''}. Lo storico resta.</div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.config('${i.id}')">Annulla</button><button class="btn pri" onclick="MNX.elQtyOk()">Togli</button></div>`)}},
 elQtyOk(){const i=I(MN.cfgImp),cs=MN.elRm||[];const ids=M.ass.filter(a=>cs.includes(a.comp)).map(a=>a.id);M.att=M.att.filter(a=>!ids.includes(a.ass));M.ass=M.ass.filter(a=>!cs.includes(a.comp));i.comps=i.comps.filter(c=>!cs.includes(c.id));MN.elRm=null;saveM();MNX.config(i.id);mt('Tolti')},
 togElOk(tid){const i=I(MN.cfgImp);const cs=(i.comps||[]).filter(c=>c.tipo===tid).map(c=>c.id);const ids=M.ass.filter(a=>cs.includes(a.comp)).map(a=>a.id);M.att=M.att.filter(a=>!ids.includes(a.ass));M.ass=M.ass.filter(a=>!cs.includes(a.comp));i.comps=i.comps.filter(c=>!cs.includes(c.id));saveM();drawCfg();mt('Tolto')},
 impSet(k,v){I(MN.cfgImp)[k]=v.trim()||(k==='cat'?null:'');saveM()},
 delImp(){const i=I(MN.cfgImp);ovl(`<h2>Eliminare ${e_(i.cod)}?</h2><p>Vengono tolti componenti, procedure assegnate e attività aperte. Lo storico resta.</p><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.config('${i.id}')">Annulla</button><button class="btn pri" onclick="MNX.delImpOk()">Elimina</button></div>`)},
 delImpOk(){const id=MN.cfgImp;M.att=M.att.filter(a=>a.imp!==id);M.ass=M.ass.filter(a=>a.imp!==id);M.imp=M.imp.filter(i=>i.id!==id);saveM();closeO();mt('Impianto eliminato')},
 addComp(){const s=document.getElementById('mnCSigla').value.trim();if(!s)return mt('Inserisci la sigla del componente');
  const i=I(MN.cfgImp),c={id:nid('c'),tipo:MN.cfgTipo,sigla:s};(i.comps=i.comps||[]).push(c);
  const ps=(T(MN.cfgTipo)?.procs||[]).filter(P);
  ps.forEach(pid=>assign(i.id,pid,null,null,c.id));saveM();drawCfg();mt('Componente aggiunto con '+ps.length+' procedure')},
 addExtra(cid){const pid=document.getElementById('mnXp_'+cid)?.value;if(!pid)return;assign(MN.cfgImp,pid,null,null,cid,false);saveM();drawCfg();mt('Procedura aggiunta solo a questo componente')},
 delAss(aid){M.att=M.att.filter(a=>a.ass!==aid);M.ass=M.ass.filter(a=>a.id!==aid);saveM();drawCfg()},
 delComp(cid){const i=I(MN.cfgImp);const ids=M.ass.filter(a=>a.comp===cid).map(a=>a.id);M.att=M.att.filter(a=>!ids.includes(a.ass));M.ass=M.ass.filter(a=>a.comp!==cid);i.comps=i.comps.filter(c=>c.id!==cid);saveM();drawCfg();mt('Componente rimosso (lo storico resta)')},
 addTipo(){const n=document.getElementById('mnTNome').value.trim();if(!n)return;const t={id:nid('t'),nome:n,procs:[]};M.tipi.push(t);saveM();MNX.editTipo(t.id)},
 togTipo(tid,pid,on){const t=T(tid);let n=0;
  M.imp.forEach(i=>(i.comps||[]).filter(c=>c.tipo===tid).forEach(c=>{const mine=M.ass.filter(a=>a.comp===c.id);
   if(on){if(!mine.some(a=>a.proc===pid)){assign(i.id,pid,null,null,c.id,true);n++}}
   else{const rm=mine.filter(a=>a.proc===pid&&isStd(a)).map(a=>a.id);if(rm.length){M.att=M.att.filter(a=>!rm.includes(a.ass));M.ass=M.ass.filter(a=>!rm.includes(a.id));n++}}}));
  t.procs=on?[...new Set([...t.procs,pid])]:t.procs.filter(x=>x!==pid);saveM();
  mt(n?(on?'Procedura aggiunta a ':'Procedura tolta da ')+n+' componenti'+(on?' (da fare alla prossima manutenzione)':''):'Tipo aggiornato')},
 win(v){M.winDays=Math.min(730,Math.max(1,Number(v)||90));saveM();draw();mt('Prossime scadenze: '+M.winDays+' giorni (salvato)')},
 setAvv(pid,v){const p=P(pid);if(!p||p._miss)return;p.avv=Math.max(0,Number(v)||0);saveM();draw();mt('Avviso di '+p.cod+': '+p.avv+' giorni prima (su tutti gli impianti)')},
 procOpen(g){MN.procOpen=MN.procOpen||{};MN.procOpen[g]=g==='_doc'?MN.procOpen[g]===false:!MN.procOpen[g];draw()},
 editProc,addStep(){const t=document.getElementById('mnNS').value.trim();if(!t)return;const i=document.getElementById('mnNI').value.trim();MN.tmpSteps.push(i?{t,foto:document.getElementById('mnNF').checked,i}:{t,foto:document.getElementById('mnNF').checked});document.getElementById('mnNS').value='';document.getElementById('mnNI').value='';document.getElementById('mnNF').checked=false;drawSteps()},
 stSet(k,f,v){const s=MN.tmpSteps[k];if(!s)return;if(f==='t'){v=String(v).trim();if(!v)return drawSteps()}if(f==='i'){v=String(v).trim();if(!v){delete s.i;return}}s[f]=v},
 docRepl(id,inp){const f=inp.files[0];if(!f)return;if(f.size>700*1024){inp.value='';return mt('Il file supera 700 KB: comprimilo')}
  const r=new FileReader();r.onload=async()=>{try{await window.FBM.putBlob('manutDoc',id,{name:f.name,type:f.type,data:r.result});BL[id]={name:f.name,type:f.type,data:r.result};
   let n=0;M.proc.forEach(p=>{if(p.doc&&p.doc.id===id){p.doc={...p.doc,name:f.name,type:f.type,size:f.size};n++}});if(MN.tmpDoc&&MN.tmpDoc.id===id)MN.tmpDoc={...MN.tmpDoc,name:f.name,type:f.type,size:f.size};
   saveM();if(S.tab==='cproc'&&document.getElementById('mnOvl')?.hidden!==false)draw();const el=document.getElementById('mnDocI');if(el)el.textContent='Allegato: '+f.name+' (nuova versione)';mt('Documento sostituito in '+n+' procedure')}catch(er){mt('Documento non sostituito: '+FB.err(er))}};r.readAsDataURL(f)},
 pickDoc(id){if(!id)return;const d=docList().find(x=>x.id===id);if(!d)return;MN.tmpDoc=d;document.getElementById('mnDocI').textContent='Collegato: '+d.name+' (stesso file, non duplicato)'},
 rmStep(k){MN.tmpSteps.splice(k,1);drawSteps()},mvStep(k,d){if(k+d<0)return;const s=MN.tmpSteps;[s[k],s[k+d]]=[s[k+d],s[k]];drawSteps()},
 loadDoc(inp){const f=inp.files[0];if(!f)return;if(f.size>700*1024){inp.value='';return mt('Il file supera 700 KB: comprimilo o usa un link')}
  const r=new FileReader();r.onload=()=>{MN.tmpDoc={name:f.name,type:f.type,size:f.size,_data:r.result};document.getElementById('mnDocI').textContent='Allegato: '+f.name+' ('+Math.round(f.size/1024)+' KB)'};r.readAsDataURL(f)},
 async saveProc(){const v=k=>document.getElementById(k).value.trim();if(!v('mnPCod'))return mt('Inserisci il codice');if(!MN.tmpSteps.length)return mt('Aggiungi almeno un passo');
  let d=MN.tmpDoc;if(d&&d._data){const id=nid('d');try{await window.FBM.putBlob('manutDoc',id,{name:d.name,type:d.type,data:d._data});BL[id]={name:d.name,type:d.type,data:d._data};d={id,name:d.name,type:d.type,size:d.size}}catch(er){return mt('Documento non salvato: '+FB.err(er))}}
  const data={cod:v('mnPCod'),desc:v('mnPDesc'),norma:v('mnPNorma'),tipo:v('mnPTipo'),int:Number(v('mnPInt'))||6,min:Number(v('mnPMin'))||0,avv:Math.max(0,Number(v('mnPAvv'))||0),mat:v('mnPMat'),est:document.getElementById('mnPEst').checked?1:0,steps:MN.tmpSteps,doc:d};
  if(MN.editId){const p=P(MN.editId);if(p.doc&&p.doc.id&&(!d||d.id!==p.doc.id)&&!docUsed(p.doc.id,p))window.FBM.delBlob('manutDoc',p.doc.id).catch(()=>{});Object.assign(p,data);
   M.att.filter(a=>a.proc===p.id).forEach(a=>{a.ok=p.steps.map((s,k)=>a.ok[k]||false);a.foto=p.steps.map((s,k)=>a.foto[k]||[])})}
  else{if(M.proc.some(x=>x.cod===data.cod))return mt('Codice '+data.cod+' già usato: scegline un altro');const np={id:nid('p'),...data};M.proc.push(np);if(MN.newTipo&&T(MN.newTipo)){MNX.togTipo(MN.newTipo,np.id,true);(MN.procOpen=MN.procOpen||{})[MN.newTipo]=true}}saveM();closeO();mt('Procedura salvata')},
 delProc(){const p=P(MN.editId);if(M.ass.some(a=>a.proc===p.id))return mt('Procedura assegnata a dei componenti: toglila prima da lì');
  if(p.doc&&p.doc.id&&!docUsed(p.doc.id,p))window.FBM.delBlob('manutDoc',p.doc.id).catch(()=>{});M.proc=M.proc.filter(x=>x.id!==p.id);M.tipi.forEach(t=>t.procs=t.procs.filter(x=>x!==p.id));saveM();closeO()},
 viewDocId(id){const p=M.proc.find(x=>x.doc&&x.doc.id===id);if(p)MNX.viewDoc(p.id)},
 async viewDoc(pid){const p=P(pid);const d=await blob('manutDoc',p.doc.id);if(!d)return mt('Documento non trovato');
  if(d.type.startsWith('image'))return ovl(`<h2>${e_(d.name)}</h2><img src="${d.data}" style="max-width:100%" alt="${e_(d.name)}"><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Chiudi</button></div>`);
  const b=await (await fetch(d.data)).blob(),u=URL.createObjectURL(b);
  ovl(`<h2>${e_(d.name)}</h2><iframe class="mn-doc" src="${u}" title="${e_(d.name)}"></iframe><div class="row" style="justify-content:flex-end"><a class="btn" href="${u}" target="_blank" rel="noopener">Apri a schermo intero</a><button class="btn" onclick="MNX.close()">Chiudi</button></div>`)},
 esegui(id){MN.ex=id;drawEx()},
 // --- trascinamento nella scheda impianto (solo responsabile)
 dgS(e,k){e.dataTransfer.setData('text/plain',k);e.dataTransfer.effectAllowed='move'},
 dgD(e,to){e.preventDefault();if(!isR())return;const k=e.dataTransfer.getData('text/plain')||'';const [t,x,z]=k.split(':');
  if(t==='a'){const s=M.ass.find(q=>q.id===x);if(!s)return;const pa=planned(s),from=pa?'pl':'df';if(from===to)return;const p=P(s.proc);
   if(to==='df'){MNX.togliOk(pa.id);return refresh()}
   const tit=to==='pl'?'Pianifica':'Segna come fatta',dv=to==='pl'?(s.next&&s.next>=tdy()?s.next:tdy()):tdy();
   ovl(`<div class="mn-oh"><h2>${tit}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(p.cod)} · ${e_(p.desc)}</b><div class="muted">${e_(CMP(s)||'')}</div></div>
   <div class="evf"><label>${to==='pl'?'Data':'Eseguita il'}<input type="date" id="mnDgD" value="${dv}" ${to==='ft'?`max="${tdy()}"`:''}></label>${to==='ft'?`<label>Eseguita da<select id="mnDgM"><option value="">${e_(me())}</option>${PERS().map(n=>`<option ${pa&&n===pa.man?'selected':''}>${e_(n)}</option>`).join('')}<option>Fornitore esterno</option></select></label>`:''}</div>
   ${to==='ft'?'<div class="muted" style="font-size:13px">Tutti i passi risultano confermati; la prossima scadenza si calcola da questa data.</div>':''}
   <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.dgOk('${s.id}','${to}')">Conferma</button></div>`);return}
  if(t==='x'){const a=M.att.find(q=>q.id===x);if(!a||to==='pl')return;if(to==='df'){MNX.togliOk(a.id);return refresh()}const p=PA(a)||{};
   ovl(`<div class="mn-oh"><h2>Segna come fatta</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div><div><b>${e_(p.cod||'')} · ${e_(p.desc||'')}</b></div><div class="evf"><label>Eseguita il<input type="date" id="mnDgD" value="${tdy()}" max="${tdy()}"></label><label>Eseguita da<select id="mnDgM"><option value="">${e_(me())}</option>${PERS().map(n=>`<option ${n===a.man?'selected':''}>${e_(n)}</option>`).join('')}<option>Fornitore esterno</option></select></label></div><div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" onclick="MNX.dgOk(null,'ft','${a.id}')">Conferma</button></div>`);return}
  if(t==='f'){if(to==='ft')return;if(to==='pl')return MNX.riapri(x,z,1);return MNX.elFatta(x,z)}},
 async dgOk(sid,to,aid){const s=sid&&M.ass.find(q=>q.id===sid);if(!s&&!aid)return closeO();const d=document.getElementById('mnDgD').value;if(!d)return mt('Inserisci la data');
  if(to==='pl'){closeO();if(planned(s))return mt('Già pianificata');return MNX.planNext(sid,d)}
  if(d>tdy())return mt('La data non può essere futura');const m=(document.getElementById('mnDgM')||{}).value||'';
  const ex=aid?M.att.find(q=>q.id===aid):(planned(s)||pend(s));if(aid&&!ex)return closeO();const a=ex||newAtt(s,null,null,null);const ok0=a.ok;a.ok=(a.ok||[]).map(()=>true);MN.ex=a.id;MN._cd=d;MN._ce=m||me();
  try{await MNX.chiudi()}finally{MN._cd=MN._ce=null;MN.ex=null;if(M.att.includes(a)){if(ex)a.ok=ok0;else M.att=M.att.filter(q=>q!==a)}}refresh()},
 segPer(id,v){if(!isR())return mt('Solo il responsabile può assegnare');const x=M.ric.find(y=>y.id===id);if(!x)return;x.per=v||null;x.mod=tdy();x.modDa=me();saveM();refresh();mt(v?'Segnalazione assegnata a '+v:'Assegnazione tolta')},
 tick(k,v){const a=M.att.find(x=>x.id===MN.ex);a.ok[k]=v;saveM();drawEx()},
 note(v){const a=M.att.find(x=>x.id===MN.ex);if(!a)return;a.note=v;saveM()},
 noteT(v){const a=M.att.find(x=>x.id===MN.ex);if(a)a.note=v},
 async foto(k,inp){const f=inp.files[0];if(!f)return;mt('Compressione foto…');try{const data=await compress(f),id=nid('f');
  await window.FBM.putBlob('manutFoto',id,{data,att:MN.ex,anno:tdy().slice(0,4)});BL[id]={data};const a=M.att.find(x=>x.id===MN.ex);(a.foto[k]=a.foto[k]||[]).push(id);saveM();drawEx();mt('Foto salvata ('+Math.round(data.length*.75/1024)+' KB)')}
  catch(er){mt('Foto non salvata: '+FB.err(er))}},
 delFoto(k,j){const a=M.att.find(x=>x.id===MN.ex);const id=a.foto[k][j];a.foto[k].splice(j,1);window.FBM.delBlob('manutFoto',id).catch(()=>{});saveM();drawEx()},
 async chiudi(part){const a=M.att.find(x=>x.id===MN.ex),p=PA(a),s=M.ass.find(x=>x.id===a.ass),i=IA(a);{const ne=document.getElementById('mnNote');if(ne&&!ne.disabled)a.note=ne.value}
  const fatto=k=>a.ok[k]&&(!p.steps[k].foto||(a.foto[k]||[]).length),orig=a.sub||p.steps.map((x,k)=>k),miss=orig.filter((o,k)=>!fatto(k));
  if(part){if(!miss.length)part=0;else a.ok=a.ok.map((v,k)=>fatto(k))}
  const c={...a,parziale:part?1:0,_mancanti:part?p.steps.filter((x,k)=>!fatto(k)).map(x=>x.t):null,chiusa:MN._cd||(()=>{const v=(document.getElementById('mnExD')||{}).value;return v&&v<=tdy()?v:tdy()})(),esec:MN._ce||(document.getElementById('mnExE')||{}).value||me(),_imp:a.imp?i.cod+' '+i.nome:'',_cat:a.cat||null,_cmp:CMP(a),_pcod:a.free?'Attività':p.cod,_pdesc:p.desc,_free:a.free||null,_norma:p.norma,_steps:p.steps.map(x=>({t:x.t,foto:x.foto,i:x.i||''}))};const y=c.chiusa.slice(0,4);
  try{const arr=await storico(y,true);arr.push(c);await saveYm(y)}catch(er){return mt('Chiusura non salvata: '+FB.err(er))}
  M.att=M.att.filter(x=>x.id!==a.id);if(!(M.anni||[]).includes(y))(M.anni=M.anni||[]).push(y);
  (M.fatte=M.fatte||[]).push({id:c.id,y,imp:a.imp||null,man:a.man||c.esec,esec:c.esec,chiusa:c.chiusa,parziale:part?1:0,cod:c._pcod,desc:c._pdesc,cmp:CMP(a)});
  LOG(part?'Chiusa in parte':'Completata',a,(part?'mancano: '+c._mancanti.join(', '):'tutti i passi confermati')+' · da '+c.esec);
  if(part&&!s){const r={id:nid('a'),vis:null,ass:null,imp:a.imp,comp:a.comp,proc:null,free:a.free||null,sub:miss,due:null,man:a.man||null,ok:miss.map(()=>false),foto:miss.map(()=>[]),note:'',orig:a.id};M.att.push(r);
   if(a.vis&&!M.att.some(x=>x.vis===a.vis))M.vis=M.vis.filter(x=>x.id!==a.vis);saveM();closeO();return mt('Chiusa in parte: i passi mancanti sono in «Da pianificare»')}
  let msg=part?'Chiusa in parte':'✓ Attività completata';if(s){c._prev={last:s.last,next:s.next,evt:s.evt,incompleto:s.incompleto||null};try{const arr=H[y];const me_=arr&&arr.find(x=>x.id===c.id);if(me_)me_._prev=c._prev;saveYm(y).catch(()=>{})}catch(e){}s.last=c.chiusa;s.incompleto=part?{data:c.chiusa,passi:c._mancanti}:null;if(p.tipo==='cal'){s.next=addM(s.next&&s.next<=c.chiusa?s.next:c.chiusa,p.int)}else if(p.tipo==='ultima'){s.next=addM(c.chiusa,p.int)}else{s.evt=false}msg+=p.tipo==='evento'?' · in attesa del prossimo evento':(part?' · i passi mancanti restano da concludere, prossima manutenzione dal ':' · prossima richiesta dal ')+fd(s.next)}
  if(a.vis&&!M.att.some(x=>x.vis===a.vis))M.vis=M.vis.filter(v=>v.id!==a.vis);
  saveM();closeO();mt(msg)},
 procPdf(id){const q=(MN.f.q||'').toLowerCase();if(id){const p=M.proc.find(x=>x.id===id);return p&&procPdf([p],p.cod+'_'+p.desc)}procPdf(M.proc.filter(p=>!q||(p.cod+' '+p.desc).toLowerCase().includes(q)).sort(byCod),'Procedure_'+tdy())},
 procPdfG(gid){const q=(MN.f.q||'').toLowerCase(),hit=p=>!q||(p.cod+' '+p.desc).toLowerCase().includes(q),inT=new Set(M.tipi.flatMap(t=>t.procs)),t=M.tipi.find(x=>x.id===gid);const l=(t?t.procs.map(id=>M.proc.find(p=>p.id===id)).filter(Boolean):M.proc.filter(p=>!inT.has(p.id))).filter(hit).sort(byCod);procPdf(l,'Procedure_'+(t?t.nome:'altre'))},
 pdfOpen(){const a=M.att.find(x=>x.id===MN.ex),ne=document.getElementById('mnNote');if(ne&&!ne.disabled)a.note=ne.value;const p=PA(a),i=IA(a);pdf(a,p,a.imp?i.cod+' '+i.nome+(i.cli?' ('+i.cli+')':''):'—',CMP(a))},
 async pdf(y,id){const a=(await storico(y)).find(x=>x.id===id);if(!a)return;const p={cod:a._pcod,desc:a._pdesc,norma:a._norma,steps:(()=>{const cur=(a._free&&a._free.steps)||P(a.proc)?.steps||[],st=a._steps||cur;return st.map(x=>x.i?x:{...x,i:(cur.find(c=>c.t===x.t)||{}).i||''})})(),_d:a._free?.desc};const i=I(a.imp);pdf(a,p,a._imp+(i&&i.cli?' ('+i.cli+')':''),a._cmp)},
 xls(){if(!window.XLSX)return mt('Excel non disponibile');const rows=(MN._sto||[]).map(a=>({Data:fd(a.chiusa),Impianto:a._imp,Cliente:I(a.imp)?.cli||'',Componente:a._cmp,Procedura:a._pcod,Descrizione:a._pdesc,'Eseguita da':a.esec,'Passi confermati':a.ok.filter(Boolean).length+'/'+a.ok.length,Foto:a.foto.flat().length,Note:a.xls?'':a.note}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),'Interventi '+MN.anno);XLSX.writeFile(wb,'Manutenzioni_'+MN.anno+'.xlsx')}
};
Object.assign(window.MNX,APX);
Object.assign(window.MNX,CPX);
{const OKRO=new Set(['segEnte','isgNew','isgOk','xsDel','isgF','ppTog','psF','psNew','psOk','pMese','pPSel','cpApri','f','anno','anno2','pSel','meseSel','plMese','plAnno','mese','segNew','segOk','segEd','close','cpTog','cpK','cpF','comF','uF','pz','pzS','pzX','pzAll','pzReset','sortI','q','reset','tabS','apriImp','impBack','viewBlob','showD','viewDocId','viewDoc','pdfOpen','pdf','noteT','procPdf','procPdfG','xls','diag','itTg','itOp','win','idx','spOpen','tapMenu']);
 Object.keys(window.MNX).forEach(k=>{const fn=window.MNX[k];if(typeof fn!=='function'||OKRO.has(k))return;window.MNX[k]=function(...a){if(isRO()&&!((/^cp|^drop$|^pMese$/.test(k))&&canCPM()))return mt('Puoi solo inserire richieste di intervento');return fn.apply(this,a)}})}
})();
