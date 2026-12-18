# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() (su s e m), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.19.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['Scheda impianto: «▶ Esegui ora» per prendere in carico e compilare subito una preventiva (anche in anticipo o pianificata ad altri)',
         'Scheda attività presa in anticipo: indicazione «in anticipo» e «Annulla presa in carico» finché nessun passo è confermato']
BETA_N = 1

def applica(s, m):
    def rep(a, b, n=1):
        nonlocal m
        c = m.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r} in manutenzione.js, trovati {c}')
        m = m.replace(a, b)

    # --- funzioni: chi può eseguire in anticipo, pulsante, annullamento ---
    rep("function sweep(){", r"""const canAnt=()=>isR()||(!isRO()&&PERS().some(n=>sameP(n,me())));
// pulsante «Esegui ora» sulla scheda impianto: preventiva presa in carico e compilata subito (anche in anticipo)
function ANTB(s,a){const p=P(s.proc),i=I(s.imp);if(!p||p._miss||p.est||!i||i.dism||i.guasto||!canAnt())return '';if(p.tipo==='evento'&&!s.evt&&!a)return '';if(a&&sameP(a.man,me())&&a.due<=tdy())return '';
 return `<button class="btn pri" title="Prendi in carico ora questa manutenzione e compilala (anche se non è ancora in scadenza)" onclick="event.stopPropagation();MNX.antic('${s.id}')">▶ Esegui ora</button>`}
// annulla la presa in carico in anticipo: l'attività torna com'era (o sparisce se è stata creata per l'occasione)
function antRev(a){const o=a.ant,vi=a.vis;if(!o)return;if(o.nuova)M.att=M.att.filter(x=>x!==a);else{a.due=o.due;a.man=o.man;a.vis=o.vis;if(o.vis&&o.vo&&!M.vis.some(x=>x.id===o.vis))M.vis.push(o.vo);delete a.ant}
 if(vi&&vi!==a.vis&&!M.att.some(x=>x.vis===vi))M.vis=M.vis.filter(x=>x.id!==vi);LOG('Presa in carico annullata',a,o.nuova?'nessun passo confermato: attività tolta':'tornata '+(o.due?'pianificata il '+fd(o.due)+(o.man?' a '+o.man:''):'da ripianificare'))}
function sweep(){""")
    # attività prese in anticipo e non iniziate: il giorno dopo tornano com'erano (non finiscono in «Da ripianificare»)
    rep("function sweep(){let ch=0;const t=tdy();M.att.forEach(a=>{if(a.due&&a.due<t&&!a.ok.some(Boolean)){",
        "function sweep(){let ch=0;const t=tdy();M.att.forEach(a=>{if(a.ant&&a.due&&a.due<t&&!a.ok.some(Boolean)){antRev(a);ch=1;if(!M.att.includes(a))return}if(a.due&&a.due<t&&!a.ok.some(Boolean)){")

    # --- scheda impianto: pulsante su «Da fare» e «Pianificate» ---
    rep("""${s.incompleto?`<span style="color:var(--warn)">mancano: ${e_(s.incompleto.passi.join(', '))}</span>`:''}`,a?""",
        """${s.incompleto?`<span style="color:var(--warn)">mancano: ${e_(s.incompleto.passi.join(', '))}</span>`:''}`,ANTB(s,a)+(a?""")
    rep("""Registra evento</button>`:''))};const XA""", """Registra evento</button>`:'')))};const XA""")

    # --- azioni ---
    rep(" esegui(id){MN.ex=id;drawEx()},", r""" esegui(id){MN.ex=id;drawEx()},
 antic(sid){const s=M.ass.find(x=>x.id===sid);if(!s)return;if(!canAnt())return mt('Solo i manutentori possono eseguire le manutenzioni');const p=P(s.proc),t=tdy(),a0=planned(s),r0=pend(s);
  if(a0&&a0.man&&!sameP(a0.man,me())&&a0.ok.some(Boolean))return mt('Già iniziata da '+a0.man);
  if(!confirm('Eseguire ora '+p.cod+' · '+p.desc+(CMP(s)?' ('+CMP(s)+')':'')+'?\n\n'+(a0?'È pianificata il '+fd(a0.due)+(a0.man?' a '+a0.man:'')+'.':s.next?'Prossima scadenza: '+fd(s.next)+'.':'Mai eseguita.')+'\nLa prendi in carico tu per oggi e si apre la scheda da compilare.'+(p.tipo!=='evento'?'\nCompletandola, la prossima scadenza viene calcolata dalla data di esecuzione.':'')))return;
  const a=a0||r0||newAtt(s,t,null,null),vo=a.vis&&M.vis.find(x=>x.id===a.vis);
  if(!a.ant)a.ant={nuova:!a0&&!r0,due:a.due||null,man:a.man||null,vis:a.vis||null,vo:vo?{...vo}:null,scad:a0?a0.due:s.next||null};
  let v=M.vis.find(x=>x.imp===s.imp&&x.data===t&&!x.tit);if(!v){v={id:nid('v'),imp:s.imp,data:t,man:me()};M.vis.push(v)}
  const ov=a.vis;a.due=t;a.vis=v.id;a.man=me();if(ov&&ov!==v.id&&!M.att.some(x=>x.vis===ov))M.vis=M.vis.filter(x=>x.id!==ov);
  LOG('Presa in carico',a,'in anticipo da '+me()+' per oggi'+(a.ant.due?' (era pianificata il '+fd(a.ant.due)+(a.ant.man?' a '+a.ant.man:'')+')':a.ant.scad?' (scadenza '+fd(a.ant.scad)+')':''));
  saveM();refresh();MNX.esegui(a.id)},
 antUndo(id){const a=M.att.find(x=>x.id===id);if(!a||!a.ant)return;if(a.ok.some(Boolean))return mt('Hai già confermato dei passi: usa «Chiudi con passi mancanti» o completala');if(!confirm('Annullare la presa in carico? La manutenzione torna com\'era prima.'))return;antRev(a);saveM();closeO();refresh();mt('Presa in carico annullata')},""")

    # --- scheda attività: «in anticipo» e annullamento ---
    rep("· ${fd(a.due)} ${pill(st)}</div>",
        "· ${fd(a.due)} ${pill(st)}${a.ant?` · <b style=\"color:var(--info)\">▶ in anticipo</b>${a.ant.scad?' (scadenza '+fd(a.ant.scad)+')':''}`:''}</div>")
    rep("""<button class="btn" onclick="MNX.close()">Esci</button>${canDo&&done>0""",
        """${a.ant&&canDo&&!a.ok.some(Boolean)?`<button class="btn" onclick="MNX.antUndo('${a.id}')" title="La manutenzione torna com'era prima della presa in carico">Annulla presa in carico</button>`:''}<button class="btn" onclick="MNX.close()">Esci</button>${canDo&&done>0""")

    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
