---
book_pages: "105-108"
pdf_pages: "129-132"
---

# Module 9 : DataFrames, matrices et tableaux

## 🎯 Objectif d’apprentissage
Comprendre le modèle DataFrame et en quoi il diffère d’une table relationnelle, comment des données relationnelles sont transformées en matrices pour le machine learning (matrices creuses, encodage one-hot), et où se situent les bases de tableaux.

---

## 🎭 Situation : le prototype de recommandation

Vous travaillez pour un service de streaming de films. La table des notes dans PostgreSQL compte **50 millions de lignes** :

```
ratings(user_id, movie_id, rating, rated_at)   -- rating is 1 to 5
movies(movie_id, title, genre)                 -- genre: comedy, drama, horror, ...
```

Une data scientist veut entraîner un modèle de recommandation. Son plan :

> *« Je vais charger les données dans un DataFrame Pandas sur mon portable, les nettoyer étape par étape, puis les transformer en une grande matrice : une ligne par utilisateur, une colonne par film. La bibliothèque de ML n’accepte que des nombres. »*

Un ingénieur backend objecte :

> *« Pourquoi ne pas simplement créer ça comme une table dans PostgreSQL ? Une colonne par film ? »*

---

## 🤔 À VOUS — Table ou matrice ?

```
QUESTION_1:
1. Décrivez la matrice utilisateurs × films. La plupart des utilisateurs
   n’ont noté qu’une infime fraction des 30 000 films. Comment
   appelle-t-on une telle matrice ?
2. Pourquoi « une colonne par film » convient-il mal à une table
   relationnelle, mais très bien aux DataFrames et aux bibliothèques de
   tableaux ?
3. Une matrice ne peut contenir que des nombres. Comment transformeriez-
   vous la colonne genre (un petit ensemble fixe de valeurs) et les dates
   rated_at en nombres ?
4. Pourquoi la data scientist préfère-t-elle des commandes successives
   sur un DataFrame plutôt qu’une seule grosse requête SQL ?
```

```
CORRECT_ANSWER_1:
1. Chaque ligne est un utilisateur, chaque colonne un film, chaque
   cellule la note (comme un tableau croisé dynamique dans un tableur).
   La plupart des cellules n’ont pas de données : la matrice est creuse
   (sparse), et ce n’est pas un problème.

2. Avec des milliers de colonnes, la matrice tiendrait mal dans une base
   relationnelle (des tables de dizaines de milliers de colonnes,
   presque vides, et un changement de schéma pour chaque nouveau film).
   Les DataFrames et les bibliothèques offrant des tableaux creux (comme
   NumPy) gèrent facilement ce genre de données.

3. Genre : encodage one-hot : une colonne par valeur possible
   (« comédie », « drame », « horreur »…), avec 1 dans la colonne du
   genre du film et 0 ailleurs (cela se généralise aussi aux films de
   plusieurs genres). Dates : les ramener à des nombres à virgule
   flottante dans une plage adaptée.

4. Les data scientists « façonnent » (wrangle) généralement les données
   de manière incrémentale jusqu’à une forme qui répond à leurs
   questions ; les DataFrames se manipulent par une série de commandes
   qui modifient leur structure et leur contenu, généralement sur une
   copie privée des données (souvent sur leur propre machine). Les
   DataFrames offrent aussi beaucoup d’opérations au-delà de ce que
   proposent les bases relationnelles, et permettent de faire évoluer
   progressivement les données d’une forme relationnelle vers une
   matrice.

GRADING_RUBRIC:
- Doit décrire la matrice utilisateurs × films et la qualifier de creuse
- Doit expliquer pourquoi des milliers de colonnes conviennent mal aux
  tables relationnelles
- Doit décrire l’encodage one-hot et la mise à l’échelle des dates en
  flottants
- Doit expliquer le flux de travail incrémental
- Bonus : une fois les données sous forme de matrice numérique, l’algèbre
  linéaire (base de nombreux algorithmes de ML) s’applique
```

---

## 📖 La révélation : le modèle DataFrame

Les modèles vus jusqu’ici servent à la fois au traitement transactionnel et à l’analytique. Quelques modèles apparaissent surtout dans des contextes **analytiques ou scientifiques** et rarement en OLTP : les **DataFrames** et les **tableaux multidimensionnels** comme les matrices.

Les DataFrames sont pris en charge par **R**, **Pandas**, **Apache Spark**, **ArcticDB**, **Dask** et d’autres. Ils sont populaires pour préparer les données d’entraînement de ML, l’exploration, les statistiques et la visualisation.

| | Table relationnelle | DataFrame |
|---|---|---|
| Ressemble à | Une table | Une table ou un tableur |
| Opérations en masse | Oui (SQL) | Oui : appliquer une fonction à toutes les lignes, filtrer, regrouper et agréger, joindre (appelé **merge**) |
| Manière de travailler | Une requête déclarative | Une **série de commandes** qui modifient la structure et le contenu |
| Où | Base partagée | Souvent la **copie privée** de la data scientist, sur sa machine |
| Portée | Opérateurs relationnels | Bien plus d’opérations, souvent utilisées très différemment de la modélisation relationnelle |

---

## 🔑 Concept critique : des relations aux matrices

Un usage courant des DataFrames est de transformer des données de type relationnel en **matrice ou tableau multidimensionnel**, la forme qu’attendent de nombreux algorithmes de ML :

```
ratings (relational)                 matrix (users × movies)
user  movie  rating                          m1   m2   m3   ...  m30000
u1    m1     5                        u1  [  5    .    3    ...    .  ]
u1    m3     3              ──►       u2  [  .    4    .    ...    1  ]
u2    m2     4                        u3  [  .    .    .    ...    .  ]
u2    m30000 1                        (sparse: "." = no data)
```

Comme une matrice ne contient que des nombres :
- Les **dates** sont ramenées à des nombres à virgule flottante dans une plage adaptée.
- Les **colonnes catégorielles** utilisent l’**encodage one-hot** : une colonne par valeur possible, 1 pour la valeur correspondante, 0 ailleurs.

On peut alors appliquer l’**algèbre linéaire**, base de nombreux algorithmes de ML (par ex. recommander des films).

Au-delà du ML :
- Des **bases de tableaux** comme **TileDB** stockent de grands tableaux multidimensionnels de nombres pour des données scientifiques : rasters géospatiaux, imagerie médicale, observations de télescopes.
- En **finance**, les DataFrames représentent des séries temporelles de prix d’actifs et de transactions.
- Les DataFrames ont été ajoutés aux frameworks de traitement par lots comme **Spark** et **Flink** (chapitre 11).

---

## 🧪 Quiz de contrôle

### Q1 : L’encodage one-hot
```
QUESTION:
Les films ont un genre parmi {comédie, drame, horreur}. Montrez
l’encodage one-hot pour : Film A (comédie), Film B (horreur), Film C
(comédie et drame). Pourquoi ne pas simplement encoder comédie=1,
drame=2, horreur=3 ?
```
```
CORRECT_ANSWER:
            comédie  drame  horreur
Film A         1       0       0
Film B         0       0       1
Film C         1       1       0

Encoder les genres en 1, 2, 3 inventerait un ordre et une distance entre
genres (comme si l’horreur valait « plus » que la comédie, ou que le
drame se trouvait à mi-chemin) que l’algèbre linéaire traiterait comme
significatifs. L’encodage one-hot l’évite, et se généralise aux films de
plusieurs genres, comme le montre le Film C.

GRADING_RUBRIC:
- Table one-hot correcte, avec deux 1 pour le Film C
- Doit expliquer le problème du faux ordre/de la fausse distance avec des
  codes entiers
- Doit mentionner la généralisation aux genres multiples (du livre)
```

### Q2 : Qui utilise quoi ?
```
QUESTION:
Associez chaque cas d’usage au modèle le plus adapté : table
relationnelle, DataFrame, base de tableaux.
a) Stocker 20 ans d’images raster satellite sur une grille régulière
b) Un analyste qui explore et nettoie un CSV de 2 millions de commandes
   clients avant d’entraîner un modèle de churn
c) La table des commandes derrière un service de paiement
```
```
CORRECT_ANSWER:
a) Base de tableaux (par ex. TileDB) : grands tableaux multidimensionnels
   de nombres, données raster géospatiales sur une grille régulière.
b) DataFrame (par ex. Pandas) : façonnage incrémental pour la
   préparation du ML, sur une copie privée des données.
c) Table relationnelle : OLTP ; les DataFrames et les tableaux
   apparaissent rarement dans les systèmes OLTP.

GRADING_RUBRIC:
- a base de tableaux, b DataFrame, c relationnel
- Doit justifier chaque choix
```

### Q3 : Merge vs join
```
QUESTION:
À quoi correspond le « merge » d’un DataFrame dans une base
relationnelle, et nommez deux différences entre travailler avec des
DataFrames et travailler avec SQL.
```
```
CORRECT_ANSWER:
Un merge correspond à une jointure relationnelle (combiner les lignes de
deux DataFrames selon une clé).

Différences (deux au choix) :
- Les DataFrames se manipulent par une série de commandes plutôt que par
  une requête déclarative.
- Le travail se fait généralement sur une copie privée des données,
  souvent sur la machine de la data scientist, plutôt que dans une base
  partagée.
- Les API DataFrame offrent bien plus d’opérations que le relationnel
  (par ex. pivoter en matrices) et s’utilisent très différemment de la
  modélisation relationnelle classique.

GRADING_RUBRIC:
- Merge = jointure
- Deux différences valables, conformes au livre
```

---

## 💡 À retenir

> **Les DataFrames ressemblent à des tables mais se manipulent étape par étape sur des copies privées, et font le pont entre les données relationnelles et les matrices numériques dont le ML a besoin, via les matrices creuses, l’encodage one-hot et la mise à l’échelle des valeurs, tandis que des bases de tableaux comme TileDB stockent de grands tableaux scientifiques.**

---

## 🔗 Et ensuite

Vous avez vu les modèles relationnel, document, graphe, event sourcing et DataFrame. Place au choix sous pression.

→ [Module 10 : Évaluation finale du chapitre 3](./10-module-final-assessment.md)
