---
book_pages: "80-84"
pdf_pages: "104-108"
---

# Module 5 : Choisir un modèle : flexibilité du schéma, localité et convergence

## 🎯 Objectif d’apprentissage
Peser les arguments en faveur du modèle document ou relationnel : schema-on-read vs schema-on-write, localité des données, référencement d’éléments imbriqués, listes ordonnées et langages de requête, et comprendre pourquoi les deux modèles convergent.

---

## 🎭 Situation : séparer le champ « nom »

Votre produit SaaS stocke **80 millions d’enregistrements utilisateurs**. Chacun a un seul champ `name` (« Ada Lovelace »). Le marketing veut s’adresser aux utilisateurs par leur prénom. Il vous faut des champs `first_name` et `last_name` séparés.

Deux équipes s’y prennent différemment :

- **Équipe Docs** (MongoDB, profils) : *« On commence simplement à écrire les nouveaux documents avec `first_name`. Les anciens ? L’appli les gère à la lecture. »*
- **Équipe SQL** (PostgreSQL, facturation) : *« On lance une migration. `ALTER TABLE`, puis `UPDATE` de chaque ligne. »*

Le CTO demande :

> *« L’équipe Docs dit que MongoDB est “sans schéma”, donc qu’elle n’a pas ce problème. C’est vrai ? Quelle approche est la meilleure ? »*

---

## 🤔 À VOUS — Sans schéma ?

```
QUESTION_1:
1. La base de l’équipe Docs est-elle vraiment « sans schéma » ? Quel est
   le terme plus exact, et quel est son contraire ?
2. Écrivez le code de lecture dont l’équipe Docs a besoin (n’importe
   quel langage), et la migration SQL dont l’équipe SQL a besoin
   (PostgreSQL).
3. Quel est l’inconvénient de chaque approche ?
4. Comment l’équipe SQL pourrait-elle éviter une migration lente sur
   80 millions de lignes ?
```

```
CORRECT_ANSWER_1:
1. Non. Le code qui lit les données suppose une structure, donc il existe
   un schéma implicite ; il n’est simplement pas imposé par la base. Le
   terme plus exact est schema-on-read (structure implicite, interprétée
   à la lecture), par opposition à schema-on-write (schéma explicite,
   imposé par la base à l’écriture). C’est comparable au typage
   dynamique vs statique.

2. Code de lecture (JavaScript) :
   if (user && user.name && !user.first_name) {
     user.first_name = user.name.split(" ")[0];
   }
   Migration SQL :
   ALTER TABLE users ADD COLUMN first_name text DEFAULT NULL;
   UPDATE users SET first_name = split_part(name, ' ', 1);

3. Schema-on-read : chaque partie de l’application qui lit les données
   doit gérer, pour toujours, les anciens formats parfois écrits il y a
   longtemps. Schema-on-write : ajouter une colonne avec une valeur par
   défaut est rapide dans la plupart des bases relationnelles, mais
   l’UPDATE réécrit chaque ligne, ce qui est lent sur une grande table ;
   d’autres changements (comme changer le type d’une colonne) copient
   souvent toute la table. Des outils permettent de le faire en
   arrière-plan sans interruption, mais cela reste difficile à opérer.

4. Ajouter first_name avec NULL par défaut (rapide) et le remplir à la
   lecture, comme le ferait une base document, ou le remplir
   progressivement en arrière-plan.

GRADING_RUBRIC:
- Doit rejeter « sans schéma » et expliquer schéma implicite vs imposé
- Doit nommer schema-on-read et schema-on-write
- Doit donner un code de lecture et une migration SQL plausibles
- Doit nommer l’inconvénient de chacun (anciens formats partout vs
  réécritures lentes/difficulté opérationnelle)
- Doit proposer un défaut NULL + remplissage à la lecture (ou
  remplissage progressif)
- Bonus : l’analogie typage statique vs dynamique ; « pas de gagnant
  clair »
```

---

## 📖 La révélation : les arguments de chaque camp

D’après le livre :
- **Pour les documents** : flexibilité du schéma, meilleures performances grâce à la localité, et (pour certaines applications) proximité avec le modèle objet de l’application.
- **Pour le relationnel** : meilleur support des jointures, des relations plusieurs-à-un et plusieurs-à-plusieurs.

| Situation | Meilleur choix | Pourquoi (livre) |
|---|---|---|
| Arbre de relations un-à-plusieurs, généralement chargé en entier | **Document** | « Déchiqueter » (shredding) un document en plusieurs tables mène à des schémas lourds et à du code compliqué |
| Besoin de référencer directement des éléments imbriqués | **Relationnel** | Dans un document, on ne peut que dire « le deuxième poste de l’utilisateur 251 » ; en relationnel, chaque élément a son propre ID |
| Listes réordonnables par l’utilisateur (to-do, suivi de tickets) | **Document** | Il suffit de stocker les éléments (ou leurs ID) dans un tableau JSON ; le relationnel exige des astuces : colonne de tri entière à renuméroter, liste chaînée d’ID, indexation fractionnaire |
| Données hétérogènes : beaucoup de types d’objets, ou structure imposée par des systèmes externes non maîtrisés | **Schema-on-read** | Un schéma peut faire plus de mal que de bien |
| Tous les enregistrements censés avoir la même structure | **Schema-on-write** | Les schémas documentent et imposent cette structure |

Comme pour le typage statique vs dynamique, imposer des schémas est un sujet controversé et « en général, il n’y a pas de gagnant clair ».

---

## 🔑 Concept critique : la localité est à double tranchant

Un document est généralement stocké comme une chaîne continue (JSON, XML, ou une forme binaire comme le BSON de MongoDB). Si vous avez généralement besoin du **document entier** (par ex. pour afficher une page), cette localité est un gain de performance : réparti sur plusieurs tables, il faudrait plusieurs recherches d’index et plus d’accès disque.

Mais :
- La base charge généralement le **document entier**, même si vous n’en voulez qu’une petite partie.
- Les mises à jour **réécrivent généralement tout le document**.

Le livre recommande donc de garder les documents **assez petits** et d’éviter les **petites mises à jour fréquentes**.

Et la localité n’est pas propre aux documents : **Google Spanner** permet d’entrelacer (imbriquer) les lignes d’une table dans une table parente ; **Oracle** propose les multi-table index cluster tables ; les bases orientées colonnes larges de type **Bigtable** (HBase, Accumulo) utilisent les **familles de colonnes** dans le même but.

---

## 🤔 À VOUS — La même requête, deux langages

```
QUESTION_2:
Une biologiste marine enregistre chaque observation d’animaux dans une
collection/table `observations` avec les champs : observation_timestamp,
family, species, num_animals.

1. Écrivez une requête SQL (PostgreSQL) qui donne le nombre total de
   requins observés par mois.
2. Décrivez (ou écrivez) le pipeline d’agrégation MongoDB équivalent.
3. Le livre dit que bases relationnelles et bases document convergent.
   Donnez deux exemples de fonctionnalités que chaque camp a empruntées à
   l’autre, et expliquez pourquoi c’est une bonne nouvelle.
```

```
CORRECT_ANSWER_2:
1. SELECT date_trunc('month', observation_timestamp) AS observation_month,
          sum(num_animals) AS total_animals
   FROM observations
   WHERE family = 'Sharks'
   GROUP BY observation_month;

2. db.observations.aggregate([
     { $match: { family: "Sharks" } },
     { $group: {
         _id: { year:  { $year:  "$observationTimestamp" },
                month: { $month: "$observationTimestamp" } },
         totalAnimals: { $sum: "$numAnimals" }
     } }
   ]);
   Le pipeline a une expressivité comparable à un sous-ensemble de SQL,
   avec une syntaxe JSON plutôt qu’une syntaxe en phrases anglaises ; le
   livre parle d’une différence « peut-être affaire de goût ».

3. Les bases relationnelles ont ajouté des types JSON, des opérateurs de
   requête et des index sur des propriétés à l’intérieur des documents.
   Les bases document (MongoDB, Couchbase, RethinkDB) ont ajouté des
   jointures, des index secondaires et des langages de requête
   déclaratifs. C’est une bonne nouvelle car les deux modèles
   fonctionnent mieux combinés dans une même base : les documents ont
   souvent besoin de références de style relationnel, et les schémas
   relationnels ont souvent des parties qui gagnent à être flexibles. Les
   hybrides relationnel–document sont une combinaison puissante.

GRADING_RUBRIC:
- Doit écrire un filtre + regroupement par mois + somme corrects en SQL
- Doit décrire un pipeline $match + $group (syntaxe exacte non exigée)
- Doit donner des exemples de convergence des deux côtés
- Doit expliquer l’intérêt de combiner les deux
- Bonus : mentionner que le modèle relationnel original de Codd
  autorisait des « domaines non simples » (relations imbriquées),
  comparables au JSON dans SQL
```

---

## 🧪 Quiz de contrôle

### Q1 : Choisissez un modèle
```
QUESTION:
Pour chaque application, penchez-vous pour le document ou le relationnel,
et pourquoi ?
a) Un CMS stockant des articles, chacun avec une liste imbriquée de
   sections et des médias intégrés, toujours affichés en entier
b) Un SIRH où employés, services, projets et managers se référencent
   tous mutuellement
c) Un tableau à la Trello où les utilisateurs glissent les cartes pour
   les réordonner
d) Un système de collecte d’événements recevant les webhooks de 40
   éditeurs SaaS différents, chacun avec son propre format JSON
```
```
CORRECT_ANSWER:
a) Document : un arbre de données un-à-plusieurs chargé en entier ;
   bonne localité.
b) Relationnel : relations plusieurs-à-un et plusieurs-à-plusieurs,
   jointures nécessaires dans de nombreux sens.
c) Document (ou colonne JSON) : les listes ordonnées sont naturelles en
   tableau JSON ; le relationnel exige des astuces (renumérotation,
   listes chaînées, indexation fractionnaire).
d) Document / schema-on-read : données hétérogènes dont la structure est
   fixée par des systèmes externes qui peuvent changer à tout moment.

GRADING_RUBRIC:
- a document, b relationnel, c document/tableau JSON, d schema-on-read
- Chaque choix doit être justifié par les critères du livre
- Accepter les réponses hybrides (par ex. base relationnelle avec
  colonnes JSON) si justifiées
```

### Q2 : Le problème du gros document
```
QUESTION:
Une équipe stocke chaque objet connecté comme un document MongoDB, en
ajoutant chaque mesure de capteur (une par seconde) à un tableau
intérieur. Au bout de quelques mois, les écritures sont lentes.
Expliquez pourquoi à l’aide de la discussion du livre sur la localité,
et proposez une correction.
```
```
CORRECT_ANSWER:
La localité n’aide que si l’on a besoin de grandes parties du document
ensemble. Ici, le document grossit sans limite, la base charge
généralement tout le document, et chaque mise à jour réécrit
généralement le document entier, donc chaque ajout d’une seconde
réécrit un énorme document. Le livre recommande de garder les documents
assez petits et d’éviter les petites mises à jour fréquentes.

Correction : stocker les mesures comme des enregistrements séparés (un
document/une ligne par mesure ou par tranche de temps, par ex. par objet
et par heure), référençant l’ID de l’objet, avec un index sur
(device_id, timestamp). Garder le document de l’objet petit.

GRADING_RUBRIC:
- Doit expliquer la réécriture complète du document et la croissance
  sans limite
- Doit citer « garder les documents petits, éviter les petites mises à
  jour fréquentes »
- Doit proposer de séparer les mesures (ou de les regrouper par tranche)
```

### Q3 : La localité sans documents
```
QUESTION:
Nommez deux façons d’obtenir une localité de type document dans des
bases qui ne sont pas des bases document, telles que décrites dans le
livre.
```
```
CORRECT_ANSWER:
Deux au choix :
- Google Spanner : déclarer que les lignes d’une table sont entrelacées
  (imbriquées) dans une table parente
- Oracle : les multi-table index cluster tables
- Les bases orientées colonnes larges (Bigtable, HBase, Accumulo) : les
  familles de colonnes pour gérer la localité

GRADING_RUBRIC:
- Deux exemples corrects tirés du livre
```

---

## 💡 À retenir

> **« Sans schéma » signifie en réalité schema-on-read : les documents l’emportent pour les arbres autonomes, les listes ordonnées et les données hétérogènes, le relationnel pour les jointures et le référencement direct des éléments, et comme les deux modèles s’empruntent sans cesse leurs fonctionnalités, les hybrides sont souvent le meilleur choix.**

---

## 🔗 Et ensuite

Quand les relations plusieurs-à-plusieurs sont partout, ni les tables ni les documents ne semblent naturels. Place aux graphes.

→ [Module 6 : Graphes de propriétés, Cypher et requêtes de graphe en SQL](./06-module-property-graphs.md)
