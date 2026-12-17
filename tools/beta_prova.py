# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Quando le prove sono approvate: applicare le stesse modifiche ai file di produzione e svuotare PROVE.
import re
PROVE = ['3.6.10: avviamento sulla stessa riga del cambio (tabella Cambi produzione); scheda EOAT «Montata su» per linea', 'note per l\'avviamento alla chiusura del setup «Da ripianificare»', 'elenco Impianti: EOAT da manutenere / in forte degrado']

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
    # ===== note per l'avviamento (scritte da chi chiude il setup con «Da ripianificare») =====
    TG = "onchange=\"document.getElementById('mnCFavw').hidden=this.value!=='rip'\""
    rep('<input type="radio" name="mnCFa" value="ok">', '<input type="radio" name="mnCFa" value="ok" ' + TG + '>')
    rep('<input type="radio" name="mnCFa" value="rip">', '<input type="radio" name="mnCFa" value="rip" ' + TG + '>')
    rep("«Setup fatto, da verificare in avviamento».</div></div>`:''}",
        "«Setup fatto, da verificare in avviamento».</div></div>`:''}${r==='man'&&!x.avR&&(!ed||x.avS==='rip')?`<div class=\"evf\" id=\"mnCFavw\" ${ed?'':'hidden'}><label>Note per l'avviamento (le legge chi farà l'avviamento)<textarea id=\"mnCFav\" rows=\"3\" placeholder=\"es. verificare presa pezzo, regolare velocità, controllare sensori…\">${e_(x.avN||'')}</textarea></label></div>`:''}")
    rep("if(av){x.avS=av;if(av==='rip')cpAvNew(x)}",
        "const avN=((g('mnCFav')||{}).value||'').trim()||null;if(av){x.avS=av;if(av==='rip'){x.avN=avN;cpAvNew(x)}}else if(ed&&x.avS==='rip'){x.avN=avN;(M.cp||[]).filter(y=>y.avR===x.id&&!y.chiusa).forEach(y=>y.avN=avN)}")
    rep("note:'',grp:x.grp", "note:'',avN:x.avN||null,grp:x.grp")
    # dove si leggono: voce dell'avviamento, informazioni del cambio (anche produzione), finestra di chiusura dell'avviamento
    rep(", da verificare in avviamento</span>`:''}${avInfo(x)}", ", da verificare in avviamento</span>`:''}${x.avR&&x.avN?`<span style=\"flex-basis:100%\">📝 <b>Note per l'avviamento:</b> ${e_(x.avN)}</span>`:''}${avInfo(x)}")
    rep("⚠ Setup fatto, da verificare in avviamento</span>`:x.avS", "⚠ Setup fatto, da verificare in avviamento</span>${x.avN?`<span style=\"flex-basis:100%\">📝 Note per l'avviamento: ${e_(x.avN)}</span>`:''}`:x.avS")
    rep("'Verifica in avviamento (setup già fatto)':r==='man'?'Parte manutenzione (robot)':'Parte montastampi'}${x.ini?' · '+fd(x.ini):''}</div></div>",
        "'Verifica in avviamento (setup già fatto)':r==='man'?'Parte manutenzione (robot)':'Parte montastampi'}${x.ini?' · '+fd(x.ini):''}</div></div>${x.avR&&x.avN?`<div class=\"mn-info\" style=\"margin-top:8px;border-left:4px solid var(--warn)\"><div class=\"muted\" style=\"font-size:12px\">📝 Note per l'avviamento${(avOf(x)||{}).chDa?' di '+e_(avOf(x).chDa):''}</div><div>${e_(x.avN)}</div></div>`:''}")
    # tabella cambi: note sotto lo stato
    rep("""<td ${td}><span style="color:${c};font-weight:600;font-size:12px">${e_(t)}</span></td>""",
        """<td ${td}><span style="color:${c};font-weight:600;font-size:12px">${e_(t)}</span>${av&&av.avN?`<div style="font-size:12px;white-space:normal;max-width:320px">📝 ${e_(av.avN)}</div>`:''}</td>""")
    # ===== elenco Impianti: la EOAT «da manutenere» / «in forte degrado» lo dice sulla scheda =====
    rep("function vImpM(){", """// stato della EOAT indicato dal manutentore (se non c'è una manutenzione eseguita dopo)
const eoW=i=>{if(!isEoI(i))return null;const o=eoS('c:'+String(i.cod||'').trim().toLowerCase());if(!o||o.st==='ok')return null;const lt=lastOf(i.id);if(lt&&lt>=o.d)return null;const z=MST.find(q=>q[0]===o.st);return z?[z[1],z[2]]:null};
function vImpM(){""")
    rep("return h+(()=>{const st=impStatus(i.id),lt=lastOf(i.id),", "return h+(()=>{const st0=impStatus(i.id),ew=eoW(i),st=ew?{...st0,w:ew}:st0,lt=lastOf(i.id),")
    # versione Beta: produzione + ".1" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.3'" % v).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.3"' % v)
    return s, m
