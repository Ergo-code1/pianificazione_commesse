# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() (su s e m), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.22.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['Cambi produzione › Chiuse / Tutte: ricerca, chiuse dalla più recente, oltre 100 righe pagine da 50',
         'Spazio dati (peso di ogni documento e sezione) + avviso 1 MB anche su app/stato',
         'Attività chiuse delle persone: nei dati solo ultimi 60 giorni (le altre nello storico), elenco a pagine',
         'Cambi chiusi: nel piano solo ultimi 15 giorni, gli altri nell\'archivio; viste che leggono anche l\'archivio',
         'Elenchi a pagine: segnalazioni archiviate, produzione, altri reparti, registro, storico produzione']
BETA_N = 2

def applica(s, m):
    def rep(a, b, n=1):
        nonlocal m
        c = m.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r} in manutenzione.js, trovati {c}')
        m = m.replace(a, b)

    # elenco: ricerca e ordine (aperte nell'ordine del piano, poi chiuse dalla più recente); oltre 100 righe pagine da 50
    rep("L=all.filter(x=>f==='tutte'||(f==='chiuse'?!op(x):op(x)));",
        "L0=all.filter(x=>f==='tutte'||(f==='chiuse'?!op(x):op(x))),q=f==='aperte'?'':String(MN.cpQ||'').trim().toLowerCase(),"
        "LQ=q?L0.filter(x=>['linea '+cpR(x.ris),x.prod,x.ins,x.stato,x.note,x.noteM,x.noteP,x.per,x.mon,x.chDa,x.mchDa,x.mano&&x.mano.cod,fd(x.chiusa||x.mch||'')].join(' ').toLowerCase().includes(q)):L0,"
        "LS=f==='aperte'?LQ:[...LQ.filter(op),...LQ.filter(x=>!op(x)).sort((a,b)=>String(b.chiusa||b.mch||'').localeCompare(String(a.chiusa||a.mch||'')))],"
        "NN=LS.length,CPG=50,np=f!=='aperte'&&NN>100?Math.ceil(NN/CPG):1,pg=Math.min(MN.cpPg||0,np-1),L=np>1?LS.slice(pg*CPG,pg*CPG+CPG):LS,"
        "nav=np>1?`<div class=\"row\" style=\"justify-content:center;gap:8px;margin:8px 0\"><button class=\"btn sm\" ${pg?'':'disabled'} onclick=\"MNX.cpPg(0)\" aria-label=\"Prima pagina\">«</button><button class=\"btn sm\" ${pg?'':'disabled'} onclick=\"MNX.cpPg(${pg-1})\" aria-label=\"Pagina precedente\">‹</button><span class=\"muted\" style=\"font-size:13px\">Pagina ${pg+1} di ${np} · righe ${pg*CPG+1}–${Math.min(NN,pg*CPG+CPG)} di ${NN}</span><button class=\"btn sm\" ${pg<np-1?'':'disabled'} onclick=\"MNX.cpPg(${pg+1})\" aria-label=\"Pagina successiva\">›</button><button class=\"btn sm\" ${pg<np-1?'':'disabled'} onclick=\"MNX.cpPg(${np-1})\" aria-label=\"Ultima pagina\">»</button></div>`:'';")
    # i separatori di gruppo del piano valgono solo per le righe aperte
    rep("sep=g!==null&&x.grp!==g?", "sep=op(x)&&g!==null&&x.grp!==g?")
    # casella di ricerca e pagine sopra e sotto la tabella
    rep("</div>`+\n (L.length?`<div style=\"overflow:auto\">",
        "</div>`+(f!=='aperte'?`<div class=\"row\" style=\"gap:8px;margin-bottom:6px\"><input type=\"search\" style=\"flex:1;min-width:200px;max-width:420px\" placeholder=\"Cerca linea, prodotto, persona, EOAT, data…\" aria-label=\"Cerca nei cambi\" value=\"${e_(MN.cpQ||'')}\" onchange=\"MNX.cpQ(this.value)\"><span class=\"muted\" style=\"font-size:13px\">${NN} righe${q?' trovate':''}${np>1?' · pagine da '+CPG:''}</span></div>`:'')+nav+\n (L.length?`<div style=\"overflow:auto\">")
    rep("<tbody>${rows}</tbody></table></div>`:", "<tbody>${rows}</tbody></table></div>${L.length>10?nav:''}`:")
    rep("cpF(k){MN.cpF=k;draw()}", "cpF(k){MN.cpF=k;MN.cpPg=0;draw()},\n cpQ(v){MN.cpQ=v;MN.cpPg=0;draw()},\n cpPg(p){MN.cpPg=p;draw()}")


    # ================= Beta 3.6.22.2: dati che crescono ed elenchi lunghi =================
    def reps(a, b, n=1):
        nonlocal s
        c = s.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r} in index.html, trovati {c}')
        s = s.replace(a, b)

    # --- elenco a pagine comune: fino a 100 righe tutte, oltre pagine da 50 ---
    rep("// archivio cambi produzione chiusi: copia compatta", r"""// elenco a pagine: fino a 100 righe tutte, oltre pagine da 50 (pagina in MN._pg[k], torna alla prima se cambia sig)
const PG_TUTTE=100,PG_N=50;
function pgNav(k,pg,np,n){const b=(p,tx,a,ok)=>`<button class="btn sm" ${ok?'':'disabled'} onclick="MNX.pg('${k}',${p})" aria-label="${a}">${tx}</button>`;return `<div class="row" style="justify-content:center;gap:8px;margin:8px 0">${b(0,'«','Prima pagina',pg>0)}${b(pg-1,'‹','Pagina precedente',pg>0)}<span class="muted" style="font-size:13px">Pagina ${pg+1} di ${np} · ${pg*PG_N+1}–${Math.min(n,pg*PG_N+PG_N)} di ${n}</span>${b(pg+1,'›','Pagina successiva',pg<np-1)}${b(np-1,'»','Ultima pagina',pg<np-1)}</div>`}
function pgL(k,L,f,vuoto,sig){MN._pg=MN._pg||{};MN._pgS=MN._pgS||{};const sg=String(sig==null?'':sig);if(MN._pgS[k]!==sg){MN._pgS[k]=sg;MN._pg[k]=0}const n=L.length;if(n<=PG_TUTTE)return list(L.map(f),vuoto||'');
 const np=Math.ceil(n/PG_N),pg=Math.min(MN._pg[k]||0,np-1),nav=pgNav(k,pg,np,n);return nav+list(L.slice(pg*PG_N,pg*PG_N+PG_N).map(f),'')+nav}
// pulizia dei dati che crescono nel documento della manutenzione:
// attività chiuse delle persone (M.fatte) solo ultimi 60 giorni: le altre restano nello storico;
// cambi produzione chiusi solo ultimi 15 giorni nel piano: gli altri restano nell'archivio cpAAAA (solo se già archiviati)
const FATTE_GG=60,CP_GG=15;
const cpFin=x=>x.avR?!!x.chiusa:!!(x.chiusa&&x.mch);
function pulisci(){if(!MN.ready||MN.old||MN._cpA||MN.noProc)return;const t=tdy(),lf=addD(t,-FATTE_GG),lc=addD(t,-CP_GG);let ch=0;
 const n0=(M.fatte||[]).length;if(n0){M.fatte=M.fatte.filter(x=>!x.chiusa||x.chiusa>=lf);if(M.fatte.length!==n0)ch=1}
 const old=x=>cpFin(x)&&x._cy&&[x.chiusa,x.mch].filter(Boolean).sort().pop()<lc&&!(M.cp||[]).some(y=>y.avR===x.id&&!y.chiusa);
 if((M.cp||[]).some(old)){eoS('');eoatSug([]);const k=M.cp.length;M.cp=M.cp.filter(x=>!old(x));if(M.cp.length!==k)ch=1}
 if(ch)saveM()}
const cpAnni=()=>{const y=tdy().slice(0,4);return [y,String(+y-1)]};
// archivio cambi produzione chiusi: copia compatta""")
    rep("if(!D.length&&!R.length)return;MN._cpA=1;", "if(!D.length&&!R.length)return pulisci();MN._cpA=1;")
    # chiudendo l'avviamento cambia anche il cambio di origine: anche lui va riarchiviato
    rep("cpFinOk(id,r,ed){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(ed&&!cpEdOk(x))return;cpDirty(x);",
        "cpFinOk(id,r,ed){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;if(ed&&!cpEdOk(x))return;cpDirty(x);cpDirty(avOf(x));")
    rep("cpRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;cpDirty(x);",
        "cpRiapri(id){const x=(M.cp||[]).find(y=>y.id===id);if(!x)return;cpDirty(x);cpDirty(avOf(x));")
    rep(" cpPg(p){MN.cpPg=p;draw()}", r""" cpPg(p){MN.cpPg=p;draw()},
 pg(k,p){MN._pg=MN._pg||{};MN._pg[k]=p;draw()},
 vaiSto(p){S.tab='msto';MN.tab='msto';MN.f={imp:'',stato:'',man:isR()?(p||''):'',proc:'',q:'',da:'',a:'',cat:''};render()},
 async spazio(){const kb=b=>(b/1024).toFixed(b<10240?1:0)+' KB',sz=o=>new Blob([JSON.stringify(o==null?null:o)]).size,LIM=1048576;
  const bar=(b,lim)=>{const p=Math.min(100,Math.round(b/lim*100)),c=p>85?'#c62828':p>60?'var(--warn)':'var(--ok)';return `<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;height:8px;border-radius:4px;background:var(--line);overflow:hidden"><div style="width:${p}%;height:100%;background:${c}"></div></div><b style="color:${c};font-size:12px;min-width:40px;text-align:right">${p}%</b></div>`};
  const tab=(tit,o,lim,nota)=>{const keys=Object.keys(o||{}),tot=sz(o),rows=keys.map(k=>[k,sz(o[k]),Array.isArray(o[k])?o[k].length:null]).sort((a,b)=>b[1]-a[1]).slice(0,14);
   return `<div class="mn-step"><div class="mn-oh"><b>${tit}</b><span class="muted" style="font-size:12px">${kb(tot)} di ${kb(lim)}</span></div>${bar(tot,lim)}${nota?`<div class="muted" style="font-size:12px">${nota}</div>`:''}<table style="width:100%;font-size:12px;margin-top:6px;border-collapse:collapse">${rows.map(([k,b,n])=>`<tr><td style="padding:2px 4px">${e_(k)}${n!=null?` <span class="muted">(${n})</span>`:''}</td><td style="padding:2px 4px;text-align:right;white-space:nowrap">${kb(b)}</td><td style="padding:2px 4px;width:40%">${bar(b,lim)}</td></tr>`).join('')}</table></div>`};
  const y=tdy().slice(0,4);await storico(y);await storico('cp'+y).catch(()=>{});const ym=(window.FBM&&window.FBM._ym)||{};
  const mesi=Object.keys(ym).filter(k=>k.startsWith(y+'_')||k.startsWith('cp'+y+'_')).sort().map(k=>[k,sz({att:ym[k]}),(ym[k]||[]).length]);
  const {proc,...man}=curM(),ST=['repSez','repSezV','archivio','ex','enti','pInfo','voci','master','persone','ruoli','commesse','eventi','utenti','nextId','admOk','fest'],sto=Object.fromEntries(ST.map(k=>[k,S[k]??null]));
  ovl(`<div class="mn-oh"><h2>Spazio dati</h2><button class="btn" onclick="MNX.close()" aria-label="Chiudi">✕</button></div>
  <div class="muted" style="font-size:13px">Ogni documento del database può pesare al massimo 1 MB: oltre, i salvataggi non riescono. Verde fino al 60%, arancione fino all'85%, rosso oltre.</div>
  ${tab('Manutenzione (app/manut)',man,LIM,'Attività chiuse delle persone: tenute '+FATTE_GG+' giorni · cambi produzione chiusi: tenuti '+CP_GG+' giorni (gli altri sono nello storico).')}
  ${tab('Procedure (manutDoc/_proc)',{proc},LIM)}
  ${tab('Ergo Plan: commesse, persone, calendario (app/stato)',sto,LIM)}
  <div class="mn-step"><b>Storico ${y}, un documento per mese</b><table style="width:100%;font-size:12px;margin-top:6px;border-collapse:collapse">${mesi.map(([k,b,n])=>`<tr><td style="padding:2px 4px">${k.startsWith('cp')?'Cambi produzione '+k.slice(7,9)+'/'+y:'Interventi '+k.slice(5,7)+'/'+y} <span class="muted">(${n})</span></td><td style="padding:2px 4px;text-align:right;white-space:nowrap">${kb(b)}</td><td style="padding:2px 4px;width:40%">${bar(b,LIM)}</td></tr>`).join('')||'<tr><td class="muted">Nessun documento per mese ancora (lo storico viene diviso al primo salvataggio).</td></tr>'}</table></div>`)}""")
    rep("""<button class="btn" onclick="MNX.diag()">Diagnostica</button>`""",
        """<button class="btn" onclick="MNX.diag()">Diagnostica</button>${R||(typeof isAdm_==='function'&&isAdm_())?`<button class="btn" onclick="MNX.spazio()">📦 Spazio dati</button>`:''}`""")
    # app/stato: avviso come per la manutenzione
    reps("async function doSave(){if(!S.user||!base)return;const loc=packO();if(stab(loc)===stab(base))return;",
         "async function doSave(){if(!S.user||!base)return;const loc=packO();if(stab(loc)===stab(base))return;{const b=new Blob([stab(loc)]).size;if(b>900000&&Date.now()-(window._szW||0)>600000){window._szW=Date.now();toastP('Attenzione: dati di Ergo Plan vicini al limite di 1 MB ('+Math.round(b/1024)+' KB): avvisa l\\'assistenza')}}")

    # --- Attività chiuse delle persone: a pagine, cambi dal piano (15 giorni), rimando allo storico ---
    rep(".sort((a,b)=>b.chiusa.localeCompare(a.chiusa)).slice(0,30);\n const fcp=", ".sort((a,b)=>b.chiusa.localeCompare(a.chiusa));\n const fcp=")
    rep("${list(FC.map(x=>item('var(--ok)',cpLbl(x),", "${pgL('fc',FC.map(x=>item('var(--ok)',cpLbl(x),")
    rep("""<button class="btn sm" onclick="MNX.cpRiapri('${x.id}')">Riapri</button>`:'')),'')}`:'';""",
        """<button class="btn sm" onclick="MNX.cpRiapri('${x.id}')">Riapri</button>`:'')),h=>h,'',MN.pSel)}`:'';""")
    rep("${list(F.map(x=>item(x.parziale?", "${pgL('fatte',F.map(x=>item(x.parziale?")
    rep("""<button class="btn sm" onclick="MNX.togliFatta('${x.id}')">Togli</button>`:''}`)),'')}`:'';""",
        """<button class="btn sm" onclick="MNX.togliFatta('${x.id}')">Togli</button>`:''}`)),h=>h,'',MN.pSel)}`:'';""")
    rep("const fh=F.length?`<div class=\"mn-oh mn-sec\"><h3>Completate", "const fOld=`<div class=\"mn-info\" style=\"margin-top:10px\">Qui ci sono le attività chiuse negli ultimi ${FATTE_GG} giorni e i cambi produzione degli ultimi ${CP_GG} giorni. Le precedenti sono nello storico. <button class=\"btn sm\" onclick=\"MNX.vaiSto('${e_(MN.pSel||'')}')\">📜 Apri lo storico</button></div>`;\n const fh=F.length?`<div class=\"mn-oh mn-sec\"><h3>Completate")
    rep("(nC?fh+fcp:E('Nessuna attività chiusa.'))", "(nC?fh+fcp:E('Nessuna attività chiusa.'))+fOld")

    # --- elenchi a pagine ---
    rep("list(L.slice(0,300).map(logItem),'Nessun evento registrato. Il registro parte da questa versione.')",
        "pgL('log',L,logItem,'Nessun evento registrato. Il registro parte da questa versione.',JSON.stringify(MN.f))")
    rep("urgBar(l0)+ricList(l,true)}", "urgBar(l0)+pgL('ric',l,r=>ricItem(r,true),'Nessuna segnalazione.',st+JSON.stringify(MN.f))}")
    rep(" list(L.map(r=>item(r.arch?'var(--ok)':'var(--warn)',`${r.lin?", " pgL('pseg',L,r=>item(r.arch?'var(--ok)':'var(--warn)',`${r.lin?")
    rep("""<button class="btn sm" onclick="MNX.psDel('${r.id}')" aria-label="Elimina">✕</button>`:'')),'Nessuna segnalazione.')}""",
        """<button class="btn sm" onclick="MNX.psDel('${r.id}')" aria-label="Elimina">✕</button>`:''),'Nessuna segnalazione.',f)}""")
    rep(" list(L.map(x=>{const a=xaFind(x.r);return item(", " pgL('isg',L,x=>{const a=xaFind(x.r);return item(")
    rep("""${PL.map(p=>`<option>${e_(p)}</option>`).join('')}</select>`:'')}),'Nessuna segnalazione.')}""",
        """${PL.map(p=>`<option>${e_(p)}</option>`).join('')}</select>`:'')},'Nessuna segnalazione.',f)}""")
    rep(" return list(L.slice(0,300).map(x=>item('var(--ok)',cpLbl(x),`<span><b>${fd(x.mch)}</b></span>", " return pgL('psto',L,x=>item('var(--ok)',cpLbl(x),`<span><b>${fd(x.mch)}</b></span>")
    rep("""<button class="btn sm" onclick="MNX.cpMonRiapri('${x.id}')">Riapri</button>`:'')),'Nessun cambio chiuso.')}""",
        """<button class="btn sm" onclick="MNX.cpMonRiapri('${x.id}')">Riapri</button>`:''),'Nessun cambio chiuso.')}""")

    # --- viste che devono vedere anche i cambi tolti dal piano (archivio) ---
    rep("function vCP(){const R=canCP(),all=cpL().filter(x=>!x.avR),",
        "async function vCP(){const R=canCP(),all=((MN.cpF||'aperte')!=='aperte'?(await cpMix(cpAnni())).filter(cpOk):cpL()).filter(x=>!x.avR),")
    rep("""<div class="row" style="gap:4px;flex-wrap:nowrap">${cpBtn(av||x)}${canCP()?`<button class="btn sm" onclick="MNX.cpEd('${x.id}')">Modifica</button>""",
        """<div class="row" style="gap:4px;flex-wrap:nowrap">${cpLive(x)?cpBtn(av||x):'<span class="muted" style="font-size:12px">archiviato</span>'}${canCP()&&cpLive(x)?`<button class="btn sm" onclick="MNX.cpEd('${x.id}')">Modifica</button>""")
    rep("function vPPian(){const m=MN.pm||(MN.pm=tdy().slice(0,7));",
        "async function vPPian(){const m=MN.pm||(MN.pm=tdy().slice(0,7));const _cpA=(await cpMix([m.slice(0,4)])).filter(x=>!x.avR&&!cpLive(x));")
    rep(" const ev={};CPA().filter(x=>/^\\d{4}-\\d{2}-\\d{2}$/.test(x.ini||''))", " const ev={};[...CPA(),..._cpA].filter(x=>/^\\d{4}-\\d{2}-\\d{2}$/.test(x.ini||''))")
    rep("CPE=eoI?(M.cp||[]).filter(x=>x.chiusa&&!x.avR&&eoMine(x.mano,i))", "CPE=eoI?(await cpMix(cpAnni())).filter(x=>x.chiusa&&!x.avR&&eoMine(x.mano,i))")

    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
