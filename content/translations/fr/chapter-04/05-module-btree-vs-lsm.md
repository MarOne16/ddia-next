---
book_pages: "129-132"
pdf_pages: "153-156"
---

# Module 5 : Comparer B-trees et LSM-trees

## 🎯 Objectif d’apprentissage
Comparer B-trees et LSM-trees sur les performances de lecture, les requêtes par intervalle, les pics de latence, les écritures séquentielles et aléatoires, l’amplification d’écriture, l’usure des SSD et l’espace disque, et savoir les évaluer correctement pour votre propre charge de travail.

---

## 🎭 Situation : le benchmark trompeur

Votre équipe construit un service de suivi des clics publicitaires : **120 000 écritures par seconde**, presque uniquement des ajouts, avec quelques parcours par intervalle pour la facturation (« tous les clics de la campagne X hier »). Un ingénieur a lancé un benchmark de 10 minutes sur des bases vides :

| Moteur | Écritures/s (test de 10 minutes) |
|---|---|
| RocksDB (LSM) | 310 000 |
| InnoDB (B-tree) | 140 000 |

Il poste sur le canal :

> *« RocksDB est plus de deux fois plus rapide. C’est décidé, on le met en prod. »*

On vous demande de vérifier cette conclusion avant que l’équipe ne s’engage.

---

## 🤔 À VOUS — Remettez la conclusion en question

```
QUESTION_1:
1. Quelle est la règle empirique du livre sur les B-trees et les
   LSM-trees ? Le résultat du benchmark vous surprend-il ?
2. Pourquoi un benchmark de 10 minutes sur une base LSM vide est-il
   trompeur ? Quel effet ne s’est pas encore fait sentir ?
3. Définissez l’amplification d’écriture. D’où vient-elle dans un
   LSM-tree, et dans un B-tree ?
4. Que faut-il faire, selon le livre, pour obtenir une comparaison
   valable ?
```

```
CORRECT_ANSWER_1:
1. En règle générale, les LSM-trees conviennent mieux aux applications à
   dominante écriture, et les B-trees sont plus rapides en lecture. Le
   sens du résultat n’est donc pas surprenant, mais les benchmarks sont
   sensibles aux détails de la charge.

2. Quand on écrit dans un LSM-tree vide, aucune compaction n’est encore
   en cours, donc toute la bande passante disque sert aux nouvelles
   écritures. À mesure que la base grossit, les nouvelles écritures
   doivent partager la bande passante avec la compaction. Le test doit
   durer assez longtemps pour que les effets de l’amplification
   d’écriture apparaissent.

3. Amplification d’écriture = total d’octets écrits sur disque ÷ octets
   qu’on écrirait avec un simple log en ajout seul et sans index (parfois
   mesurée en opérations d’E/S). LSM : chaque valeur est écrite dans le
   log, à nouveau quand la memtable est écrite sur disque, et à nouveau à
   chaque compaction à laquelle elle participe. B-tree : chaque donnée
   est écrite au moins deux fois (WAL et page de l’arbre), et il faut
   parfois écrire une page entière même si seuls quelques octets ont
   changé, pour pouvoir la récupérer correctement après une panne.

4. Tester les systèmes avec votre charge particulière, assez longtemps.
   Ce n’est pas non plus un choix strictement binaire : certains moteurs
   combinent les deux approches (par exemple plusieurs B-trees fusionnés
   à la manière LSM).

GRADING_RUBRIC:
- Doit énoncer la règle empirique (LSM pour les écritures, B-tree pour
  les lectures) et la sensibilité des benchmarks à la charge
- Doit expliquer que la compaction n’a pas commencé sur un LSM-tree vide
- Doit définir l’amplification d’écriture comme un ratio et donner ses
  sources pour les deux moteurs
- Doit recommander des benchmarks longs avec la charge réelle
- Bonus : mentionner les moteurs hybrides
```

---

## 📖 La révélation : lectures, écritures et pics

> *En règle générale, les LSM-trees conviennent mieux aux applications à dominante écriture, tandis que les B-trees sont plus rapides en lecture. Cependant, les benchmarks sont souvent sensibles aux détails de la charge de travail.*

### Performances de lecture
- **B-tree** : une page par niveau, et peu de niveaux, donc des lectures **rapides et prévisibles**.
- **LSM** : les lectures peuvent devoir consulter **plusieurs SSTables** à différents stades de compaction ; les **filtres de Bloom** réduisent les E/S disque. Les deux peuvent bien fonctionner.

### Requêtes par intervalle
- **B-tree** : simples et rapides, grâce à l’arbre trié.
- **LSM** : il faut parcourir **tous les segments en parallèle** et fusionner les résultats. Les **filtres de Bloom n’aident pas** (il faudrait hacher toutes les clés possibles de l’intervalle), donc les intervalles coûtent plus cher que les recherches ponctuelles.

### Pics de latence
Si la compaction ne suit pas le rythme des écritures, la memtable se remplit. Des moteurs comme **RocksDB appliquent alors une contre-pression : ils suspendent toutes les lectures et écritures** jusqu’à ce que la memtable soit écrite sur disque. Un débit d’écriture élevé peut donc provoquer des **pics de latence** dans les moteurs LSM.

### Débit de lecture sur les SSD modernes
Les **SSD NVMe** (sur le bus PCIe, et non SATA) peuvent traiter beaucoup de lectures indépendantes en parallèle. Les deux types de moteurs peuvent atteindre un débit de lecture élevé, mais seulement s’ils sont conçus pour exploiter ce parallélisme.

---

## 🔑 Concept clé : écritures séquentielles et aléatoires

| | B-tree | LSM-tree |
|---|---|---|
| Schéma d’écriture | Clés dispersées dans l’espace des clés → pages écrasées **n’importe où sur le disque** | Fichiers segments entiers écrits d’un coup (vidage ou compaction) |
| Nom | **Écritures aléatoires** (nombreuses, petites, dispersées) | **Écritures séquentielles** (moins nombreuses, grandes) |

Les disques ont un débit séquentiel supérieur au débit aléatoire, donc **un moteur LSM peut en général absorber plus d’écritures sur le même matériel**. L’écart est énorme sur les disques durs (une écriture aléatoire doit déplacer la tête, ce qui coûte des millisecondes) et plus faible, mais toujours notable, sur les SSD.

Pourquoi les SSD sont-ils concernés ? La mémoire flash s’écrit par **pages (~4 Kio)** mais ne s’efface que par **blocs (~512 Kio)**. Avant d’effacer un bloc, le contrôleur doit déplacer ailleurs ses pages encore valides : c’est le **ramasse-miettes (GC)**. Les écritures séquentielles tendent à remplir un bloc entier avec un seul fichier, qui peut ensuite être effacé sans GC. Les écritures aléatoires mélangent pages valides et invalides : le GC travaille davantage, prend de la bande passante à l’application et **use le disque plus vite**.

---

## 🤔 À VOUS — Espace disque, suppression et snapshots

```
QUESTION_2:
1. Après une grosse tâche de nettoyage qui supprime 40 % des lignes d’une
   table PostgreSQL, le fichier de la base ne rétrécit pas. Pourquoi, et
   quel processus s’en occupe ?
2. Pourquoi la fragmentation pose-t-elle moins de problèmes dans les
   LSM-trees ? Et pourquoi les fichiers LSM sont-ils souvent plus petits
   sur disque ?
3. Une demande RGPD exige d’être sûr que les données d’un utilisateur ont
   vraiment disparu. Quel est le problème avec la plupart des moteurs
   LSM ?
4. Vous voulez un snapshot à un instant donné, peu coûteux, pour des
   tests. Quel moteur le rend plus facile, et comment ?
```

```
CORRECT_ANSWER_2:
1. Les B-trees se fragmentent : les clés supprimées laissent des pages
   inutilisées au milieu du fichier. Les nouvelles insertions peuvent les
   réutiliser, mais elles ne peuvent pas facilement être rendues au
   système d’exploitation, donc le fichier occupe toujours la place. Un
   processus en arrière-plan déplace les pages pour mieux les placer,
   comme le vacuum de PostgreSQL.

2. La compaction réécrit périodiquement les fichiers de données de toute
   façon, et les SSTables ne contiennent pas de pages avec de l’espace
   inutilisé. Les blocs de paires clé-valeur se compressent aussi mieux
   dans les SSTables. (Les valeurs écrasées occupent de la place jusqu’à
   ce que la compaction les retire, mais ce surcoût est faible en
   compaction leveled ; size-tiered en utilise davantage, surtout pendant
   la compaction.)

3. Un enregistrement supprimé peut encore exister dans les niveaux
   supérieurs tant que sa tombstone ne s’est pas propagée à travers tous
   les niveaux de compaction, ce qui peut prendre longtemps. Des
   conceptions spécialisées propagent les suppressions plus vite.

4. LSM : les SSTables sont immuables, donc on écrit la memtable et on
   note quels fichiers segments existent à cet instant. Tant que ces
   fichiers ne sont pas supprimés, il n’est pas nécessaire de les copier.
   Dans un B-tree dont les pages sont écrasées, un snapshot efficace est
   plus difficile.

GRADING_RUBRIC:
- Doit expliquer la fragmentation des B-trees et le vacuum
- Doit expliquer pourquoi la compaction et les pages pleines réduisent la
  fragmentation, ainsi que la meilleure compression
- Doit identifier la persistance des données supprimées tant que les
  tombstones ne se sont pas propagées
- Doit expliquer les snapshots à partir des segments immuables
- Bonus : noter que la compaction leveled limite le surcoût d’espace
```

---

## 📖 La révélation : la comparaison complète

| Critère | B-tree | LSM-tree |
|---|---|---|
| Lectures ponctuelles | Rapides, prévisibles | Plusieurs SSTables ; les filtres de Bloom aident |
| Requêtes par intervalle | Simples et rapides | Fusion de tous les segments ; filtres de Bloom inutiles |
| Schéma d’écriture | Aléatoire | Séquentiel : débit d’écriture plus élevé |
| Amplification d’écriture | WAL + page, parfois des pages entières pour quelques octets | Log + vidage + chaque compaction ; **souvent plus faible** dans les charges typiques (pas de pages entières, blocs compressés) |
| Risque de latence | – | Pics/contre-pression quand la compaction prend du retard |
| Espace disque | Fragmentation ; besoin de vacuum | Réécrit et compresse ; espace temporaire en size-tiered |
| Suppression | Écrasement sur place | Les données subsistent jusqu’à la propagation des tombstones |
| Snapshots | Plus difficiles | Faciles : garder les fichiers immuables |
| Usure des SSD | Plus forte avec les écritures aléatoires | Amplification plus faible → moins d’usure |

Dans les applications à dominante écriture, le goulot d’étranglement peut être la vitesse à laquelle la base écrit sur disque : **plus l’amplification d’écriture est forte, moins on peut traiter d’écritures par seconde dans la bande passante disque disponible**. Le moteur qui a l’amplification la plus faible dépend de la taille des clés et des valeurs, et de la fréquence des écrasements par rapport aux insertions. Si les valeurs sont bien plus grandes que les clés, un moteur LSM peut stocker les valeurs à part et ne compacter que les clés.

---

## 🧪 Quiz de contrôle

### Q1 : Choisissez un moteur
```
QUESTION:
Pour chaque charge, quelle famille testeriez-vous en premier, et
pourquoi ?
a) Un service de comptes utilisateurs : 95 % de lectures ponctuelles,
   objectif de latence p99 strict
b) Un pipeline d’ingestion de capteurs : 200 000 écritures/s, lectures
   rares
c) Une tâche de facturation qui fait surtout des parcours par intervalle
   de temps
```
```
CORRECT_ANSWER:
a) B-tree : lectures rapides et prévisibles (quelques lectures de
   pages), sans pics de latence dus à la compaction.
b) LSM-tree : les écritures séquentielles et une amplification
   d’écriture généralement plus faible donnent un débit d’écriture plus
   élevé sur le même matériel.
c) Le B-tree tend à être meilleur : les intervalles sont simples sur
   l’arbre trié, alors qu’un moteur LSM doit fusionner tous les segments
   sans pouvoir utiliser les filtres de Bloom. Mais cela dépend des
   détails : faites un benchmark avec la charge réelle.

GRADING_RUBRIC:
- a B-tree, b LSM, c B-tree (ou « ça dépend » bien argumenté)
- Chacun avec une raison tirée du livre
- Bonus : insister sur un benchmark avec la charge réelle
```

### Q2 : Calculez
```
QUESTION:
Votre application écrit 100 Go de nouvelles données par jour. Les disques
enregistrent 1,1 To d’écritures par jour. Quelle est l’amplification
d’écriture, et pourquoi compte-t-elle pour (a) le débit et (b) votre
budget SSD ?
```
```
CORRECT_ANSWER:
Amplification d’écriture = 1 100 Go ÷ 100 Go = 11.
a) Si la bande passante disque est le goulot d’étranglement, seul 1/11
   environ sert aux nouvelles données, donc la base peut traiter moins
   d’écritures par seconde.
b) La flash s’use avec les écritures : 11 fois plus d’écritures usent
   les SSD plus vite. Un moteur avec une amplification plus faible
   prolonge leur durée de vie.

GRADING_RUBRIC:
- Doit calculer 11
- Doit relier ce chiffre à la bande passante disque et au débit
- Doit le relier à l’usure des SSD
```

### Q3 : Pourquoi les SSD préfèrent toujours le séquentiel
```
QUESTION:
Les SSD n’ont pas de pièces mobiles. Pourquoi ont-ils quand même un débit
plus élevé en écriture séquentielle qu’en écriture aléatoire ?
```
```
CORRECT_ANSWER:
La flash peut être écrite page par page (~4 Kio) mais effacée seulement
bloc par bloc (~512 Kio). Avant d’effacer, le contrôleur doit déplacer
hors du bloc les pages encore valides (ramasse-miettes). Les écritures
séquentielles tendent à remplir des blocs entiers avec un seul fichier,
qui peut ensuite être effacé sans GC. Les écritures aléatoires laissent
des blocs mêlant pages valides et invalides : le GC consomme de la bande
passante d’écriture que l’application ne peut pas utiliser, et les
écritures supplémentaires usent la flash.

GRADING_RUBRIC:
- Doit expliquer l’asymétrie écriture par page / effacement par bloc
- Doit expliquer le GC et pourquoi les écritures aléatoires en génèrent
  davantage
- Bonus : mentionner l’usure supplémentaire
```

---

## 💡 À retenir

> **Les B-trees offrent des lectures rapides et prévisibles et des parcours par intervalle peu coûteux ; les LSM-trees transforment les écritures en E/S séquentielles avec une amplification d’écriture généralement plus faible, donc absorbent plus d’écritures au risque de pics de latence dus à la compaction ; la seule comparaison valable est un benchmark long sur votre propre charge.**

---

## 🔗 Et ensuite

Jusqu’ici, chaque index associait une clé primaire à un enregistrement. Les vraies tables ont aussi besoin d’index secondaires, et la question de *l’endroit où vit la ligne elle-même* se révèle importante.

→ [Module 6 : Index secondaires, clusterisés et couvrants, et bases en mémoire](./06-module-secondary-indexes-and-memory.md)
