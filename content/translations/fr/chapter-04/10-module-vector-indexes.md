---
book_pages: "147-149"
pdf_pages: "171-173"
---

# Module 10 : Embeddings vectoriels et index vectoriels

## 🎯 Objectif d’apprentissage
Comprendre comment la recherche sémantique utilise des embeddings vectoriels et des fonctions de distance pour trouver des documents par leur sens, et choisir entre index vectoriels plat, IVF et HNSW selon le compromis précision–vitesse.

---

## 🎭 Situation : le centre d’aide où l’on ne trouve rien

Le centre d’aide de votre SaaS compte **45 000 articles**, et vous construisez un assistant IA fondé sur la génération augmentée par récupération (RAG) : il cherche dans le centre d’aide et transmet les meilleurs articles à un LLM. La recherche par mots-clés échoue sans cesse. Les utilisateurs qui tapent « comment fermer mon compte » ne voient jamais l’article intitulé **« Résilier votre abonnement »**, parce que les deux n’ont aucun mot en commun.

Un ingénieur a déjà transformé chaque article en un vecteur de 1 536 nombres avec un modèle d’embedding, et les a stockés dans PostgreSQL avec **pgvector**. Le premier prototype compare la requête aux 45 000 vecteurs à chaque recherche et met 900 ms. Comme il est prévu d’indexer **20 millions** de messages communautaires l’an prochain, le tech lead demande :

> *« Pourquoi nos index habituels ne marchent-ils pas pour ça ? Et quel index vectoriel utiliser sans dégrader les réponses ? »*

---

## 🤔 À VOUS — Chercher par le sens

```
QUESTION_1:
1. Qu’est-ce que la recherche sémantique, et pourquoi la recherche par
   mots-clés (même avec gestion des fautes et des synonymes) rate-t-elle
   « fermer mon compte » → « Résilier votre abonnement » ?
2. Qu’est-ce qu’un embedding vectoriel ? Avec l’exemple à trois
   dimensions du livre (agriculture, légumes, schémas en étoile),
   expliquez ce que « proche » veut dire.
3. Citez les deux fonctions de distance mentionnées par le livre et ce
   que mesure chacune.
4. Le mot « vecteur » est aussi apparu dans « traitement vectorisé »
   (module 8). Est-ce la même idée ?
5. Décrivez les étapes d’une recherche sémantique, à partir du moment où
   l’utilisateur tape sa requête.
```

```
CORRECT_ANSWER_1:
1. La recherche sémantique cherche à comprendre les concepts des
   documents et l’intention de l’utilisateur, au-delà des synonymes et
   des fautes de frappe. La recherche par mots-clés fait correspondre des
   termes, et « fermer mon compte » et « résilier votre abonnement »
   utilisent des mots complètement différents alors qu’ils sont proches
   par le sens.

2. Un modèle d’embedding (souvent un LLM) transforme un document en un
   vecteur de nombres à virgule flottante, un point dans un espace
   multidimensionnel. Des documents sémantiquement proches obtiennent des
   vecteurs proches les uns des autres. Dans l’exemple du livre,
   agriculture [0.38, 0.83, 0.41] et légumes [0.36, 0.64, 0.67] sont
   proches, tandis que schémas en étoile [0.85, 0.10, -0.52] est loin.
   Les vrais modèles utilisent des vecteurs bien plus grands (souvent plus
   de 1 000 nombres), et on ne cherche pas à interpréter chaque nombre.

3. La similarité cosinus, qui mesure le cosinus de l’angle entre deux
   vecteurs, et la distance euclidienne, qui mesure la distance en ligne
   droite entre deux points.

4. Non. Dans le traitement vectorisé, un vecteur est un lot de valeurs
   traité par du code optimisé. Dans les embeddings, un vecteur est un
   tableau de nombres à virgule flottante qui représente une position dans
   un espace multidimensionnel.

5. La requête (avec du contexte comme la position de l’utilisateur) est
   passée au modèle d’embedding, qui produit l’embedding de la requête. Le
   moteur de recherche utilise ensuite un index vectoriel pour trouver les
   documents dont les vecteurs sont les plus proches du vecteur de la
   requête.

GRADING_RUBRIC:
- Doit définir la recherche sémantique comme la correspondance de sens ou
  d’intention, pas de mots
- Doit définir les embeddings comme des points dans un espace
  multidimensionnel où les documents similaires sont proches, en
  utilisant ou paraphrasant l’exemple du livre
- Doit citer la similarité cosinus (angle) et la distance euclidienne
  (ligne droite)
- Doit distinguer les deux sens de « vecteur »
- Doit décrire requête → modèle d’embedding → index vectoriel → documents
  les plus proches
- Bonus : mentionner le RAG ou les modèles multimodaux (texte et images
  dans un même modèle)
```

---

## 📖 La révélation : les embeddings vectoriels

La **recherche sémantique** va au-delà des synonymes et des fautes de frappe pour comprendre **les concepts et l’intention**. Elle est au cœur d’applications d’IA comme la **génération augmentée par récupération (RAG)**, où les résultats de recherche alimentent la sortie d’un LLM.

Un **modèle d’embedding** transforme un document en un **embedding vectoriel** : un tableau de nombres à virgule flottante qui le place dans un espace multidimensionnel, où **les documents sémantiquement proches sont voisins**.

```
                         ▲ dim 2
   vegetables  •         │
   [0.36, 0.64, 0.67]  • agriculture [0.38, 0.83, 0.41]
                         │
                         │
                         │                    • star schemas
                         └──────────────────────────────────► dim 1
                                                [0.85, 0.10, -0.52]
```

Les vrais embeddings ont **plus de 1 000 dimensions**. On n’interprète pas les nombres individuellement : ils sont simplement la façon dont le modèle désigne une position. La distance se mesure par **similarité cosinus** (l’angle) ou par **distance euclidienne** (la ligne droite).

Les premiers modèles comme **Word2Vec, BERT et GPT** travaillaient sur du texte. Les suivants traitent la vidéo, l’audio et les images, et les modèles **multimodaux** produisent des embeddings pour plusieurs modalités avec un seul modèle.

⚠️ « Vecteur » ici ≠ « traitement vectorisé ». Là-bas, un vecteur est un lot de valeurs. Ici, c’est une position dans l’espace.

---

## 🤔 À VOUS — Choisir un index vectoriel

```
QUESTION_2:
1. Pourquoi ne pas simplement utiliser un R-tree (module 9) pour des
   vecteurs à 1 536 dimensions ?
2. Décrivez les trois types d’index vectoriels du livre : plat, IVF et
   HNSW. Pour chacun, dites si les résultats sont exacts ou approximatifs.
3. Pour IVF, que sont les « probes », et que se passe-t-il quand on les
   augmente ?
4. Expliquez comment une requête HNSW parcourt les couches.
5. Recommandez un index pour (a) les 45 000 articles actuels et (b) les
   20 millions de messages de l’an prochain. Citez des bibliothèques ou
   outils du livre qui les prennent en charge.
```

```
CORRECT_ANSWER_2:
1. Les R-trees fonctionnent mal pour des vecteurs à nombreuses
   dimensions, d’où le recours à des index vectoriels spécialisés.

2. Plat : les vecteurs sont stockés tels quels, et une requête mesure sa
   distance à chaque vecteur. Précis (exact) mais lent. IVF (inverted
   file) : l’espace vectoriel est regroupé en partitions (centroïdes), si
   bien qu’une requête se compare à moins de vecteurs. Plus rapide mais
   approximatif : une requête et un document peuvent tomber dans des
   partitions différentes alors qu’ils sont proches. HNSW (Hierarchical
   Navigable Small World) : plusieurs couches, chacune étant un graphe
   dont les nœuds sont des vecteurs et dont les arêtes relient des
   vecteurs proches. Également approximatif.

3. Les probes sont le nombre de partitions qu’une requête examine. Plus
   de probes donnent des résultats plus précis mais plus lents, car plus
   de vecteurs sont comparés.

4. On commence par trouver le vecteur le plus proche dans la couche du
   haut, qui a peu de nœuds. On passe au même nœud dans la couche
   inférieure, plus densément connectée, et on suit ses arêtes vers des
   vecteurs plus proches de la requête. On répète jusqu’à atteindre la
   dernière couche.

5. a) 45 000 vecteurs : un index plat peut être acceptable si la latence
      le permet, puisqu’il est exact ; les 900 ms suggèrent de passer à un
      index approximatif (IVF ou HNSW) si l’objectif de latence est plus
      strict.
   b) 20 millions : un parcours plat est trop lent, donc IVF (régler les
      probes entre précision et vitesse) ou HNSW. Outils : pgvector de
      PostgreSQL prend en charge IVF et HNSW ; la bibliothèque Faiss de
      Facebook propose plusieurs variantes de chacun. Mesurer le rappel
      par rapport à un index plat sur un échantillon.

GRADING_RUBRIC:
- Doit indiquer que les R-trees fonctionnent mal en grande dimension
- Doit décrire plat (exact, lent), IVF (partitions, approximatif) et HNSW
  (graphes de proximité en couches, approximatif)
- Doit expliquer le compromis des probes
- Doit décrire la navigation descendante entre couches
- Doit recommander des index approximatifs à grande échelle, en citant
  pgvector et/ou Faiss
- Bonus : proposer de mesurer la précision de l’index approximatif par
  rapport à une recherche plate exacte
```

---

## 📖 La révélation : les index vectoriels

Un **index vectoriel** stocke les embeddings d’une collection de documents. On lui passe l’embedding de la requête et il renvoie les documents dont les vecteurs sont **les plus proches**. Les R-trees du module 9 **fonctionnent mal avec de nombreuses dimensions**, d’où des index spécialisés :

| Index | Fonctionnement | Précision | Vitesse |
|---|---|---|---|
| **Plat** | Stocker les vecteurs tels quels ; comparer la requête à **chaque** vecteur | Exacte | Lent |
| **IVF** (inverted file) | Regrouper l’espace en **partitions (centroïdes)** ; n’en examiner que certaines (**probes**) | Approximative : des voisins proches peuvent être dans une autre partition | Plus rapide ; plus de probes = plus précis mais plus lent |
| **HNSW** (Hierarchical Navigable Small World) | Couches de **graphes de proximité** ; partir de la couche du haut, clairsemée, et descendre dans des couches plus denses vers la requête | Approximative | Rapide |

```
HNSW search (simplified)

Layer 2 (few nodes):     A ─────────────── B            ← find nearest entry point
                                           │
Layer 1:                 A ──── C ──── D ── B            ← follow edges closer to query
                                      │
Layer 0 (all vectors):   ... E ─ F ─ G ─ H ...           ← final nearest neighbors
                                  ▲
                                query
```

Beaucoup de bases vectorielles implémentent IVF et HNSW. **Faiss** propose plusieurs variantes de chacun, et **pgvector de PostgreSQL** prend en charge les deux. Le détail des algorithmes IVF et HNSW dépasse le cadre du livre, mais leurs articles d’origine sont de bonnes références.

---

## 🧪 Quiz de contrôle

### Q1 : Mots-clés, approximatif ou sémantique ?
```
QUESTION:
Quelle technique de recherche (plein texte exact, distance d’édition /
approximatif, trigrammes ou recherche vectorielle sémantique) traite le
mieux chaque requête ?
a) « remboursement » doit trouver « remboursements » et « remboursement »
b) « recevior » doit trouver « recevoir »
c) « ma carte a été débitée deux fois » doit trouver un article intitulé
   « Paiements en double »
d) Trouver les lignes de log contenant « ERR-40 »
```
```
CORRECT_ANSWER:
a) Recherche plein texte avec gestion des formes grammaticales
   (racinisation) ; un index inversé standard.
b) Recherche approximative par distance d’édition (par exemple les
   automates de Levenshtein de Lucene) : « recevior » est à peu de
   modifications de « recevoir ».
c) Recherche vectorielle sémantique : les sens sont proches mais les mots
   diffèrent.
d) Un index de trigrammes (recherche de sous-chaînes de trois caractères
   ou plus).

GRADING_RUBRIC:
- a plein texte, b distance d’édition, c sémantique, d trigrammes
- Bonus : noter que les vrais systèmes combinent souvent plusieurs
  techniques
```

### Q2 : Régler IVF
```
QUESTION:
Votre index IVF répond en 15 ms, mais l’évaluation montre que dans 12 %
des cas l’article réellement le plus proche manque dans les résultats.
Quel réglage le livre décrit-il, que fait-il, et pourquoi le problème
survient-il ?
```
```
CORRECT_ANSWER:
Augmenter le nombre de probes, c’est-à-dire le nombre de partitions
qu’examine chaque requête. Plus de probes comparent plus de vecteurs :
les résultats sont plus précis, mais les requêtes plus lentes. Le
problème survient parce que IVF regroupe l’espace en partitions et n’en
examine qu’une partie : une requête et un document très proches peuvent
tomber dans des partitions différentes.

GRADING_RUBRIC:
- Doit nommer les probes et le compromis précision/vitesse
- Doit expliquer la cause liée aux frontières entre partitions
```

### Q3 : L’intuition de la distance
```
QUESTION:
Avec les vecteurs d’exemple du livre, quelle page est la plus proche
d’agriculture [0.38, 0.83, 0.41] : légumes [0.36, 0.64, 0.67] ou schémas
en étoile [0.85, 0.10, -0.52] ? Expliquez sans calcul exact, et dites ce
que cela signifie pour un moteur de recherche.
```
```
CORRECT_ANSWER:
Légumes. Ses valeurs sont proches de celles d’agriculture sur chaque
dimension (0.36 contre 0.38, 0.64 contre 0.83, 0.67 contre 0.41), alors
que schémas en étoile s’en écarte beaucoup (0.85 contre 0.38, 0.10
contre 0.83, et même une troisième valeur négative) : en distance
euclidienne comme en angle, légumes est bien plus proche. Un moteur de
recherche renverrait la page sur les légumes pour une requête dont
l’embedding est proche d’agriculture, car les modèles d’embedding placent
les documents sémantiquement proches les uns près des autres.

GRADING_RUBRIC:
- Doit choisir légumes
- Doit justifier en comparant les composantes (ou l’angle ou la distance)
- Doit relier la proximité à la similarité sémantique
```

---

## 💡 À retenir

> **La recherche sémantique transforme documents et requêtes en embeddings vectoriels où la proximité signifie un sens similaire, et comme les R-trees échouent en grande dimension, elle s’appuie sur des index vectoriels : plat (exact mais lent) ou IVF et HNSW (approximatifs, bien plus rapides, réglables en précision).**

---

## 🔗 Et ensuite

Vous avez vu tous les moteurs de stockage et tous les index du chapitre. Place à des décisions d’architecture réalistes qui les combinent.

→ [Module 11 : Évaluation finale du chapitre 4](./11-module-final-assessment.md)
