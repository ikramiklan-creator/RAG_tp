#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==============================================================================
TP_RAG — EST Safi (Génie Informatique · Option Intelligence Artificielle)
Codes Python corrigés et exécutables des 6 chapitres (12 cellules).
Chaque bloc utilise les variables globales exactes attendues par les tests.
==============================================================================
"""

import numpy as np

# ============================================================================
# CHAPITRE 1 — CELLULE 1 : Phase Retrieval
# ============================================================================
base_docs = [
    {"doc": "Reglement_RH.pdf", "page": 14, "texte": "Le congé paternité est de 15 jours calendaires en 2025."},
    {"doc": "Guide_Frais.pdf", "page": 3, "texte": "Le remboursement des notes de frais prend 15 jours ouvrés."}
]

def chercher_passages(question, docs):
    mots = [m.lower().strip("?.,") for m in question.split() if len(m) >= 4]
    resultats = []
    for d in docs:
        if any(m in d["texte"].lower() for m in mots):
            resultats.append(d)
    return resultats

res = chercher_passages("Combien de jours pour le congé paternité ?", base_docs)
print("Passages trouvés :", len(res), "->", [r["doc"] for r in res])
assert len(res) >= 1 and any(r["doc"] == "Reglement_RH.pdf" for r in res)

# ============================================================================
# CHAPITRE 1 — CELLULE 2 : Augmentation & Generation
# ============================================================================
def construire_prompt_rag(question, passages):
    if not passages:
        return "CONTEXTE_VIDE"
    contexte = "\n".join([f"[{p['doc']}, Page {p['page']}] {p['texte']}" for p in passages])
    return f"Réponds uniquement via le contexte :\n{contexte}\nQuestion : {question}"

def simuler_llm(prompt, passages):
    if prompt == "CONTEXTE_VIDE":
        return "Sans RAG (Hallucination) : En général le congé est de 3 jours."
    p = passages[0]
    return f"Avec RAG : {p['texte']} [Source : {p['doc']}, Page {p['page']}]"

prompt_rag = construire_prompt_rag("Durée du congé paternité ?", res)
print(simuler_llm("CONTEXTE_VIDE", []))
print(simuler_llm(prompt_rag, res))
assert "Reglement_RH.pdf" in prompt_rag and "Page 14" in prompt_rag
rep = simuler_llm(prompt_rag, res)
assert "15 jours" in rep and "Reglement_RH.pdf" in rep

# ============================================================================
# CHAPITRE 2 — CELLULE 1 : Chunking Fixed-size avec Overlap
# ============================================================================
texte = "Bienvenue à l'EST Safi. Pour accéder au coffre serveur, entrez le code secret RAG-2025 dans le terminal."

def chunk_fixed(txt, taille=65, overlap=0):
    chunks = []
    pas = max(1, taille - overlap)
    i = 0
    while i < len(txt):
        chunks.append(txt[i:i + taille])
        if i + taille >= len(txt):
            break
        i += pas
    return chunks

chunks_ok = chunk_fixed(texte, taille=65, overlap=35)
for idx, c in enumerate(chunks_ok, 1):
    print(f"Chunk {idx}: {c}")
assert any("code secret RAG-2025" in c for c in chunks_ok)

# ============================================================================
# CHAPITRE 2 — CELLULE 2 : Découpage Recursive simple
# ============================================================================
document = "Le RAG améliore la fiabilité. Il réduit les hallucinations.\n\nLes embeddings transforment le texte en vecteurs. Ils capturent le sens."

def chunk_recursive(doc, max_len=55):
    result = []
    for para in doc.split("\n\n"):
        if len(para) <= max_len:
            result.append(para)
        else:
            for phrase in para.split(". "):
                p = phrase.strip()
                if p:
                    result.append(p if p.endswith(".") else p + ".")
    return result

r_chunks = chunk_recursive(document, max_len=55)
print("Nombre de chunks récursifs :", len(r_chunks))
for c in r_chunks:
    print(" ->", c, f"({len(c)} car.)")
assert len(r_chunks) == 4 and all(len(c) <= 55 for c in r_chunks)

# ============================================================================
# CHAPITRE 3 — CELLULE 1 : Algèbre sémantique 4D (Roi - Homme + Femme)
# ============================================================================
import numpy as np

roi   = np.array([0.95, 0.92, 0.02, 0.01])
reine = np.array([0.94, 0.91, 0.96, 0.01])
homme = np.array([0.05, 0.95, 0.03, 0.01])
femme = np.array([0.05, 0.94, 0.97, 0.01])
pomme = np.array([0.01, 0.00, 0.05, 0.98])

def cos_sim(a, b):
    na, nb = np.linalg.norm(a), np.linalg.norm(b)
    if na == 0 or nb == 0:
        return 0.0
    return float(np.dot(a, b) / (na * nb))

v_cible = roi - homme + femme
sim_reine = cos_sim(v_cible, reine)
sim_pomme = cos_sim(v_cible, pomme)
print("Vecteur obtenu :", np.round(v_cible, 2))
print(f"Similarité avec Reine : {sim_reine:.4f}")
print(f"Similarité avec Pomme : {sim_pomme:.4f}")
assert np.allclose(v_cible, [0.95, 0.91, 0.96, 0.01], atol=1e-3)
assert sim_reine > 0.99 and sim_pomme < 0.2

# ============================================================================
# CHAPITRE 3 — CELLULE 2 : Normalisation L2 & Détecteur de troncature
# ============================================================================
def normaliser_l2(v):
    norme = np.linalg.norm(v)
    if norme == 0:
        return v
    return v / norme

vec_test = np.array([3.0, 4.0, 0.0])
vec_norm = normaliser_l2(vec_test)
print("Norme après L2 :", round(float(np.linalg.norm(vec_norm)), 4))

chunks_prod = [
    {"id": "C1", "tokens": 210},
    {"id": "C2", "tokens": 640},
    {"id": "C3", "tokens": 480}
]

def verifier_chunks(chunks, max_tokens=512):
    return [c["id"] for c in chunks if c["tokens"] > max_tokens]

trop_longs = verifier_chunks(chunks_prod, 512)
print("Chunks risquant une troncature :", trop_longs)
assert abs(float(np.linalg.norm(vec_norm)) - 1.0) < 1e-6
assert trop_longs == ["C2"]

# ============================================================================
# CHAPITRE 4 — CELLULE 1 : MiniVectorDB
# ============================================================================
import numpy as np

class MiniVectorDB:
    def __init__(self):
        self.items = []

    def upsert(self, doc_id, vector, text, metadata):
        v = np.array(vector, dtype=float)
        v = v / np.linalg.norm(v)
        self.items.append({"id": doc_id, "vector": v, "text": text, "metadata": metadata})

    def count(self):
        return len(self.items)

db = MiniVectorDB()
db.upsert("D1", [0.9, 0.1, 0.0], "Règlement RH 2022 : 3 jours.", {"dept": "RH", "annee": 2022})
db.upsert("D2", [0.92, 0.12, 0.0], "Règlement RH 2025 : 15 jours.", {"dept": "RH", "annee": 2025})
db.upsert("D3", [0.1, 0.9, 0.2], "Procédure IT : redémarrer le routeur.", {"dept": "IT", "annee": 2025})
print("Chunks stockés :", db.count())
assert db.count() == 3

# ============================================================================
# CHAPITRE 4 — CELLULE 2 : Requête avec filtre métadonnées
# ============================================================================
def query(db, q_vec, dept_filtre=None, annee_min=2025):
    q = np.array(q_vec, dtype=float)
    q = q / np.linalg.norm(q)
    candidats = []
    for item in db.items:
        if dept_filtre and item["metadata"]["dept"] != dept_filtre:
            continue
        if item["metadata"]["annee"] < annee_min:
            continue
        score = float(np.dot(item["vector"], q))
        candidats.append((item["id"], round(score, 3), item["text"]))
    candidats.sort(key=lambda x: x[1], reverse=True)
    return candidats

res_rh = query(db, [0.91, 0.11, 0.0], dept_filtre="RH", annee_min=2025)
print("Résultat filtré RH 2025 :", res_rh)
assert len(res_rh) == 1 and res_rh[0][0] == "D2"

# ============================================================================
# CHAPITRE 5 — CELLULE 1 : Similarité cosinus
# ============================================================================
import numpy as np

def similarite_cosinus(q, d):
    return float(np.dot(q, d) / (np.linalg.norm(q) * np.linalg.norm(d)))

v1 = np.array([1.0, 2.0, 0.0])
v2 = np.array([2.0, 4.0, 0.0])
v3 = np.array([0.0, 0.0, 5.0])
s_para = similarite_cosinus(v1, v2)
s_orth = similarite_cosinus(v1, v3)
print(f"Parallèles cos(θ) = {s_para:.2f} | Orthogonaux cos(θ) = {s_orth:.2f}")
assert abs(s_para - 1.0) < 1e-6 and abs(s_orth - 0.0) < 1e-6

# ============================================================================
# CHAPITRE 5 — CELLULE 2 : Top-K + Seuil (0.45)
# ============================================================================
base = [
    ("Chunk_A", np.array([0.90, 0.10, 0.00])),
    ("Chunk_B", np.array([0.75, 0.45, 0.00])),
    ("Chunk_C", np.array([0.10, 0.05, 0.95])),
    ("Chunk_D", np.array([0.60, 0.60, 0.00]))
]
q_test = np.array([0.95, 0.15, 0.00])

def top_k_avec_seuil(q, docs, k=2, seuil=0.45):
    scored = []
    for nom, vec in docs:
        sc = similarite_cosinus(q, vec)
        if sc >= seuil:
            scored.append((nom, round(sc, 3)))
    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:k]

selection = top_k_avec_seuil(q_test, base, k=2, seuil=0.45)
print("Top-K retenus :", selection)
assert len(selection) == 2 and selection[0][0] == "Chunk_A" and all(s >= 0.45 for _, s in selection)

# ============================================================================
# CHAPITRE 6 — CELLULE 1 : Hybrid Search (Embeddings + BM25)
# ============================================================================
import numpy as np

docs_it = [
    {"doc": "Codes_Reseau.pdf", "page": 1, "texte": "Erreur 502-A : problème de passerelle réseau."},
    {"doc": "Codes_Coffre.pdf", "page": 2, "texte": "Erreur 404-B : accès coffre bloqué, code final = 404B."}
]
scores_vec  = np.array([0.84, 0.81])
scores_bm25 = np.array([0.10, 1.00])

alpha = 0.5
score_hybrid = alpha * scores_vec + (1 - alpha) * scores_bm25
top_idx = int(np.argmax(score_hybrid))
print("Scores hybrides :", np.round(score_hybrid, 3))
print("Document gagnant :", docs_it[top_idx]["doc"])
assert 0.1 <= alpha <= 0.8 and top_idx == 1

# ============================================================================
# CHAPITRE 6 — CELLULE 2 : Garde-fous d'Answering
# ============================================================================
def repondre_securise(question, best_doc, best_score, seuil=0.45, temp=0.1):
    if best_score < seuil:
        return "Sujet non couvert par la base."
    if temp > 0.2:
        return "ERREUR : Température trop élevée !"
    return f"{best_doc['texte']} [{best_doc['doc']}, Page {best_doc['page']}]"

rep_hors_sujet = repondre_securise("Recette couscous ?", docs_it[0], 0.22, seuil=0.45, temp=0.1)
rep_valide = repondre_securise("Erreur 404-B ?", docs_it[1], 0.905, seuil=0.45, temp=0.1)
print("Hors-sujet :", rep_hors_sujet)
print("Valide     :", rep_valide)
assert "non couvert" in rep_hors_sujet.lower()
assert "Codes_Coffre.pdf" in rep_valide and "Page 2" in rep_valide

print("\n🎉 Tous les 6 chapitres (12 cellules) du TP_RAG ont été exécutés et validés avec succès !")
