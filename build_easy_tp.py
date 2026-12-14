# Génère tp_easy.js : TP sans coder (l'étudiant change seulement des paramètres) et vérifie les solutions/échecs en Python.
import json, io, contextlib, sys

def sel(name, label, opts, default):
    return {"name": name, "label": label, "type": "select", "options": [{"label": l, "value": v} for l, v in opts], "default": default}
def num(name, label, mn, mx, step, default):
    return {"name": name, "label": label, "type": "number", "min": mn, "max": mx, "step": step, "default": str(default)}

BOOL = [("Oui (True)", "True"), ("Non (False)", "False")]

# cell = (id, title, instructions, hint, params, code, test, good_values, bad_values)
C = {}

C[1] = [
("e1_1", "Cellule 1 — Avec ou sans RAG ?",
 "Le code est déjà écrit. Change le paramètre `utiliser_rag`, clique sur ▶ Exécuter pour voir la réponse, puis ✔ Vérifier. Objectif : le LLM doit citer sa source.",
 "Choisis Oui (True) : la réponse doit contenir [Reglement_RH.pdf, page 14].",
 [sel("utiliser_rag", "Utiliser le RAG ?", BOOL, "False")],
 '''base = [
    {"doc": "Reglement_RH.pdf", "page": 14, "texte": "Le conge paternite est de 15 jours calendaires en 2025."},
    {"doc": "Guide_Frais.pdf", "page": 3, "texte": "Le remboursement des notes de frais prend 15 jours ouvres."},
]
utiliser_rag = {{utiliser_rag}}
if utiliser_rag:
    p = [d for d in base if "paternite" in d["texte"].lower()][0]
    reponse = "Avec RAG : " + p["texte"] + " [" + p["doc"] + ", page " + str(p["page"]) + "]"
else:
    reponse = "Sans RAG (hallucination) : en general 3 jours."
print(reponse)''',
 'assert "Reglement_RH.pdf" in reponse, "Active le RAG (True) pour que la reponse cite sa source."',
 {"utiliser_rag": "True"}, {"utiliser_rag": "False"}),
("e1_2", "Cellule 2 — Choisir le bon mot-clé de recherche",
 "La recherche (retrieval) filtre les documents contenant le mot-clé. Choisis un mot-clé qui retrouve **uniquement** le règlement RH (sujet : congé paternité).",
 "Un mot comme « jours » apparaît dans les deux documents. Choisis un mot spécifique au congé paternité.",
 [sel("mot_cle", "Mot-clé", [("paternite", '"paternite"'), ("jours", '"jours"'), ("frais", '"frais"'), ("voiture", '"voiture"')], '"jours"')],
 '''base = [
    {"doc": "Reglement_RH.pdf", "texte": "Le conge paternite est de 15 jours calendaires en 2025."},
    {"doc": "Guide_Frais.pdf", "texte": "Le remboursement des notes de frais prend 15 jours ouvres."},
]
mot_cle = {{mot_cle}}
resultats = [d for d in base if mot_cle in d["texte"].lower()]
print("Documents trouves :", [d["doc"] for d in resultats])''',
 'assert len(resultats) == 1 and resultats[0]["doc"] == "Reglement_RH.pdf", "Il faut retrouver uniquement Reglement_RH.pdf."',
 {"mot_cle": '"paternite"'}, {"mot_cle": '"jours"'}),
]

C[2] = [
("e2_1", "Cellule 1 — Taille et overlap des chunks",
 "Le texte est découpé en chunks de `taille` caractères avec un `chevauchement`. Objectif : chunks de 40 caractères maximum, avec un overlap d'au moins 5 (et plus petit que la taille).",
 "Essaie taille = 30 et chevauchement = 8.",
 [num("taille", "Taille du chunk", 10, 120, 1, 100), num("chevauchement", "Overlap", 0, 30, 1, 0)],
 '''texte = "Le RAG aide les LLM. Il recherche des documents. Il ajoute le contexte au prompt."
taille = {{taille}}
chevauchement = {{chevauchement}}
if chevauchement >= taille:
    raise ValueError("L'overlap doit etre plus petit que la taille !")
chunks = []
debut = 0
while debut < len(texte):
    chunks.append(texte[debut:debut + taille])
    if debut + taille >= len(texte):
        break
    debut += taille - chevauchement
for i, c in enumerate(chunks):
    print(i + 1, repr(c))
print("Nombre de chunks :", len(chunks))''',
 'assert taille <= 40, "Chunks trop grands : taille <= 40"\nassert chevauchement >= 5, "Overlap trop faible : au moins 5"\nassert len(chunks) >= 2, "Il faut au moins 2 chunks"',
 {"taille": "30", "chevauchement": "8"}, {"taille": "100", "chevauchement": "0"}),
("e2_2", "Cellule 2 — Stratégie de découpage",
 "Compare deux stratégies. Objectif : aucun chunk ne doit couper une phrase en deux.",
 "Choisis le découpage par phrases.",
 [sel("strategie", "Stratégie", [("Par caractères (30)", '"caracteres"'), ("Par phrases", '"phrases"')], '"caracteres"')],
 '''texte = "Le RAG aide les LLM. Il recherche des documents. Il ajoute le contexte au prompt."
strategie = {{strategie}}
if strategie == "phrases":
    chunks = [s.strip() + "." for s in texte.split(".") if s.strip()]
else:
    chunks = [texte[i:i + 30] for i in range(0, len(texte), 30)]
for c in chunks:
    print(repr(c))''',
 'assert all(c.endswith(".") for c in chunks), "Certains chunks coupent une phrase : essaie un autre decoupage."',
 {"strategie": '"phrases"'}, {"strategie": '"caracteres"'}),
]

C[3] = [
("e3_1", "Cellule 1 — Vectoriser une phrase (sac de mots)",
 "Le vocabulaire est `[chat, chien, voiture, dort]`. Choisis la phrase dont le vecteur est exactement `[1, 0, 0, 1]`.",
 "Quels mots du vocabulaire contient la phrase ? chat + dort.",
 [sel("phrase", "Phrase", [("le chat dort", '"le chat dort"'), ("le chien dort", '"le chien dort"'), ("la voiture roule", '"la voiture roule"')], '"le chien dort"')],
 '''vocab = ["chat", "chien", "voiture", "dort"]
phrase = {{phrase}}
mots = phrase.split()
vecteur = [mots.count(m) for m in vocab]
print(phrase, "->", vecteur)''',
 'assert vecteur == [1, 0, 0, 1], "Le vecteur doit valoir [1, 0, 0, 1]."',
 {"phrase": '"le chat dort"'}, {"phrase": '"le chien dort"'}),
("e3_2", "Cellule 2 — Normaliser un embedding (NumPy)",
 "Un vecteur normalisé a une norme de 1. Change `normaliser` et observe la norme affichée.",
 "Choisis Oui (True).",
 [sel("normaliser", "Normaliser ?", BOOL, "False")],
 '''import numpy as np
v = np.array([3.0, 4.0])
normaliser = {{normaliser}}
if normaliser:
    v = v / np.linalg.norm(v)
print("vecteur :", v)
print("norme   :", np.linalg.norm(v))''',
 'assert abs(np.linalg.norm(v) - 1.0) < 1e-9, "La norme doit valoir 1 : active la normalisation."',
 {"normaliser": "True"}, {"normaliser": "False"}),
]

C[4] = [
("e4_1", "Cellule 1 — Filtrer par métadonnées",
 "Chaque chunk a une métadonnée `cat`. Choisis la catégorie à filtrer pour retrouver la politique de congé paternité (id 1).",
 "Le congé paternité relève des ressources humaines (RH).",
 [sel("categorie", "Catégorie", [("RH", '"RH"'), ("Finance", '"Finance"'), ("IT", '"IT"')], '"IT"')],
 '''docs = [
    {"id": 1, "cat": "RH", "texte": "conge paternite : 15 jours"},
    {"id": 2, "cat": "Finance", "texte": "remboursement des frais"},
    {"id": 3, "cat": "IT", "texte": "mot de passe VPN"},
]
categorie = {{categorie}}
res = [d for d in docs if d["cat"] == categorie]
print([d["texte"] for d in res])''',
 'assert res and res[0]["id"] == 1, "Il faut retrouver le document id 1 (conge paternite)."',
 {"categorie": '"RH"'}, {"categorie": '"IT"'}),
("e4_2", "Cellule 2 — Type d'index",
 "Pour 1 million de vecteurs, une recherche exacte est lente. Choisis l'index pour obtenir un temps de recherche < 100 ms.",
 "HNSW est un index approximatif (ANN) très rapide.",
 [sel("index", "Type d'index", [("Exact (force brute)", '"exact"'), ("HNSW (approximatif)", '"HNSW"')], '"exact"')],
 '''nb_vecteurs = 1000000
index = {{index}}
temps_ms = {"exact": nb_vecteurs * 0.001, "HNSW": 5}[index]
print("Index :", index, "-> temps de recherche :", temps_ms, "ms")''',
 'assert temps_ms < 100, "Trop lent : choisis un index approximatif (ANN)."',
 {"index": '"HNSW"'}, {"index": '"exact"'}),
]

C[5] = [
("e5_1", "Cellule 1 — Similarité cosinus",
 "Le vecteur du document est `[2, 0]`. Choisis le vecteur de requête qui a une similarité cosinus de 1 avec lui.",
 "Cherche la même direction que [2, 0].",
 [sel("requete", "Vecteur de la requête", [("[0, 3]", "[0, 3]"), ("[1, 1]", "[1, 1]"), ("[5, 0]", "[5, 0]")], "[0, 3]")],
 '''import math
doc = [2, 0]
requete = {{requete}}
dot = sum(a * b for a, b in zip(requete, doc))
score = dot / (math.sqrt(sum(a * a for a in requete)) * math.sqrt(sum(b * b for b in doc)))
print("similarite cosinus =", round(score, 3))''',
 'assert abs(score - 1.0) < 1e-9, "Il faut une similarite de 1."',
 {"requete": "[5, 0]"}, {"requete": "[0, 3]"}),
("e5_2", "Cellule 2 — Top-K et seuil",
 "Scores des 4 meilleurs chunks : 0.92, 0.71, 0.40, 0.38. Règle `k` et `seuil` pour garder **exactement 2** résultats.",
 "Essaie k = 3 et seuil = 0.5 (le 3e score est trop faible).",
 [num("k", "K (nombre max)", 1, 4, 1, 4), num("seuil", "Seuil minimum", 0, 1, 0.05, 0)],
 '''scores = [0.92, 0.71, 0.40, 0.38]
k = {{k}}
seuil = {{seuil}}
retenus = [s for s in scores[:k] if s >= seuil]
print("Scores retenus :", retenus)''',
 'assert len(retenus) == 2, "Il faut garder exactement 2 resultats."',
 {"k": "3", "seuil": "0.5"}, {"k": "4", "seuil": "0"}),
]

C[6] = [
("e6_1", "Cellule 1 — Combien de passages envoyer au LLM ?",
 "Les passages sont triés par pertinence. Objectif : inclure l'information « 15 jours » sans polluer le contexte (2 passages maximum).",
 "k = 1 ou 2 suffit.",
 [num("k", "k (passages)", 1, 4, 1, 4)],
 '''passages = [
    "Conge paternite : 15 jours (RH)",
    "Conge maternite : 14 semaines (RH)",
    "Parking du siege : place 12",
    "Menu de la cantine : couscous",
]
k = {{k}}
contexte = passages[:k]
print("Contexte envoye au LLM :")
for p in contexte:
    print("-", p)''',
 'assert any("15 jours" in p for p in contexte), "Il manque le passage utile."\nassert len(contexte) <= 2, "Trop de bruit dans le contexte."',
 {"k": "2"}, {"k": "4"}),
("e6_2", "Cellule 2 — Savoir dire « je ne sais pas »",
 "Pour une question hors sujet le meilleur score est 0.12 ; pour une question pertinente il est de 0.80. Règle `seuil` : refuser la 1re, répondre à la 2e.",
 "Un seuil entre 0.15 et 0.8 convient, par exemple 0.45.",
 [num("seuil", "Seuil de refus", 0, 1, 0.05, 0)],
 '''seuil = {{seuil}}
def repondre(score):
    return "Je ne sais pas" if score < seuil else "(reponse basee sur le contexte)"
hors_sujet = repondre(0.12)
pertinent = repondre(0.80)
print("Question hors sujet :", hors_sujet)
print("Question pertinente :", pertinent)''',
 'assert hors_sujet == "Je ne sais pas", "La question hors sujet doit etre refusee."\nassert pertinent != "Je ne sais pas", "La question pertinente ne doit pas etre refusee."',
 {"seuil": "0.45"}, {"seuil": "0"}),
]

intro = {
 1: "Pas de code à écrire ! Le code est déjà prêt : tu changes seulement quelques paramètres, tu exécutes et tu vérifies.",
 2: "Pas de code à écrire : règle les paramètres du découpage et observe les chunks obtenus.",
 3: "Pas de code à écrire : choisis les bonnes valeurs et observe les vecteurs (NumPy).",
 4: "Pas de code à écrire : explore une mini base vectorielle en changeant les paramètres.",
 5: "Pas de code à écrire : règle la similarité, le top-k et le seuil.",
 6: "Pas de code à écrire : assemble les bons réglages d'un système RAG complet.",
}

def fill(code, params, vals):
    for p in params:
        code = code.replace("{{%s}}" % p["name"], str(vals.get(p["name"], p["default"])))
    return code

def run(code, test):
    ns = {}
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            exec(code, ns)
        exec(test, ns)
        return True, ""
    except AssertionError as e:
        return False, str(e)
    except ModuleNotFoundError as e:
        return None, str(e)
    except Exception as e:
        return False, repr(e)

problems = 0
out = []
for ch in sorted(C):
    cells = []
    for (cid, title, instr, hint, params, code, test, good, bad) in C[ch]:
        full_good = {**{p["name"]: p["default"] for p in params}, **good}
        full_bad = {**{p["name"]: p["default"] for p in params}, **bad}
        okg, mg = run(fill(code, params, full_good), test)
        okb, mb = run(fill(code, params, full_bad), test)
        if okg is None:
            print("SKIP (module manquant)", cid, mg)
        else:
            if not okg: print("FAIL good", cid, mg); problems += 1
            if okb: print("FAIL bad passes", cid); problems += 1
        cells.append({"id": cid, "title": title, "instructions": instr, "hint": hint, "params": params, "code": code, "testCode": test})
    out.append({"intro": intro[ch], "cells": cells})

js = "// Généré par build_easy_tp.py : TP sans coder (paramètres uniquement)\n(function(){\nconst EASY = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\nwindow.RAG_CHAPTERS.forEach((ch, i) => { ch.tpCode = ch.tp; ch.tp = EASY[i]; });\n})();\n"
open("tp_easy.js", "w", encoding="utf-8").write(js)
print("problems:", problems)
