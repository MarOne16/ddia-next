---
book_pages: "145-147"
pdf_pages: "169-171"
---

# Module 9 : Index multidimensionnels et plein texte

## 🎯 Objectif d’apprentissage
Comprendre ce qu’un index concaténé peut faire et ne pas faire, pourquoi les recherches sur une carte exigent des index multidimensionnels (R-trees, courbes de remplissage, grilles), et comment fonctionne la recherche plein texte sous le capot : index inversés, listes de postings, n-grammes et correspondance approximative.

---

## 🎭 Situation : l’appli de recherche de restaurants

Vous travaillez sur une application de découverte de restaurants qui en recense **1,8 million**. Deux fonctionnalités sont lentes :

**La vue carte.** Quand l’utilisateur déplace la carte, l’application exécute :

```sql
SELECT * FROM restaurants WHERE latitude  > 51.4946 AND latitude  < 51.5079
                            AND longitude > -0.1162 AND longitude < -0.1004;
```

Il existe un index B-tree sur `(latitude, longitude)`, et pourtant la requête est lente.

**La barre de recherche.** Les utilisateurs tapent par exemple « ramen épicés près de la gare » ou écrivent « piza » au lieu de « pizza », et la requête actuelle en `LIKE '%ramen%'` parcourt tous les avis.

La responsable produit demande :

> *« Nous avons indexé latitude et longitude ensemble. Pourquoi ça ne suffit pas ? Et PostgreSQL sait-il faire une vraie recherche, ou nous faut-il Elasticsearch ? »*

---

## 🤔 À VOUS — La requête de la carte

```
QUESTION_1:
1. Qu’est-ce qu’un index concaténé ? Expliquez-le avec l’analogie de
   l’annuaire du livre : à quelles requêtes peut-il répondre, et à
   lesquelles non ?
2. Pourquoi l’index sur (latitude, longitude) ne peut-il pas servir
   efficacement la requête de la carte ?
3. Citez les approches données par le livre pour les requêtes par
   intervalle à deux dimensions, avec un exemple concret dans PostgreSQL.
4. Donnez un exemple non géographique de requête multidimensionnelle tiré
   du livre, et expliquez ce qu’un index à une dimension devrait faire à
   la place.
```

```
CORRECT_ANSWER_1:
1. Un index concaténé combine plusieurs champs en une seule clé en
   ajoutant une colonne à la suite d’une autre, dans l’ordre fixé par la
   définition de l’index. Comme un annuaire papier indexé par (nom,
   prénom), il permet de trouver toutes les personnes ayant un nom donné,
   ou une combinaison nom–prénom donnée, mais il est inutile pour trouver
   toutes les personnes ayant un prénom donné.

2. À cause de l’ordre de tri, l’index peut donner tous les restaurants
   dans un intervalle de latitudes (à n’importe quelle longitude) ou, au
   mieux, un intervalle de longitudes pour une latitude exacte, mais pas
   les deux intervalles à la fois. La requête doit lire toute une bande de
   latitude autour du globe et filtrer par longitude.

3. Traduire la position 2D en un seul nombre avec une courbe de
   remplissage de l’espace (space-filling curve), puis utiliser un
   B-tree classique. Plus couramment, utiliser un index spatial spécialisé
   comme un R-tree ou un Bkd-tree, qui découpe l’espace pour que les
   points proches soient regroupés dans le même sous-arbre ; PostGIS
   implémente les R-trees avec la Generalized Search Tree (GiST) de
   PostgreSQL. Des grilles régulières de triangles, de carrés ou
   d’hexagones sont une autre option.

4. (Au choix) Un site e-commerce qui cherche des produits dans une plage
   de couleurs avec un index 3D sur (rouge, vert, bleu) ; ou des relevés
   météo avec un index 2D sur (date, température) pour trouver tous les
   relevés d’une année avec une température entre 25 °C et 30 °C. Un
   index à une dimension devrait parcourir tous les relevés de l’année
   puis filtrer par température, ou l’inverse.

GRADING_RUBRIC:
- Doit définir un index concaténé et utiliser correctement l’exemple de
  l’annuaire (le nom fonctionne, le prénom seul non)
- Doit expliquer qu’un seul intervalle peut être exploité efficacement
- Doit citer les courbes de remplissage et les R-trees/Bkd-trees, avec
  PostGIS/GiST
- Doit donner un exemple non géographique et l’alternative « parcourir
  puis filtrer »
- Bonus : mentionner les grilles hexagonales ou carrées
```

---

## 📖 La révélation : les index multidimensionnels

Les B-trees et les LSM-trees permettent des requêtes par intervalle sur **un seul attribut**. L’index multicolonne le plus courant, l’**index concaténé**, se contente d’ajouter les colonnes les unes aux autres dans une seule clé :

```
Phone book index: (lastname, firstname) → phone number
  ✅ WHERE lastname = 'Martin'
  ✅ WHERE lastname = 'Martin' AND firstname = 'Lea'
  ❌ WHERE firstname = 'Lea'          (names are sorted by last name first)
```

Une requête sur une carte a besoin d’un intervalle sur la latitude **et** sur la longitude à la fois, ce qu’un index concaténé ne sait pas faire. Les options :

| Approche | Fonctionnement |
|---|---|
| **Courbe de remplissage de l’espace** | Transformer (lat, lon) en un seul nombre, puis utiliser un B-tree classique |
| **R-tree / Bkd-tree** | Découper l’espace pour que les points proches partagent un sous-arbre ; PostGIS construit des R-trees sur la **GiST** de PostgreSQL |
| **Grilles** | Triangles, carrés ou hexagones régulièrement espacés |

Les index multidimensionnels ne servent pas qu’aux cartes : **(rouge, vert, bleu)** pour des produits dans une plage de couleurs, **(date, température)** pour « les relevés de 2024 entre 25 °C et 30 °C ». Un index 2D restreint selon les deux à la fois, là où un index 1D doit parcourir selon l’un et filtrer selon l’autre.

---

## 🤔 À VOUS — La barre de recherche

```
QUESTION_2:
1. Le livre dit qu’on peut voir la recherche plein texte comme une sorte
   de requête multidimensionnelle. Expliquez ce point de vue. Combien y
   a-t-il de dimensions ?
2. Qu’est-ce qu’un index inversé ? Qu’est-ce qu’une liste de postings,
   et comment peut-on la représenter quand les IDs de documents sont
   séquentiels ?
3. Comment trouver tous les documents contenant à la fois « épicés » et
   « ramen » ? À quelle technique déjà vue dans ce chapitre cela
   ressemble-t-il ?
4. Les utilisateurs cherchent des sous-chaînes comme « amen » et des
   fautes de frappe comme « piza ». Expliquez les index de trigrammes
   (avec leur inconvénient) et comment Lucene gère les fautes de frappe.
5. Quels outils mentionnés par le livre fonctionnent ainsi, et PostgreSQL
   a-t-il quelque chose de comparable ?
```

```
CORRECT_ANSWER_2:
1. Chaque mot susceptible d’apparaître dans un texte (un terme) est une
   dimension. Un document contenant le terme x a la valeur 1 dans la
   dimension x, sinon 0. Chercher « pommes rouges » revient à chercher un
   1 dans la dimension rouges et, en même temps, un 1 dans la dimension
   pommes. Le nombre de dimensions peut être très grand (une par terme).

2. Un index inversé est une structure clé-valeur dont la clé est un terme
   et la valeur la liste des IDs de tous les documents qui contiennent ce
   terme : la liste de postings. Si les IDs de documents sont des numéros
   séquentiels, la liste de postings peut être une bitmap creuse dont le
   n-ième bit vaut 1 si le document n contient le terme.

3. Charger les bitmaps de « épicés » et de « ramen » et calculer leur ET
   bit à bit, ce qui est efficace même quand les bitmaps sont encodées en
   run-length. C’est comparable à une requête vectorisée d’entrepôt qui
   combine deux conditions par un ET (index bitmap des stockages en
   colonnes).

4. Index de trigrammes (n-grammes, n = 3) : indexer toutes les
   sous-chaînes de longueur 3, par exemple « hello » → hel, ell, llo.
   Cela permet de chercher des sous-chaînes arbitraires d’au moins trois
   caractères, voire des expressions régulières ; l’inconvénient est que
   ces index sont assez volumineux. Pour les fautes de frappe, Lucene
   cherche les mots à une distance d’édition donnée (distance 1 = une
   lettre ajoutée, supprimée ou remplacée) en stockant l’ensemble des
   termes sous forme d’automate fini proche d’un trie, qu’il transforme en
   automate de Levenshtein.

5. Lucene, utilisé par Elasticsearch et Solr : il stocke la
   correspondance terme → liste de postings dans des fichiers triés de
   type SSTable, fusionnés en arrière-plan, l’approche structurée en log
   vue plus tôt dans le chapitre. Le type d’index GIN de PostgreSQL
   utilise aussi des listes de postings, pour la recherche plein texte et
   pour l’indexation à l’intérieur de documents JSON.

GRADING_RUBRIC:
- Doit expliquer les termes comme dimensions à valeurs 0/1
- Doit définir l’index inversé et la liste de postings, et la
  représentation en bitmap
- Doit décrire le ET entre bitmaps de postings et le relier aux requêtes
  vectorisées ou bitmap
- Doit expliquer les trigrammes avec leur inconvénient de taille, et la
  distance d’édition avec les automates de Levenshtein
- Doit mentionner Lucene (Elasticsearch/Solr) avec ses fichiers de type
  SSTable, et GIN de PostgreSQL
- Bonus : noter qu’une vraie recherche demande aussi un traitement
  propre à chaque langue, des synonymes et des formes grammaticales (hors
  du périmètre du livre)
```

---

## 📖 La révélation : la recherche plein texte

La recherche plein texte trouve des documents par **mots-clés pouvant apparaître n’importe où** dans le texte. La vraie recherche d’information est un domaine spécialisé : certaines langues asiatiques demandent un modèle pour découper le texte en mots, et une bonne recherche gère les fautes de frappe, les formes grammaticales et les synonymes. Le livre laisse ces détails de côté et montre la structure de données centrale.

### L’index inversé
```
term       postings list (document IDs)      as a bitmap (doc 0 … 7)
"ramen"  → [1, 2, 5, 7]                      0 1 1 0 0 1 0 1
"spicy"  → [0, 1, 4, 5]                      1 1 0 0 1 1 0 0
                                             ─────────────── AND
"spicy ramen"                                0 1 0 0 0 1 0 0  → docs 1 and 5
```

C’est la même astuce des bitmaps que dans les stockages en colonnes et l’exécution vectorisée (modules 7–8). **Lucene** (derrière **Elasticsearch** et **Solr**) stocke la correspondance terme → postings dans des **fichiers triés de type SSTable, fusionnés en arrière-plan** : les idées LSM réapparaissent ici. L’index **GIN de PostgreSQL** utilise aussi des listes de postings, pour la recherche plein texte et pour l’indexation à l’intérieur de documents JSON.

### Au-delà des mots entiers

| Technique | Ce qu’elle permet | Coût |
|---|---|---|
| **n-grammes / trigrammes** (« hello » → hel, ell, llo) | Sous-chaînes arbitraires de ≥3 caractères, voire expressions régulières | Index **assez volumineux** |
| **Distance d’édition** (Lucene) | Faire correspondre « piza » à « pizza » (une modification) | Termes stockés sous forme d’**automate fini** (proche d’un trie), transformé en **automate de Levenshtein** |

---

## 🧪 Quiz de contrôle

### Q1 : Quel index ?
```
QUESTION:
Choisissez un type d’index pour chaque requête et justifiez brièvement :
a) WHERE country = 'FR' AND city = 'Lyon' (toujours les deux, ou le pays
   seul)
b) Trouver les livreurs dans le rectangle actuellement visible sur une
   carte
c) Trouver les tickets de support contenant les mots « remboursement » et
   « doublon »
d) Trouver les produits dont le SKU contient la sous-chaîne « X7Q »
```
```
CORRECT_ANSWER:
a) Un index B-tree concaténé sur (country, city) : il sert les requêtes
   sur le pays seul ou sur pays + ville.
b) Un index multidimensionnel (spatial) comme un R-tree (par exemple
   PostGIS sur GiST), ou une courbe de remplissage, ou une grille.
c) Un index inversé plein texte (Lucene/Elasticsearch, GIN de
   PostgreSQL) : intersecter les listes de postings des deux termes.
d) Un index de trigrammes : il permet les sous-chaînes arbitraires de
   trois caractères ou plus (au prix d’un index volumineux).

GRADING_RUBRIC:
- a concaténé, b spatial/R-tree, c index inversé, d trigrammes
- Chacun avec une justification courte et correcte
```

### Q2 : L’ordre des colonnes compte
```
QUESTION:
Vous avez un index concaténé sur (lastname, firstname). Lesquelles de ces
requêtes peuvent l’utiliser efficacement, et pourquoi ?
a) lastname = 'Diallo'
b) firstname = 'Amina'
c) lastname = 'Diallo' AND firstname LIKE 'A%'
```
```
CORRECT_ANSWER:
a) Oui : toutes les entrées ayant ce nom sont contiguës dans l’ordre de
   tri.
b) Non : les entrées sont triées d’abord par nom, donc les personnes
   prénommées Amina sont dispersées dans tout l’index.
c) Oui : à l’intérieur de lastname = 'Diallo', les entrées sont triées
   par prénom, donc les prénoms commençant par A forment un intervalle
   contigu.

GRADING_RUBRIC:
- a oui, b non, c oui
- Doit expliquer à partir de l’ordre de tri de la clé concaténée
```

### Q3 : La même astuce, à trois endroits
```
QUESTION:
Le chapitre utilise des bitmaps combinées par ET/OU bit à bit dans trois
contextes différents. Nommez-les et expliquez pourquoi les bitmaps
fonctionnent bien dans les trois.
```
```
CORRECT_ANSWER:
1. Les colonnes encodées en bitmap des stockages en colonnes (par exemple
   product_sk = 30 AND store_sk = 3).
2. L’exécution vectorisée des requêtes, où les opérateurs renvoient des
   bitmaps combinées par ET.
3. La recherche plein texte, où les listes de postings sont des bitmaps
   sur les IDs de documents et où les requêtes à plusieurs mots sont des
   ET.
(Bonus : les requêtes de graphe comme « suivis par X et qui suivent Y ».)
Les bitmaps fonctionnent bien parce que les opérations bit à bit sont
extrêmement rapides sur les CPU modernes (boucles serrées, SIMD), se
compressent bien en run-length quand elles sont creuses, et peuvent être
combinées sans décodage.

GRADING_RUBRIC:
- Doit nommer les trois contextes
- Doit expliquer la rapidité des opérations bit à bit et la compression
- Bonus : requêtes de graphe
```

---

## 💡 À retenir

> **Un index concaténé ne restreint que selon sa première colonne, donc des intervalles sur plusieurs dimensions à la fois exigent des index spatiaux comme les R-trees ; la recherche plein texte traite chaque terme comme une dimension, avec un index inversé de listes de postings (souvent des bitmaps), plus des n-grammes et des automates de distance d’édition pour les sous-chaînes et les fautes de frappe.**

---

## 🔗 Et ensuite

La recherche par mots-clés fait correspondre des mots. Mais un utilisateur qui cherche « fermer mon compte » veut la page intitulée « Résilier votre abonnement », qui n’a aucun mot en commun. C’est la recherche sémantique, fondée sur les embeddings vectoriels.

→ [Module 10 : Embeddings vectoriels et index vectoriels](./10-module-vector-indexes.md)
