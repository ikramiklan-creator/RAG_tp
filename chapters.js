// Programme complet des 6 Chapitres RAG : QCM + TP interactifs style Google Colab (Python / NumPy)

window.RAG_CHAPTERS = [
  {
    id: 1,
    code: "CH-01",
    title: "Pourquoi le RAG aide les LLM",
    shortTitle: "1. Pourquoi le RAG",
    subtitle: "Dépasser l'examen à livre fermé grâce aux connaissances externes",
    color: 0x6366f1,
    accentHex: "#6366f1",
    qcmPassRatio: 0.75,
    qcm: [
      {
        q: "Pourquoi compare-t-on un LLM classique (sans RAG) à un « examen à livre fermé » ?",
        options: [
          "Parce qu'il ne peut pas générer plus de 512 tokens par réponse",
          "Parce qu'il dépend uniquement de sa mémoire d'entraînement figée, sans accès aux documents privés ou récents",
          "Parce qu'il chiffre toutes ses réponses avec un vecteur normalisé",
          "Parce qu'il nécessite obligatoirement une base SQL pour répondre"
        ],
        answer: 1,
        explain: "Un LLM seul n'a accès qu'aux données vues lors de son entraînement : ses connaissances sont figées et il ignore vos documents privés."
      },
      {
        q: "Quel est l'ordre exact des 3 étapes d'un système RAG ?",
        options: [
          "Generation → Chunking → Embedding",
          "Augmentation → Retrieval → Generation",
          "Retrieval → Augmentation → Generation",
          "Tokenisation → Pooling → Reranking"
        ],
        answer: 2,
        explain: "On cherche d'abord les passages utiles (Retrieval), on les ajoute au prompt (Augmentation), puis le LLM répond (Generation)."
      },
      {
        q: "Dans l'architecture RAG, quelles opérations font partie de la phase Offline (Indexation) ?",
        options: [
          "Embedding de la requête, Similarity Search et génération avec citations",
          "Documents bruts, Document Chunking, Embeddings des chunks et stockage dans la Vector Database",
          "Reranking, réglage de la température et évaluation RAGAS",
          "Query Rewriting et Pre-filtering des droits utilisateur"
        ],
        answer: 1,
        explain: "L'indexation prépare la base en amont (découpage, vectorisation, stockage) ; la requête utilisateur s'exécute en phase Online."
      },
      {
        q: "Quel avantage majeur offre le RAG par rapport au ré-entraînement pour une entreprise ?",
        options: [
          "Il supprime complètement le besoin de prompt système",
          "Il permet d'exploiter des données privées à jour sans ré-entraîner le modèle et avec des sources citables",
          "Il garantit que la réponse fait toujours exactement 15 mots",
          "Il remplace totalement le modèle Transformer par des requêtes SQL"
        ],
        answer: 1,
        explain: "Le RAG met à jour les connaissances instantanément via la base documentaire et permet de citer chaque source [Doc, Page]."
      }
    ],
    tp: {
      intro: "Dans ce premier TP style Colab, vous allez implémenter les 3 briques de base d'un mini-pipeline RAG et observer la différence entre un LLM seul (qui hallucine) et un LLM connecté à une base de documents.",
      cells: [
        {
          id: "c1_1",
          title: "Cellule 1 — Phase Retrieval : Chercher les passages utiles",
          instructions: "Complétez `chercher_passages(question, docs)` pour retourner les documents dont au moins un mot-clé de `mots` apparaît dans `d['texte'].lower()`.",
          hint: "Bouclez sur `for d in docs:` et utilisez `if any(m in d['texte'].lower() for m in mots): resultats.append(d)`.",
          starterCode:
`base_docs = [
    {"doc": "Reglement_RH.pdf", "page": 14, "texte": "Le congé paternité est de 15 jours calendaires en 2025."},
    {"doc": "Guide_Frais.pdf", "page": 3, "texte": "Le remboursement des notes de frais prend 15 jours ouvrés."}
]

def chercher_passages(question, docs):
    mots = [m.lower().strip("?.,") for m in question.split() if len(m) >= 4]
    resultats = []
    # TODO : parcourez 'docs' et ajoutez 'd' si un mot de 'mots' est dans d["texte"].lower()
    
    return resultats

res = chercher_passages("Combien de jours pour le congé paternité ?", base_docs)
print("Passages trouvés :", len(res), "->", [r["doc"] for r in res])`,
          testCode:
`assert len(res) >= 1, "Vous devez retrouver au moins Reglement_RH.pdf !"
assert any(r["doc"] == "Reglement_RH.pdf" for r in res), "Reglement_RH.pdf doit être retrouvé !"
print("TEST_1_OK")`
        },
        {
          id: "c1_2",
          title: "Cellule 2 — Augmentation & Generation : Comparer Sans RAG vs Avec RAG",
          instructions: "Complétez `construire_prompt_rag(question, passages)` pour inclure le `contexte` (avec nom du doc et page) et la `question`, puis exécutez.",
          hint: "Retournez `f\"Réponds uniquement via le contexte :\\n{contexte}\\nQuestion : {question}\"`.",
          starterCode:
`def construire_prompt_rag(question, passages):
    if not passages:
        return "CONTEXTE_VIDE"
    contexte = "\\n".join([f"[{p['doc']}, Page {p['page']}] {p['texte']}" for p in passages])
    # TODO : retournez un prompt contenant CONTEXTE + QUESTION (remplacez la ligne ci-dessous)
    return f"Question : {question}"

def simuler_llm(prompt, passages):
    if prompt == "CONTEXTE_VIDE":
        return "Sans RAG (Hallucination) : En général le congé est de 3 jours."
    p = passages[0]
    return f"Avec RAG : {p['texte']} [Source : {p['doc']}, Page {p['page']}]"

prompt_rag = construire_prompt_rag("Durée du congé paternité ?", res)
print(simuler_llm("CONTEXTE_VIDE", []))
print(simuler_llm(prompt_rag, res))`,
          testCode:
`assert "Reglement_RH.pdf" in prompt_rag and "Page 14" in prompt_rag, "Le prompt doit contenir le nom du doc et la page !"
rep = simuler_llm(prompt_rag, res)
assert "15 jours" in rep and "Reglement_RH.pdf" in rep, "La réponse RAG doit citer 15 jours et la source !"
print("TEST_2_OK")`
        }
      ]
    }
  },
  {
    id: 2,
    code: "CH-02",
    title: "Document Chunking",
    shortTitle: "2. Chunking",
    subtitle: "Découper les documents sans casser le sens des phrases",
    color: 0x0ea5e9,
    accentHex: "#0ea5e9",
    qcmPassRatio: 0.75,
    qcm: [
      {
        q: "Pourquoi découpe-t-on les documents en chunks avant de calculer leurs embeddings ?",
        options: [
          "Pour supprimer automatiquement les métadonnées inutiles",
          "Pour respecter la limite de lecture du modèle, améliorer la précision et représenter un sens ciblé",
          "Parce que Python ne peut pas lire des fichiers PDF entiers",
          "Pour convertir le texte en base de données SQL"
        ],
        answer: 1,
        explain: "Un seul vecteur pour 100 pages dilue le sens. Le chunking respecte la limite de tokens et isole chaque idée précise."
      },
      {
        q: "À quoi sert le paramètre `overlap` (chevauchement) dans le chunking Fixed-size ?",
        options: [
          "À traduire les chunks en anglais automatiquement",
          "À répéter la fin d'un chunk au début du suivant pour éviter de couper une information clé en deux",
          "À augmenter la température du LLM",
          "À compresser la taille des vecteurs de 3072 à 4 dimensions"
        ],
        answer: 1,
        explain: "L'overlap assure la continuité du contexte entre deux chunks consécutifs."
      },
      {
        q: "Quelle est la principale faiblesse du découpage Recursive ?",
        options: [
          "Il coupe aveuglément au milieu des mots",
          "Il ne comprend pas le sens sémantique et peut mélanger deux sujets différents dans le même chunk",
          "Il exige obligatoirement des balises HTML",
          "Il ne fonctionne que sur des textes de moins de 50 caractères"
        ],
        answer: 1,
        explain: "Recursive respecte la syntaxe (paragraphes, phrases) mais ne détecte pas les changements de thème comme le chunking sémantique."
      },
      {
        q: "Quelle stratégie conserve naturellement les titres et sous-titres dans les métadonnées ?",
        options: [
          "Fixed-size sans overlap",
          "Découpage aléatoire",
          "Découpage par structure",
          "Normalisation L2"
        ],
        answer: 2,
        explain: "Le découpage par structure exploite les sections/titres du document et les attache comme métadonnées."
      }
    ],
    tp: {
      intro: "Testez deux stratégies essentielles de Chunking : d'abord le piège du `Fixed-size` sans overlap, puis le découpage `Recursive` qui respecte les paragraphes et phrases.",
      cells: [
        {
          id: "c2_1",
          title: "Cellule 1 — Réparer le Chunking Fixed-size avec Overlap",
          instructions: "Exécutez d'abord avec `overlap=0` : voyez que `'code secret RAG-2025'` est coupé en deux ! Changez `overlap=0` en `overlap=35` lors de l'appel à `chunk_fixed`.",
          hint: "Changez `chunks_ok = chunk_fixed(texte, taille=65, overlap=35)`.",
          starterCode:
`texte = "Bienvenue à l'EST Safi. Pour accéder au coffre serveur, entrez le code secret RAG-2025 dans le terminal."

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

# TODO : remplacez overlap=0 par overlap=35 pour préserver 'code secret RAG-2025'
chunks_ok = chunk_fixed(texte, taille=65, overlap=0)
for idx, c in enumerate(chunks_ok, 1):
    print(f"Chunk {idx}: {c}")`,
          testCode:
`assert any("code secret RAG-2025" in c for c in chunks_ok), "La phrase 'code secret RAG-2025' doit être entière dans un chunk ! Augmentez overlap."
print("TEST_1_OK")`
        },
        {
          id: "c2_2",
          title: "Cellule 2 — Implémenter un découpage Recursive simple",
          instructions: "Complétez le `else:` de `chunk_recursive(doc, max_len)` : si un paragraphe dépasse `max_len`, découpez-le par phrases (`'. '`).",
          hint: "Dans `else:`, faites `for phrase in para.split('. '): p = phrase.strip(); if p: result.append(p if p.endswith('.') else p + '.')`.",
          starterCode:
`document = "Le RAG améliore la fiabilité. Il réduit les hallucinations.\\n\\nLes embeddings transforment le texte en vecteurs. Ils capturent le sens."

def chunk_recursive(doc, max_len=55):
    result = []
    for para in doc.split("\\n\\n"):
        if len(para) <= max_len:
            result.append(para)
        else:
            # TODO : découpez 'para' par ". " et ajoutez chaque phrase (avec un "." final)
            result.append(para)
    return result

r_chunks = chunk_recursive(document, max_len=55)
print("Nombre de chunks récursifs :", len(r_chunks))
for c in r_chunks:
    print(" ->", c, f"({len(c)} car.)")`,
          testCode:
`assert len(r_chunks) == 4, f"Attendu 4 phrases/chunks, obtenu {len(r_chunks)}"
assert all(len(c) <= 55 for c in r_chunks), "Chaque chunk doit respecter max_len <= 55 !"
print("TEST_2_OK")`
        }
      ]
    }
  },
  {
    id: 3,
    code: "CH-03",
    title: "Embeddings",
    shortTitle: "3. Embeddings",
    subtitle: "L'intuition mathématique, sémantique vs mots-clés & pièges de prod",
    color: 0x8b5cf6,
    accentHex: "#8b5cf6",
    qcmPassRatio: 0.8,
    qcm: [
      {
        q: "Dans l'exemple à 4 dimensions (Royauté, Humain, Féminin, Fruit), que montre `Vecteur(Roi) - Vecteur(Homme) + Vecteur(Femme) ≈ Reine` ?",
        options: [
          "Que les ordinateurs stockent des dictionnaires de synonymes alphabétiques",
          "Que les relations de sens deviennent des opérations géométriques calculables sur des nombres",
          "Que le mot Pomme a un score élevé sur Royauté",
          "Qu'un LLM n'utilise jamais plus de 4 dimensions"
        ],
        answer: 1,
        explain: "En traduisant les concepts en scores numériques sur des axes sémantiques, les analogies deviennent de l'algèbre vectorielle."
      },
      {
        q: "Dans la réalité des LLM, comment sont représentés les embeddings en RAG ?",
        options: [
          "Sur 4 traits choisis à la main, mot par mot",
          "Entre 384 et 3 072 dimensions apprises automatiquement, sur des chunks entiers (phrases/paragraphes)",
          "Uniquement sur des tableaux SQL à 2 colonnes",
          "Sur 1 seule dimension comprise entre 0 et 1"
        ],
        answer: 1,
        explain: "Les réseaux de neurones apprennent automatiquement de 384 à 3 072 dimensions et encodent des chunks complets."
      },
      {
        q: "Pourquoi la recherche lexicale (SQL WHERE / BM25) échoue-t-elle entre « Mon PC fait un bip continu » et « Diagnostic carte mère & erreur RAM » ?",
        options: [
          "Parce qu'il n'y a aucun mot commun exact, alors que le sens sémantique est très proche",
          "Parce que SQL ne supporte pas les chiffres",
          "Parce que les embeddings ne comprennent pas le français",
          "Parce que le mot 'bip' est un homonyme de cuisine"
        ],
        answer: 0,
        explain: "La recherche lexicale dépend de l'orthographe exacte. Les embeddings capturent la proximité de sens même avec 0 mot commun."
      },
      {
        q: "Quel piège critique survient si vous indexez vos documents avec le modèle A et encodez la question avec le modèle B ?",
        options: [
          "La base devient deux fois plus rapide",
          "Les coordonnées vectorielles sont incompatibles et la recherche de similarité devient fausse",
          "La troncature est automatiquement corrigée",
          "Les synonymes deviennent des homonymes"
        ],
        answer: 1,
        explain: "Règle obligatoire : indexation et requête doivent impérativement utiliser exactement le même modèle d'embedding."
      },
      {
        q: "Comment éviter le piège des codes exacts (ex. « Erreur 404-B », « Loi 23-18 ») que les embeddings peuvent rater ?",
        options: [
          "Augmenter la taille des chunks au-delà de 512 tokens",
          "Supprimer la normalisation L2",
          "Utiliser l'Hybrid Search en combinant Embeddings + BM25",
          "Passer à une température de 1.5"
        ],
        answer: 2,
        explain: "L'Hybrid Search réunit la compréhension sémantique des embeddings et la précision exacte de BM25 sur les identifiants."
      }
    ],
    tp: {
      intro: "Manipulez les embeddings en vrai avec NumPy : reproduisez le calcul vectoriel `Roi - Homme + Femme ≈ Reine` vu au tableau, puis implémentez la normalisation L2 et le détecteur de troncature.",
      cells: [
        {
          id: "c3_1",
          title: "Cellule 1 — Algèbre sémantique 4D avec NumPy (Roi - Homme + Femme)",
          instructions: "Remplacez `np.zeros(4)` par l'opération vectorielle `roi - homme + femme` et vérifiez que la similarité avec `reine` dépasse `0.99` !",
          hint: "Écrivez `v_cible = roi - homme + femme`.",
          starterCode:
`import numpy as np

# Traits : [Royauté, Humain, Féminin, Fruit]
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

# TODO : calculez v_cible = roi - homme + femme
v_cible = np.zeros(4)

sim_reine = cos_sim(v_cible, reine)
sim_pomme = cos_sim(v_cible, pomme)

print("Vecteur obtenu :", np.round(v_cible, 2))
print(f"Similarité avec Reine : {sim_reine:.4f}")
print(f"Similarité avec Pomme : {sim_pomme:.4f}")`,
          testCode:
`assert np.allclose(v_cible, [0.95, 0.91, 0.96, 0.01], atol=1e-3), "Remplacez np.zeros(4) par roi - homme + femme !"
assert sim_reine > 0.99 and sim_pomme < 0.2, "Reine doit être très proche (~1.0) et Pomme très loin !"
print("TEST_1_OK")`
        },
        {
          id: "c3_2",
          title: "Cellule 2 — Normalisation L2 & Détecteur de troncature (Piège #2)",
          instructions: "Complétez `normaliser_l2(v)` (retourner `v / norme`) et `verifier_chunks(chunks, max_tokens=512)` pour repérer les chunks qui dépassent la limite.",
          hint: "Dans `normaliser_l2`, retournez `v / norme`. Dans `verifier_chunks`, retournez `[c['id'] for c in chunks if c['tokens'] > max_tokens]`.",
          starterCode:
`def normaliser_l2(v):
    norme = np.linalg.norm(v)
    # TODO : divisez v par norme pour obtenir un vecteur de norme 1
    return v

vec_test = np.array([3.0, 4.0, 0.0])
vec_norm = normaliser_l2(vec_test)
print("Norme après L2 :", round(float(np.linalg.norm(vec_norm)), 4))

chunks_prod = [
    {"id": "C1", "tokens": 210},
    {"id": "C2", "tokens": 640},  # Dépasse 512 !
    {"id": "C3", "tokens": 480}
]

def verifier_chunks(chunks, max_tokens=512):
    # TODO : retournez les id des chunks dont tokens > max_tokens
    return []

trop_longs = verifier_chunks(chunks_prod, 512)
print("Chunks risquant une troncature :", trop_longs)`,
          testCode:
`assert abs(float(np.linalg.norm(vec_norm)) - 1.0) < 1e-6, "La norme L2 doit être égale à 1.0 !"
assert trop_longs == ["C2"], f"Seul C2 dépasse 512 tokens, obtenu {trop_longs}"
print("TEST_2_OK")`
        }
      ]
    }
  },
  {
    id: 4,
    code: "CH-04",
    title: "Bases Vectorielles",
    shortTitle: "4. Vector DB",
    subtitle: "Stockage des chunks, indexation HNSW et choix d'outils",
    color: 0xf59e0b,
    accentHex: "#f59e0b",
    qcmPassRatio: 0.75,
    qcm: [
      {
        q: "Quels sont les 4 éléments stockés pour chaque chunk dans une base vectorielle ?",
        options: [
          "Le titre HTML, la police, la taille en Mo et la température",
          "Le vecteur (embedding), le texte brut, les métadonnées et un identifiant unique (id)",
          "La question, le prompt système, la réponse et le score RAGAS",
          "Uniquement une matrice de nombres sans texte"
        ],
        answer: 1,
        explain: "Sans le texte brut et les métadonnées, la base retrouverait des vecteurs mais ne pourrait rien envoyer au LLM ni citer les sources."
      },
      {
        q: "Comment l'index HNSW accélère-t-il la recherche vectorielle ?",
        options: [
          "En scannant linéairement tous les vecteurs un par un",
          "En naviguant rapidement de voisin en voisin dans un graphe (recherche ANN approximative)",
          "En convertissant les vecteurs en requêtes SQL LIKE",
          "En supprimant 90 % des vecteurs à chaque requête"
        ],
        answer: 1,
        explain: "HNSW est un graphe multi-couches qui atteint la bonne zone en quelques sauts au lieu de tout comparer séquentiellement."
      },
      {
        q: "Quel est l'inconvénient de l'index HNSW par rapport à la recherche linéaire exacte ?",
        options: [
          "Il est beaucoup plus lent",
          "C'est une recherche approximative (ANN) : le vrai plus proche voisin peut parfois être raté",
          "Il ne fonctionne qu'avec 4 dimensions",
          "Il interdit l'usage de métadonnées"
        ],
        answer: 1,
        explain: "HNSW échange une infime perte théorique de précision exacte contre un gain massif de vitesse."
      },
      {
        q: "Quel outil est le plus adapté à un prototype local / projet étudiant stockant vecteurs + texte + métadonnées gratuitement ?",
        options: [
          "Chroma",
          "Pinecone payant uniquement",
          "Une table SQL sans index",
          "Un fichier CSV brut"
        ],
        answer: 0,
        explain: "Chroma est légère, gratuite et stocke vecteurs + texte + métadonnées en local, idéale pour prototyper."
      }
    ],
    tp: {
      intro: "Construisez votre propre mini Base Vectorielle en Python (`MiniVectorDB`) stockant les 4 composants d'un chunk, puis testez le pré-filtrage par métadonnées.",
      cells: [
        {
          id: "c4_1",
          title: "Cellule 1 — Construire MiniVectorDB (4 composants par chunk)",
          instructions: "Complétez la méthode `upsert(doc_id, vector, text, metadata)` pour ajouter le dictionnaire `{id, vector, text, metadata}` dans `self.items`.",
          hint: "Utilisez `self.items.append({'id': doc_id, 'vector': v, 'text': text, 'metadata': metadata})`.",
          starterCode:
`import numpy as np

class MiniVectorDB:
    def __init__(self):
        self.items = []

    def upsert(self, doc_id, vector, text, metadata):
        v = np.array(vector, dtype=float)
        v = v / np.linalg.norm(v)
        # TODO : ajoutez un dictionnaire {"id": doc_id, "vector": v, "text": text, "metadata": metadata} à self.items
        pass

    def count(self):
        return len(self.items)

db = MiniVectorDB()
db.upsert("D1", [0.9, 0.1, 0.0], "Règlement RH 2022 : 3 jours.", {"dept": "RH", "annee": 2022})
db.upsert("D2", [0.92, 0.12, 0.0], "Règlement RH 2025 : 15 jours.", {"dept": "RH", "annee": 2025})
db.upsert("D3", [0.1, 0.9, 0.2], "Procédure IT : redémarrer le routeur.", {"dept": "IT", "annee": 2025})
print("Chunks stockés :", db.count())`,
          testCode:
`assert db.count() == 3, "La base doit contenir 3 chunks !"
assert all(k in db.items[0] for k in ["id", "vector", "text", "metadata"]), "Chaque entrée doit avoir id, vector, text et metadata !"
print("TEST_1_OK")`
        },
        {
          id: "c4_2",
          title: "Cellule 2 — Requête avec filtre sur les métadonnées",
          instructions: "Ajoutez le pré-filtrage dans `query(db, q_vec, dept_filtre, annee_min)` pour ignorer les documents qui ne respectent pas `dept_filtre` ou `annee_min`.",
          hint: "Ajoutez `if dept_filtre and item['metadata']['dept'] != dept_filtre: continue` et `if item['metadata']['annee'] < annee_min: continue`.",
          starterCode:
`def query(db, q_vec, dept_filtre=None, annee_min=2025):
    q = np.array(q_vec, dtype=float)
    q = q / np.linalg.norm(q)
    candidats = []
    for item in db.items:
        # TODO : ignorez l'item si dept_filtre ne correspond pas ou si annee < annee_min
        
        score = float(np.dot(item["vector"], q))
        candidats.append((item["id"], round(score, 3), item["text"]))
    candidats.sort(key=lambda x: x[1], reverse=True)
    return candidats

res_rh = query(db, [0.91, 0.11, 0.0], dept_filtre="RH", annee_min=2025)
print("Résultat filtré RH 2025 :", res_rh)`,
          testCode:
`assert len(res_rh) == 1 and res_rh[0][0] == "D2", "Seul D2 (RH 2025) doit être renvoyé !"
print("TEST_2_OK")`
        }
      ]
    }
  },
  {
    id: 5,
    code: "CH-05",
    title: "Recherche par Similarité",
    shortTitle: "5. Similarity Search",
    subtitle: "Similarité cosinus, Top-K et seuil d'acceptation",
    color: 0xec4899,
    accentHex: "#ec4899",
    qcmPassRatio: 0.75,
    qcm: [
      {
        q: "Que signifie un angle θ très faible (proche de 0°) entre le vecteur question q et un vecteur document d ?",
        options: [
          "cos(θ) est proche de -1 : sujets opposés",
          "cos(θ) est proche de 0 : aucun rapport",
          "cos(θ) est proche de 1 : forte similarité thématique",
          "Le document dépasse la fenêtre de contexte"
        ],
        answer: 2,
        explain: "Plus l'angle θ est petit, plus cos(θ) tend vers 1, indiquant que les deux textes parlent du même sujet."
      },
      {
        q: "Grâce à la normalisation L2 (‖q‖ = ‖d‖ = 1), à quoi se simplifie la formule de la similarité cosinus ?",
        options: [
          "À une division par zéro",
          "À un simple produit scalaire (q · d), très rapide à calculer",
          "À une soustraction de chaînes de caractères",
          "À la taille en octets du document"
        ],
        answer: 1,
        explain: "Quand les normes valent 1, le dénominateur (‖q‖ · ‖d‖) disparaît et il reste uniquement le produit scalaire."
      },
      {
        q: "Que risque-t-il de se passer si vous choisissez un K trop grand (ex. K = 20 au lieu de 3–5) ?",
        options: [
          "Le modèle répondra toujours plus vite",
          "On ajoute du bruit, on augmente le coût en tokens et la latence",
          "La similarité cosinus devient impossible",
          "Les métadonnées sont automatiquement supprimées"
        ],
        answer: 1,
        explain: "Un K trop grand injecte des passages peu utiles qui ralentissent le LLM et dégradent la qualité de réponse."
      },
      {
        q: "Pourquoi associer un seuil de similarité (ex. 0,45) au Top-K ?",
        options: [
          "Pour forcer le LLM à répondre même si la question est hors-sujet",
          "Pour rejeter les passages dont le score est trop faible afin d'éviter de répondre n'importe quoi",
          "Pour trier les documents par ordre alphabétique",
          "Pour doubler le nombre de dimensions du vecteur"
        ],
        answer: 1,
        explain: "Même si la question est hors-sujet, Top-K renvoie toujours K documents. Le seuil permet de filtrer ces faux positifs."
      }
    ],
    tp: {
      intro: "Implémentez la formule mathématique de la similarité cosinus puis créez la fonction `top_k_avec_seuil` qui sélectionne les K meilleurs chunks au-dessus de `0.45`.",
      cells: [
        {
          id: "c5_1",
          title: "Cellule 1 — Calculer cos(θ) from scratch avec NumPy",
          instructions: "Complétez `similarite_cosinus(q, d)` en utilisant `np.dot` et `np.linalg.norm`.",
          hint: "Retournez `float(np.dot(q, d) / (np.linalg.norm(q) * np.linalg.norm(d)))`.",
          starterCode:
`import numpy as np

def similarite_cosinus(q, d):
    # TODO : retournez (q · d) / (||q|| * ||d||)
    return 0.0

v1 = np.array([1.0, 2.0, 0.0])
v2 = np.array([2.0, 4.0, 0.0])  # Même direction !
v3 = np.array([0.0, 0.0, 5.0])  # Orthogonal !

s_para = similarite_cosinus(v1, v2)
s_orth = similarite_cosinus(v1, v3)
print(f"Parallèles cos(θ) = {s_para:.2f} | Orthogonaux cos(θ) = {s_orth:.2f}")`,
          testCode:
`assert abs(s_para - 1.0) < 1e-6, "Deux vecteurs parallèles doivent avoir cos = 1.0 !"
assert abs(s_orth - 0.0) < 1e-6, "Deux vecteurs orthogonaux doivent avoir cos = 0.0 !"
print("TEST_1_OK")`
        },
        {
          id: "c5_2",
          title: "Cellule 2 — Sélection Top-K + Seuil de similarité (0.45)",
          instructions: "Complétez `top_k_avec_seuil(q, docs, k=2, seuil=0.45)` : n'ajoutez un résultat que si `sc >= seuil`, puis triez et retournez les `k` premiers.",
          hint: "Utilisez `if sc >= seuil: scored.append((nom, round(sc, 3)))`, puis `scored.sort(key=lambda x: x[1], reverse=True)` et `return scored[:k]`.",
          starterCode:
`base = [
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
        # TODO : ajoutez (nom, round(sc, 3)) uniquement si sc >= seuil
        
    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:k]

selection = top_k_avec_seuil(q_test, base, k=2, seuil=0.45)
print("Top-K retenus :", selection)`,
          testCode:
`assert len(selection) == 2, f"Top-2 doit retourner 2 résultats, obtenu {len(selection)}"
assert selection[0][0] == "Chunk_A", "Chunk_A doit être en premier !"
assert all(s >= 0.45 for _, s in selection), "Aucun score sous 0.45 ne doit passer !"
print("TEST_2_OK")`
        }
      ]
    }
  },
  {
    id: 6,
    code: "CH-06",
    title: "Retrieval & Answering (+ RAGAS)",
    shortTitle: "6. Retrieval & Answer",
    subtitle: "Filtrer, ré-ordonner, sécuriser le prompt et évaluer avec RAGAS",
    color: 0x10b981,
    accentHex: "#10b981",
    qcmPassRatio: 0.8,
    qcm: [
      {
        q: "Quel est le rôle du Reranking (Top-20 → Top-3) dans le pipeline Retrieval ?",
        options: [
          "On prend 3 chunks au hasard puis on en génère 20",
          "On récupère rapidement 20 candidats, puis un second modèle plus précis les ré-ordonne pour ne garder que les 3 meilleurs",
          "On envoie les 20 chunks complets dans le prompt final",
          "On supprime les métadonnées des 3 meilleurs chunks"
        ],
        answer: 1,
        explain: "Le Reranking combine la vitesse d'une première passe large (Top-20) avec la finesse d'un modèle de scoring sur le Top-3."
      },
      {
        q: "Comment contrer efficacement l'effet « Lost in the Middle » dans le prompt envoyé au LLM ?",
        options: [
          "En mettant le chunk le plus pertinent tout au milieu du contexte",
          "En plaçant le passage le plus pertinent tout en haut ou tout en bas du contexte, et en limitant le bruit",
          "En augmentant la température à 1.2",
          "En retirant les instructions système"
        ],
        answer: 1,
        explain: "Les LLM retiennent mieux le début et la fin du contexte ; placer les meilleurs passages aux extrémités limite les oublis."
      },
      {
        q: "Quelle valeur de température recommande-t-on en RAG pour garantir des réponses factuelles et reproductibles ?",
        options: [
          "0.0 – 0.2",
          "0.7 – 0.9",
          "1.5 – 2.0",
          "Peu importe la température"
        ],
        answer: 0,
        explain: "Une température basse (0.0 – 0.2) bride la créativité et réduit les variations aléatoires."
      },
      {
        q: "Si une nouvelle politique RH interne contredit les anciennes données publiques du LLM, que garantit le 3e garde-fou ?",
        options: [
          "Le LLM mélange les deux versions",
          "Les instructions système forcent le contexte interne fourni à toujours primer sur la mémoire du LLM",
          "Le seuil de similarité bloque automatiquement la question",
          "On relance l'entraînement complet du LLM"
        ],
        answer: 1,
        explain: "En cas de conflit, le contexte fourni dans le prompt doit toujours l'emporter sur la mémoire paramétrique du LLM."
      },
      {
        q: "Dans le diagnostic RAGAS, si le `Context Recall` est faible (0.30) mais la `Faithfulness` est haute (0.96), que faut-il améliorer ?",
        options: [
          "Baisser la température du LLM",
          "Améliorer le Chunking, les Embeddings ou l'Hybrid Search (côté Retrieval)",
          "Supprimer les citations [Doc, Page]",
          "Augmenter la taille du prompt système"
        ],
        answer: 1,
        explain: "Un faible Context Recall signifie que le Retrieval n'a pas retrouvé toutes les infos nécessaires ; la génération reste fidèle à ce qu'elle a reçu."
      }
    ],
    tp: {
      intro: "Boss Final du parcours ! Implémentez l'Hybrid Search pour sauver le code exact `Erreur 404-B`, puis appliquez les 3 garde-fous de génération (Cutoff 0.45, Température 0.1, Citations).",
      cells: [
        {
          id: "c6_1",
          title: "Cellule 1 — Hybrid Search : Embeddings + BM25 sur Erreur 404-B",
          instructions: "Avec `alpha = 1.0`, le vecteur seul se trompe et choisit `Codes_Reseau.pdf` ! Passez `alpha = 0.5` pour combiner Embeddings + BM25.",
          hint: "Changez `alpha = 0.5` pour fusionner 50% vecteur + 50% BM25.",
          starterCode:
`import numpy as np

docs_it = [
    {"doc": "Codes_Reseau.pdf", "page": 1, "texte": "Erreur 502-A : problème de passerelle réseau."},
    {"doc": "Codes_Coffre.pdf", "page": 2, "texte": "Erreur 404-B : accès coffre bloqué, code final = 404B."}
]

# Scores sur la requête "Que signifie Erreur 404-B ?"
scores_vec  = np.array([0.84, 0.81])  # Le vecteur seul confond les deux erreurs !
scores_bm25 = np.array([0.10, 1.00])  # BM25 repère exactement "404-B" !

# TODO : Passez alpha de 1.0 à 0.5 pour activer l'Hybrid Search !
alpha = 1.0
score_hybrid = alpha * scores_vec + (1 - alpha) * scores_bm25

top_idx = int(np.argmax(score_hybrid))
print("Scores hybrides :", np.round(score_hybrid, 3))
print("Document gagnant :", docs_it[top_idx]["doc"])`,
          testCode:
`assert 0.1 <= alpha <= 0.8, "Utilisez un alpha hybride (ex. 0.5) combinant vecteur et BM25 !"
assert top_idx == 1, "Codes_Coffre.pdf (index 1) doit gagner grâce à l'Hybrid Search !"
print("TEST_1_OK")`
        },
        {
          id: "c6_2",
          title: "Cellule 2 — Garde-fous d'Answering (Cutoff + Température + Citations)",
          instructions: "Ajoutez les 2 garde-fous manquants dans `repondre_securise(...)` : bloquer si `best_score < seuil`, et refuser si `temp > 0.2`.",
          hint: "Ajoutez `if best_score < seuil: return 'Sujet non couvert par la base.'` et `if temp > 0.2: return 'Température trop élevée !'`.",
          starterCode:
`def repondre_securise(question, best_doc, best_score, seuil=0.45, temp=0.1):
    # TODO 1 : Si best_score < seuil -> retournez "Sujet non couvert par la base."
    
    # TODO 2 : Si temp > 0.2 -> retournez "ERREUR : Température trop élevée !"
    
    return f"{best_doc['texte']} [{best_doc['doc']}, Page {best_doc['page']}]"

rep_hors_sujet = repondre_securise("Recette couscous ?", docs_it[0], 0.22, seuil=0.45, temp=0.1)
rep_valide = repondre_securise("Erreur 404-B ?", docs_it[1], 0.905, seuil=0.45, temp=0.1)

print("Hors-sujet :", rep_hors_sujet)
print("Valide     :", rep_valide)`,
          testCode:
`assert "non couvert" in rep_hors_sujet.lower(), "Le cutoff 0.45 doit bloquer la question hors-sujet (score 0.22) !"
assert "Codes_Coffre.pdf" in rep_valide and "Page 2" in rep_valide, "La réponse valide doit citer [Doc, Page] !"
print("TEST_2_OK")`
        }
      ]
    }
  }
];
