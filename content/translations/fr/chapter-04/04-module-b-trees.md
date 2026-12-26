---
book_pages: "125-128"
pdf_pages: "149-152"
---

# Module 4 : B-trees, pages et journal d’écriture anticipée

## 🎯 Objectif d’apprentissage
Comprendre comment un B-tree organise les données en pages de taille fixe, comment fonctionnent les recherches et les divisions de page, pourquoi il ne dépasse pas quelques niveaux de profondeur, et comment un journal d’écriture anticipée (ou le copy-on-write) le garde cohérent quand la base plante.

---

## 🎭 Situation : la coupure de courant de 3 h du matin

Votre SaaS de comptabilité tourne sur PostgreSQL. La table `invoices` contient **1,2 milliard de lignes**, avec un index B-tree sur `invoice_id`. Un ingénieur junior s’étonne :

> *« Comment une recherche peut-elle prendre quelques millisecondes avec 1,2 milliard de lignes ? Il doit bien parcourir quelque chose d’énorme. »*

La même semaine, le datacenter subit une coupure de courant à 3 h du matin, en plein import massif. Au redémarrage, PostgreSQL passe quelques secondes à « rejouer le WAL », puis repart sans aucune corruption. Le CTO veut comprendre ces deux faits avant le prochain conseil d’administration.

---

## 🤔 À VOUS — Trouvez la clé 251

```
QUESTION_1:
Un B-tree découpe la base en pages de taille fixe (PostgreSQL utilise
8 Kio) qui se référencent entre elles par numéro de page.

1. Décrivez le déroulement d’une recherche de la clé 251, de la racine
   jusqu’à la valeur.
2. Qu’est-ce que le « facteur de branchement », et quelle est son ordre
   de grandeur en pratique ?
3. Expliquez pourquoi une recherche parmi 1,2 milliard de lignes ne
   demande qu’une poignée de lectures de pages. Utilisez l’exemple du
   livre d’un arbre à quatre niveaux.
4. Que se passe-t-il quand on insère une nouvelle clé dans une page
   feuille déjà pleine ?
```

```
CORRECT_ANSWER_1:
1. On part de la page racine. Elle contient plusieurs clés et des
   références vers des pages enfants ; chaque enfant couvre un intervalle
   continu de clés, et les clés entre les références marquent les
   frontières. On suit la référence dont l’intervalle contient 251 (par
   exemple 200–300), puis dans cette page celle de 250–270, et ainsi de
   suite jusqu’à une page feuille, qui contient la valeur directement ou
   une référence vers l’endroit où elle est stockée.

2. Le facteur de branchement est le nombre de références vers des pages
   enfants dans une page. Il dépend de la place occupée par les
   références et les frontières d’intervalles, mais il est typiquement de
   plusieurs centaines.

3. L’arbre reste équilibré, donc sa profondeur est O(log n). Avec un
   facteur de branchement élevé, chaque niveau multiplie la capacité par
   des centaines : un arbre à quatre niveaux de pages de 4 Kio avec un
   facteur de branchement de 500 peut stocker jusqu’à 250 To. La plupart
   des bases tiennent dans un arbre de trois ou quatre niveaux, donc une
   recherche ne lit que trois ou quatre pages (et les niveaux supérieurs
   sont généralement en cache).

4. La page est divisée en deux pages à moitié pleines, et la page parente
   est mise à jour avec une référence vers les deux enfants et une
   nouvelle clé frontière. Si le parent est plein lui aussi, il se divise
   à son tour, éventuellement jusqu’en haut ; quand la racine se divise,
   une nouvelle racine est créée au-dessus.

GRADING_RUBRIC:
- Doit décrire la descente depuis la racine à travers les frontières
  d’intervalles jusqu’à une page feuille
- Doit définir le facteur de branchement et dire qu’il vaut typiquement
  plusieurs centaines
- Doit expliquer la profondeur O(log n) et citer 3–4 niveaux / 250 To
- Doit décrire la division en deux pages à moitié pleines et la mise à
  jour du parent, éventuellement en cascade jusqu’à la racine
- Bonus : noter que l’arbre reste équilibré grâce à la façon dont les
  divisions fonctionnent
```

---

## 📖 La révélation : comment fonctionnent les B-trees

Introduits en **1970** et qualifiés d’« omniprésents » moins de dix ans plus tard, les B-trees restent **l’implémentation d’index standard de presque toutes les bases relationnelles**, et beaucoup de bases non relationnelles les utilisent aussi.

Comme les SSTables, les B-trees gardent les clés **triées**, ce qui permet les recherches et les requêtes par intervalle. Mais leur philosophie de conception est très différente :

| | LSM-tree | B-tree |
|---|---|---|
| Unité | Segments de taille variable, plusieurs Mo ou plus | **Pages de taille fixe** : traditionnellement 4 Kio ; PostgreSQL 8 Kio, MySQL 16 Kio |
| Écritures | Écrits une fois, puis immuables | **Écrasement d’une page sur place** |
| Références | Fichiers | Numéro de page × taille de page = offset en octets dans le fichier |

```
                       ┌───────────────────────────────────┐
         root page     │ ref │100│ ref │200│ ref │300│ ref │
                       └───────────────────┬───────────────┘
                                           │ 251 is between 200 and 300
                       ┌───────────────────▼───────────────┐
                       │ ref │250│ ref │270│ ref │ ...      │
                       └───────┬───────────────────────────┘
                               │ 251 is between 250 and 270
                       ┌───────▼───────────────────────────┐
         leaf page     │ 250:val │ 251:val │ 252:val │ ... │
                       └───────────────────────────────────┘
```

**Mettre à jour** une clé : trouver sa page feuille et l’écraser avec la nouvelle version. **Insérer** : trouver la page dont l’intervalle couvre la clé et l’y ajouter. Si la page est pleine, on la **divise**. Dans l’exemple du livre, insérer 334 dans une page 333–345 pleine produit les pages 333–337 et 337–345, et le parent reçoit une nouvelle frontière à 337. Les divisions peuvent remonter jusqu’à la racine, qui reçoit alors une nouvelle racine au-dessus d’elle. (Les suppressions, qui peuvent fusionner des pages, sont plus complexes.)

Grâce à cet algorithme, l’arbre est toujours **équilibré**, de profondeur **O(log n)**. *Un arbre à quatre niveaux de pages de 4 Kio avec un facteur de branchement de 500 peut stocker jusqu’à 250 To.*

---

## 🤔 À VOUS — Survivre à la panne

```
QUESTION_2:
1. Une division de page écrase plusieurs pages (les deux moitiés et le
   parent). Que peut-il arriver si le courant est coupé au milieu ? Citez
   les deux types de corruption mentionnés par le livre.
2. Comment un journal d’écriture anticipée (WAL) l’empêche-t-il ? Comment
   s’appelle l’équivalent dans les systèmes de fichiers ?
3. Les B-trees gardent généralement les pages modifiées en mémoire au lieu
   de les écrire immédiatement sur disque. Pourquoi est-ce sans danger ?
4. LMDB n’utilise pas de WAL. Que fait-il à la place, et à quoi d’autre
   cette approche sert-elle ?
```

```
CORRECT_ANSWER_2:
1. Si seules certaines pages sont écrites, l’arbre est corrompu, par
   exemple avec une page orpheline qui n’est l’enfant d’aucun parent. Et
   si le matériel ne peut pas écrire une page entière de façon atomique,
   on peut obtenir une page partiellement écrite, appelée page déchirée
   (torn page).

2. Chaque modification du B-tree est d’abord ajoutée au WAL, un fichier
   sur disque en ajout seul, avant d’être appliquée aux pages de l’arbre.
   Après une panne, la base rejoue le log pour ramener le B-tree à un
   état cohérent. Dans les systèmes de fichiers, on parle de
   journalisation (journaling).

3. Parce que le WAL contient déjà les modifications : une fois les
   données écrites dans le WAL et vidées sur disque avec fsync, elles
   sont durables et peuvent être récupérées après une panne, même si les
   pages modifiées n’étaient encore qu’en mémoire. Garder les pages en
   mémoire améliore les performances.

4. LMDB utilise le copy-on-write : une page modifiée est écrite à un
   autre emplacement, et de nouvelles versions des pages parentes sont
   créées pour pointer vers elle, jusqu’à la racine. Les anciennes pages
   ne sont pas écrasées. Cette approche est aussi utile pour le contrôle
   de concurrence (isolation par snapshot, chapitre 8).

GRADING_RUBRIC:
- Doit nommer les pages orphelines (arbre corrompu) et les pages
  déchirées
- Doit expliquer « journaliser la modification avant de l’appliquer » et
  le rejeu à la reprise
- Doit mentionner la journalisation comme équivalent dans les systèmes de
  fichiers
- Doit relier la durabilité à l’écriture dans le WAL et à fsync
- Doit décrire le copy-on-write et son intérêt pour le contrôle de
  concurrence
```

---

## 📖 La révélation : rendre les B-trees fiables

L’opération d’écriture de base d’un B-tree consiste à **écraser une page sur place**, en gardant son emplacement pour que toutes les références vers elle restent valides. C’est tout le contraire des LSM-trees, qui ne modifient jamais leurs fichiers.

Écraser plusieurs pages à la fois est dangereux :
- Une panne au milieu laisse un **arbre corrompu**, par exemple avec une **page orpheline**.
- Un matériel incapable d’écrire une page entière de façon atomique laisse une **page déchirée**.

La solution habituelle est le **journal d’écriture anticipée (WAL)** : un fichier en ajout seul dans lequel *chaque modification du B-tree doit être écrite avant d’être appliquée aux pages*. Après une panne, le log restaure un état cohérent (dans les systèmes de fichiers : la **journalisation**). Il permet aussi de **garder les pages en mémoire** : une fois la modification dans le WAL et vidée avec **`fsync`**, elle est **durable**.

### Variantes utiles

- **Copy-on-write** (LMDB) : écrire les pages modifiées à un nouvel emplacement et créer de nouvelles pages parentes qui pointent vers elles. Pas besoin de WAL, et cela aide au contrôle de concurrence.
- **Clés abrégées** : les pages internes n’ont besoin que d’assez d’information pour servir de frontière, donc plus de clés tiennent par page, ce qui donne un facteur de branchement plus élevé et moins de niveaux.
- **Disposition séquentielle des feuilles** : essayer de placer les pages feuilles dans l’ordre des clés sur le disque pour accélérer les parcours, ce qui est difficile à maintenir quand l’arbre grandit.
- **Pointeurs vers les voisines** : chaque page feuille pointe vers ses voisines de gauche et de droite, ce qui permet de parcourir dans l’ordre sans remonter aux parents.

---

## 🧪 Quiz de contrôle

### Q1 : Faites le calcul
```
QUESTION:
Un B-tree utilise des pages de 16 Kio (comme MySQL) et a un facteur de
branchement de 1 000. Combien de pages feuilles un arbre à trois niveaux
peut-il adresser, environ, et combien de lectures de pages une recherche
demande-t-elle ? Qu’arrive-t-il à la profondeur si les données sont
multipliées par 1 000 ?
```
```
CORRECT_ANSWER:
Trois niveaux : racine → 1 000 enfants → 1 000 000 de pages feuilles
(environ 16 Go de pages feuilles). Une recherche lit 3 pages, une par
niveau. Si les données sont multipliées par 1 000, il faut un niveau de
plus (1 milliard de pages feuilles, environ 16 To) et les recherches
lisent 4 pages. La profondeur croît de façon logarithmique, en O(log n).

GRADING_RUBRIC:
- Doit calculer environ 1 000 000 de pages feuilles pour trois niveaux
- Doit indiquer une lecture de page par niveau
- Doit expliquer que 1 000 fois plus de données n’ajoutent qu’un niveau
```

### Q2 : L’ordre du WAL
```
QUESTION:
Un ingénieur propose une optimisation : « Appliquons d’abord la
modification à la page du B-tree, puis écrivons-la dans le WAL en
arrière-plan. » Pourquoi est-ce dangereux ?
```
```
CORRECT_ANSWER:
Le principe d’un journal d’écriture anticipée est que chaque
modification est écrite dans le log avant d’être appliquée aux pages. Si
les pages sont modifiées d’abord et que la base plante avant l’écriture
de l’entrée de log, une division peut rester à moitié appliquée (page
orpheline, page déchirée) sans enregistrement de log pour la réparer, et
une écriture confirmée au client peut être perdue. La reprise suppose que
le log soit en avance sur les pages.

GRADING_RUBRIC:
- Doit indiquer que le log doit être écrit (et vidé sur disque) avant la
  modification des pages
- Doit décrire la corruption irréparable ou l’écriture perdue
```

### Q3 : Reconnaissez la variante
```
QUESTION:
Associez chaque technique au problème qu’elle résout :
1. Pointeurs entre pages feuilles voisines
2. Clés abrégées dans les pages internes
3. Pages en copy-on-write
A) Moins de niveaux dans l’arbre
B) Parcours par intervalle sans remonter aux pages parentes
C) Sécurité en cas de panne sans WAL, et aide au contrôle de concurrence
```
```
CORRECT_ANSWER:
1 → B, 2 → A (plus de clés par page signifie un facteur de branchement
plus élevé et moins de niveaux), 3 → C.

GRADING_RUBRIC:
- Les trois associations correctes
- Bonus : expliquer pourquoi les clés abrégées augmentent le facteur de
  branchement
```

---

## 💡 À retenir

> **Un B-tree découpe les données en pages de taille fixe organisées en arbre équilibré, avec un facteur de branchement de plusieurs centaines, si bien que n’importe quelle clé est à trois ou quatre lectures de page ; et comme il écrase ses pages sur place, il s’appuie sur un journal d’écriture anticipée (ou le copy-on-write) pour survivre aux pannes.**

---

## 🔗 Et ensuite

Vous connaissez maintenant les deux familles. Laquelle est la plus rapide ? Comme d’habitude, ça dépend, et le livre montre précisément de quoi.

→ [Module 5 : Comparer B-trees et LSM-trees](./05-module-btree-vs-lsm.md)
