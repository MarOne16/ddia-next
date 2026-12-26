# Module 11 : Chapitre 4 — Évaluation finale

## 🎯 Objectif
Cet examen complet par scénarios couvre TOUS les moteurs de stockage et index du chapitre 4 : logs et index de hachage, LSM-trees, B-trees, stockage secondaire et en mémoire, entrepôts orientés colonnes, exécution des requêtes, et index multidimensionnels, plein texte et vectoriels. Pas d’indices ici, seulement des situations réalistes qui demandent votre jugement. Chaque scénario teste plusieurs concepts à la fois.

---

## 📋 Structure de l’évaluation

- **6 scénarios**, de complexité croissante
- **Durée estimée :** 30-45 minutes
- **Notation :** chaque scénario a une grille pour l’évaluation par LLM
- **Critère de réussite :** démontrer la compréhension des compromis (pas seulement des « bonnes réponses »)

---

## Scénario 1 : le stockage de sessions
**Difficulté : ⭐⭐**

```
QUESTION:
Une startup stocke ses sessions web dans un seul fichier en ajout seul,
avec l’ID de session comme clé et une table de hachage en mémoire qui
associe l’ID de session à un offset en octets. Le trafic a atteint
30 millions de sessions actives ; les redémarrages prennent désormais
9 minutes et le disque se remplit alors que la plupart des sessions
expirent en moins d’un jour.

1. Expliquez les deux symptômes à l’aide de la liste des problèmes des
   index de hachage donnée par le livre.
2. Quelle autre limite les gênera s’ils ajoutent une page d’administration
   listant « toutes les sessions créées entre 10 h 00 et 10 h 05 » (les
   IDs de session sont ordonnés dans le temps) ?
3. Proposez une conception de stockage qui corrige les trois problèmes,
   et expliquez comment elle gère les sessions expirées.
```

```
CORRECT_ANSWER:
1. Redémarrages lents : la table de hachage n’est pas persistée ; au
   redémarrage, il faut la reconstruire en parcourant tout le log pour
   trouver le dernier offset de chaque clé, ce qui est lent avec
   30 millions de clés. Disque qui se remplit : l’espace occupé par les
   entrées anciennes, écrasées ou expirées n’est jamais récupéré dans un
   log en ajout seul sans compaction. (De plus, la table doit tenir en
   mémoire.)

2. Les requêtes par intervalle : une table de hachage n’a pas d’ordre,
   donc lister un intervalle d’IDs de session exige une recherche séparée
   pour chaque clé possible.

3. Un moteur de type LSM (par exemple RocksDB, éventuellement embarqué) :
   les écritures vont dans une memtable (protégée par un log pour la
   reprise après panne), sont écrites en SSTables triées avec des index
   clairsemés (redémarrage rapide, puisqu’il n’y a plus de table complète
   à reconstruire en mémoire, et seule une partie des clés est en
   mémoire), et les parcours par intervalle fonctionnent sur des clés
   triées. La compaction en arrière-plan fusionne les segments et écarte
   les valeurs écrasées, les tombstones et les entrées expirées (TTL), ce
   qui récupère l’espace disque. Les filtres de Bloom accélèrent les
   recherches de sessions absentes. Un B-tree corrigerait aussi les
   problèmes de redémarrage et d’intervalles, les suppressions libérant
   des pages réutilisables.

GRADING_RUBRIC:
- Doit relier les redémarrages lents à la reconstruction de la table en
  mémoire et la croissance du disque à l’espace non récupéré
- Doit identifier les requêtes par intervalle comme non prises en charge
  par les index de hachage
- Doit proposer une structure triée (LSM ou B-tree) et expliquer comment
  la compaction ou la suppression récupère l’espace des sessions expirées
- Bonus : mentionner les filtres de Bloom pour les sessions absentes, ou
  une compaction tenant compte du TTL
```

---

## Scénario 2 : la plateforme de métriques
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Vous choisissez un moteur de stockage pour une plateforme
d’observabilité : 500 000 écritures par seconde de (metric_id,
timestamp, value), rétention de 30 jours, avec des requêtes comme
« valeurs de la métrique X sur les 6 dernières heures ». Les disques sont
des SSD NVMe et l’équipe finance s’inquiète du coût de remplacement des
SSD.

1. LSM-tree ou B-tree ? Justifiez par les schémas d’écriture,
   l’amplification d’écriture et l’usure des SSD.
2. Avec quelle stratégie de compaction commenceriez-vous, et quelle marge
   de disque devez-vous prévoir ?
3. Les requêtes par intervalle de temps sont fréquentes. Quel est leur
   coût pour le moteur choisi, et comment choisiriez-vous la clé pour
   aider ?
4. Pendant un pic de trafic, la latence de lecture p99 bondit
   soudainement. Quel mécanisme propre aux LSM pourrait en être la cause ?
5. Un éditeur montre un benchmark de 10 minutes sur un cluster vide. Que
   demandez-vous à la place ?
```

```
CORRECT_ANSWER:
1. LSM-tree. Il écrit des fichiers segments entiers de façon séquentielle
   plutôt que des pages dispersées, donc les disques soutiennent un débit
   d’écriture plus élevé. Les écritures séquentielles réduisent aussi le
   ramasse-miettes des SSD, et les LSM-trees ont généralement une
   amplification d’écriture plus faible (pas d’écriture de pages
   entières, blocs compressés), donc moins d’usure des SSD et un coût de
   remplacement plus faible.

2. La compaction size-tiered, adaptée aux charges surtout en écriture et
   capable d’absorber un très haut débit d’écriture. Prévoir beaucoup
   d’espace disque temporaire, car fusionner de grandes SSTables
   anciennes demande de la place pour les entrées et la sortie. (Leveled
   serait meilleure si les lectures dominaient.)

3. Les intervalles LSM doivent parcourir tous les segments concernés en
   parallèle et fusionner les résultats, et les filtres de Bloom
   n’aident pas. Choisir une clé comme (metric_id, timestamp) pour que les
   valeurs d’une métrique dans le temps soient contiguës dans chaque
   SSTable, ce qui fait du parcours de 6 heures une lecture d’intervalle
   dans chaque segment.

4. La compaction qui prend du retard : si la memtable se remplit plus vite
   qu’elle ne peut être écrite sur disque, des moteurs comme RocksDB
   appliquent une contre-pression en suspendant lectures et écritures
   jusqu’à ce que la memtable soit écrite. Cela provoque des pics de
   latence.

5. Un benchmark sur notre charge (distribution des clés, mélange
   lectures/écritures, requêtes par intervalle), assez long pour que la
   base ait grossi et que la compaction concurrence les nouvelles
   écritures, afin que l’amplification d’écriture apparaisse.

GRADING_RUBRIC:
- Doit choisir LSM en citant écritures séquentielles, amplification
  d’écriture et usure des SSD
- Doit choisir size-tiered et mentionner l’espace disque temporaire
- Doit expliquer le coût des intervalles en LSM (fusion des segments,
  filtres de Bloom inutiles) et proposer une clé métrique puis temps
- Doit identifier la contre-pression de la memtable ou le retard de
  compaction
- Doit exiger un benchmark long sur la charge réelle
- Pénalité : affirmer que les filtres de Bloom accélèrent les requêtes par
  intervalle
```

---

## Scénario 3 : post-mortem d’une panne
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Une équipe a construit son propre moteur de stockage B-tree pour un outil
interne. Pour l’accélérer, elle a désactivé son journal d’écriture
anticipée et fsync. Après une coupure de courant, certaines recherches
renvoient des données incohérentes et certaines lignes sont introuvables
alors que leur écriture avait été confirmée.

1. Expliquez les deux symptômes en termes de ce qui se passe pendant les
   écrasements et les divisions de pages.
2. Expliquez comment un WAL avec fsync aurait évité chaque symptôme.
3. Un collègue suggère le copy-on-write à la place d’un WAL. Comment cela
   fonctionne-t-il, et quel avantage supplémentaire cela apporte-t-il ?
4. L’équipe demande si une conception LSM aurait totalement évité le
   problème. De quoi un moteur LSM a-t-il toujours besoin pour la
   durabilité, et pourquoi sa reprise est-elle plus simple ?
```

```
CORRECT_ANSWER:
1. Données incohérentes : une page déchirée, c’est-à-dire partiellement
   écrite parce que le matériel ne pouvait pas écrire une page entière de
   façon atomique. Lignes introuvables : une division de page écrase
   plusieurs pages ; si seules certaines ont été écrites, l’arbre est
   corrompu (par exemple une page orpheline qu’aucun parent ne référence),
   et les recherches ne peuvent plus atteindre ces lignes. De plus, les
   pages modifiées gardées en mémoire et jamais écrites sont perdues, même
   si l’écriture avait été confirmée.

2. Avec un WAL, chaque modification est ajoutée au log avant d’être
   appliquée aux pages. Une fois vidée avec fsync, la modification est
   durable ; après une panne, rejouer le log ramène l’arbre à un état
   cohérent, en réparant les pages déchirées et les divisions à moitié
   faites, et en réappliquant les écritures confirmées qui n’avaient pas
   atteint les pages.

3. Copy-on-write (comme dans LMDB) : écrire les pages modifiées à un
   nouvel emplacement et créer de nouvelles versions des pages parentes
   qui pointent vers elles, jusqu’à la racine, sans écraser les anciennes
   pages. Une panne laisse l’ancien arbre intact. Avantage
   supplémentaire : utile pour le contrôle de concurrence (isolation par
   snapshot).

4. Un moteur LSM a toujours besoin d’un log sur disque où chaque écriture
   est ajoutée immédiatement, pour reconstruire la memtable après une
   panne (avec des sommes de contrôle pour écarter les enregistrements
   incomplets). La reprise est plus simple parce que les fichiers
   segments sont immuables : une SSTable inachevée lors d’un vidage ou
   d’une fusion interrompus peut simplement être supprimée et refaite.

GRADING_RUBRIC:
- Doit identifier les pages déchirées et les arbres corrompus/pages
  orphelines issus de divisions partielles
- Doit expliquer « journaliser avant d’appliquer », fsync et le rejeu
- Doit décrire le copy-on-write et son intérêt pour la concurrence
- Doit indiquer qu’un LSM a toujours besoin d’un log, et que
  l’immuabilité simplifie la reprise
- Pénalité : affirmer que les moteurs LSM n’ont besoin d’aucun log
```

---

## Scénario 4 : la page client trop lente
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Une table MySQL (InnoDB) `tickets` (300 millions de lignes, 50 colonnes)
sert une application de support. La requête
  SELECT ticket_id, subject, status FROM tickets
  WHERE customer_id = ? ORDER BY updated_at DESC LIMIT 25;
prend 400 ms. Il existe un index secondaire sur customer_id. La table
reçoit 3 000 mises à jour par seconde.

1. Retracez comment InnoDB exécute cette requête avec l’index actuel. Où
   passe le temps ?
2. Proposez un meilleur index et expliquez pourquoi il aide (en
   considérant à la fois le tri et les colonnes renvoyées).
3. Que coûte votre index, compte tenu du rythme des mises à jour ?
4. Quelqu’un propose de tout mettre en cache dans Redis « parce que la RAM
   est plus rapide ». En vous appuyant sur le livre, expliquez d’où vient
   réellement la performance des bases en mémoire et quel compromis de
   durabilité fait Redis.
```

```
CORRECT_ANSWER:
1. InnoDB cherche dans l’index secondaire sur customer_id, qui donne les
   clés primaires des lignes correspondantes ; pour chacune, il cherche
   ensuite dans l’index clusterisé de clé primaire pour récupérer la ligne
   complète de 50 colonnes. Il doit aussi trier par updated_at, car
   l’index n’est pas ordonné selon cette colonne. Les nombreuses
   recherches secondaires et le tri prennent le temps.

2. Un index concaténé sur (customer_id, updated_at) donne les lignes déjà
   dans l’ordre voulu pour chaque client, donc le moteur ne lit que les
   25 premières entrées. Le rendre couvrant (en incluant subject et
   status, et ticket_id, qui en tant que clé primaire est déjà stocké dans
   les entrées secondaires InnoDB) permet de servir la requête avec
   l’index seul, sans consulter l’index clusterisé.

3. Chaque mise à jour qui touche customer_id, updated_at, subject ou
   status doit aussi mettre à jour l’index. Avec 3 000 mises à jour par
   seconde, qui modifient surtout updated_at et status, cela représente
   plus de travail en écriture et plus d’espace disque à cause des
   colonnes dupliquées. Mesurer la latence d’écriture ; si elle est trop
   élevée, inclure moins de colonnes.

4. Un moteur sur disque disposant d’assez de RAM lit rarement le disque de
   toute façon, car l’OS garde en cache les blocs récemment utilisés. Les
   bases en mémoire sont plus rapides surtout parce qu’elles évitent
   d’encoder les structures en mémoire dans un format sur disque. Redis
   n’offre qu’une durabilité faible (il écrit sur disque de façon
   asynchrone), donc des écritures récentes peuvent être perdues ; ce
   n’est pas un remplaçant direct d’un système de référence.

GRADING_RUBRIC:
- Doit décrire index secondaire → clé primaire → index clusterisé, plus
  le tri
- Doit proposer (customer_id, updated_at), idéalement couvrant, avec des
  raisons
- Doit citer les coûts en écriture et en disque au regard du rythme des
  mises à jour
- Doit corriger l’idée fausse « la RAM est plus rapide car pas de lecture
  disque » et mentionner la durabilité faible de Redis
- Bonus : noter que les entrées secondaires InnoDB contiennent déjà la
  clé primaire
```

---

## Scénario 5 : la migration analytique
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
Un service de streaming exécute ses analyses directement sur sa réplique
PostgreSQL orientée lignes. La table `fact_plays` compte 60 milliards de
lignes et 90 colonnes (utilisateur, titre, appareil, pays, horodatage,
durée, débit…). Requêtes typiques : « heures de visionnage totales par
pays et par jour le mois dernier », « lectures du titre X par type
d’appareil cette semaine ». Un ETL quotidien charge environ 400 millions
de nouvelles lignes. L’équipe prévoit de passer à un entrepôt cloud avec
des fichiers Parquet sur stockage objet, des tables Iceberg et Trino.

1. Expliquez pourquoi les requêtes sont lentes sur la réplique et pourquoi
   une organisation en colonnes règle le problème.
2. Expliquez le rôle de chaque composant de la nouvelle pile (Parquet,
   Iceberg, Trino et un catalogue).
3. Choisissez l’ordre de tri de fact_plays et justifiez-le, y compris son
   effet sur la compression.
4. Quelles colonnes profitent le plus de l’encodage bitmap, et comment
   serait évaluée « lectures avec device = 'TV' AND country = 'BR' » ?
5. Comment l’entrepôt absorbe-t-il les 400 millions de lignes
   quotidiennes sans réécrire ligne par ligne des fichiers triés et
   compressés ?
6. Le tableau de bord du PDG affiche les 15 mêmes agrégats chaque minute.
   Qu’ajouteriez-vous, et quelle limite les analystes doivent-ils
   accepter ?
```

```
CORRECT_ANSWER:
1. Une requête utilise une poignée des 90 colonnes, mais le stockage en
   lignes garde ensemble les valeurs de chaque ligne : le moteur charge et
   décode des lignes entières depuis le disque pour des milliards de
   lignes correspondantes, même avec des index. Le stockage en colonnes
   stocke chaque colonne séparément (par blocs de lignes), donc une
   requête ne lit que les colonnes dont elle a besoin, compressées, dans
   les blocs qui correspondent à sa période.

2. Parquet : le format de stockage, qui encode les lignes en octets
   organisés par colonnes dans des fichiers immuables sur stockage objet.
   Iceberg : le format de table, qui définit quels fichiers composent une
   table et son schéma, et permet insertions et suppressions sur des
   fichiers immuables, time travel et transactions. Trino : le moteur de
   requêtes, qui analyse, optimise et exécute le SQL en parallèle sur
   plusieurs machines. Catalogue (par exemple celui d’Iceberg, Polaris ou
   Unity Catalog) : définit quelles tables existent ; sert à créer,
   renommer et supprimer des tables. Stockage et calcul sont découplés.

3. Première clé de tri : la date ou l’horodatage, puisque la plupart des
   requêtes visent des périodes récentes ; seconde : le pays ou le titre,
   selon le regroupement dominant. Les données sont triées par lignes
   entières. La première clé forme de longues séries de valeurs répétées
   que le run-length encoding compresse très bien ; les clés suivantes se
   compressent moins.

4. Les colonnes à faible cardinalité : type d’appareil, pays, et
   éventuellement des paliers de débit. Une bitmap par valeur distincte
   (un bit par ligne), encodée en run-length quand elle est creuse. La
   requête charge la bitmap de device = 'TV' et celle de country = 'BR' et
   calcule leur ET bit à bit, ce qui fonctionne parce que toutes les
   colonnes stockent les lignes dans le même ordre. Un moteur vectorisé
   le fait dans des boucles serrées, éventuellement sur les données
   compressées.

5. Des écritures en bloc, structurées en log : les nouvelles lignes sont
   tamponnées (par exemple dans un stockage en lignes en mémoire, ou dans
   le lot ETL), triées, puis écrites en bloc dans de nouveaux fichiers en
   colonnes immuables ; Iceberg enregistre ces nouveaux fichiers comme
   faisant partie de la table. L’écriture en bloc amortit le coût de
   réécriture des colonnes compressées, et les requêtes voient à la fois
   les anciens et les nouveaux fichiers.

6. Des vues matérialisées ou un cube de données sur les dimensions du
   tableau de bord (pays, jour, appareil, titre…), maintenus à l’arrivée
   des données, pour que le tableau de bord lise des résultats
   précalculés. Limite : les agrégats ne répondent qu’aux questions selon
   leurs dimensions (par exemple pas « lectures où le débit a chuté en
   cours de lecture »), donc il faut garder les données brutes pour les
   requêtes ad hoc, et maintenir les agrégats ajoute du travail à
   l’écriture.

GRADING_RUBRIC:
- Doit expliquer les E/S en lignes vs en colonnes
- Doit décrire correctement format de stockage, format de table, moteur
  de requêtes et catalogue
- Doit choisir le temps comme première clé de tri, trier par lignes
  entières, et expliquer la compression sur la première clé
- Doit décrire le ET entre bitmaps et pourquoi l’ordre commun des lignes
  le rend possible
- Doit décrire les écritures en bloc dans des fichiers immuables
- Doit proposer des agrégats matérialisés et indiquer leur rigidité
- Pénalité : proposer de trier chaque colonne indépendamment
```

---

## Scénario 6 : concevoir la recherche d’une marketplace
**Difficulté : ⭐⭐⭐⭐⭐**

```
QUESTION:
Vous êtes l’architecte d’une marketplace de seconde main avec 25 millions
d’annonces. Le produit veut quatre fonctions de recherche :

a) Une carte montrant les annonces dans la zone visible
b) Une barre de recherche par mots-clés qui tolère les fautes de frappe
   (« iphnoe »)
c) Une recherche par fragment de SKU (« A2849 » au milieu de codes plus
   longs)
d) « Trouver des articles similaires » à partir de la description et de
   la photo d’une annonce, et des requêtes en langage naturel comme
   « veste chaude pour le ski »

Le CTO demande aussi : « Peut-on tout faire dans PostgreSQL, ou nous
faut-il plusieurs systèmes ? »

1. Pour chaque fonction, nommez la structure d’index que vous utiliseriez
   et expliquez pourquoi un simple B-tree ne suffit pas.
2. Pour (d), expliquez comment les embeddings sont produits et
   interrogés. Quel type d’index choisiriez-vous pour 25 millions de
   vecteurs, quel compromis de précision l’accompagne, et comment le
   régleriez-vous ?
3. Répondez au CTO en citant, pour chaque fonction, les fonctionnalités
   de PostgreSQL ou les outils externes mentionnés par le livre, ainsi
   que les compromis entre consolidation et spécialisation.
```

```
CORRECT_ANSWER:
1. a) Un index spatial multidimensionnel : un R-tree (par exemple PostGIS
      sur la GiST de PostgreSQL), une courbe de remplissage sur un B-tree,
      ou une grille. Un B-tree concaténé sur (lat, lon) ne peut exploiter
      efficacement qu’un seul intervalle.
   b) Un index inversé plein texte (terme → liste de postings, souvent des
      bitmaps intersectées par ET), plus une correspondance approximative
      à une distance d’édition donnée (automates de Levenshtein de Lucene)
      pour tolérer les fautes. Un B-tree ne trouve les clés que par
      préfixe ou intervalle, pas des mots n’importe où dans le texte.
   c) Un index de trigrammes (n-grammes), qui permet les sous-chaînes
      arbitraires de trois caractères ou plus (voire des expressions
      régulières), au prix d’un index volumineux. Un B-tree ne trouve pas
      une sous-chaîne au milieu d’une clé.
   d) Un index vectoriel sur des embeddings, car les correspondances
      portent sur le sens, pas sur des mots communs. Les R-trees
      fonctionnent mal en grande dimension.

2. Un modèle d’embedding (multimodal pour le texte et la photo)
   transforme chaque annonce en un vecteur de nombres à virgule flottante
   (souvent plus de 1 000 dimensions) tel que les articles similaires sont
   proches. À la requête, le texte (ou l’annonce) est transformé en
   embedding, et l’index vectoriel renvoie les vecteurs les plus proches
   par similarité cosinus ou distance euclidienne. Pour 25 millions de
   vecteurs, un index plat (exact, comparaison avec chaque vecteur) est
   trop lent : utiliser IVF ou HNSW, qui sont approximatifs. IVF peut
   manquer des voisins situés dans d’autres partitions (régler les
   probes : plus de probes, plus précis, plus lent) ; HNSW navigue dans
   des graphes de proximité en couches. Mesurer la précision par rapport à
   une recherche plate sur un échantillon.

3. PostgreSQL peut couvrir beaucoup : R-trees PostGIS/GiST pour la carte,
   listes de postings GIN pour le plein texte, index de trigrammes pour
   les sous-chaînes, et pgvector (IVF et HNSW) pour la recherche
   sémantique. Consolider signifie un seul système à exploiter et à garder
   cohérent. Les outils spécialisés (Lucene via Elasticsearch/Solr pour la
   recherche textuelle avancée et la tolérance aux fautes, Faiss ou une
   base vectorielle pour la recherche de similarité à grande échelle)
   peuvent offrir de meilleures fonctionnalités ou performances à grande
   échelle, mais ajoutent un coût d’exploitation et obligent à garder les
   index dérivés synchronisés avec le système de référence. Cela dépend de
   l’échelle, des exigences de qualité de recherche et de la capacité de
   l’équipe ; une voie pragmatique est de commencer dans PostgreSQL et de
   sortir une fonction seulement quand les mesures montrent que c’est
   nécessaire. Chaque index ralentit aussi les écritures et occupe du
   disque, donc n’ajouter que ce dont les fonctions ont besoin.

GRADING_RUBRIC:
- Doit attribuer R-tree/spatial, index inversé plus distance d’édition,
  trigrammes et index vectoriel, chacun avec la raison de l’échec d’un
  B-tree
- Doit expliquer les embeddings, les fonctions de distance, plat vs
  IVF/HNSW et les probes
- Doit répondre au CTO avec les options PostgreSQL (PostGIS/GiST, GIN,
  trigrammes, pgvector) et externes (Lucene/Elasticsearch, Faiss), en
  pesant coût d’exploitation et capacités
- Idée clé : chaque forme de recherche demande sa propre structure
  d’index, et le choix entre un système et plusieurs est un compromis,
  pas une règle
- Pénalité : proposer un seul B-tree ou LIKE '%...%' pour toutes les
  fonctions
```

---

## 🏆 Chapitre 4 terminé !

Si vous avez suivi les 11 modules, vous comprenez désormais :

- ✅ Pourquoi les logs rendent les écritures rapides et pourquoi chaque index les ralentit
- ✅ Comment SSTables, memtables, compaction et tombstones forment un LSM-tree
- ✅ Comment les filtres de Bloom permettent aux lectures d’ignorer des segments sans risque
- ✅ Compaction size-tiered contre leveled, et quand embarquer une base
- ✅ Les pages de B-tree, les divisions, le facteur de branchement et le journal d’écriture anticipée
- ✅ Comment B-trees et LSM-trees se comparent sur les lectures, les écritures, l’amplification d’écriture et l’espace disque
- ✅ Index clusterisés, fichiers heap et index couvrants, et la vraie raison de la rapidité des bases en mémoire
- ✅ Le stockage orienté colonnes, la compression bitmap, l’ordre de tri et les écritures en bloc
- ✅ La compilation de requêtes, le traitement vectorisé, les vues matérialisées et les cubes de données
- ✅ Les index spatiaux, plein texte, trigrammes et vectoriels

**La leçon de fond du chapitre 4 :** chaque structure de stockage est un pari sur une charge de travail. Les logs et les LSM-trees parient sur les écritures, les B-trees sur les lectures, les stockages en colonnes sur le parcours de quelques colonnes de très nombreuses lignes, et les index spécialisés sur des formes de requêtes précises. Vous n’avez pas besoin de construire un moteur de stockage, mais il vous faut un modèle mental suffisant pour en choisir un, le régler et prévoir l’effet d’un changement de configuration.

---

## 📝 Auto-réflexion

Avant de passer au chapitre 5, demandez-vous :

1. La base principale que j’utilise repose-t-elle sur des B-trees ou des LSM-trees, et cela correspond-il à sa charge ?
2. Quels index de mon projet actuel ne sont jamais utilisés par une requête, et que coûtent-ils en écriture ?
3. Est-ce que j’exécute des requêtes analytiques sur une base OLTP orientée lignes, qui seraient plus rapides dans un stockage en colonnes ?
4. Quelles fonctions de recherche d’un produit que je connais pourraient utiliser un index spatial, plein texte ou vectoriel ?

---

→ Retour à la [vue d’ensemble du chapitre](./00-chapter-overview.md)
