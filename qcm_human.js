// QCM : choix de même longueur et même style, mauvaises réponses plausibles (erreurs courantes),
// bonne réponse à des positions variées, pas de « toujours / jamais / seulement ». Chargé après chapters.js.
(function () {
  const FIX = [
    // ---- Chapitre 1 ----
    [
      { q: "Pourquoi dit-on qu'un LLM sans RAG passe un « examen à livre fermé » ?", a: 1,
        o: ["Il répond à partir de documents privés, sans pouvoir les citer dans sa réponse", "Il répond depuis sa mémoire d'entraînement, sans accès aux documents", "Il répond à partir d'une base SQL interne, sans pouvoir la mettre à jour", "Il répond à partir de documents récents, sans pouvoir bien les analyser"],
        e: "Le modèle n'a que sa mémoire d'entraînement. Il ne connaît ni vos documents internes, ni ce qui s'est passé après sa date d'arrêt." },
      { q: "Quel est l'ordre des trois étapes d'un système RAG ?", a: 0,
        o: ["Retrieval, Augmentation, Generation", "Augmentation, Retrieval, Generation", "Retrieval, Generation, Augmentation", "Generation, Retrieval, Augmentation"],
        e: "On commence par chercher les passages utiles, on les ajoute au prompt, et seulement après le LLM rédige sa réponse." },
      { q: "Quelle liste correspond à la phase hors ligne (indexation) d'un RAG ?", a: 3,
        o: ["Embedding de la question, recherche des chunks proches, génération de la réponse", "Découpage des documents, embedding de la question, stockage dans la base vectorielle", "Réécriture de la requête, embedding des chunks, recherche dans la base vectorielle", "Découpage des documents, embedding des chunks, stockage dans la base vectorielle"],
        e: "L'indexation se fait en amont, une fois pour toutes. La question de l'utilisateur n'arrive que pendant la phase en ligne." },
      { q: "Quel est l'avantage principal du RAG par rapport à un ré-entraînement du modèle ?", a: 2,
        o: ["Le modèle est ré-entraîné plus vite, avec des sources citables à chaque réponse", "Les données restent à jour dans le modèle, sans passer par une base documentaire", "Les données restent à jour sans ré-entraîner et les sources sont citables", "Les données internes sont intégrées aux poids du modèle, sans prompt système"],
        e: "La base documentaire peut être mise à jour à tout moment, sans toucher au modèle, et on peut citer la source de chaque réponse." }
    ],
    // ---- Chapitre 2 ----
    [
      { q: "Pourquoi découpe-t-on les documents en chunks avant de calculer les embeddings ?", a: 2,
        o: ["Pour réduire la taille du fichier stocké, quitte à perdre une partie du sens", "Pour traduire chaque passage dans la langue du modèle avant de le vectoriser", "Pour respecter la limite de tokens et garder un sens précis par chunk", "Pour accélérer la génération en envoyant le document au modèle par morceaux"],
        e: "Un seul vecteur pour 100 pages mélange tous les sujets. Avec des chunks, chaque vecteur représente une idée précise et on respecte la limite de tokens." },
      { q: "À quoi sert le paramètre overlap dans un découpage de taille fixe ?", a: 0,
        o: ["À reprendre la fin d'un chunk au début du suivant pour garder le contexte", "À supprimer la fin d'un chunk quand elle se répète dans le chunk suivant", "À ajouter le titre du document au début de chaque chunk comme métadonnée", "À fixer la taille maximale d'un chunk en nombre de tokens pour le modèle"],
        e: "Sans overlap, une phrase importante peut tomber pile entre deux chunks. Le chevauchement garde le contexte." },
      { q: "Quelle est la principale faiblesse du découpage récursif ?", a: 3,
        o: ["Il ignore les paragraphes et coupe le texte à une position fixe en caractères", "Il garde les titres mais mélange les chunks de documents différents entre eux", "Il découpe selon le sens du texte, mais ne respecte pas la limite de tokens", "Il suit la syntaxe mais ne repère pas les changements de sujet"],
        e: "Il suit la structure (paragraphes, phrases) mais ne voit pas quand le sujet change. Pour ça, il faut un découpage sémantique." },
      { q: "Quelle stratégie de découpage garde les titres et sous-titres dans les métadonnées ?", a: 1,
        o: ["Le découpage à taille fixe avec overlap", "Le découpage par structure du document", "Le découpage récursif par séparateurs", "Le découpage sémantique par embeddings"],
        e: "Le découpage par structure s'appuie sur les sections du document et garde leurs titres comme métadonnées." }
    ],
    // ---- Chapitre 3 ----
    [
      { q: "Dans l'exemple à 4 dimensions, que montre Vecteur(Roi) − Vecteur(Homme) + Vecteur(Femme) ≈ Vecteur(Reine) ?", a: 0,
        o: ["Que les relations de sens se calculent par opérations sur des vecteurs", "Que les mots de même genre grammatical obtiennent des vecteurs identiques", "Que la dimension Royauté permet de retrouver facilement le genre d'un mot", "Que chaque mot possède un vecteur unique, quel que soit son contexte réel"],
        e: "Quand chaque mot est un vecteur de scores, une analogie devient une simple addition et soustraction de vecteurs." },
      { q: "Comment sont représentés les embeddings dans un vrai système RAG ?", a: 3,
        o: ["Sur 4 à 10 dimensions choisies à la main, mot par mot", "Sur 384 à 3 072 dimensions apprises, mais mot par mot", "Sur 50 à 100 dimensions choisies par l'utilisateur, chunk par chunk", "Sur 384 à 3 072 dimensions apprises, sur des chunks entiers"],
        e: "Ce sont des réseaux de neurones qui apprennent eux-mêmes les dimensions, et ils encodent des phrases ou des paragraphes complets." },
      { q: "Pourquoi une recherche lexicale (SQL, BM25) rate-t-elle « Diagnostic carte mère & erreur RAM » pour la requête « Mon PC fait un bip continu » ?", a: 2,
        o: ["Parce que BM25 ignore les mots trop courts comme « PC » ou « bip » dans la requête", "Parce que le texte contient des majuscules et des symboles comme « & » dans le titre", "Parce qu'ils n'ont aucun mot en commun malgré un sens très proche", "Parce que l'index BM25 n'a pas été reconstruit après l'ajout du document"],
        e: "La recherche lexicale compare les mots exacts. Les embeddings comparent le sens, donc ils rapprochent quand même les deux textes." },
      { q: "Que se passe-t-il si les documents sont indexés avec le modèle A et la question encodée avec le modèle B ?", a: 1,
        o: ["La recherche fonctionne, mais les scores de similarité sont plus faibles", "Les vecteurs ne sont pas comparables et la similarité n'a plus de sens", "La recherche fonctionne, mais le modèle B doit être ré-entraîné d'abord", "Les vecteurs sont convertis automatiquement vers l'espace du modèle A"],
        e: "Chaque modèle a son propre espace de vecteurs. Il faut utiliser le même modèle pour l'indexation et pour la question." },
      { q: "Comment éviter de rater des identifiants exacts comme « Erreur 404-B » avec des embeddings ?", a: 3,
        o: ["En augmentant la taille des chunks pour inclure plus de contexte", "En passant à un modèle d'embedding avec plus de dimensions", "En supprimant la normalisation L2 avant la recherche", "En combinant les embeddings avec BM25 dans une recherche hybride"],
        e: "Les embeddings captent le sens, BM25 capte les mots exacts. Ensemble, ils couvrent les deux cas." }
    ],
    // ---- Chapitre 4 ----
    [
      { q: "Que stocke-t-on pour chaque chunk dans une base vectorielle ?", a: 1,
        o: ["Le vecteur, le texte brut et un identifiant, sans les métadonnées", "Le vecteur, le texte brut, les métadonnées et un identifiant", "Le vecteur, les métadonnées et un identifiant, sans le texte brut", "Le texte brut, les métadonnées et la question qui l'a retrouvé"],
        e: "Sans le texte et les métadonnées, on retrouverait des vecteurs mais on ne pourrait rien envoyer au LLM ni citer de source." },
      { q: "Comment l'index HNSW accélère-t-il la recherche vectorielle ?", a: 2,
        o: ["En comparant la question à un échantillon de vecteurs tirés au hasard", "En regroupant les vecteurs par mots-clés avant de les comparer entre eux", "En naviguant de voisin en voisin dans un graphe vectoriel", "En compressant les vecteurs pour comparer plus de candidats à la fois"],
        e: "HNSW est un graphe à plusieurs niveaux : on arrive vite dans la bonne zone au lieu de tout comparer." },
      { q: "Quel est l'inconvénient de HNSW par rapport à une recherche linéaire exacte ?", a: 0,
        o: ["Résultat approximatif : le vrai plus proche voisin peut être raté", "L'index doit être reconstruit entièrement à chaque nouvelle requête", "La recherche est plus lente quand la base contient peu de vecteurs", "Les vecteurs doivent avoir moins de 100 dimensions pour être indexés"],
        e: "On accepte une toute petite perte de précision pour gagner énormément en vitesse." },
      { q: "Quel outil convient pour un prototype local gratuit qui stocke vecteurs, texte et métadonnées ?", a: 3,
        o: ["Pinecone, en utilisant la formule cloud gratuite limitée", "FAISS, en stockant aussi les textes dans l'index", "Elasticsearch, en indexant les textes sans module vectoriel", "Chroma, en mode local avec stockage sur disque"],
        e: "Chroma est gratuit, tourne en local et stocke vecteurs, texte et métadonnées. C'est le plus simple pour prototyper." }
    ],
    // ---- Chapitre 5 ----
    [
      { q: "Si l'angle θ entre le vecteur de la question et celui d'un document est très faible, que vaut cos(θ) ?", a: 2,
        o: ["Proche de 0, ce qui indique des textes sans rapport", "Proche de −1, ce qui indique des textes de sens opposé", "Proche de 1, ce qui indique des textes de sens proche", "Proche de 0,5, ce qui indique des textes en partie liés"],
        e: "Plus l'angle diminue, plus le cosinus se rapproche de 1, donc plus les deux textes sont proches." },
      { q: "Avec des vecteurs normalisés (norme égale à 1), à quoi se simplifie la similarité cosinus ?", a: 0,
        o: ["À un produit scalaire entre q et d", "À une distance euclidienne entre q et d", "À une somme des composantes de q et de d", "À une différence de normes entre q et d"],
        e: "Les normes valent 1, donc le dénominateur disparaît. Il ne reste que le produit scalaire." },
      { q: "Quel risque présente un K trop grand, par exemple 20 au lieu de 3 à 5 ?", a: 3,
        o: ["Des passages importants sont oubliés et la réponse reste incomplète", "Des passages importants sont écartés par le seuil de similarité", "Un temps de recherche plus long, mais une réponse plus précise", "Plus de bruit dans le contexte, plus de tokens et de latence"],
        e: "Avec trop de passages, beaucoup ne servent à rien : ça coûte plus cher, ça ralentit et la réponse est moins bonne." },
      { q: "Pourquoi associer un seuil de similarité au Top-K ?", a: 1,
        o: ["Pour garantir que K documents complets sont renvoyés à chaque requête", "Pour écarter les passages trop peu similaires parmi le Top-K", "Pour classer les K documents retrouvés du plus ancien au plus récent", "Pour augmenter K automatiquement quand la question est très longue"],
        e: "Le Top-K renvoie toujours K documents, même si la question n'a aucun rapport. Le seuil permet d'écarter les mauvais." }
    ],
    // ---- Chapitre 6 ----
    [
      { q: "Quel est le rôle du reranking dans le pipeline Retrieval (Top-20 vers Top-3) ?", a: 1,
        o: ["Un modèle précis note 20 candidats, puis un passage rapide en garde 3 en sortie", "Un passage rapide prend 20 candidats, puis un modèle précis garde les 3 meilleurs", "Un passage rapide récupère 3 candidats, puis un modèle précis en ajoute 17 autres", "Un passage rapide récupère 20 candidats, puis le LLM en garde 3 sans les trier"],
        e: "La première passe est rapide mais approximative. Le second modèle, plus fin, trie les 20 candidats pour garder les 3 meilleurs." },
      { q: "Comment limiter l'effet « Lost in the Middle » dans le prompt ?", a: 3,
        o: ["En plaçant le passage le plus pertinent au milieu du contexte envoyé", "En augmentant le nombre de passages pour compenser les oublis du LLM", "En retirant les instructions système pour libérer plus de place utile", "En plaçant le meilleur passage au début ou à la fin du contexte"],
        e: "Les LLM retiennent mieux le début et la fin du contexte que le milieu." },
      { q: "Quelle température convient en RAG pour des réponses factuelles et reproductibles ?", a: 0,
        o: ["Entre 0,0 et 0,2", "Entre 0,3 et 0,5", "Entre 0,7 et 0,9", "Entre 1,0 et 1,2"],
        e: "Une température basse limite la créativité et les variations d'une réponse à l'autre." },
      { q: "Une politique RH interne contredit les connaissances du LLM. Que garantit le 3e garde-fou ?", a: 2,
        o: ["Le LLM compare les deux versions et signale la contradiction à l'utilisateur", "Le seuil de similarité bloque la question quand une contradiction est détectée", "Les instructions système donnent priorité au contexte sur la mémoire", "Le LLM donne la priorité à sa mémoire quand elle est plus récente que le contexte"],
        e: "En cas de conflit, c'est le contexte fourni dans le prompt qui doit gagner." },
      { q: "Avec RAGAS, le Context Recall est faible (0,30) et la Faithfulness élevée (0,96). Que faut-il améliorer ?", a: 1,
        o: ["Le prompt : formulation des instructions et format des citations", "Le retrieval : chunking, embeddings ou recherche hybride", "La génération : instructions système et température du LLM", "L'évaluation : choix du modèle juge et du jeu de questions"],
        e: "Un Context Recall faible veut dire que le retrieval n'a pas trouvé toutes les infos. La génération, elle, reste fidèle à ce qu'elle a reçu." }
    ]
  ];
  (window.RAG_CHAPTERS || []).forEach((ch, i) => {
    (FIX[i] || []).forEach((f, j) => {
      if (ch.qcm && ch.qcm[j]) { ch.qcm[j].q = f.q; ch.qcm[j].options = f.o; ch.qcm[j].answer = f.a; ch.qcm[j].explain = f.e; }
    });
  });
})();
