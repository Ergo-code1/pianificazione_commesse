# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() con rep(...) / reps(...), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.10.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['Ingegneria: lavori archiviati per commessa (Vari senza commessa) con note e foto consultabili',
         'Ingegneria → Manutenzione: da commessa chiusa crea impianto, con scelta di note e foto da trasferire']
BETA_N = 2

def applica(s, m):
    def rep(a, b, n=1):
        nonlocal m
        c = m.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r} in manutenzione.js, trovati {c}')
        m = m.replace(a, b)
    def reps(a, b, n=1):
        nonlocal s
        c = s.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r} in index.html, trovati {c}')
        s = s.replace(a, b)

    # ===== 1. Ingegneria: lavori archiviati organizzati per commessa, note e foto consultabili =====
    a = s.index('function arcSide(){'); b = s.index('\nfunction arcBind(', a)
    s = s[:a] + r"""function arcSide(){const A=S.archivio||{},n=Object.keys(A).reduce((k,y)=>k+arcList(y).length,0);if(!n)return'';return`<div class="cclosed"><button class="btn sm" id="togA">🗄 Lavori archiviati (${n})</button></div>`}
const arcV=x=>{const c=S.commesse.find(k=>k.id===x.comm);return !x.comm||(c?!!c.trasv:/^SEG-/.test(String(x.comm)))};
function arcOpen(){let o=$('#arcOvl');if(!o){o=document.createElement('div');o.id='arcOvl';o.className='ovl';document.body.appendChild(o);o.onclick=e=>{if(e.target===o)o.remove()}}
 const A=S.archivio||{},ys=Object.keys(A).filter(y=>arcList(y).length).sort().reverse();if(!ys.length){o.remove();return toastP('Nessun lavoro archiviato')}
 const y=ys.includes(S.arcY)?S.arcY:'*',q=String(S.arcQ||'').trim().toLowerCase();
 const L=(y==='*'?ys:[y]).flatMap(yy=>arcList(yy).map(x=>({x,y:yy}))).filter(({x})=>!q||[x.comm,x.commNome,x.cliente,...x.att.map(a=>a.nome+' '+(a.pers||'')+' '+(a.nt||[]).map(n=>n.t).join(' '))].join(' ').toLowerCase().includes(q));
 const G={};L.forEach(e=>{const k=arcV(e.x)?'~vari':e.x.comm;(G[k]=G[k]||[]).push(e)});
 const keys=Object.keys(G).sort((a,b)=>a==='~vari'?1:b==='~vari'?-1:String(a).localeCompare(String(b),'it',{numeric:true}));
 const nf=(yy,x,a)=>{const n=(a.nt||[]).length,f=(a.ft||[]).length;return`<button class="btn sm ${n+f?'pri':''}" data-arnf="${yy}|${x.id}|${a.id}" title="Apri dettagli, note e foto">📝 Apri${n+f?` · ${n} note · ${f} foto`:''}</button>`};
 const per=a=>[a.ini?fmt(a.ini):'',a.fin&&a.fin!==a.ini?fmt(a.fin):''].filter(Boolean).join(' → ');
 const it=({x,y:yy})=>{const a=x.att[0];return`<div style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:6px 0"><div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start"><div style="min-width:0;cursor:pointer" data-arnf="${yy}|${x.id}|${a.id}"><b style="text-decoration:underline;text-decoration-color:var(--line)">${esc(a.nome)}</b><div class="muted" style="font-size:12px">${esc(a.pers||'—')}${per(a)?' · '+per(a):''}${a.stato?' · '+esc(a.stato):''} · archiviata il ${fmt(x.archiviataIl)}</div></div><div class="row" style="gap:4px">${nf(yy,x,a)}${can('edit')?`<button class="btn sm" data-arest="${yy}|${x.id}">Ripristina</button>${S.delA===x.id?`<button class="btn sm pri" data-adel2="${yy}|${x.id}">Conferma eliminazione</button><button class="btn sm" data-adelno>Annulla</button>`:`<button class="btn sm" data-adel="${x.id}">Elimina</button>`}`:''}</div></div>
  ${x.att.length>1?`<div style="margin:6px 0 0 14px;border-left:2px solid var(--line);padding-left:10px">${x.att.slice(1).map(s=>`<div class="row" style="justify-content:space-between;gap:8px;font-size:13px;padding:3px 0"><span>${esc(s.nome)} <span class="muted">· ${esc(s.pers||'—')}${s.stato?' · '+esc(s.stato):''}</span></span>${nf(yy,x,s)}</div>`).join('')}</div>`:''}</div>`};
 o.innerHTML=`<div class="box" style="width:min(100%,900px)"><div class="row" style="justify-content:space-between"><h2>🗄 Lavori archiviati</h2><button class="btn sm" id="arX">✕</button></div>
  <div class="row" style="gap:8px"><input id="arQ" type="search" placeholder="🔍 cerca commessa, lavoro, persona, nota…" value="${esc(S.arcQ||'')}" style="flex:1;min-width:180px"><select id="arY"><option value="*">Tutti gli anni</option>${ys.map(v=>`<option ${v===y?'selected':''}>${v}</option>`).join('')}</select></div>
  <div class="muted" style="font-size:12px">${L.length} lavori · ${keys.length} ${keys.length===1?'gruppo':'gruppi'} · organizzati per commessa di provenienza; quelli senza commessa sono in «Vari»</div>
  <div>${keys.map(k=>{const g=G[k],x0=g[0].x,c=S.commesse.find(z=>z.id===k),nn=g.reduce((t,e)=>t+e.x.att.reduce((u,a)=>u+(a.nt||[]).length+(a.ft||[]).length,0),0);
   return`<details ${q||keys.length<=3?'open':''} style="border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:8px 0"><summary style="cursor:pointer"><b>${k==='~vari'?'📂 Vari':`<span class="code">${esc(k)}</span> ${esc((c&&c.nome)||x0.commNome||'')}`}</b> <span class="muted" style="font-size:12px">${k!=='~vari'&&(x0.cliente||(c&&c.cliente))?esc(x0.cliente||c.cliente)+' · ':''}${g.length} lavori${nn?' · '+nn+' note/foto':''}${c&&c.chiusa?' · commessa chiusa':''}${k!=='~vari'&&!c?' · commessa eliminata':''}</span></summary>${g.sort((a,b)=>String(b.x.archiviataIl).localeCompare(String(a.x.archiviataIl))).map(it).join('')}</details>`}).join('')||'<div class="muted">Nessun lavoro trovato.</div>'}</div></div>`;
 const Q=o.querySelector('#arQ');Q.oninput=()=>{S.arcQ=Q.value;arcOpen();const n=$('#arQ');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}};
 o.querySelector('#arY').onchange=e=>{S.arcY=e.target.value;arcOpen()};o.querySelector('#arX').onclick=()=>o.remove();
 const take=v=>{const [yy,id]=v.split('|'),L2=S.archivio[yy],i=L2.findIndex(x=>x.id===id),x=L2.splice(i,1)[0];if(!L2.length)delete S.archivio[yy];return x};
 o.querySelectorAll('[data-arest]').forEach(b=>b.onclick=()=>{const [yy,id]=b.dataset.arest.split('|'),x=S.archivio[yy].find(z=>z.id===id),c=S.commesse.find(k=>k.id===x.comm);if(!c){toastP('La commessa '+x.comm+' non esiste più');return}take(b.dataset.arest);x.att[0].liv=0;c.att.push(...x.att);S.eventi.push(...(x.eventi||[]));S.selC=c.id;toastP('Attività ripristinata in '+c.id);render();arcOpen()});
 o.querySelectorAll('[data-adel]').forEach(b=>b.onclick=()=>{S.delA=b.dataset.adel;arcOpen()});
 o.querySelectorAll('[data-adelno]').forEach(b=>b.onclick=()=>{S.delA=null;arcOpen()});
 o.querySelectorAll('[data-adel2]').forEach(b=>b.onclick=()=>{take(b.dataset.adel2);S.delA=null;toastP('Attività eliminata definitivamente');render();arcOpen()});
 o.querySelectorAll('[data-arnf]').forEach(b=>b.onclick=()=>arcNF(b.dataset.arnf))}
// note e foto di un lavoro archiviato (sola lettura)
function arcNF(v){const [yy,xid,aid]=v.split('|'),x=((S.archivio||{})[yy]||[]).find(z=>z.id===xid),a=x&&x.att.find(z=>String(z.id)===String(aid));if(!a)return;
 const o=document.createElement('div');o.className='ovl arcNF';document.body.appendChild(o);o.onclick=e=>{if(e.target===o)o.remove()};const nt=a.nt||[],ft=a.ft||[],fdt=d=>fmt(String(d).slice(0,10))+String(d).slice(10);
 o.innerHTML=`<div class="box" style="width:min(100%,720px)"><div><span class="mono" style="color:var(--accent)">${esc(x.comm||'')}</span><h2>Note e foto</h2><div class="muted" style="font-size:12px">${esc(x.commNome||'')}</div></div>
  <div style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;display:grid;gap:3px;font-size:14px"><b style="font-size:16px">${esc(a.nome)}</b><span><span class="muted">Persona:</span> ${esc(a.pers||'—')}</span>${a.ini||a.fin?`<span><span class="muted">Periodo:</span> ${a.ini?fmt(a.ini):'—'}${a.fin&&a.fin!==a.ini?' → '+fmt(a.fin):''}</span>`:''}${a.stato?`<span><span class="muted">Stato:</span> ${esc(a.stato)}</span>`:''}${a.ore!=null&&a.ore!==''?`<span><span class="muted">Ore previste:</span> ${esc(a.ore)}</span>`:''}${a.by?`<span><span class="muted">Inserita da:</span> ${esc(a.by)}</span>`:''}<span><span class="muted">Archiviata il:</span> ${fmt(x.archiviataIl)}</span>${x.att[0]!==a?`<span><span class="muted">Sottovoce di:</span> ${esc(x.att[0].nome)}</span>`:x.att.length>1?`<span><span class="muted">Sottovoci:</span> ${x.att.slice(1).map(z=>esc(z.nome)).join(', ')}</span>`:''}</div>
  <div class="rh" style="margin:0">Note (${nt.length})</div>
  <div class="stack">${nt.map(n=>`<div style="border:1px solid var(--line);border-radius:8px;padding:8px 10px"><div class="muted" style="font-size:11px">${esc(n.by)} · ${fdt(n.d)}</div><div style="white-space:pre-wrap">${esc(n.t)}</div></div>`).join('')||'<div class="muted">Nessuna nota.</div>'}</div>
  <div class="rh" style="margin:0">Foto (${ft.length})</div><div class="row" style="flex-wrap:wrap;gap:8px">${ft.map(f=>`<span style="display:grid;gap:2px;width:130px"><a href="#" data-arfv="${f.id}"><img data-arfi="${f.id}" alt="Foto" style="width:130px;height:130px;object-fit:cover;border-radius:6px;background:var(--line)"></a><span class="muted" style="font-size:10px">${esc(f.by)} · ${fdt(f.d)}</span></span>`).join('')||'<span class="muted">Nessuna foto.</span>'}</div>
  <div class="row" style="justify-content:flex-end"><button class="btn sm" data-arfx>Chiudi</button></div></div>`;
 o.querySelector('[data-arfx]').onclick=()=>o.remove();
 o.querySelectorAll('[data-arfv]').forEach(l=>l.onclick=async e=>{e.preventDefault();const d=await nfGet(l.dataset.arfv);if(d){const w=window.open();w&&(w.document.body.innerHTML='<img src="'+d+'" style="max-width:100%">')}});
 ft.forEach(f=>nfGet(f.id).then(d=>{const im=o.querySelector(`[data-arfi="${f.id}"]`);if(im&&d)im.src=d}))}""" + s[b:]
    reps("#gOvl{position:fixed;", "#arcOvl,.arcNF{position:fixed;inset:0;background:rgb(0 0 0/.5);display:grid;place-items:center;z-index:40;padding:16px}.arcNF{z-index:41}#arcOvl .box,.arcNF .box{background:var(--surface);color:var(--fg);border-radius:16px;padding:22px;box-shadow:var(--shadow);display:grid;gap:14px;max-height:90vh;overflow:auto}#arcOvl input,#arcOvl select{min-width:0}\n#gOvl{position:fixed;")
    reps("function arcBind(){$('#togA')&&($('#togA').onclick=()=>{S.showA=!S.showA;render()});",
         "function arcBind(){$('#togA')&&($('#togA').onclick=()=>arcOpen());")

    # ===== 2. Commessa chiusa → impianto in area manutenzione =====
    reps("""id="cClose">${c.chiusa?'Riapri commessa':'Chiudi commessa'}</button>""",
         """id="cClose">${c.chiusa?'Riapri commessa':'Chiudi commessa'}</button>${c.chiusa?`<button class="btn sm ${c.imp?'':'pri'}" id="cImp" title="Crea un impianto in area manutenzione da questa commessa">${c.imp?'🏭 Impianto '+esc(c.impCod||''):'🏭 Crea impianto in manutenzione'}</button>`:''}""")
    reps(" $('#togC')&&($('#togC').onclick=()=>{S.showC=!S.showC;render()});",
         " $('#togC')&&($('#togC').onclick=()=>{S.showC=!S.showC;render()});\n $('#cImp')&&($('#cImp').onclick=()=>{if(window.MNX&&MNX.engImp)MNX.engImp(c.id);else toastP('Area manutenzione non disponibile')});")

    ENG = r"""
// --- Ingegneria → Manutenzione: impianto da una commessa chiusa (note e foto da trasferire a scelta)
async function engImp(cid){const c=(S.commesse||[]).find(k=>k.id===cid);if(!c)return;
 if(!MN.ready){start();mt('Caricamento area manutenzione…');let k=0;while(!MN.ready&&k++<60)await new Promise(r=>setTimeout(r,250));if(!MN.ready)return mt('Area manutenzione non disponibile: aprila una volta e riprova')}
 if(c.imp&&I(c.imp)){if(confirm('Da questa commessa è già stato creato l\'impianto '+I(c.imp).cod+'.\n\nAprirlo?'))MNX.apriImp(c.imp);return}
 const AT=[...c.att.map(a=>({a,arc:0})),...Object.values(S.archivio||{}).flat().filter(x=>x.comm===c.id).flatMap(x=>x.att.map(a=>({a,arc:1})))];
 const NT=[],FT=[];AT.forEach(({a,arc})=>{(a.nt||[]).forEach(n=>NT.push({...n,an:a.nome,arc}));(a.ft||[]).forEach(f=>FT.push({...f,an:a.nome,arc}))});
 NT.sort((a,b)=>String(a.d).localeCompare(String(b.d)));MN._eng={cid,NT,FT};const fdt=d=>fd(String(d).slice(0,10))+String(d).slice(10);
 const all=(k,v)=>`<button class="btn sm" onclick="document.querySelectorAll('.${k}').forEach(e=>e.checked=${v})">${v?'Tutte':'Nessuna'}</button>`;
 ovl(`<div class="mn-oh"><h2>🏭 Impianto dalla commessa ${e_(c.id)}</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
 <div class="muted" style="font-size:13px">${e_(c.nome)}${c.cliente?' · '+e_(c.cliente):''}${c.chiusaIl?' · chiusa il '+fd(c.chiusaIl):''}</div>
 <div class="evf"><label>Categoria<select id="mnECat">${catOpts('')}</select></label><label>Nome impianto *<input id="mnECod" placeholder="es. Isola 64"></label><label>Commessa<input id="mnENome" value="${e_(c.id+' · '+c.nome)}"></label><label>Cliente<input id="mnECli" value="${e_(c.cliente||'')}"></label><label>Descrizione<input id="mnEDesc"></label></div>
 <h3 style="margin:10px 0 4px">Note da trasferire <span class="mn-n">${NT.length}</span></h3>${NT.length?`<div class="row" style="gap:6px;margin-bottom:4px">${all('mnEN',true)}${all('mnEN',false)}</div><div style="max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:4px 8px">${NT.map((n,k)=>`<label class="mn-chk" style="padding:5px 0;border-bottom:1px solid var(--line)"><input type="checkbox" class="mnEN" data-k="${k}" checked> <span><span class="muted" style="font-size:12px">${e_(n.an)} · ${e_(n.by||'')} · ${fdt(n.d)}${n.arc?' · archiviata':''}</span><br>${e_(n.t)}</span></label>`).join('')}</div>`:'<div class="muted">Nessuna nota nelle attività della commessa.</div>'}
 <h3 style="margin:10px 0 4px">Foto da trasferire <span class="mn-n">${FT.length}</span></h3>${FT.length?`<div class="row" style="gap:6px;margin-bottom:4px">${all('mnEF',true)}${all('mnEF',false)}</div><div class="row" style="flex-wrap:wrap;gap:8px;max-height:300px;overflow:auto">${FT.map((f,k)=>`<label style="display:grid;gap:2px;width:120px;cursor:pointer;font-size:11px"><img id="mnEFi${k}" alt="Foto" style="width:120px;height:120px;object-fit:cover;border-radius:6px;background:var(--line)"><span><input type="checkbox" class="mnEF" data-k="${k}" checked> ${e_(f.an)}</span></label>`).join('')}</div>`:'<div class="muted">Nessuna foto nelle attività della commessa.</div>'}
 <div class="muted" style="font-size:12px">Le note scelte compaiono nella scheda dell'impianto («Note delle manutenzioni»); le foto scelte diventano documenti dell'impianto. In ingegneria non viene tolto nulla.</div>
 <div class="row" style="justify-content:flex-end"><button class="btn" onclick="MNX.close()">Annulla</button><button class="btn pri" id="mnEOk" onclick="MNX.engImpOk()">Crea impianto</button></div>`);
 FT.forEach((f,k)=>window.FBM.getBlob('manutFoto',f.id).then(d=>{const im=document.getElementById('mnEFi'+k);if(im&&d&&d.data)im.src=d.data}).catch(()=>{}))}
async function engImpOk(){const E=MN._eng;if(!E)return;const c=(S.commesse||[]).find(k=>k.id===E.cid);if(!c)return;const v=k=>(document.getElementById(k)||{}).value?.trim()||'';
 if(!v('mnECod'))return mt('Inserisci il nome dell\'impianto');const sel=k=>[...document.querySelectorAll('.'+k+':checked')].map(e=>+e.dataset.k);
 const ns=sel('mnEN').map(k=>E.NT[k]),fs=sel('mnEF').map(k=>E.FT[k]),bt=document.getElementById('mnEOk');if(bt)bt.disabled=true;
 const i={id:nid('i'),cod:v('mnECod'),nome:v('mnENome'),cli:v('mnECli'),desc:v('mnEDesc'),cat:v('mnECat')||null,comps:[],docs:[],engC:c.id,engN:ns.map(n=>({d:String(n.d||''),by:n.by||'',t:n.t,a:n.an||''}))};
 let ko=0;for(const [k,f] of fs.entries()){try{const d=await window.FBM.getBlob('manutFoto',f.id);if(!d||!d.data)throw 0;const id=nid('d'),ty=(String(d.data).match(/^data:([^;]+)/)||[])[1]||'image/jpeg',nm='foto_'+c.id+'_'+(k+1)+'.'+(ty.split('/')[1]||'jpg').replace('jpeg','jpg');
   await window.FBM.putBlob('manutDoc',id,{name:nm,type:ty,data:d.data});BL[id]={name:nm,type:ty,data:d.data};i.docs.push({id,tipo:'alt',comp:null,data:String(f.d||'').slice(0,10)||null,scad:null,note:'Foto dalla commessa '+c.id+' · '+(f.an||'')+(f.by?' ('+f.by+')':''),name:nm,type:ty,size:Math.round(String(d.data).length*.75)})}catch(er){ko++}}
 M.imp.push(i);c.imp=i.id;c.impCod=i.cod;c.impIl=tdy();saveM();if(typeof render==='function')render();closeO();
 mt('Impianto '+i.cod+' creato'+(ns.length?' · '+ns.length+' note':'')+(i.docs.length?' · '+i.docs.length+' foto':'')+(ko?' · '+ko+' foto non copiate':''));
 if(confirm('Impianto '+i.cod+' creato in area manutenzione.\n\nAprirlo ora per configurarlo (componenti e procedure)?'))MNX.config(i.id)}
"""
    rep("window.MNX={", ENG + "window.MNX={engImp,engImpOk,")
    # note dell'ingegneria nella scheda impianto
    rep("const note=[...CPE.filter(x=>x.noteM)",
        "const note=[...(i.engN||[]).map(n=>({d:n.d.slice(0,10),chi:n.by,t:n.t,p:'Ingegneria '+(i.engC||''),c:n.a||''})),...CPE.filter(x=>x.noteM)")

    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
