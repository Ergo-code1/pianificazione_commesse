# Modifiche IN PROVA solo su Ergo Plan Beta (non ancora in Ergo Plan).
# make_beta.py esegue questo file sui testi di produzione: s = index.html, m = manutenzione.js.
# Per una prova: scrivere le sostituzioni in applica() con rep(...), descriverle in PROVE e dare alla Beta
# la versione di produzione + un numero (es. 3.6.10.1). Quando approvate: riportarle in produzione e svuotare PROVE.
import re
PROVE = []

def applica(s, m):
    return s, m
