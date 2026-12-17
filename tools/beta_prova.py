# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Quando le prove sono approvate: applicare le stesse modifiche ai file di produzione e svuotare PROVE.
import re
PROVE = ['3.6.10: avviamento sulla stessa riga del cambio (tabella Cambi produzione); scheda EOAT «Montata su» per linea']

def applica(s, m):
    def rep(a, b, n=1):
        nonlocal m
        c = m.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r}, trovati {c}')
        m = m.replace(a, b)
    # ===== tabella Cambi produzione: l'avviamento resta sulla riga del cambio =====
    rep("function vCP(){const R=canCP(),all=cpL(),f=MN.cpF||'aperte',L=all.filter(x=>f==='tutte'||(f==='chiuse'?x.chiusa:!x.chiusa));",
        "function vCP(){const R=canCP(),all=cpL().filter(x=>!x.avR),avO=x=>(M.cp||[]).find(y=>y.avR===x.id&&!y.chiusa),op=x=>!x.chiusa||!!avO(x),f=MN.cpF||'aperte',L=all.filter(x=>f==='tutte'||(f==='chiuse'?!op(x):op(x)));")
    rep("""const rows=L.map(x=>{const [t,c]=cpSt(x),sep=""", """const rows=L.map(x=>{const av=avO(x),[t,c]=av?['⚠ Setup fatto, avviamento '+(av.per?'in carico a '+av.per:'da prendere in carico'),'var(--warn)']:cpSt(x),sep=""")
    rep("""return sep+`<tr style="${x.chiusa?'opacity:.55':''}">""", """return sep+`<tr style="${!op(x)?'opacity:.55':''}">""")
    rep("""<td ${td}>${!cpOk(x)?'<span class="muted" title="Linea senza robot">— senza robot</span>':R&&!x.chiusa?`<select class="btn sm" aria-label="Manutentore" onchange="MNX.cpPer('${x.id}',this.value)"><option value="">—</option>${PL.map(p=>`<option ${p===x.per?'selected':''}>${e_(p)}</option>`).join('')}</select>`:e_(x.per||'')}</td>""",
        """<td ${td}>${!cpOk(x)?'<span class="muted" title="Linea senza robot">— senza robot</span>':av?(R?`<select class="btn sm" aria-label="Manutentore avviamento" title="Manutentore per l'avviamento" onchange="MNX.cpPer('${av.id}',this.value)"><option value="">▶ avviamento —</option>${[...new Set([...PL,...(av.per?[av.per]:[])])].map(p=>`<option ${p===av.per?'selected':''}>${e_(p)}</option>`).join('')}</select>`:'▶ '+e_(av.per||'—')):R&&!x.chiusa?`<select class="btn sm" aria-label="Manutentore" onchange="MNX.cpPer('${x.id}',this.value)"><option value="">—</option>${PL.map(p=>`<option ${p===x.per?'selected':''}>${e_(p)}</option>`).join('')}</select>`:e_(x.per||'')}</td>""")
    rep("""<div class="row" style="gap:4px;flex-wrap:nowrap">${cpBtn(x)}${canCP()""", """<div class="row" style="gap:4px;flex-wrap:nowrap">${cpBtn(av||x)}${canCP()""")
    rep("""${tab('aperte','Aperte',all.filter(x=>!x.chiusa).length)}${tab('chiuse','Chiuse',all.filter(x=>x.chiusa).length)}""",
        """${tab('aperte','Aperte',all.filter(op).length)}${tab('chiuse','Chiuse',all.filter(x=>!op(x)).length)}""")
    
    # ===== scheda EOAT: «Montata su» per linea (non per ogni impianto della linea) =====
    rep("""const U=Object.entries(M.eoU||{}).map(([im,o])=>{const e=Object.values(o).find(v=>String(v.cod||'').trim().toLowerCase()===k);return e?{im,n:e.n,last:e.last}:null}).filter(Boolean).sort((a,b)=>a.last<b.last?1:-1);""",
        """const UL={};Object.entries(M.eoU||{}).forEach(([im,o])=>{const e=Object.values(o).find(v=>String(v.cod||'').trim().toLowerCase()===k),ln=cpN((I(im)||{}).cod);if(!e||!ln)return;const u=UL[ln]=UL[ln]||{ln,n:0,last:''};u.n=Math.max(u.n,e.n);if(e.last>u.last)u.last=e.last});const U=Object.values(UL).sort((a,b)=>a.last<b.last?1:-1);""")
    rep("""Montata su: ${U.map(u=>`<b>${e_((I(u.im)||{}).cod||'?')}</b> (${u.n} ${u.n>1?'volte':'volta'}, ultima ${fd(u.last)})`).join(' · ')}""",
        """Montata su: ${U.map(u=>`<b>linea ${e_(u.ln)}</b> (${u.n} ${u.n>1?'volte':'volta'}, ultima ${fd(u.last)})`).join(' · ')}""")
    # versione Beta: produzione + ".1" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.1'" % v).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.1"' % v)
    return s, m
