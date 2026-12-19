---
book_pages: "84-92"
pdf_pages: "108-116"
---

# Module 6 : Graphes de propriétés, Cypher et requêtes de graphe en SQL

## 🎯 Objectif d’apprentissage
Reconnaître quand des données sont mieux modélisées en graphe, comprendre le modèle de graphe de propriétés et sa correspondance avec des tables relationnelles, écrire un parcours de longueur variable en Cypher, et voir pourquoi la même requête est maladroite en SQL.

---

## 🎭 Situation : l’application d’allergies alimentaires

Vous construisez une application de planification de repas. Les données ne cessent de gagner de nouveaux types de liens :

- Des personnes, leur lieu de naissance et leur lieu de résidence (une ville, une région ou seulement un État, selon ce que saisissent les utilisateurs)
- Des lieux imbriqués les uns dans les autres : une ville dans un département dans une région en France en Europe ; une ville dans un comté dans un État aux États-Unis
- Les allergènes de chaque personne, les ingrédients qui contiennent chaque allergène, et les recettes qui utilisent chaque ingrédient

Votre schéma relationnel compte déjà 14 tables et l’équipe ajoute une nouvelle table de jointure à chaque sprint. La product manager veut une nouvelle fonctionnalité :

> *« Montrer à chaque utilisateur les recettes que tout son foyer peut manger sans risque. Et pour le marketing : trouver tous les utilisateurs nés aux États-Unis qui vivent aujourd’hui en Europe. »*

---

## 🤔 À VOUS — Modélisez

```
QUESTION_1:
1. Pourquoi ces données sont-elles difficiles à modéliser avec des
   tables relationnelles fixes ou des documents autonomes ?
2. Esquissez-les sous forme de graphe : quels sont les sommets, quelles
   sont les arêtes, et quels labels utiliseriez-vous ?
3. « Né aux États-Unis et vivant en Europe » : pourquoi est-ce difficile
   à exprimer avec un nombre fixe de jointures ?
```

```
CORRECT_ANSWER_1:
1. Les relations plusieurs-à-plusieurs sont partout (personnes–
   allergènes, allergènes–ingrédients, ingrédients–recettes, personnes–
   lieux), la hiérarchie des lieux varie selon les pays (départements et
   régions vs comtés et États), et la granularité varie (une ville pour
   une personne, seulement un État pour une autre). Les documents ne
   peuvent pas représenter ce réseau de liens ; un schéma relationnel
   exigerait toujours plus de tables de jointure et des structures
   rigides.

2. Sommets : Person, Location, Allergen, Ingredient, Recipe. Arêtes :
   BORN_IN (Person → Location), LIVES_IN (Person → Location), WITHIN
   (Location → Location), ALLERGIC_TO (Person → Allergen), CONTAINS
   (Ingredient → Allergen), USES (Recipe → Ingredient), et
   éventuellement MARRIED_TO / HOUSEHOLD (Person ↔ Person). Des
   propriétés comme name et type sont portées par les sommets.

3. L’arête BORN_IN ou LIVES_IN d’une personne peut pointer vers une
   ville, une région, un État ou un pays, donc il faut suivre une chaîne
   d’arêtes WITHIN de longueur inconnue avant d’atteindre « United
   States » ou « Europe ». Le nombre de jointures n’est pas connu à
   l’avance.

GRADING_RUBRIC:
- Doit identifier des relations plusieurs-à-plusieurs omniprésentes et
  une hiérarchie/granularité variable
- Doit proposer des labels de sommets et d’arêtes sensés, avec leur sens
- Doit expliquer le problème du parcours de longueur variable
- Bonus : remarquer que les graphes favorisent l’évolutivité (on peut
  facilement ajouter de nouveaux types de sommets et d’arêtes, comme les
  allergènes)
```

---

## 📖 La révélation : quand les graphes conviennent

La règle du livre : si vos données sont surtout **un-à-plusieurs** (des arbres), utilisez des documents. Si les relations **plusieurs-à-plusieurs** sont très fréquentes, le modèle relationnel gère les cas simples, mais à mesure que les liens se complexifient, **un graphe devient plus naturel**.

Un graphe a des **sommets** (nœuds, entités) et des **arêtes** (relations, arcs). Exemples : graphes sociaux, le graphe du web (pages et liens), réseaux routiers ou ferroviaires. Des algorithmes comme le plus court chemin (navigation) et PageRank s’y appliquent.

Un graphe peut être stocké comme **liste d’adjacence** (chaque sommet stocke les ID de ses voisins ; bien pour les parcours) ou comme **matrice d’adjacence** (bien pour le machine learning). Et il ne se limite pas à un seul type de sommet : **Facebook** maintient un graphe unique de personnes, lieux, événements, check-ins et commentaires ; les **moteurs de recherche** utilisent des graphes de connaissances d’organisations, de personnes et de lieux.

---

## 📖 La révélation : le modèle de graphe de propriétés

Dans un **graphe de propriétés** (Neo4j, Memgraph, KùzuDB…) :

| Sommet | Arête |
|---|---|
| Identifiant unique | Identifiant unique |
| Un **label** (le type d’objet) | Le sommet de **queue** (où elle commence) |
| Arêtes sortantes, arêtes entrantes | Le sommet de **tête** (où elle se termine) |
| Propriétés (paires clé-valeur) | Un **label** (type de relation) + propriétés |

On peut le voir comme deux tables relationnelles :

```sql
CREATE TABLE vertices (
    vertex_id   integer PRIMARY KEY,
    label       text,
    properties  jsonb
);
CREATE TABLE edges (
    edge_id     integer PRIMARY KEY,
    tail_vertex integer REFERENCES vertices (vertex_id),
    head_vertex integer REFERENCES vertices (vertex_id),
    label       text,
    properties  jsonb
);
CREATE INDEX edges_tails ON edges (tail_vertex);
CREATE INDEX edges_heads ON edges (head_vertex);
```

Aspects importants : **n’importe quel sommet peut être relié à n’importe quel autre** (aucun schéma ne l’interdit) ; on peut parcourir **en avant et en arrière** (d’où les deux index) ; et les **labels** permettent de stocker de nombreux types d’informations dans un graphe propre. La table des arêtes est une table de jointure plusieurs-à-plusieurs généralisée.

Une limite : une arête ne relie que **deux** sommets, alors qu’une ligne de table de jointure peut en relier trois ou plus. On modéliserait cela avec un sommet supplémentaire par ligne, ou un hypergraphe.

---

## 🔑 Concept critique : Cypher vs SQL récursif

**Cypher** (né chez Neo4j, aujourd’hui le standard ouvert openCypher ; pris en charge par Memgraph, KùzuDB, Amazon Neptune, Apache AGE et d’autres) utilise une notation en flèches :

```
MATCH
  (person) -[:BORN_IN]->  () -[:WITHIN*0..]-> (:Location {name:'United States'}),
  (person) -[:LIVES_IN]-> () -[:WITHIN*0..]-> (:Location {name:'Europe'})
RETURN person.name
```

`:WITHIN*0..` signifie « suivre une arête WITHIN zéro fois ou plus », comme `*` dans une expression régulière. Comme c’est déclaratif, la base peut l’exécuter de différentes manières : parcourir toutes les personnes, ou partir des deux sommets Location (via un index sur `name`) et remonter le long des arêtes entrantes.

En SQL, chaque arête parcourue est une **jointure avec la table des arêtes**, et le nombre de jointures n’est pas fixe. Il faut des **expressions de table communes récursives** (`WITH RECURSIVE`) :

```sql
WITH RECURSIVE
  in_usa(vertex_id) AS (
      SELECT vertex_id FROM vertices
        WHERE label = 'Location' AND properties->>'name' = 'United States'
    UNION
      SELECT edges.tail_vertex FROM edges
        JOIN in_usa ON edges.head_vertex = in_usa.vertex_id
        WHERE edges.label = 'within'
  ),
  -- ... in_europe, born_in_usa, lives_in_europe built the same way ...
SELECT vertices.properties->>'name'
FROM vertices
JOIN born_in_usa     ON vertices.vertex_id = born_in_usa.vertex_id
JOIN lives_in_europe ON vertices.vertex_id = lives_in_europe.vertex_id;
```

Le verdict du livre : **une requête Cypher de 4 lignes en demande 31 en SQL**, ce qui « montre à quel point le bon choix de modèle de données et de langage de requête peut faire la différence ». Et il reste d’autres points à gérer (cycles, parcours en largeur vs en profondeur). Le standard ISO **GQL**, fondé sur Cypher, a été publié en **2024** et pourrait apporter plus d’uniformité.

---

## 🤔 À VOUS — Étendez le graphe

```
QUESTION_2:
1. Écrivez une requête Cypher qui trouve les recettes qu’une personne
   donnée (name 'Lucy') peut manger sans risque : les recettes qui
   n’utilisent aucun ingrédient contenant un allergène auquel Lucy est
   allergique. Supposez les labels Person, Recipe, Ingredient, Allergen
   et les arêtes ALLERGIC_TO, USES, CONTAINS. (Une syntaxe approximative
   suffit ; expliquez votre logique.)
2. Le mois prochain, vous ajoutez un nouveau type de données :
   « préférence alimentaire » (végan, halal…). Que change-t-on dans le
   graphe ? Que changerait-on dans un schéma relationnel ?
```

```
CORRECT_ANSWER_2:
1. Une réponse possible :
   MATCH (lucy:Person {name:'Lucy'}), (r:Recipe)
   WHERE NOT EXISTS {
     MATCH (r) -[:USES]-> (:Ingredient) -[:CONTAINS]-> (a:Allergen)
           <-[:ALLERGIC_TO]- (lucy)
   }
   RETURN r.name
   Logique : pour chaque recette, vérifier qu’il n’existe aucun chemin
   recette → utilise → ingrédient → contient → allergène ← allergique à ←
   Lucy.

2. Graphe : ajouter des sommets Preference et des arêtes (Person
   -[:FOLLOWS]-> Preference, Ingredient -[:VIOLATES]-> Preference ou
   Recipe -[:SUITABLE_FOR]-> Preference). Les données et requêtes
   existantes ne sont pas affectées. Relationnel : nouvelles tables
   (preferences, person_preferences, ingredient_preferences) et
   migrations, plus de nouvelles jointures dans les requêtes. Le livre
   note que les graphes favorisent l’évolutivité : ils s’étendent
   facilement quand les structures de données de l’application changent.

GRADING_RUBRIC:
- Doit exprimer « aucun chemin de la recette vers un allergène de Lucy »
  (syntaxe exacte non exigée ; la logique doit être juste)
- Doit présenter l’extension du graphe comme de nouveaux labels de
  sommets/arêtes sans perturber les données existantes
- Doit contraster avec les changements de schéma relationnel
- Bonus : utiliser le mot « évolutivité »
```

---

## 🧪 Quiz de contrôle

### Q1 : Pourquoi deux index ?
```
QUESTION:
Dans la représentation relationnelle d’un graphe de propriétés,
pourquoi y a-t-il des index sur tail_vertex et sur head_vertex ?
```
```
CORRECT_ANSWER:
Pour que, pour n’importe quel sommet, on puisse trouver efficacement à
la fois ses arêtes sortantes (où il est la queue) et ses arêtes entrantes
(où il est la tête), et donc parcourir le graphe en avant comme en
arrière. Par exemple, la requête Cypher peut être exécutée en partant de
« Europe » et en suivant les arêtes WITHIN entrantes.

GRADING_RUBRIC:
- Doit expliquer la recherche des arêtes sortantes vs entrantes
- Doit relier cela au parcours dans les deux sens
```

### Q2 : Lire *0..
```
QUESTION:
Expliquez ce que signifie -[:WITHIN*0..]-> en Cypher, et pourquoi le
« 0 » compte dans la requête « né aux États-Unis ».
```
```
CORRECT_ANSWER:
Cela signifie suivre une arête WITHIN zéro fois ou plus, comme * dans
une expression régulière. Le zéro compte car l’arête BORN_IN peut
pointer directement vers le sommet « United States » lui-même (par ex.
quelqu’un dont le lieu de naissance n’est enregistré qu’au niveau du
pays). Avec *1.., cette personne ne correspondrait pas ; avec *0.., la
cible peut être le lieu lui-même ou tout ce qui s’y trouve finalement.

GRADING_RUBRIC:
- Doit dire « zéro arête WITHIN ou plus »
- Doit expliquer le cas où l’arête pointe directement vers la cible
```

### Q3 : Le coût du mauvais modèle
```
QUESTION:
Le livre montre la même requête en 4 lignes de Cypher et 31 lignes de
SQL. Au-delà de la longueur, nommez deux difficultés des parcours de
graphe en SQL.
```
```
CORRECT_ANSWER:
- Le nombre de jointures n’est pas connu à l’avance, donc il faut des
  CTE récursives (WITH RECURSIVE), qui sont maladroites.
- Il faut gérer les cycles dans le graphe et choisir entre parcours en
  largeur et en profondeur.
- Les éditeurs diffèrent : Oracle a sa propre extension
  « hiérarchique », donc la portabilité en souffre.
(Également acceptable : plus difficile à lire et à maintenir ; plus
facile de se tromper.)

GRADING_RUBRIC:
- Deux difficultés valables
- Nombre variable de jointures / CTE récursives, cycles, ordre de
  parcours et différences entre éditeurs viennent du livre
```

---

## 💡 À retenir

> **Quand les relations plusieurs-à-plusieurs sont partout, modélisez les données en graphe : un graphe de propriétés, c’est essentiellement une table de sommets et une table d’arêtes, et les motifs de longueur variable de Cypher (comme WITHIN*0..) expriment en 4 lignes des parcours qui en demandent 31 en SQL récursif.**

---

## 🔗 Et ensuite

Les graphes de propriétés et Cypher sont une façon de faire des graphes. Les triplets, SPARQL et Datalog en sont une autre, et GraphQL, malgré son nom, est tout autre chose.

→ [Module 7 : Triple stores, SPARQL, Datalog et GraphQL](./07-module-triples-datalog-graphql.md)
