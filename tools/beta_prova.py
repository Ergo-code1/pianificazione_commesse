# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() (su s e m), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.22.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['Cambi produzione › Chiuse / Tutte: ricerca, chiuse dalla più recente, oltre 100 righe pagine da 50']
BETA_N = 1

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

    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
