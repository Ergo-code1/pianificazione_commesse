# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() (su s e m), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.16.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['Attività assegnate: segnalazioni «entro 2 mesi» raggruppate per impianto come le attività, senza titolo schiacciato',
         'Attività assegnate: schede scadenza visibili anche su computer; apertura automatica sulla scheda che ha attività',
         'Attività assegnate: titoli delle attività visibili nel gruppo dell\'impianto chiuso']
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

    # schede «entro 2 mesi / oltre 2 mesi / chiuse»: .pchips è nascosto su schermo largo → display:flex esplicito
    rep("""<div class="pchips" role="group" aria-label="Scadenza" style="margin-bottom:12px">""",
        """<div class="pchips" role="group" aria-label="Scadenza" style="display:flex;margin-bottom:12px">""")
    # se non c'è nulla entro 2 mesi (e nessuna segnalazione) si apre la scheda che ha attività
    rep("""tb=MN.pTab||'a',nC=F.length+FC.length,""",
        """nC=F.length+FC.length,tb=MN.pTab||(A.length||SG0.length?'a':B.length?'b':nC?'c':'a'),""")
    # gruppo impianto chiuso: titoli delle attività sotto il nome
    rep("""<summary class="mn-gh"><div><h3>${e_(i.cod)} · ${e_(i.nome)}</h3>""",
        """<summary class="mn-gh"><div><h3>${e_(i.cod)}${i.nome?' · '+e_(i.nome):''}</h3><div style="font-size:14px;font-weight:600;margin:2px 0">${arr.slice(0,5).map(a=>{const p=PA(a)||{};return e_((p.cod?p.cod+' · ':'')+(p.desc||''))}).join('<br>')}${arr.length>5?`<br><span class="muted">… e altre ${arr.length-5}</span>`:''}</div>""")

    # «entro 2 mesi»: segnalazioni assegnate raggruppate per impianto come le attività (titoli visibili a gruppo chiuso)
    rep("${urgBar(SG0)}${ricList(SG,true)}", "${urgBar(SG0)}${sgGrp(SG)}")
    rep("function vPers(){", r"""function sgGrp(L){if(!L.length)return list([],'Nessuna segnalazione.');const g={};L.forEach(r=>(g[r.imp||'']=g[r.imp||'']||[]).push(r));MN._go=MN._go||{};
 return `<div class="mn-list">${Object.keys(g).sort((a,b)=>String((I(a)||{}).cod||'~').localeCompare(String((I(b)||{}).cod||'~'),'it',{numeric:true})).map(id=>{const i=I(id)||{cod:'Senza impianto',nome:''},arr=g[id],k='s'+id,uu=[...new Set(arr.map(urgK))].sort((a,b)=>URG[b][0]-URG[a][0]).map(u=>URG[u][1]).join(' · ');
  return `<details class="mn-grp" ${MN._go[k]?'open':''} ontoggle="MN._go['${k}']=this.open"><summary class="mn-gh"><div><h3>${e_(i.cod)}${i.nome?' · '+e_(i.nome):''}</h3><div style="font-size:14px;font-weight:600;margin:2px 0">${arr.slice(0,5).map(r=>e_(r.desc||'')).join('<br>')}${arr.length>5?`<br><span class="muted">… e altre ${arr.length-5}</span>`:''}</div><div class="muted" style="font-size:13px">${arr.length} ${arr.length>1?'segnalazioni':'segnalazione'} · ${uu}</div></div></summary><div class="mn-wrapR">${ricList(arr,true)}</div></details>`}).join('')}</div>`}
function vPers(){""")
    # dentro il gruppo i pulsanti vanno sotto il testo (niente titolo schiacciato)
    reps(".pchips{display:none;", ".mn-wrapR .mn-it{grid-template-columns:6px minmax(0,1fr)}.mn-wrapR .mn-r{grid-column:2;justify-content:flex-start}\n.pchips{display:none;")
    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
