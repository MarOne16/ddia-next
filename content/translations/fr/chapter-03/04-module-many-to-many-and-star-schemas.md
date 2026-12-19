---
book_pages: "75-79"
pdf_pages: "99-103"
---

# Module 4 : Relations plusieurs-à-plusieurs et schémas pour l’analytique

## 🎯 Objectif d’apprentissage
Représenter les relations plusieurs-à-un et plusieurs-à-plusieurs dans les modèles relationnel et document, les interroger dans les deux sens, et concevoir des schémas en étoile et en flocon (et la « one big table ») pour un entrepôt de données.

---

## 🎭 Situation : l’entrepôt de la chaîne de supermarchés

Vous êtes le premier analytics engineer d’une chaîne de supermarchés de **420 magasins**. Chaque jour, les caisses enregistrent environ **9 millions d’achats de produits**. Le directeur financier veut des réponses du type :

> *« Comment se sont comparées les ventes de produits laitiers bio les jours fériés et les jours normaux l’an dernier, par taille de magasin et par région ? Et quelle était notre marge sur ces ventes ? »*

Aujourd’hui, les analystes interrogent directement la base PostgreSQL opérationnelle en joignant une douzaine de tables normalisées, et leurs requêtes ralentissent les caisses. On vous a demandé de concevoir le schéma de l’entrepôt.

---

## 🤔 À VOUS — Concevez l’entrepôt

```
QUESTION_1:
1. Que doit représenter une ligne de la table centrale ? Comment
   s’appelle cette table ?
2. Listez au moins quatre autres tables qu’elle doit référencer, et le
   type de colonnes qu’elles contiendraient. Comment s’appellent ces
   tables ?
3. Pourquoi modéliser la DATE comme une table à part plutôt que de
   simplement stocker un horodatage ? Appuyez-vous sur la question du
   directeur financier.
4. Comment s’appelle cette forme globale, et pourquoi ?
```

```
CORRECT_ANSWER_1:
1. Une ligne par événement : ici, un produit acheté par un client à un
   moment donné (une ligne par produit, même quand plusieurs produits
   sont achetés dans une même transaction). C’est la table de faits
   (par ex. fact_sales). Elle contient des attributs comme le prix de
   vente et le coût fournisseur (pour calculer la marge), plus des clés
   étrangères.

2. Des tables de dimensions, qui représentent le qui, quoi, où, quand,
   comment et pourquoi de chaque événement :
   - dim_product : SKU, description, marque, catégorie, indicateur bio,
     taux de matière grasse, taille du conditionnement
   - dim_store : région, surface, services proposés, boulangerie en
     magasin, date d’ouverture, dernière rénovation, distance à
     l’autoroute
   - dim_date : date, jour de la semaine, mois, indicateur de jour férié
   - dim_customer : informations de fidélité, segment
   - dim_promotion : type de promotion, remise
   (Accepter tout ensemble raisonnable de quatre.)

3. Une dimension date peut encoder des informations supplémentaires sur
   les dates, comme les jours fériés, pour que les requêtes distinguent
   les ventes des jours fériés des autres, ce qu’un horodatage brut ne
   dit pas.

4. Un schéma en étoile : la table de faits est au centre, entourée de
   ses tables de dimensions, et les liens ressemblent aux rayons d’une
   étoile.

GRADING_RUBRIC:
- Doit identifier une ligne par événement (achat d’un produit) comme la
  table de faits
- Doit lister au moins quatre tables de dimensions plausibles avec leurs
  colonnes
- Doit justifier la dimension date par les jours fériés
- Doit nommer le schéma en étoile et expliquer ce nom
- Bonus : remarquer que les tables de faits peuvent devenir énormes
  (des pétaoctets dans les grandes entreprises)
- Bonus : remarquer qu’une transaction multi-articles devient plusieurs
  lignes de faits partageant client, magasin et horodatage
```

---

## 📖 La révélation : plusieurs-à-un et plusieurs-à-plusieurs

Dans l’exemple du CV :
- **Un-à-plusieurs / un-à-quelques** : un CV a plusieurs postes ; chaque poste appartient à un seul CV.
- **Plusieurs-à-un** : `region_id`. Beaucoup de personnes vivent dans la même région ; chacune vit dans une seule région à un instant donné.
- **Plusieurs-à-plusieurs** : si les organisations et les écoles deviennent des entités, une personne a travaillé dans plusieurs organisations, et une organisation a de nombreux employés passés et présents.

En relationnel, une relation plusieurs-à-plusieurs est une **table associative** (table de jointure) : chaque ligne de `positions` associe un `user_id` à un `org_id`.

Ces relations **ne tiennent pas facilement dans un seul document JSON autonome** ; elles se prêtent à une représentation normalisée. Dans un modèle document, le CV peut référencer les organisations par ID :

```json
{
  "user_id": 251,
  "positions": [
    {"start": 2009, "end": 2017, "job_title": "President", "org_id": 513},
    {"start": 2005, "end": 2008, "job_title": "US Senator (D-IL)", "org_id": 514}
  ]
}
```

### Interroger dans les deux sens

On a souvent besoin de « toutes les organisations où cette personne a travaillé » **et** de « toutes les personnes qui ont travaillé dans cette organisation » :

| Approche | Comment | Inconvénient |
|---|---|---|
| Stocker les références **des deux côtés** | Le CV liste les ID d’organisations ; le document organisation liste les ID de CV | Dénormalisé : deux copies de la relation qui peuvent devenir incohérentes |
| La stocker **une fois** + index secondaires | Indexer `user_id` et `org_id` dans `positions` (ou indexer `org_id` dans le tableau JSON) | Exige un support des index ; beaucoup de bases document et de bases relationnelles avec JSON le permettent |

---

## 📖 La révélation : étoiles et flocons

Les entrepôts de données sont généralement relationnels, avec quelques conventions répandues : **schéma en étoile**, **schéma en flocon**, **modélisation dimensionnelle** et **one big table (OBT)**. Les processus ETL traduisent les données opérationnelles dans la forme choisie.

```
                 dim_date
                    │
   dim_store ── fact_sales ── dim_product ── (snowflake: dim_brand, dim_category)
                    │
               dim_customer
```

Propriétés clés d’après le livre :
- Les **faits** sont enregistrés comme des événements individuels pour une flexibilité d’analyse maximale, donc les tables de faits peuvent devenir énormes (de nombreux pétaoctets dans les grandes entreprises).
- Les **dimensions** décrivent le qui, quoi, où, quand, comment et pourquoi. Même la date et l’heure sont souvent des dimensions, pour pouvoir encoder les jours fériés.
- Les tables sont souvent **larges** : les tables de faits ont fréquemment plus de cent colonnes, parfois plusieurs centaines.
- La structure est surtout faite de relations **plusieurs-à-un** (fait → dimension). Les autres relations sont souvent dénormalisées : un panier de plusieurs articles devient simplement plusieurs lignes de faits avec le même client, le même magasin et le même horodatage.

---

## 🔑 Concept critique : étoile vs flocon vs one big table

| Schéma | Forme | Compromis |
|---|---|---|
| **Étoile** | Table de faits + tables de dimensions | Plus simple pour les analystes ; souvent préféré |
| **Flocon** | Dimensions découpées en sous-dimensions (par ex. `dim_product` → `dim_brand`, `dim_category`) | Plus normalisé, plus de jointures |
| **One big table (OBT)** | Dimensions intégrées dans la table de faits (jointure précalculée) | Plus de stockage, requêtes parfois plus rapides |

Pourquoi une dénormalisation aussi forte est-elle acceptable ici, alors qu’elle est risquée en OLTP ? Parce que les données analytiques sont typiquement un **journal d’événements historiques qui ne changeront pas** (sauf correction occasionnelle d’une erreur). Les problèmes de cohérence et de coût d’écriture de la dénormalisation en OLTP « ne sont pas aussi pressants en analytique ».

---

## 🧪 Quiz de contrôle

### Q1 : Nommez la relation
```
QUESTION:
Classez chaque relation comme un-à-plusieurs, plusieurs-à-un ou
plusieurs-à-plusieurs :
a) Un utilisateur et la région où il vit
b) Un article de blog et ses commentaires
c) Des étudiants et les cours qu’ils suivent
d) Une vente (ligne de faits) et le magasin où elle a eu lieu
```
```
CORRECT_ANSWER:
a) Plusieurs-à-un (beaucoup d’utilisateurs vivent dans une région ;
   chaque utilisateur vit dans une seule région à la fois)
b) Un-à-plusieurs (un article a plusieurs commentaires ; chaque
   commentaire appartient à un article)
c) Plusieurs-à-plusieurs (un étudiant suit plusieurs cours ; un cours a
   plusieurs étudiants)
d) Plusieurs-à-un (beaucoup de ventes ont lieu dans un magasin)

GRADING_RUBRIC:
- Les quatre correctes pour la note maximale
- Doit voir la relation du bon côté (a et d sont plusieurs-à-un du point
  de vue de l’utilisateur/de la vente)
```

### Q2 : Les deux sens dans une base document
```
QUESTION:
Dans une base document, les CV stockent l’org_id de chaque poste. Il
vous faut maintenant « toutes les personnes ayant travaillé dans
l’organisation 513 ». Comparez deux façons de permettre cette requête et
donnez le compromis de chacune.
```
```
CORRECT_ANSWER:
1. Stocker les références des deux côtés : le document organisation
   liste aussi les ID des CV qui la mentionnent. Recherche rapide dans
   les deux sens, mais dénormalisé : la relation est stockée deux fois et
   peut devenir incohérente (par ex. un CV mis à jour mais pas le
   document organisation).
2. Stocker la relation une seule fois (dans les CV) et créer un index
   secondaire sur le champ org_id à l’intérieur du tableau positions.
   Normalisé et cohérent, mais exige que la base sache indexer des
   valeurs à l’intérieur des documents (beaucoup de bases document et de
   bases relationnelles avec JSON le peuvent).

GRADING_RUBRIC:
- Doit décrire les deux approches
- Doit nommer la dénormalisation/l’incohérence comme inconvénient de la
  première
- Doit nommer les index secondaires sur des valeurs imbriquées pour la
  seconde
```

### Q3 : Flocon ou étoile ?
```
QUESTION:
Vos analystes se plaignent que chaque requête sur les produits demande
cinq jointures (produit → marque → fabricant → catégorie → rayon). De
quel style de schéma s’agit-il, que changeriez-vous, et quel est le
compromis ?
```
```
CORRECT_ANSWER:
C’est un schéma en flocon : les dimensions sont découpées en
sous-dimensions. On peut l’aplatir en schéma en étoile en intégrant
marque, fabricant, catégorie et rayon comme colonnes larges de
dim_product (voire passer à une one big table). Les schémas en étoile
sont souvent préférés car plus simples pour les analystes. Compromis :
plus de duplication (moins normalisé) et plus de stockage ; mais dans un
entrepôt de données historiques, les coûts de mise à jour/cohérence de
la dénormalisation sont faibles.

GRADING_RUBRIC:
- Doit identifier le schéma en flocon
- Doit proposer d’aplatir en étoile (ou OBT)
- Doit énoncer le compromis : simplicité/moins de jointures vs
  duplication
- Bonus : expliquer pourquoi la dénormalisation est acceptable en
  analytique
```

---

## 💡 À retenir

> **Les relations plusieurs-à-un et plusieurs-à-plusieurs favorisent des données normalisées avec des ID et des index secondaires ; les entrepôts de données utilisent des schémas en étoile (une énorme table de faits entourée de tables de dimensions), et dénormalisent davantage en aplatissant les flocons ou avec une one big table, parce que les données historiques changent rarement.**

---

## 🔗 Et ensuite

Alors, quand choisir les documents, et quand le relationnel ? Tout se joue sur la flexibilité du schéma, la localité et le type de relations.

→ [Module 5 : Choisir un modèle : flexibilité du schéma, localité et convergence](./05-module-choosing-a-model.md)
