---
book_pages: "65-66"
pdf_pages: "89-90"
---

# Module 1 : Les modèles de données en couches et les requêtes déclaratives

## 🎯 Objectif d’apprentissage
Voir une application comme un empilement de modèles de données, chacun masquant celui du dessous, et comprendre pourquoi les langages de requête déclaratifs comme SQL permettent à la base de données d’accélérer sans que vous changiez vos requêtes.

---

## 🎭 Situation : le rapport fait main

Vous rejoignez une entreprise d’e-commerce. Un développeur senior a écrit le rapport mensuel de chiffre d’affaires en Python il y a des années, et il tourne toujours :

```python
totals = {}
for order in fetch_all_orders():          # 40 million rows, one by one
    if order.status != "paid":
        continue
    month = order.created_at.strftime("%Y-%m")
    totals[month] = totals.get(month, 0) + order.amount
for month in sorted(totals):
    print(month, totals[month])
```

Il prend 3 heures. Ce même développeur affirme :

> *« Je ne fais pas confiance à SQL. Avec ma boucle, je sais exactement ce qui se passe. Qui sait ce que fait la base en coulisses ? »*

Pendant ce temps, le DBA mentionne que le serveur de base de données a 32 cœurs et une nouvelle version capable d’exécuter les agrégations en parallèle. Le job Python n’utilise qu’un cœur.

---

## 🤔 À VOUS — Boucle ou requête ?

```
QUESTION_1:
1. Réécrivez le rapport sous forme de requête SQL (n’importe quel
   dialecte SQL).
2. Le développeur dit que la boucle est meilleure parce que « je sais
   exactement ce qui se passe ». Donnez deux raisons pour lesquelles NE
   PAS préciser comment le travail est fait peut au contraire être un
   avantage.
3. L’éditeur de la base sort une version qui exécute les agrégations en
   parallèle sur plusieurs cœurs. Que faut-il changer dans le job Python
   pour en profiter ? Et dans la requête SQL ?
```

```
CORRECT_ANSWER_1:
1. Exemple (PostgreSQL) :
   SELECT date_trunc('month', created_at) AS month, sum(amount)
   FROM orders
   WHERE status = 'paid'
   GROUP BY month
   ORDER BY month;

2. Une requête déclarative décrit le motif des données voulues (les
   conditions que doivent remplir les résultats et comment les
   transformer : filtrer, regrouper, agréger, trier) mais pas comment y
   parvenir. Avantages :
   - L’optimiseur de requêtes choisit les index, les algorithmes de
     jointure et l’ordre d’exécution, souvent mieux qu’une boucle écrite
     à la main (par ex. utiliser un index sur status au lieu de tout
     parcourir).
   - Elle masque les détails d’implémentation du moteur, donc la base
     peut introduire des améliorations de performance sans aucun
     changement de la requête.
   - Elle est plus concise et plus facile à écrire qu’un algorithme
     explicite.

3. Job Python : il faudrait le réécrire soi-même pour répartir le travail
   entre processus/machines et fusionner les résultats, ce qui représente
   beaucoup de travail. Requête SQL : rien. La base peut exécuter la
   même requête déclarative en parallèle sur plusieurs cœurs (ou
   machines).

GRADING_RUBRIC:
- Doit produire une requête SQL raisonnable avec un filtre, un
  regroupement par mois et une somme
- Doit expliquer qu’un langage déclaratif dit QUOI, pas COMMENT
- Doit nommer au moins deux avantages : liberté de l’optimiseur,
  améliorations sans changer la requête, concision, parallélisme
- Doit dire que la requête SQL n’a besoin d’aucun changement pour
  profiter du parallélisme
- Bonus : remarquer que la boucle transfère aussi 40 millions de lignes
  au client, alors que la base peut agréger là où se trouvent les données
- Idée fausse fréquente : « déclaratif veut dire plus lent parce qu’on
  perd le contrôle »
```

---

## 📖 La révélation : des couches de modèles de données

Kleppmann décrit la plupart des applications comme **un modèle de données empilé sur un autre**. Pour chaque couche, la question clé est de savoir comment elle est représentée dans les termes de la couche inférieure :

```
  1. Application   real world (people, money, sensors…) → objects, data structures, APIs
        │
  2. General-purpose data model   JSON/XML documents, relational tables, graph vertices & edges
        │                          ← the topic of this chapter
  3. Storage engine   bytes in memory, on disk, on the network  ← Chapter 4
        │
  4. Hardware   electrical currents, pulses of light, magnetic fields
```

Chaque couche **masque la complexité des couches inférieures** en offrant un modèle de données propre. C’est ce qui permet à des groupes différents (ingénieurs de la base, développeurs d’applications) de travailler efficacement ensemble.

L’affirmation d’ouverture du livre est forte : les modèles de données sont « peut-être la partie la plus importante du développement logiciel », car ils influencent non seulement la manière d’écrire le logiciel mais aussi **la manière de penser le problème**. Certaines données et requêtes sont faciles à exprimer dans un modèle et maladroites dans un autre. Le reste du chapitre explore ces compromis.

---

## 📖 La révélation : les langages de requête déclaratifs

Beaucoup des langages de ce chapitre (SQL, Cypher, SPARQL, Datalog) sont **déclaratifs** :

| Déclaratif (SQL, Cypher…) | Impératif (Python, Java…) |
|---|---|
| Vous décrivez le **motif** des données voulues : conditions, tri, regroupement, agrégation | Vous écrivez un **algorithme** : quelles opérations, dans quel ordre |
| L’**optimiseur de requêtes** choisit les index, les algorithmes de jointure et l’ordre d’exécution | Vous choisissez tout vous-même |
| Le moteur peut s’améliorer (par ex. paralléliser) **sans changer votre requête** | Vous devez réécrire votre code pour en profiter |

Le livre cite le parallélisme en exemple : une base peut exécuter une requête déclarative sur plusieurs cœurs et machines sans que vous implémentiez ce parallélisme, ce qui représenterait « beaucoup de travail » dans un algorithme écrit à la main.

---

## 🔑 Concept critique : l’abstraction laisse les deux côtés évoluer

C’est la même idée que la section maintenabilité du chapitre 2 : **SQL est une abstraction**. Comme votre requête ne dit que *ce que* vous voulez, les personnes qui construisent la base sont libres de changer *comment* c’est fait (nouveaux types d’index, meilleurs algorithmes de jointure, exécution parallèle), et toutes les requêtes en profitent automatiquement.

Le revers : quand l’optimiseur fait un mauvais choix, il faut comprendre la couche inférieure (index, stockage) pour le corriger. C’est la raison d’être du chapitre 4.

---

## 🧪 Quiz de contrôle

### Q1 : Repérez les couches
```
QUESTION:
Une application bancaire mobile affiche une liste de transactions.
Décrivez les quatre couches de modèles de données impliquées, du monde
réel jusqu’au matériel, en prenant cette application comme exemple.
```
```
CORRECT_ANSWER:
1. Couche application : les concepts du monde réel (clients, comptes,
   virements) modélisés en objets/structures de données dans le code,
   par ex. une classe Transaction avec montant, date, contrepartie, et
   des API pour lister ou créer des transactions.
2. Modèle de données généraliste : ces objets stockés sous forme de
   lignes dans des tables relationnelles (accounts, transactions), ou de
   documents JSON.
3. Moteur de stockage : la base représente ces tables sous forme
   d’octets en mémoire et sur disque (fichiers de données, index) et sur
   le réseau.
4. Matériel : les octets représentés par des charges électriques, des
   champs magnétiques, des impulsions lumineuses dans la fibre, etc.

Chaque couche masque la complexité de celle du dessous.

GRADING_RUBRIC:
- Doit nommer quatre couches distinctes dans le bon ordre
- Doit les appliquer à l’exemple bancaire
- Doit dire que chaque couche masque la complexité de celle du dessous
```

### Q2 : Ce que l’optimiseur peut décider
```
QUESTION:
Nommez trois décisions que l’optimiseur de requêtes d’une base peut
prendre pour une requête déclarative, et qu’un programme impératif
devrait coder en dur.
```
```
CORRECT_ANSWER:
Trois au choix :
- Quels index utiliser (ou s’il faut parcourir toute la table)
- Quel algorithme de jointure utiliser (par ex. boucles imbriquées,
  hash join, merge join)
- Dans quel ordre exécuter les parties de la requête (par ex. quelle
  table joindre en premier, filtrer avant ou après la jointure)
- S’il faut exécuter en parallèle sur plusieurs cœurs ou machines

GRADING_RUBRIC:
- Trois décisions valables de l’optimiseur
- Index, algorithmes de jointure et ordre d’exécution sont ceux cités
  par le livre ; le parallélisme est aussi mentionné
```

### Q3 : Quand le déclaratif ne suffit pas
```
QUESTION:
Donnez une situation où vous pourriez préférer écrire du code impératif
plutôt qu’une requête déclarative, et expliquez le compromis.
```
```
CORRECT_ANSWER:
Exemples :
- Une logique complexe que le langage de requête exprime mal (par ex.
  appeler un service externe par enregistrement, des règles métier
  spécifiques, des algorithmes itératifs), où forcer le tout en SQL le
  rend illisible.
- Le « data wrangling » incrémental d’un data scientist, étape par étape
  (le style DataFrame vu plus loin dans le chapitre).

Compromis : on gagne en contrôle et en expressivité mais on perd l’aide
de l’optimiseur, le parallélisme automatique et les améliorations
futures du moteur ; on sort aussi généralement les données de la base
pour les traiter.

GRADING_RUBRIC:
- Doit donner une situation plausible
- Doit dire ce qui est perdu (optimiseur, parallélisme, améliorations
  sans changer le code)
- Bonus : évoquer le fait d’amener le calcul aux données plutôt que les
  données au code
```

---

## 💡 À retenir

> **Les applications sont des couches de modèles de données, chacune masquant celle du dessous ; les langages de requête déclaratifs disent quelles données on veut, pas comment les obtenir, ce qui laisse la base choisir index, ordre de jointure et parallélisme, et devenir plus rapide sans que vos requêtes changent.**

---

## 🔗 Et ensuite

Le modèle de données le plus connu est le relationnel. Son challenger le plus populaire est le modèle document. Voyons où chacun a sa place.

→ [Module 2 : Le décalage objet-relationnel et le modèle document](./02-module-relational-vs-document.md)
