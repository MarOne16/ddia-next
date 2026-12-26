---
book_pages: "124-125"
pdf_pages: "148-149"
---

# Module 3 : Stratégies de compaction et moteurs embarqués

## 🎯 Objectif d’apprentissage
Choisir entre compaction size-tiered et leveled selon la charge de travail, et décider quand un moteur de stockage embarqué (qui tourne dans le processus de votre application) convient mieux qu’un serveur de base de données.

---

## 🎭 Situation : deux clusters, un seul réglage par défaut

Votre équipe plateforme exploite deux clusters Cassandra, tous deux avec les réglages de compaction par défaut :

- **Cluster de métriques** : ingère **150 000 points de données par seconde**. Les tableaux de bord n’en lisent qu’une infime partie, surtout la dernière heure.
- **Cluster de profils** : stocke **8 millions de profils utilisateurs**. Chaque profil est lu environ **50 fois par mise à jour**, et la latence de lecture p99 augmente peu à peu.

Les disques du cluster de métriques frôlent parfois la saturation pendant la compaction. Le responsable SRE demande :

> *« Les deux clusters doivent-ils utiliser la même stratégie de compaction ? Et pourquoi la compaction consomme-t-elle autant d’espace disque libre sur le cluster de métriques ? »*

---

## 🤔 À VOUS — Une stratégie par cluster

```
QUESTION_1:
Cassandra (comme la plupart des moteurs LSM) propose les compactions
size-tiered et leveled.

1. Décrivez comment chaque stratégie décide quoi fusionner.
2. Quelle stratégie choisiriez-vous pour le cluster de métriques, et
   laquelle pour le cluster de profils ? Justifiez chaque choix.
3. Pourquoi le cluster de métriques peut-il avoir besoin temporairement
   de beaucoup d’espace disque libre pendant la compaction ?
4. Un de vos services écrit très souvent un petit ensemble de clés
   « chaudes » et rarement un grand nombre d’autres clés. Quelle stratégie
   peut aider dans ce cas ?
```

```
CORRECT_ANSWER_1:
1. Size-tiered : les SSTables plus récentes et plus petites sont
   successivement fusionnées dans des SSTables plus anciennes et plus
   grandes (par exemple quatre fichiers de 256 Mo en un fichier
   d’environ 898 Mo, moins que 1 024 Mo à cause des suppressions, des
   écrasements et des expirations TTL). Leveled : la taille des SSTables
   reste fixe et elles sont regroupées en niveaux L0, L1, L2… ; L0
   contient les données les plus récentes, et les niveaux supérieurs sont
   partitionnés par intervalle de clés, chacun plus grand que le
   précédent. Quand un niveau dépasse sa taille limite, des SSTables du
   niveau i sont fusionnées dans le niveau i+1.

2. Métriques (beaucoup d’écritures, peu de lectures) : size-tiered, qui
   supporte un très haut débit d’écriture car la plupart des données ne
   sont réécrites que quelques fois, lors de grandes fusions
   séquentielles. Profils (beaucoup de lectures) : leveled, plus efficace
   en lecture car une recherche consulte moins de SSTables, et qui
   utilise moins d’espace disque.

3. Avec size-tiered, les SSTables contenant les données anciennes
   deviennent très grandes, et les fusionner exige beaucoup d’espace
   disque temporaire (anciens et nouveaux fichiers coexistent jusqu’à la
   fin de la fusion).

4. La compaction leveled peut aussi être avantageuse quand un petit
   nombre de clés est écrit souvent et un grand nombre rarement.

GRADING_RUBRIC:
- Doit décrire size-tiered comme la fusion de petites SSTables dans de
  plus grandes, et leveled comme des SSTables de taille fixe en niveaux
  partitionnés par intervalle de clés
- Doit associer écritures dominantes → size-tiered et lectures
  dominantes → leveled, avec des raisons
- Doit expliquer l’espace disque temporaire nécessaire pour fusionner de
  grandes SSTables
- Doit répondre leveled pour le cas des clés chaudes
- Bonus : noter que l’exemple des 898 Mo montre l’espace récupéré grâce
  aux écrasements, suppressions et TTL
```

---

## 📖 La révélation : les stratégies de compaction

La façon dont un moteur LSM choisit *quand* compacter et *quelles* SSTables fusionner compte, et beaucoup de moteurs permettent de la configurer. Les deux stratégies les plus courantes :

| | Size-tiered | Leveled |
|---|---|---|
| Fonctionnement | Les SSTables récentes et petites sont fusionnées dans de plus anciennes et plus grandes | SSTables de taille fixe regroupées en niveaux L0, L1, L2… ; au-delà de L0, les niveaux sont partitionnés par intervalle de clés |
| Exemple | Quatre SSTables de 256 Mo → une SSTable d’environ 898 Mo | L1 a deux SSTables : clés a–m et n–z ; L2 est plus grand que L1 |
| Force | Très haut **débit d’écriture** : la plupart des données ne sont réécrites que quelques fois, lors de grandes fusions séquentielles | **Lectures** plus efficaces (moins de SSTables à consulter), compaction **incrémentale**, **moins d’espace disque** |
| Faiblesse | Les anciennes SSTables deviennent énormes ; les fusionner demande **beaucoup d’espace disque temporaire** | Plus de réécritures sous une charge à dominante écriture |
| Règle empirique | Surtout des écritures, peu de lectures | Lectures dominantes ; ou quelques clés écrites souvent et beaucoup rarement |

```
Leveled compaction (simplified)

L0:  [new] [new] [new]          ← freshly flushed memtables, overlapping key ranges
L1:  [a–m]        [n–z]          ← size limit: small
L2:  [a–f] [g–m] [n–s] [t–z]     ← size limit: larger
         ▲
         └── when L1 exceeds its limit, some of its SSTables are merged into L2
```

Le verdict du livre : malgré les subtilités, *garder une cascade de SSTables fusionnées en arrière-plan est simple et efficace*, et la plupart des implémentations LSM proposent plusieurs stratégies selon la charge.

---

## 🤔 À VOUS — Serveur ou bibliothèque ?

```
QUESTION_2:
Trois équipes demandent si elles doivent faire tourner un serveur de base
de données ou utiliser une base embarquée :

a) Une application mobile de prise de notes qui stocke les notes de
   chaque utilisateur sur le téléphone.
b) Un SaaS B2B avec 3 000 clients ; les données de chaque client font
   moins de 2 Go, et vous ne lancez jamais de requêtes combinant les
   données de plusieurs clients.
c) Un registre de paiements partagé par 40 microservices, avec des
   milliers de transactions concurrentes.

1. Qu’est-ce qu’un moteur de stockage embarqué, et comment une
   application communique-t-elle avec lui ? Citez trois exemples.
2. Pour chaque équipe, recommandez embarqué ou client/serveur, et
   expliquez.
```

```
CORRECT_ANSWER_2:
1. Une base embarquée est une bibliothèque qui tourne dans le même
   processus que l’application et lit et écrit généralement des fichiers
   sur le disque local. Elle n’expose pas d’API réseau ; on l’utilise par
   de simples appels de fonctions. Exemples : RocksDB, SQLite, LMDB,
   DuckDB, KùzuDB.

2. a) Embarquée (par exemple SQLite) : les bases embarquées sont très
      souvent utilisées dans les applications mobiles pour stocker les
      données de l’utilisateur local.
   b) L’embarqué peut convenir : dans un système multitenant où chaque
      tenant est petit et complètement séparé (pas de requêtes entre
      tenants), on peut utiliser une instance de base embarquée par
      tenant.
   c) Client/serveur : les données sont partagées par de nombreux
      services et les transactions concurrentes sont nombreuses, ce qui
      ne convient pas à une base embarquée dans un seul processus.

GRADING_RUBRIC:
- Doit définir l’embarqué comme une bibliothèque dans le processus, sans
  API réseau
- Doit citer au moins trois exemples du livre
- Doit choisir embarqué pour (a), embarqué par tenant comme viable pour
  (b), client/serveur pour (c)
- Doit citer les conditions du livre : données tenant sur une machine,
  peu de transactions concurrentes, tenants entièrement séparés
- Bonus : noter que les mêmes techniques de stockage s’appliquent aux deux
  types de base
```

---

## 📖 La révélation : les moteurs de stockage embarqués

Beaucoup de bases fonctionnent comme un service interrogé via le réseau. Les **bases embarquées** sont des bibliothèques qui tournent *dans votre processus*, lisent et écrivent des fichiers locaux et s’appellent par de simples fonctions : **RocksDB, SQLite, LMDB, DuckDB, KùzuDB**.

Quand elles conviennent :
- **Applications mobiles** : stocker les données de l’utilisateur local.
- **Backends** : quand les données tiennent sur une seule machine et qu’il y a peu de transactions concurrentes.
- **Systèmes multitenants** où chaque tenant est petit et entièrement séparé : potentiellement **une base embarquée par tenant**.

Les techniques de stockage et de récupération de ce chapitre s’appliquent aux bases embarquées comme aux bases client/serveur. La répartition sur plusieurs machines viendra aux chapitres 6 et 7.

---

## 🧪 Quiz de contrôle

### Q1 : Diagnostiquez le cluster
```
QUESTION:
Un cluster en compaction size-tiered sert une API à dominante lecture.
Les lectures de certaines clés consultent 12 SSTables et la latence p99
est élevée. Que changeriez-vous, et pourquoi ? Qu’y gagnez-vous et
qu’y perdez-vous ?
```
```
CORRECT_ANSWER:
Passer en compaction leveled. Au-delà de L0, les SSTables sont
partitionnées par intervalle de clés, donc une recherche consulte moins
de SSTables : c’est plus efficace en lecture. La compaction est aussi
incrémentale et utilise moins d’espace disque. Le coût : plus de travail
de compaction à l’écriture, donc un débit d’écriture très élevé est
moins bien supporté qu’en size-tiered. Mesurer avec la charge réelle
avant et après.

GRADING_RUBRIC:
- Doit proposer la compaction leveled
- Doit expliquer qu’une recherche consulte moins de SSTables
- Doit citer le compromis sur le débit d’écriture
- Bonus : recommander un benchmark sur la charge réelle
```

### Q2 : L’énigme des 898 Mo
```
QUESTION:
Dans l’exemple du livre, quatre SSTables de 256 Mo sont compactées en
une SSTable de 898 Mo, et non de 1 024 Mo. Où sont passés les 126 Mo
restants ?
```
```
CORRECT_ANSWER:
La compaction ne garde que la valeur la plus récente de chaque clé et
écarte les valeurs devenues inutiles : anciennes versions des clés
écrasées, clés supprimées par des tombstones, et valeurs dont le
time-to-live a expiré. Le fichier fusionné est donc plus petit que la
somme de ses entrées.

GRADING_RUBRIC:
- Doit mentionner écrasements, suppressions/tombstones et expiration TTL
- Doit faire le lien avec « ne garder que la dernière valeur par clé »
```

### Q3 : Vrai ou faux
```
QUESTION:
Vrai ou faux, avec une justification d’une ligne :
a) Les bases embarquées ne peuvent pas être utilisées sur des serveurs.
b) La compaction leveled demande en général plus d’espace disque
   temporaire que la size-tiered.
c) SQLite et DuckDB sont des exemples de bases embarquées.
```
```
CORRECT_ANSWER:
a) Faux : c’est un bon choix côté backend quand les données tiennent sur
   une machine et qu’il y a peu de transactions concurrentes (par
   exemple une par tenant).
b) Faux : c’est size-tiered qui en demande plus, car fusionner ses très
   grandes SSTables exige beaucoup d’espace temporaire ; leveled compacte
   de manière incrémentale.
c) Vrai : les deux tournent comme des bibliothèques dans le processus de
   l’application.

GRADING_RUBRIC:
- a Faux, b Faux, c Vrai
- Chacun avec une justification correcte
```

---

## 💡 À retenir

> **La compaction size-tiered privilégie le débit d’écriture mais exige beaucoup d’espace disque temporaire, tandis que la compaction leveled privilégie les lectures et l’économie de disque ; et un moteur embarqué comme SQLite ou RocksDB est une bibliothèque dans votre processus, adaptée quand les données tiennent sur une machine et que la concurrence est faible.**

---

## 🔗 Et ensuite

Les LSM-trees sont populaires, mais la structure d’index la plus utilisée repose sur un principe tout autre : écraser sur place des pages de taille fixe.

→ [Module 4 : B-trees, pages et journal d’écriture anticipée](./04-module-b-trees.md)
