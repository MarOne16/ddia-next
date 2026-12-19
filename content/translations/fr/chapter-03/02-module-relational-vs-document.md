---
book_pages: "67-71"
pdf_pages: "91-95"
---

# Module 2 : Le décalage objet-relationnel et le modèle document

## 🎯 Objectif d’apprentissage
Comprendre l’histoire du modèle relationnel et de ses challengers, le décalage objet-relationnel (impedance mismatch) et ce que les ORM y font, et pourquoi les arbres un-à-plusieurs tiennent souvent naturellement dans un document JSON.

---

## 🎭 Situation : la page de profil est lente

Vous travaillez sur un réseau professionnel dans le style de LinkedIn. Un profil utilisateur (un CV) est réparti sur cinq tables PostgreSQL :

```
users(user_id, first_name, last_name, headline, region_id, photo_url)
positions(id, user_id, job_title, organization)
education(id, user_id, school_name, start, end)
contact_info(id, user_id, type, url)
comments(id, profile_user_id, author_id, text)
```

L’application utilise un ORM (comme Hibernate ou ActiveRecord). Afficher une page de profil avec ses 20 commentaires les plus récents prend **450 ms**, et les logs de la base montrent **27 requêtes** par affichage.

Un collègue propose :

> *« Passons les profils sur MongoDB. Un profil, c’est en gros un objet JSON. Un document, une lecture, terminé. »*

---

## 🤔 À VOUS — D’où viennent les 27 requêtes ?

```
QUESTION_1:
1. La page affiche 20 commentaires, chacun avec le nom de son auteur.
   Expliquez comment un ORM peut finir par émettre une vingtaine de
   requêtes pour cela. Comment s’appelle ce problème, et comment le
   corriger sans changer de base de données ?
2. Nommez deux autres problèmes couramment reprochés aux ORM, et deux
   avantages.
3. Le collègue a-t-il raison de dire qu’un profil « est en gros un objet
   JSON » ? Quelles parties des données conviennent bien à un document,
   et laquelle ne convient pas ?
```

```
CORRECT_ANSWER_1:
1. Le problème des requêtes N+1 : une requête renvoie N commentaires,
   chacun contenant l’ID de son auteur. Pour afficher le nom de chaque
   auteur, l’ORM émet paresseusement une requête distincte vers la table
   users pour chaque commentaire : 1 + N requêtes au total, plus lent que
   de faire la jointure dans la base. Correction : demander à l’ORM de
   charger les auteurs en même temps que les commentaires (chargement
   anticipé / jointure), ou écrire la jointure en SQL.

2. Problèmes (deux au choix) : les ORM sont complexes et ne peuvent pas
   masquer complètement les différences entre les modèles, donc les
   développeurs pensent encore aux deux ; ils servent surtout à l’OLTP,
   alors que l’analytique travaille sur le schéma relationnel sous-jacent,
   donc la conception du schéma compte toujours ; beaucoup ne
   fonctionnent qu’avec des bases relationnelles OLTP ; les schémas
   générés automatiquement peuvent être maladroits ou inefficaces, et
   les personnaliser peut annuler le bénéfice ; ils rendent facile
   l’écriture de requêtes inefficaces (N+1).
   Avantages (deux au choix) : ils réduisent le code répétitif pour une
   traduction inévitable avec des données relationnelles ; certains
   aident à mettre en cache les résultats ; ils aident aux migrations de
   schéma et aux tâches d’administration.

3. En partie. Les postes, la formation et les coordonnées sont des
   relations un-à-plusieurs formant un arbre sous l’utilisateur,
   généralement chargé en entier : parfait pour un document JSON
   (meilleure localité, une seule requête). Les commentaires sont
   différents : un profil populaire peut en avoir des milliers, donc les
   intégrer tous dans le document serait ingérable. Mieux vaut les garder
   à part (table relationnelle ou documents séparés).

GRADING_RUBRIC:
- Doit nommer et expliquer le problème N+1 et proposer le chargement
  anticipé ou une jointure
- Doit donner deux problèmes et deux avantages des ORM conformes au livre
- Doit identifier postes/formation/coordonnées comme un arbre
  un-à-plusieurs adapté à un document
- Doit signaler les commentaires (potentiellement des milliers) comme
  mal adaptés à l’intégration
- Bonus : utiliser le terme « un-à-quelques » (one-to-few)
- Bonus : remarquer qu’il n’est pas nécessaire de changer de base pour
  corriger le N+1
```

---

## 📖 La révélation : le modèle relationnel et ses challengers

Le modèle relationnel a été proposé par **Edgar Codd en 1970** : les données sont organisées en **relations** (tables en SQL), chacune étant une collection non ordonnée de **tuples** (lignes). Beaucoup doutaient qu’on puisse l’implémenter efficacement, mais au milieu des années 1980, les SGBDR et SQL étaient devenus les outils de choix pour les données structurées, et l’analytique métier reste dominée par les données relationnelles des décennies plus tard.

Des challengers sont venus et repartis :

| Époque | Challenger | Résultat |
|---|---|---|
| Années 1970–début 1980 | Modèles réseau et hiérarchique | Le relationnel s’est imposé |
| Fin 1980–début 1990 | Bases objet | Venues et reparties |
| Début 2000 | Bases XML | Adoption de niche |
| Années 2010 | NoSQL (et NewSQL) | Idées largement adoptées ; les termes se sont effacés |

Chacun a suscité un engouement, « mais aucun n’a duré ». À la place, **SQL a grandi pour absorber d’autres types de données** : XML, JSON, graphes. L’effet durable du NoSQL est la popularité du **modèle document** (généralement JSON), popularisé par MongoDB et Couchbase et désormais pris en charge par la plupart des bases relationnelles.

---

## 📖 La révélation : le décalage objet-relationnel

Le code applicatif est surtout orienté objet ; les bases relationnelles stockent des tables, des lignes et des colonnes. La couche de traduction maladroite entre les deux s’appelle le **décalage d’impédance** (impedance mismatch, un terme emprunté à l’électronique, où des impédances mal adaptées provoquent des réflexions du signal).

Les **ORM** comme ActiveRecord et Hibernate réduisent le code répétitif, mais sont souvent critiqués :

- Ils ne peuvent pas masquer complètement les différences ; on pense encore aux deux représentations.
- Ils servent surtout à l’OLTP ; l’analytique utilise directement le schéma relationnel, dont la conception compte toujours.
- Beaucoup ne fonctionnent qu’avec des bases relationnelles OLTP.
- Les schémas générés automatiquement peuvent être maladroits et inefficaces ; les personnaliser peut annuler le bénéfice.
- Ils rendent facile l’écriture de requêtes inefficaces, comme le **problème des requêtes N+1**.

Ils ont aussi des avantages : une certaine traduction est inévitable avec des données relationnelles et les ORM éliminent le code répétitif pour les cas simples ; certains mettent en cache les résultats de requêtes ; ils aident aux migrations de schéma.

---

## 🔑 Concept critique : les arbres un-à-plusieurs et la localité

L’exemple du livre est un profil LinkedIn. Des champs comme `first_name` apparaissent une fois par utilisateur : des colonnes. Mais une personne a plusieurs **postes**, plusieurs **formations** et plusieurs **coordonnées** : des **relations un-à-plusieurs**. En relationnel, elles vont dans des tables séparées avec des clés étrangères vers `users`. Sous forme de document :

```json
{
  "user_id": 251,
  "first_name": "Barack",
  "last_name": "Obama",
  "headline": "Former President of the United States of America",
  "region_id": "us:91",
  "positions": [
    {"job_title": "President", "organization": "United States of America"},
    {"job_title": "US Senator (D-IL)", "organization": "United States Senate"}
  ],
  "education": [
    {"school_name": "Harvard University", "start": 1988, "end": 1991},
    {"school_name": "Columbia University", "start": 1981, "end": 1983}
  ],
  "contact_info": {"website": "https://barackobama.com"}
}
```

Les relations un-à-plusieurs forment un **arbre**, que JSON rend explicite. Le document a aussi une **meilleure localité** : récupérer le profil depuis le schéma relationnel demande plusieurs requêtes ou une jointure multiple désordonnée ; dans le document, tout est au même endroit, donc la requête est plus rapide et plus simple.

Mais attention : l’un-à-plusieurs est souvent en réalité de l’**un-à-quelques** (one-to-few). Un CV a une poignée de postes. S’il peut y avoir des milliers d’éléments liés (comme les commentaires sous le post d’une célébrité), les intégrer devient ingérable, et l’approche relationnelle est préférable.

---

## 🧪 Quiz de contrôle

### Q1 : Le décalage d’impédance
```
QUESTION:
Qu’est-ce que le « décalage d’impédance » dans les systèmes de données,
et le modèle document l’élimine-t-il complètement ? Expliquez.
```
```
CORRECT_ANSWER:
C’est la déconnexion entre les objets du code applicatif et le modèle
relationnel de tables, lignes et colonnes, qui impose une couche de
traduction maladroite.

Le modèle document le réduit pour les données en arbre, car un document
JSON correspond de près à une structure d’objets dans le code. Il ne
supprime pas tous les problèmes : les données avec des relations
plusieurs-à-un ou plusieurs-à-plusieurs exigent toujours des références
entre documents, et JSON comme format d’encodage a ses propres problèmes
(chapitre 5). Une certaine traduction est inévitable dès que les
représentations stockée et en mémoire diffèrent.

GRADING_RUBRIC:
- Doit définir le décalage entre objets et tables
- Doit dire que le modèle document le réduit pour les données
  un-à-plusieurs/en arbre
- Doit dire qu’il ne le supprime pas entièrement (références,
  plusieurs-à-plusieurs)
```

### Q2 : Pourquoi le relationnel a-t-il survécu ?
```
QUESTION:
D’après le livre, les bases réseau, hiérarchiques, objet, XML et NoSQL
ont toutes défié le modèle relationnel. Que s’est-il passé au lieu que
l’une d’elles le remplace ?
```
```
CORRECT_ANSWER:
Aucune n’a duré comme remplaçante. À la place, SQL a grandi pour
incorporer d’autres types de données : la prise en charge de XML, JSON et
des graphes a été ajoutée aux bases relationnelles. Les idées du NoSQL
(nouveaux modèles de données, flexibilité du schéma, scalabilité, open
source) ont été largement adoptées, et son effet le plus durable est la
popularité du modèle document, désormais aussi pris en charge par la
plupart des bases relationnelles. À mesure que ces principes sont devenus
courants, les termes NoSQL et NewSQL se sont effacés.

GRADING_RUBRIC:
- Doit dire qu’aucun challenger n’a remplacé le modèle relationnel
- Doit mentionner que SQL a absorbé XML/JSON/graphes
- Bonus : le modèle document comme héritage durable du NoSQL
```

### Q3 : Intégrer ou non ?
```
QUESTION:
Pour chaque cas, dites si vous intégreriez les données dans le document
parent ou les stockeriez à part, et pourquoi :
a) Les lignes d’une commande (généralement 1 à 20)
b) Les avis d’un produit best-seller (jusqu’à 200 000)
c) Les adresses de livraison d’un utilisateur (généralement 1 à 3)
d) Les abonnés d’un utilisateur sur un réseau social
```
```
CORRECT_ANSWER:
a) Intégrer : un-à-quelques, toujours chargées avec la commande, un arbre
   naturel.
b) À part : potentiellement énorme ; l’intégration rendrait le document
   ingérable et chaque mise à jour le réécrirait.
c) Intégrer : un-à-quelques, chargées avec le profil.
d) À part : peut atteindre des millions (célébrités), et c’est en réalité
   une relation plusieurs-à-plusieurs entre utilisateurs, pas un arbre.

GRADING_RUBRIC:
- a et c intégrer ; b et d à part
- Doit justifier par « un-à-quelques vs grands nombres » et/ou « arbre vs
  plusieurs-à-plusieurs »
- Bonus : remarquer que les gros documents sont entièrement réécrits à
  chaque mise à jour
```

---

## 💡 À retenir

> **Le modèle relationnel a survécu à tous ses challengers en absorbant leurs idées ; la vraie force du modèle document, ce sont les arbres un-à-quelques chargés d’un coup (meilleure localité, moins de décalage d’impédance), tandis que les ORM facilitent la traduction des données relationnelles mais peuvent cacher des pièges comme le problème N+1.**

---

## 🔗 Et ensuite

Le CV stockait `region_id` sous forme d’ID, mais `organization` en texte brut. Ce choix a un nom : la normalisation.

→ [Module 3 : Normalisation, dénormalisation et jointures](./03-module-normalization.md)
