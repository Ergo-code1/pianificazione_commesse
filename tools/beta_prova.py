# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() (su s e m), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.24.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = ['L\'amministratore può eliminare qualsiasi segnalazione (manutenzione anche archiviata, produzione, ricevute da altri reparti), con conferma']
BETA_N = 1

def applica(s, m):
    def rep(a, b, n=1):
        nonlocal m
        c = m.count(a)
        if (n and c != n) or c == 0:
            raise SystemExit(f'beta_prova: atteso {n} x {a[:90]!r} in manutenzione.js, trovati {c}')
        m = m.replace(a, b)

    # amministratore di Ergo Plan
    rep("function ricItem(r,showImp){", "const ADM=()=>typeof isAdm_==='function'&&isAdm_();\nfunction ricItem(r,showImp){")
    # segnalazioni manutenzione: l'amministratore elimina anche quelle archiviate o di altri
    rep("${!ar&&(R||r.da===me())?`<button class=\"btn sm\" onclick=\"MNX.ricDel(",
        "${(!ar&&(R||r.da===me()))||ADM()?`<button class=\"btn sm\" onclick=\"MNX.ricDel(")
    # conferma prima di eliminare una segnalazione (non per i ricambi dentro la scheda dell'attività)
    rep(" ricDel(id,ex){M.ric=M.ric.filter(x=>x.id!==id);",
        " ricDel(id,ex){const r0=M.ric.find(x=>x.id===id);if(!r0)return;if(!ex&&!confirm('Eliminare la segnalazione «'+(r0.desc||'')+'»?'+(r0.arch?'\\nÈ archiviata.':'')+(r0.xr||r0.xp?'\\nÈ collegata a un altro reparto: lì resta come «eliminata».':'')+'\\nNon si può annullare.'))return;if(!ex)LOG('Segnalazione eliminata',{imp:r0.imp},r0.desc||'');M.ric=M.ric.filter(x=>x.id!==id);")
    # segnalazioni della produzione
    rep("(G||sameP(r.da,me()))?`<button class=\"btn sm\" onclick=\"MNX.psArch(", "(G||sameP(r.da,me())||ADM())?`<button class=\"btn sm\" onclick=\"MNX.psArch(")
    # segnalazioni ricevute dagli altri reparti
    rep("</select>`:'')},'Nessuna segnalazione.',f)}",
        "</select>`:'')+(ADM()?`<button class=\"btn sm\" title=\"Elimina (amministratore)\" aria-label=\"Elimina\" onclick=\"MNX.${x.k==='ric'?'ricDel':x.k==='ps'?'psDel':'xsDel'}('${x.r.id}')\">✕</button>`:'')},'Nessuna segnalazione.',f)}")

    # versione Beta: produzione + ".N" (fa comparire «aggiornamento disponibile» sulla Beta)
    v = re.search(r"const VERSIONE='([^']+)'", s).group(1)
    s = s.replace("const VERSIONE='%s'" % v, "const VERSIONE='%s.%d'" % (v, BETA_N)).replace('manutenzione.js?v=%s"' % v, 'manutenzione.js?v=%s.%d"' % (v, BETA_N))
    return s, m
