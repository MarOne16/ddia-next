---
book_pages: "142-145"
pdf_pages: "166-169"
---

# Module 8 : Exécution des requêtes, vues matérialisées et cubes de données

## 🎯 Objectif d’apprentissage
Comprendre pourquoi les moteurs analytiques ne peuvent pas interpréter les requêtes ligne par ligne, comparer la compilation de requêtes et le traitement vectorisé, et décider quand précalculer les résultats avec des vues matérialisées ou des cubes de données, et quand continuer à interroger les données brutes.

---

## 🎭 Situation : l’entrepôt limité par le CPU

Le moteur analytique maison de votre entreprise lit vite les fichiers Parquet ; le débit disque n’est plus le goulot d’étranglement. Mais le profilage montre que **85 % du temps de requête est passé sur le CPU**, dans une boucle qui parcourt chaque ligne et consulte une structure de données décrivant la requête pour savoir quelles comparaisons effectuer.

Parallèlement, le tableau de bord de la direction exécute les 12 mêmes requêtes d’agrégation (« ventes totales par magasin hier », « chiffre d’affaires par produit et par semaine »…) **toutes les 5 minutes**, chacune parcourant environ 2 milliards de lignes.

Le responsable data demande :

> *« Faut-il réécrire le moteur pour compiler les requêtes, ou passer à un moteur vectorisé comme DuckDB ? Et pourquoi recalculons-nous les mêmes sommes 288 fois par jour ? »*

---

## 🤔 À VOUS — Rendre le CPU rapide

```
QUESTION_1:
1. Pourquoi l’approche actuelle, qui se comporte comme un interpréteur de
   langage de programmation, est-elle trop lente pour l’analytique ?
2. Décrivez la compilation de requêtes. Quels outils et quelles idées
   emprunte-t-elle ?
3. Décrivez le traitement vectorisé. Montrez comment il trouverait
   « toutes les ventes de bananes dans le magasin 7 » à l’aide de bitmaps.
4. Les deux approches sont très différentes, et pourtant toutes deux sont
   rapides. Citez les caractéristiques des CPU modernes qu’elles
   exploitent toutes les deux.
```

```
CORRECT_ANSWER_1:
1. Pour chaque ligne, l’interpréteur consulte une structure de données
   représentant la requête pour déterminer quelles comparaisons ou quels
   calculs effectuer sur quelles colonnes. Quand une requête parcourt des
   millions ou des milliards de lignes, ce surcoût par ligne domine le
   temps CPU.

2. Le moteur prend la requête SQL et génère du code qui l’exécute :
   itérer sur les lignes, regarder les colonnes utiles, effectuer les
   comparaisons et les calculs, et copier les valeurs retenues dans un
   tampon de sortie. Il compile ensuite ce code en code machine, souvent
   avec un compilateur existant comme LLVM, et l’exécute sur les données
   encodées en colonnes chargées en mémoire. C’est comparable à la
   compilation à la volée (JIT) de la JVM.

3. La requête est interprétée, mais elle traite de nombreuses valeurs
   d’une colonne par lot au lieu de ligne par ligne, avec un ensemble fixe
   d’opérateurs intégrés à la base. On passe la colonne product_sk et
   l’ID des bananes à un opérateur d’égalité, qui renvoie une bitmap (1
   là où ça correspond). On passe la colonne store_sk et le magasin 7 au
   même opérateur et on obtient une seconde bitmap. On passe les deux à
   un opérateur ET bit à bit : le résultat contient un 1 pour chaque
   vente de bananes dans le magasin 7.

4. Préférer l’accès séquentiel à la mémoire pour réduire les défauts de
   cache ; faire l’essentiel du travail dans des boucles internes serrées
   (peu d’instructions, pas d’appels de fonction) pour garder le pipeline
   du CPU occupé et éviter les erreurs de prédiction de branchement ;
   exploiter le parallélisme (plusieurs threads et instructions SIMD) ;
   et travailler directement sur les données compressées sans les
   décoder, ce qui économise allocations mémoire et copies.

GRADING_RUBRIC:
- Doit expliquer le surcoût d’interprétation par ligne
- Doit décrire la génération de code puis la compilation (LLVM/JIT)
- Doit décrire des opérateurs par lot produisant des bitmaps combinées
  par ET
- Doit citer au moins trois des quatre caractéristiques des CPU
- Bonus : mentionner que les plans de requête sont composés d’opérateurs
  qui peuvent être répartis sur plusieurs machines
```

---

## 📖 La révélation : compilation contre vectorisation

Une requête analytique complexe devient un **plan de requête** composé d’**opérateurs**, éventuellement répartis sur plusieurs machines. Le planificateur choisit quels opérateurs utiliser, dans quel ordre et où. À l’intérieur de chaque opérateur, le moteur filtre des valeurs, cherche l’appartenance à des ensembles (pour les jointures) et combine des colonnes.

Sur des milliards de lignes, le temps CPU compte autant que les E/S disque. L’opérateur le plus simple fonctionne **comme un interpréteur**, et c’est trop lent. Deux alternatives ont émergé :

| | Compilation de requêtes | Traitement vectorisé |
|---|---|---|
| Idée | Générer du code pour cette requête précise et le compiler en code machine (souvent avec **LLVM**), comme un **JIT** | Interpréter la requête, mais exécuter des **opérateurs prédéfinis sur des lots** de valeurs de colonnes |
| Unité de travail | Ligne par ligne, dans du code généré serré | Un lot entier de valeurs par appel d’opérateur |
| Exemple | Boucle générée : vérifier le produit, vérifier le magasin, copier en sortie | `equals(product_sk, bananas)` → bitmap ; `equals(store_sk, 7)` → bitmap ; `AND` |

```
product_sk = bananas:  0 1 1 0 0 1 0 1
store_sk   = 7:        1 1 0 0 1 1 0 0
                       ─────────────── bitwise AND
result:                0 1 0 0 0 1 0 0   ← bananas sold in store 7
```

Les deux sont utilisées en pratique, et toutes deux s’appuient sur les mêmes techniques favorables au CPU :
- **Accès séquentiel à la mémoire** → moins de défauts de cache
- **Boucles internes serrées** → pipeline plein, pas d’erreur de prédiction de branchement
- **Parallélisme** → threads et instructions **SIMD**
- **Travail direct sur les données compressées** → pas de décodage, pas d’allocation ni de copie supplémentaires

---

## 🤔 À VOUS — Précalculer ou non ?

```
QUESTION_2:
1. Quelle est la différence entre une vue virtuelle et une vue
   matérialisée ? Que coûte une vue matérialisée ?
2. Expliquez un cube de données (cube OLAP) à l’aide d’un exemple à deux
   dimensions avec date_key et product_sk, et l’agrégat SUM(net_price).
   Comment obtenir « les ventes par produit, toutes dates confondues » ?
3. La table de faits a en réalité cinq dimensions : date, produit,
   magasin, promotion et client. Parmi ces requêtes de tableau de bord,
   lesquelles un cube sur ces dimensions peut-il servir instantanément,
   et à laquelle ne peut-il pas répondre ?
   a) Ventes totales par magasin hier
   b) Part des ventes provenant d’articles à plus de 100 $
4. Compte tenu de cette limite, que font la plupart des entrepôts selon
   le livre ?
```

```
CORRECT_ANSWER_2:
1. Une vue virtuelle est un raccourci d’écriture : quand on la lit, le
   moteur SQL la remplace à la volée par sa requête sous-jacente. Une vue
   matérialisée est une vraie copie des résultats de la requête, écrite
   sur disque. Elle doit être mise à jour quand les données sous-jacentes
   changent (certaines bases le font automatiquement ; des systèmes comme
   Materialize s’en sont fait une spécialité), ce qui ajoute du travail à
   l’écriture, mais les lectures des requêtes répétées sont plus rapides.

2. On dessine une grille avec les dates sur un axe et les produits sur
   l’autre. Chaque cellule contient SUM(net_price) de tous les faits pour
   ce couple date–produit. Appliquer le même agrégat le long d’une ligne
   ou d’une colonne réduit d’une dimension : additionner la colonne de
   chaque produit sur toutes les dates donne les ventes par produit,
   toutes dates confondues (et inversement pour les ventes par date).

3. a) Oui : on lit directement les totaux le long des dimensions magasin
      et date, sans parcourir des millions de lignes.
   b) Non : le prix n’est pas une dimension du cube, qui ne peut donc
      pas ventiler les ventes selon le prix des articles. Il faut les
      données brutes.

4. Garder autant de données brutes que possible, et n’utiliser les
   agrégats comme les cubes de données que comme accélérateur pour
   certaines requêtes.

GRADING_RUBRIC:
- Doit distinguer vue virtuelle (remplacée à la volée) et vue matérialisée
  (copie stockée qu’il faut maintenir), avec coût en écriture et gain en
  lecture
- Doit expliquer la grille d’agrégats et la réduction d’une dimension
- Doit répondre oui pour (a) et non pour (b) car le prix n’est pas une
  dimension
- Doit énoncer la recommandation du livre : les données brutes d’abord,
  les cubes comme accélérateur
```

---

## 📖 La révélation : vues matérialisées et cubes de données

Une **vue virtuelle** n’est qu’une requête enregistrée, développée au moment de la lecture. Une **vue matérialisée** est une copie stockée des résultats. Elle doit être tenue à jour quand les données changent (Materialize s’en est fait une spécialité), ce qui coûte **plus de travail à l’écriture** et donne des **lectures plus rapides** pour les requêtes répétées.

Les **agrégats matérialisés** vont plus loin. Les requêtes d’entrepôt regorgent de `COUNT`, `SUM`, `AVG`, `MIN` et `MAX` : pourquoi recalculer les mêmes sommes à chaque fois ? Un **cube de données** (**cube OLAP**) est une grille d’agrégats groupés selon plusieurs dimensions :

```
                 product_sk →
                 31     32     33     ...  │ total by date
date_key  140101  149.60  31.01  ...      │   ...
   ↓      140102  132.18  ...             │   ...
          140103  ...                     │   ...
          ────────────────────────────────┤
total by product  ...    ...    ...       │  grand total
```

Avec cinq dimensions (date, produit, magasin, promotion, client), c’est un hypercube à cinq dimensions, mais le principe est le même.

| | Cube de données | Données brutes |
|---|---|---|
| Vitesse | Très rapide : en pratique précalculé | Il faut parcourir les lignes |
| Flexibilité | Seulement les questions selon ses dimensions | N’importe quelle question |
| Exemple impossible | « Part des ventes d’articles à plus de 100 $ » (le prix n’est pas une dimension) | – |

C’est pourquoi **la plupart des entrepôts gardent autant de données brutes que possible** et n’utilisent les cubes que comme **accélérateur pour certaines requêtes**.

---

## 🧪 Quiz de contrôle

### Q1 : Quelle technique ?
```
QUESTION:
Associez chaque situation à la compilation de requêtes, au traitement
vectorisé, à une vue matérialisée ou à un cube de données :
a) Un ensemble fixe d’opérateurs s’exécute sur des lots de 1 024 valeurs
   de colonnes
b) Le moteur émet de l’IR LLVM pour chaque requête et exécute le code
   machine
c) Une grille précalculée du chiffre d’affaires par (semaine, région,
   gamme de produits)
d) Le résultat stocké d’une requête de jointure coûteuse, rafraîchi
   quand les tables de base changent
```
```
CORRECT_ANSWER:
a) Traitement vectorisé
b) Compilation de requêtes
c) Cube de données (agrégats matérialisés sur plusieurs dimensions)
d) Vue matérialisée

GRADING_RUBRIC:
- Les quatre correctes
- Bonus : noter qu’un cube de données est un cas particulier de vue
  matérialisée
```

### Q2 : Réparez le tableau de bord
```
QUESTION:
Revenons au tableau de bord qui exécute 12 requêtes d’agrégation toutes
les 5 minutes sur 2 milliards de lignes. Proposez une conception, et
expliquez un risque à ne s’appuyer que sur des agrégats précalculés.
```
```
CORRECT_ANSWER:
Matérialiser les 12 agrégats : sous forme de vues matérialisées ou d’un
cube de données sur les dimensions utilisées par le tableau de bord
(magasin, date, produit…), mis à jour à l’arrivée de nouvelles données,
pour que le tableau de bord lise de petits résultats précalculés au lieu
de parcourir 2 milliards de lignes 288 fois par jour. Cela coûte du
travail supplémentaire à l’écriture. Risque : les agrégats sont rigides.
Une nouvelle question selon une dimension absente du cube (par exemple
par tranche de prix) est impossible, donc il faut garder les données
brutes et les interroger pour l’analyse ad hoc.

GRADING_RUBRIC:
- Doit proposer des vues matérialisées ou un cube de données pour les
  requêtes répétées
- Doit mentionner le coût d’écriture/de maintenance
- Doit citer la perte de flexibilité et la conservation des données
  brutes
```

### Q3 : Astuces CPU
```
QUESTION:
Expliquez pourquoi « travailler directement sur les données compressées »
accélère l’exécution des requêtes, avec l’exemple d’une colonne encodée
en run-length.
```
```
CORRECT_ANSWER:
Décoder les données compressées dans une représentation séparée en
mémoire coûte des allocations et des copies. Si un opérateur peut
travailler sur la forme compressée, il évite ce coût. Pour une colonne
encodée en run-length comme « date_key = 140102 répété 1 000 000 de
fois », un filtre sur date_key peut évaluer la condition une seule fois
pour toute la série au lieu d’un million de fois, et un COUNT peut
simplement ajouter la longueur de la série.

GRADING_RUBRIC:
- Doit mentionner l’absence d’allocations et de copies
- Doit donner un exemple pertinent sur des données encodées en run-length
```

---

## 💡 À retenir

> **Les moteurs analytiques évitent l’interprétation ligne par ligne soit en compilant chaque requête en code machine, soit en exécutant des opérateurs vectorisés sur des lots de valeurs de colonnes ; ils peuvent aussi éviter complètement le travail grâce aux vues matérialisées et aux cubes de données, rapides mais rigides, si bien que les données brutes restent la source pour toute nouvelle question.**

---

## 🔗 Et ensuite

Les B-trees et les LSM-trees indexent un attribut à la fois. Les cartes, les barres de recherche et les fonctions « trouver des éléments similaires » ont besoin d’index qui cherchent selon plusieurs dimensions à la fois.

→ [Module 9 : Index multidimensionnels et plein texte](./09-module-multidimensional-and-full-text.md)
