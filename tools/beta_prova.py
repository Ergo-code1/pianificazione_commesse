# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() (su s e m), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.11.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['Cambi produzione › carica Excel: sovrascrivi solo le date del file, oppure dal… al…, mantenendo le altre righe']
BETA_N = 1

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

    # ===== Cambi produzione: sovrascrittura parziale del piano (per date) =====
    rep("""<p class="muted">«Metti in coda» aggiunge le nuove righe a quelle esistenti. «Sovrascrivi» cancella tutto e inserisce il nuovo piano.</p>""",
        r"""<p class="muted">«Metti in coda» aggiunge le nuove righe a quelle esistenti. «Sovrascrivi tutto» cancella tutto e inserisce il nuovo piano.</p>
  ${(()=>{const D=[...new Set(P_.rows.map(r=>r.ini).filter(Boolean))].sort(),inD=new Set(D),nD=M.cp.filter(x=>inD.has(x.ini)&&!x.avR&&!x.chiusa&&!x.mch).length;return D.length?`<div class="mn-info" style="display:grid;gap:8px"><b>Sovrascrivi solo una parte, mantenendo le altre righe</b>
  <div class="row" style="justify-content:space-between;gap:8px"><span style="font-size:13px">Solo le <b>${D.length}</b> date di inizio presenti nel file (dal ${fd(D[0])} al ${fd(D[D.length-1])}): sostituisce ${nD} righe aperte con quelle date.</span><button class="btn" onclick="MNX.cpLoad('date')">Sovrascrivi le date del file</button></div>
  <div class="row" style="justify-content:space-between;gap:8px;align-items:flex-end"><div class="evf" style="flex:1"><label>Dal<input type="date" id="mnCPda" value="${D[0]}"></label><label>Al<input type="date" id="mnCPa" value="${D[D.length-1]}"></label></div><button class="btn" onclick="MNX.cpLoad('per')">Sovrascrivi dal… al…</button></div>
  <div class="muted" style="font-size:12px">Sostituisce le righe con data di inizio nel periodo e inserisce le righe del file di quel periodo; le altre righe restano. Le righe già chiuse e gli avviamenti non vengono toccati. Se una riga del file è uguale a una sostituita (linea, prodotto, data) mantiene manutentore e montastampi assegnati.</div></div>`:''})()}""")
    rep("""<button class="btn pri" onclick="MNX.cpLoad('sov')">Sovrascrivi</button>""", """<button class="btn pri" onclick="MNX.cpLoad('sov')">Sovrascrivi tutto</button>""")
    rep("cpLoad(m){const N=MN._cpN;if(!N)return;MN._cpN=null;",
        r"""cpLoad(m){const N=MN._cpN;if(!N)return;MN._cpN=null;
  if(m==='date'||m==='per'){let inR,lab;const g=k=>(document.getElementById(k)||{}).value||'';
   if(m==='date'){const D=new Set(N.rows.map(r=>r.ini).filter(Boolean));inR=d=>!!d&&D.has(d);lab=D.size+' date del file'}
   else{const da=g('mnCPda'),a=g('mnCPa');if(!da||!a||a<da){MN._cpN=N;return mt('Indica le date dal… al… (la seconda non prima della prima)')}inR=d=>!!d&&d>=da&&d<=a;lab='dal '+fd(da)+' al '+fd(a)}
   const key=x=>[cpN(x.ris),String(x.prod||'').trim().toLowerCase(),x.ini||''].join('|'),fix=x=>x.avR||x.chiusa||x.mch,old=M.cp||[];
   const rem=old.filter(x=>inR(x.ini)&&!fix(x)),rs=new Set(rem),stay=old.filter(x=>!rs.has(x)),done=new Set(old.filter(x=>inR(x.ini)&&fix(x)&&!x.avR).map(key)),byK=new Map(rem.map(x=>[key(x),x]));
   const inF=N.rows.filter(r=>inR(r.ini)),NR=inF.filter(r=>!done.has(key(r))),g0=old.length?Math.max(...old.map(x=>x.grp||0))+1:0;let kp=0;
   const ins=NR.map(r=>{const o=byK.get(key(r));if(o&&(o.per||o.mon))kp++;return{id:nid('cp'),...r,grp:g0+r.grp,ord:0,per:o?o.per||null:null,presa:o?o.presa||null:null,mon:o?o.mon||null:null,monP:o?o.monP||null:null,mch:null,chiusa:null,chDa:null,car:tdy()}});
   const p0=old.findIndex(x=>rs.has(x)),at=p0>=0?old.slice(0,p0).filter(x=>!rs.has(x)).length:stay.length;stay.splice(at,0,...ins);stay.forEach((x,i)=>x.ord=i);M.cp=stay;
   M.cpInfo={data:N.data||null,file:N.file,car:tdy(),da:me(),parz:lab};saveM();closeO();
   return mt('Piano aggiornato ('+lab+'): '+rem.length+' righe sostituite con '+ins.length+(kp?' · '+kp+' assegnazioni mantenute':'')+(inF.length-NR.length?' · '+(inF.length-NR.length)+' già chiuse non reinserite':'')+(N.rows.length-inF.length?' · '+(N.rows.length-inF.length)+' righe del file fuori periodo ignorate':''))}""")
    # informazione sul piano caricato
    rep("""caricato il ${fd(inf.car)}${inf.da?' da '+e_(inf.da):''}</span>""", """caricato il ${fd(inf.car)}${inf.da?' da '+e_(inf.da):''}${inf.parz?' (solo '+e_(inf.parz)+')':''}</span>""")

    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
