// Liste officielle des 46 étudiants — EST Safi (Option Intelligence Artificielle)
// Remplacement appliqué : #11 KABLI Fatima ezzahra (au lieu de ECHOTE Hanane)

window.RAG_STUDENTS = (function () {
  const rawRoster = [
    { num: 1, nom: "ARHRIB", prenom: "Salma", g: "f" },
    { num: 2, nom: "ARHZAOUY", prenom: "Aya", g: "f" },
    { num: 3, nom: "BADRE", prenom: "Wiame", g: "f" },
    { num: 4, nom: "BELAKTIB", prenom: "Israa", g: "f" },
    { num: 5, nom: "BELARREM", prenom: "Ali", g: "m" },
    { num: 6, nom: "BEN ALOUAN", prenom: "Bahija", g: "f" },
    { num: 7, nom: "BOUMAALIF", prenom: "Ilyass", g: "m" },
    { num: 8, nom: "CHAIBITA", prenom: "Hanane", g: "f" },
    { num: 9, nom: "DARKAOUI", prenom: "Hind", g: "f" },
    { num: 10, nom: "DLAIA", prenom: "Amina", g: "f" },
    { num: 11, nom: "KABLI", prenom: "Fatima ezzahra", g: "f" },
    { num: 12, nom: "EL BIYAD", prenom: "Asmae", g: "f" },
    { num: 13, nom: "EL KAI", prenom: "Doaa", g: "f" },
    { num: 14, nom: "EL OUAZZANI", prenom: "Mohammed", g: "m" },
    { num: 15, nom: "ELBOUHTOURI", prenom: "Salma", g: "f" },
    { num: 16, nom: "ELHARIM", prenom: "Mohammed-amine", g: "m" },
    { num: 17, nom: "FATEHI", prenom: "Aya", g: "f" },
    { num: 18, nom: "HASSOUN", prenom: "Sara", g: "f" },
    { num: 19, nom: "HMIMSA", prenom: "Abdelfattah", g: "m" },
    { num: 20, nom: "IGOR ABA", prenom: "ADJEOUDEI", g: "m" },
    { num: 21, nom: "IKLANE", prenom: "Ikram", g: "f" },
    { num: 22, nom: "IRAN", prenom: "Sara", g: "f" },
    { num: 23, nom: "KAOUAS", prenom: "Sara", g: "f" },
    { num: 24, nom: "KARMOUD", prenom: "Habiba", g: "f" },
    { num: 25, nom: "KZIBRA", prenom: "Nisrine", g: "f" },
    { num: 26, nom: "LABIDI", prenom: "Oumaima", g: "f" },
    { num: 27, nom: "LABJAOUI", prenom: "Ilyass", g: "m" },
    { num: 28, nom: "LABTAR", prenom: "Ikram", g: "f" },
    { num: 29, nom: "LAHMIDI", prenom: "Khadija", g: "f" },
    { num: 30, nom: "MESSAOUDI", prenom: "Roumaysae", g: "f" },
    { num: 31, nom: "MOUNSIF", prenom: "Nasser-eddine", g: "m" },
    { num: 32, nom: "MRIGA", prenom: "Jihane", g: "f" },
    { num: 33, nom: "NAMOUH", prenom: "Bouchra", g: "f" },
    { num: 34, nom: "NOUIGA", prenom: "Aya", g: "f" },
    { num: 35, nom: "NOUIMISSA", prenom: "Dounya", g: "f" },
    { num: 36, nom: "OUASIF", prenom: "Oumayma", g: "f" },
    { num: 37, nom: "QABIL", prenom: "Rayane", g: "m" },
    { num: 38, nom: "QTAYB", prenom: "Ismahane", g: "f" },
    { num: 39, nom: "RACHID", prenom: "Basma", g: "f" },
    { num: 40, nom: "SAAT", prenom: "Marwa", g: "f" },
    { num: 41, nom: "SADIK", prenom: "Abdelkhalek", g: "m" },
    { num: 42, nom: "SKALLI", prenom: "Yahya", g: "m" },
    { num: 43, nom: "TAIFI", prenom: "Hind", g: "f" },
    { num: 44, nom: "TALBANI", prenom: "Mohammed", g: "m" },
    { num: 45, nom: "ZIDI", prenom: "Mohammed", g: "m" },
    { num: 46, nom: "ZIYAMI", prenom: "Malak", g: "f" }
  ];

  const archetypesF = [
    { titre: "Architecte Vectorielle", devise: "Toujours aligner ses vecteurs avant de répondre.", trait: "Précision", badge: "🧭" },
    { titre: "Chasseuse d'Hallucinations", devise: "Zéro invention, 100 % de preuves sourcées.", trait: "Rigueur", badge: "🛡️" },
    { titre: "Maîtresse du Chunking", devise: "Un bon découpage vaut mille prompts.", trait: "Structure", badge: "✂️" },
    { titre: "Exploratrice HNSW", devise: "Trouver le plus proche voisin en quelques sauts.", trait: "Vitesse", badge: "🕸️" },
    { titre: "Stratège Hybrid Search", devise: "Le sens avec les vecteurs, la précision avec BM25.", trait: "Équilibre", badge: "⚡" },
    { titre: "Alchimiste des Prompts", devise: "Température basse, consignes claires, citations exactes.", trait: "Contrôle", badge: "🧪" },
    { titre: "Analyste RAGAS", devise: "Ce qui se mesure avec précision s'améliore vite.", trait: "Évaluation", badge: "📊" },
    { titre: "Gardienne du Cutoff", devise: "Sous le seuil 0.45, on préfère dire je ne sais pas.", trait: "Fiabilité", badge: "🚦" },
    { titre: "Cartographe Sémantique", devise: "Dans l'espace latent, les synonymes se rejoignent.", trait: "Intuition", badge: "🗺️" },
    { titre: "Ingénieure Retrieval", devise: "Le bon contexte au bon endroit, jamais au milieu.", trait: "Pertinence", badge: "🎯" }
  ];

  const archetypesM = [
    { titre: "Architecte Vectoriel", devise: "Toujours aligner ses vecteurs avant de répondre.", trait: "Précision", badge: "🧭" },
    { titre: "Chasseur d'Hallucinations", devise: "Zéro invention, 100 % de preuves sourcées.", trait: "Rigueur", badge: "🛡️" },
    { titre: "Maître du Chunking", devise: "Un bon découpage vaut mille prompts.", trait: "Structure", badge: "✂️" },
    { titre: "Explorateur HNSW", devise: "Trouver le plus proche voisin en quelques sauts.", trait: "Vitesse", badge: "🕸️" },
    { titre: "Stratège Hybrid Search", devise: "Le sens avec les vecteurs, la précision avec BM25.", trait: "Équilibre", badge: "⚡" },
    { titre: "Alchimiste des Prompts", devise: "Température basse, consignes claires, citations exactes.", trait: "Contrôle", badge: "🧪" },
    { titre: "Analyste RAGAS", devise: "Ce qui se mesure avec précision s'améliore vite.", trait: "Évaluation", badge: "📊" },
    { titre: "Gardien du Cutoff", devise: "Sous le seuil 0.45, on préfère dire je ne sais pas.", trait: "Fiabilité", badge: "🚦" },
    { titre: "Cartographe Sémantique", devise: "Dans l'espace latent, les synonymes se rejoignent.", trait: "Intuition", badge: "🗺️" },
    { titre: "Ingénieur Retrieval", devise: "Le bon contexte au bon endroit, jamais au milieu.", trait: "Pertinence", badge: "🎯" }
  ];

  const palettes = [
    { jacket: 0x4f46e5, accent: 0x38bdf8, pants: 0x1e293b },
    { jacket: 0x0d9488, accent: 0xfbbf24, pants: 0x0f172a },
    { jacket: 0xe11d48, accent: 0xfda4af, pants: 0x1f2937 },
    { jacket: 0x7c3aed, accent: 0x34d399, pants: 0x1e1b4b },
    { jacket: 0xd97706, accent: 0xfef08a, pants: 0x27272a },
    { jacket: 0x0284c7, accent: 0xa5f3fc, pants: 0x0f172a },
    { jacket: 0x059669, accent: 0x6ee7b7, pants: 0x1e293b },
    { jacket: 0x9333ea, accent: 0xf472b6, pants: 0x18181b },
    { jacket: 0x2563eb, accent: 0xf59e0b, pants: 0x1e293b },
    { jacket: 0xdb2777, accent: 0x67e8f9, pants: 0x1f2937 }
  ];

  const skinTones = [0xf6cbb0, 0xe8b496, 0xd49b7a, 0xb87d5c, 0x8d5539, 0xf2c2a2];
  const hairColors = [0x1c1917, 0x3b2618, 0x5c3a21, 0x292524, 0x4a2c18, 0x111827];
  const accessories = ["visor", "glasses", "headphones", "crown", "antenna", "cap"];

  return rawRoster.map((s, idx) => {
    const archList = s.g === "f" ? archetypesF : archetypesM;
    const arch = archList[idx % archList.length];
    const pal = palettes[(idx * 3 + 1) % palettes.length];
    const skin = skinTones[idx % skinTones.length];
    const hair = hairColors[(idx * 2) % hairColors.length];
    const acc = accessories[(idx * 5 + 2) % accessories.length];
    // Variété coiffure : pour les étudiantes, alternance coupe longue / carré / foulard stylisé ; pour les étudiants, coupe courte
    const headStyle = s.g === "f"
      ? (idx % 3 === 0 ? "hijab" : idx % 3 === 1 ? "long" : "bob")
      : (idx % 2 === 0 ? "short" : "spiky");

    return {
      id: s.num,
      nom: s.nom,
      prenom: s.prenom,
      fullName: `${s.prenom} ${s.nom}`,
      option: "Intelligence Artificielle (IA)",
      genre: s.g,
      personality: {
        titre: arch.titre,
        devise: arch.devise,
        trait: arch.trait,
        badge: arch.badge,
        stats: {
          logique: 75 + ((idx * 7) % 24),
          semantique: 78 + ((idx * 5) % 21),
          prompting: 74 + ((idx * 11) % 25)
        }
      },
      avatar: {
        jacket: pal.jacket,
        accent: pal.accent,
        pants: pal.pants,
        skin: skin,
        hair: hair,
        headStyle: headStyle,
        accessory: acc
      }
    };
  });
})();
