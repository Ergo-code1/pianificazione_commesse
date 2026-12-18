# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() (su s e m), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.20.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['Cambi produzione chiusi salvati anche nello storico (manutStorico/cpAAAA): restano anche se il piano viene sovrascritto o la riga eliminata',
         '«Sovrascrivi tutto» non cancella più i cambi chiusi',
         'Storico interventi: cambi chiusi nell\'elenco insieme agli interventi (filtri, ricerca, Excel); Storico produzione legge anche lo storico']
BETA_N = 1

def applica(s, m):
    def rep(a, b, n=1):
        nonlocal m
        c = m.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r} in manutenzione.js, trovati {c}')
        m = m.replace(a, b)

    # --- archivio dei cambi chiusi: un documento per mese in manutStorico (cp2026-12, …) ---
    rep("function vPSto(){const L=CPA().filter(x=>x.mch)", r"""// archivio cambi produzione chiusi: copia compatta in manutStorico/cpAAAA (resta anche se la riga sparisce dal piano)
const cpCh=x=>x&&(x.chiusa||x.mch);
const cpKy=x=>'cp'+cpCh(x).slice(0,4);
function cpDirty(x){if(x&&x._cy){(M.cpRm=M.cpRm||[]).push({id:x.id,y:x._cy});delete x._cy}}
async function cpArchAll(){if(MN._cpA||!MN.ready||(MN._cpE&&Date.now()-MN._cpE<300000))return;const D=(M.cp||[]).filter(x=>cpCh(x)&&!x._cy),R=(M.cpRm||[]).slice();if(!D.length&&!R.length)return;MN._cpA=1;
 try{const by={};D.forEach(x=>(by[cpKy(x)]=by[cpKy(x)]||[]).push(x));R.forEach(r=>by[r.y]=by[r.y]||[]);
  for(const y of Object.keys(by)){const arr=await storico(y,true),ids=new Set([...R.filter(r=>r.y===y).map(r=>r.id),...by[y].map(x=>x.id)]);
   const a2=arr.filter(c=>!ids.has(c.id)).concat(by[y].map(x=>{const c=JSON.parse(JSON.stringify(x));['_cy','ord','grp','car','da','presa','monP'].forEach(k=>delete c[k]);Object.keys(c).forEach(k=>{if(c[k]==null||c[k]==='')delete c[k]});c._arch=tdy();return c}));
   if(JSON.stringify(a2).length>900000){mt('Archivio cambi '+y.slice(2)+' vicino al limite di 1 MB: avvisa l\'assistenza');throw new Error('archivio pieno')}
   H[y]=a2;await saveYm(y);by[y].forEach(x=>x._cy=y)}
  M.cpRm=(M.cpRm||[]).filter(r=>!R.includes(r));MN._cpE=0;MN._cpA=0;saveM()}catch(e){MN._cpE=Date.now();console.warn('archivio cambi',e)}finally{MN._cpA=0}}
// cambi chiusi: righe del piano + archivio (vale la riga del piano, se c'è ancora)
async function cpMix(anni){await Promise.all(anni.map(k=>storico('cp'+k)));const L=new Map();anni.forEach(k=>(H['cp'+k]||[]).forEach(c=>L.set(c.id,c)));(M.cp||[]).filter(cpCh).forEach(x=>L.set(x.id,x));return [...L.values()]}
const cpLive=x=>(M.cp||[]).some(z=>z.id===x.id);
async function stoCP(y){const f=MN.f,L=(await cpMix([y])).filter(x=>x.chiusa&&x.chiusa.slice(0,4)===y&&(cpOk(x)||x.oreM!=null)&&(isR()||sameP(x.chDa,me()))&&!f.proc&&(!f.imp||cpImps(x).some(i=>i.id===f.imp))&&(!f.man||x.chDa===f.man)&&(!f.da||x.chiusa>=f.da)&&(!f.a||x.chiusa<=f.a)&&qm('linea '+cpR(x.ris),x.prod,x.note,x.noteM,x.chDa,x.mano&&x.mano.cod));MN._stoC=L;return L}
function stoMix(A,C,f){return [...A.map(a=>[a.chiusa,f(a)]),...C.map(x=>[x.chiusa,item('var(--ok)',cpLbl(x),`<span><b>${fd(x.chiusa)}</b></span><span>${e_(x.chDa||x.per||'')}</span><span>cambio produzione</span>${x.oreM?`<span>${hOre(x.oreM)}</span>`:''}${x.noteM?`<span>📝 ${e_(x.noteM)}</span>`:''}${cpSub(x)}`,cpLive(x)&&cpEdOk(x)?`<button class="btn sm" onclick="MNX.cpFin('${x.id}','man',1)">Modifica</button>`:'')])].sort((a,b)=>a[0]<b[0]?1:a[0]>b[0]?-1:0).map(z=>z[1])}
async function vPSto(){const cy=tdy().slice(0,4),L=(await cpMix([cy,String(+cy-1)])).filter(x=>!x.avR&&x.mch)""")
    rep("""canCP()||sameP(x.mon,me())?`<button class="btn sm" onclick="MNX.cpMonRiapri('${x.id}')">Riapri</button>`:''""",
        """cpLive(x)&&(canCP()||sameP(x.mon,me()))?`<button class="btn sm" onclick="MNX.cpMonRiapri('${x.id}')">Riapri</button>`:''""")

    # ogni salvataggio controlla se ci sono cambi chiusi da archiviare; all'avvio archivia quelli già chiusi
    rep("function saveM(){", "function saveM(){setTimeout(()=>typeof cpArchAll==='function'&&cpArchAll(),0);")
    rep("setTimeout(addMP,4500);", "setTimeout(addMP,4500);setTimeout(cpArchAll,6000);")

    # chiusura, modifica e riapertura: l'archivio va aggiornato
    rep("cpFinOk(id,r,ed){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(ed&&!cpEdOk(x))return;",
        "cpFinOk(id,r,ed){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(ed&&!cpEdOk(x))return;cpDirty(x);")
    rep("cpMonRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;",
        "cpMonRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;cpDirty(x);")
    rep("cpRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;",
        "cpRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;cpDirty(x);")
    rep("if(!x)return mt('Riga non trovata');Object.assign(x,o,{mod:tdy(),modDa:me()})",
        "if(!x)return mt('Riga non trovata');cpDirty(x);Object.assign(x,o,{mod:tdy(),modDa:me()})")

    # «Sovrascrivi tutto» tiene i cambi chiusi
    rep("if(m==='sov')M.cp=(M.cp||[]).filter(x=>x.avR&&!x.chiusa);",
        "if(m==='sov')M.cp=(M.cp||[]).filter(x=>(x.avR&&!x.chiusa)||cpCh(x));")
    rep("«Sovrascrivi tutto» cancella tutto e inserisce il nuovo piano.",
        "«Sovrascrivi tutto» cancella le righe non chiuse e inserisce il nuovo piano (i cambi chiusi restano, anche nello storico).")

    # --- Storico interventi: cambi chiusi nell'elenco, filtri e Excel ---
    rep("async function vSto(){\n const y=MN.anno,list_=", "async function vSto(){\n const y=MN.anno,C_=await stoCP(y),list_=")
    rep("`${list_.length} interventi nel ${y} · ", "`${list_.length} interventi${C_.length?' e '+C_.length+' cambi produzione':''} nel ${y} · ")
    m2 = re.sub(r"\n \(\(\)=>\{const C=\(M\.cp\|\|\[\]\)\.filter\(x=>x\.chiusa&&cpOk\(x\).*?</details>`:''\}\)\(\)\+", "\n ", m, count=1, flags=re.S)
    if m2 == m:
        raise SystemExit('beta_prova: riquadro «Cambi produzione chiusi» non trovato')
    m = m2
    rep(" list(list_.map(a=>{const ok=a.ok.filter(Boolean).length;", " list(stoMix(list_,C_,a=>{const ok=a.ok.filter(Boolean).length;")
    rep("""'Passi confermati':a.ok.filter(Boolean).length+'/'+a.ok.length,Foto:a.foto.flat().length,Note:a.xls?'':a.note}));""",
        """'Passi confermati':a.ok.filter(Boolean).length+'/'+a.ok.length,Foto:a.foto.flat().length,Note:a.xls?'':a.note})).concat((MN._stoC||[]).map(x=>({Data:fd(x.chiusa),Impianto:'Linea '+cpR(x.ris),Cliente:'',Componente:x.mano?'mano '+x.mano.cod:'',Procedura:x.avR?'Avviamento':'Cambio produzione',Descrizione:x.prod||'','Eseguita da':x.chDa||x.per||'','Passi confermati':'',Foto:'',Note:[x.noteM,x.note].filter(Boolean).join(' · ')}))).sort((a,b)=>{const d=v=>String(v||'').split('/').reverse().join('');return d(b.Data).localeCompare(d(a.Data))});""")

    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
