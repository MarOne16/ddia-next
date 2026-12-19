---
book_pages: "101-105"
pdf_pages: "125-129"
---

# Module 8 : Event sourcing et CQRS

## 🎯 Objectif d’apprentissage
Comprendre l’event sourcing (un journal en ajout seul d’événements immuables comme source de vérité) et CQRS (des vues optimisées pour la lecture, dérivées de ce journal), et peser leurs avantages face à leurs pièges : données externes, suppression de données personnelles et effets de bord.

---

## 🎭 Situation : « Combien reste-t-il de places ? »

Vous construisez un système de gestion de conférence pour un événement de **2 000 places**. Les règles métier s’accumulent :

- Les particuliers s’inscrivent et paient par carte.
- Les entreprises commandent des places en gros, paient sur facture, et les attribuent plus tard à des personnes nommées.
- 150 places sont réservées aux intervenants, 80 aux sponsors, 40 aux bénévoles.
- Les inscriptions peuvent être annulées ; les places libérées vont à la liste d’attente.
- L’organisateur a déplacé l’événement dans une salle plus petite la semaine dernière, réduisant la capacité à 1 800.

Aujourd’hui tout vit dans des tables modifiables (`bookings`, `seat_assignments`, `payments`, `rooms`), et la requête « places disponibles » fait 120 lignes de SQL. La semaine dernière, un bug a compté deux fois les commandes groupées, et personne ne peut reconstituer les chiffres d’un jour donné. L’organisateur demande :

> *« Il me faut un tableau de bord en direct, un export pour l’impression des badges, et une piste d’audit de chaque changement. Et je dois pouvoir faire confiance au nombre de places. »*

---

## 🤔 À VOUS — Repensez les écritures

```
QUESTION_1:
1. Supposons que vous n’optimisiez QUE pour l’écriture, sans vous soucier
   des requêtes. Quelle est la façon la plus simple et la plus expressive
   d’enregistrer ce qui se passe dans ce système ? Donnez trois exemples
   d’enregistrements.
2. Comment serviriez-vous ensuite le tableau de bord, l’export des badges
   et la page d’état des réservations ?
3. Si le code qui calcule le nombre de places a un bug, comment
   corrigez-vous les chiffres dans cette conception ? Comparez avec les
   tables modifiables actuelles.
```

```
CORRECT_ANSWER_1:
1. Un journal d’événements en ajout seul : chaque changement est encodé
   comme un enregistrement autonome et horodaté (par ex. en JSON) ajouté
   à une séquence. Les événements sont immuables : jamais modifiés ni
   supprimés, seulement remplacés par des événements ultérieurs. Nommés
   au passé, par ex. :
   - {"type": "RegistrationsOpened", "capacity": 2000, "at": ...}
   - {"type": "SeatsBooked", "company": "Acme", "count": 25,
      "payment": "invoice", "at": ...}
   - {"type": "BookingCanceled", "booking_id": 4001, "at": ...}
   - {"type": "VenueCapacityChanged", "capacity": 1800, "at": ...}

2. Dériver des vues matérialisées (projections / modèles de lecture) du
   journal : une pour l’état des réservations, une pour les graphiques du
   tableau de bord de l’organisateur, une qui génère les fichiers de
   badges pour l’imprimeur. Chacune est mise à jour à chaque ajout
   d’événement et peut utiliser le modèle de données adapté à ses
   requêtes.

3. Corriger le code de la vue, supprimer la vue et la recalculer en
   rejouant les mêmes événements dans le même ordre. On peut la relancer
   autant de fois que nécessaire pour trouver le bug. Avec des tables
   modifiables, les anciennes valeurs ont été écrasées, donc on ne peut
   ni reconstituer l’historique ni facilement recalculer.

GRADING_RUBRIC:
- Doit proposer un journal en ajout seul d’événements immuables et
  horodatés
- Doit donner des exemples d’événements au passé
- Doit décrire la dérivation de plusieurs vues matérialisées à partir du
  journal
- Doit expliquer la correction des bugs en supprimant et recalculant les
  vues
- Bonus : le journal sert aussi de piste d’audit
- Bonus : nommer les termes « event sourcing » et « CQRS »
```

---

## 📖 La révélation : écrire d’une façon, lire de plusieurs

Dans tous les modèles vus jusqu’ici, les données sont **interrogées sous la forme où elles sont écrites**. Mais dans des domaines complexes, aucune représentation unique ne sert toutes les requêtes. Le livre pousse plus loin l’idée de donnée dérivée du chapitre 1 : si l’on doit de toute façon dériver une représentation d’une autre, **autant en optimiser une pour l’écriture et d’autres pour la lecture**.

```
 commands ──validate──► EVENT LOG (append-only, immutable, ordered)
                              │
             ┌────────────────┼────────────────┐
             ▼                ▼                ▼
      booking status    organizer dashboard   badge printing
      (materialized views = projections = read models)
```

- **Event sourcing** : les événements sont la source de vérité ; chaque changement d’état s’exprime comme un événement.
- **CQRS** (command query responsibility segregation) : maintenir des représentations séparées, optimisées pour la lecture, dérivées de celle optimisée pour l’écriture.

Les deux termes viennent de la communauté DDD, même si des idées similaires sont anciennes (par ex. la réplication de machine à états).

Une requête utilisateur est une **commande**. Elle est d’abord validée (assez de places disponibles ?). Ce n’est qu’une fois valide qu’elle devient un **fait**, et l’événement est ajouté. Le journal ne contient donc que des événements valides, et un constructeur de vue **ne peut pas rejeter un événement**. Nommez les événements **au passé** (« les places ont été réservées ») : si la réservation est annulée plus tard, il reste vrai qu’elle a existé ; l’annulation est un événement distinct.

Comparé à une **table de faits d’un schéma en étoile** : les deux enregistrent des événements passés, mais les lignes de faits ont toutes les mêmes colonnes, alors que les types d’événements varient ; et une table de faits n’est pas ordonnée, alors que **l’ordre des événements compte** (réservation puis annulation a du sens ; l’inverse non).

---

## 🔑 Concept critique : avantages et pièges

| Avantages (livre) | Pièges (livre) |
|---|---|
| Les événements **expriment l’intention** (« la réservation a été annulée » vs « active mis à false sur la ligne 4001, trois lignes supprimées… ») | **Informations externes** : récupérer un taux de change en direct pendant le traitement donne des résultats différents à chaque rejeu. Mettre le taux dans l’événement, ou interroger de façon déterministe le taux historique à l’horodatage de l’événement |
| Les vues sont **reproductibles** : on les supprime et les recalcule avec le code corrigé | **Données personnelles et RGPD** : des événements immuables entrent en conflit avec les demandes de suppression. Un journal par utilisateur peut être supprimé ; sinon, stocker les données personnelles hors des événements ou utiliser le **crypto-shredding** (chiffrer avec une clé qu’on supprime ensuite), ce qui complique le recalcul |
| **Plusieurs vues**, n’importe quel modèle, dénormalisées, voire uniquement en mémoire | **Effets de bord au rejeu** : on ne veut pas renvoyer les e-mails de confirmation à chaque reconstruction d’une vue |
| De **nouvelles vues** à partir d’anciens événements sont faciles ; de nouveaux types d’événements et propriétés font évoluer le système ; on peut enchaîner des comportements (annulation → proposer la place à la liste d’attente) | Toutes les vues doivent traiter les événements dans **exactement le même ordre** que le journal, ce qui est difficile dans les systèmes distribués (chapitre 10) |
| Les erreurs sont **annulées par un nouvel événement**, ce qui réduit les actions irréversibles (évolutivité) | |
| Le journal est un **journal d’audit**, précieux dans les secteurs réglementés | |
| Les ajouts séquentiels offrent un **débit d’écriture élevé** ; les pics sont absorbés pendant que les vues rattrapent leur retard | |

Outils : EventStoreDB, MartenDB (sur PostgreSQL), Axon Framework, ou Apache Kafka pour le journal avec des processeurs de flux qui maintiennent les vues (chapitre 12).

---

## 🤔 À VOUS — Les pièges en pratique

```
QUESTION_2:
Votre système de conférence vend désormais les billets en EUR, et la vue
financière rapporte le chiffre d’affaires en USD. Par ailleurs, une
personne inscrite exerce son droit à l’effacement prévu par le RGPD, et vous
découvrez que reconstruire la vue « notifications des participants »
envoie des e-mails.

Pour chacun des trois problèmes, expliquez pourquoi il met à mal
l’event sourcing et proposez une solution tirée du livre.
```

```
CORRECT_ANSWER_2:
1. Conversion de devises : si la vue financière récupère le taux de
   change du jour depuis une API externe en traitant chaque événement,
   recalculer la vue à une autre date donne des résultats différents, ce
   qui casse la reproductibilité. Solution : inclure le taux de change
   dans l’événement lui-même, ou interroger le taux historique à
   l’horodatage de l’événement auprès d’une source qui renvoie toujours
   la même réponse pour le même horodatage.

2. Effacement RGPD : les événements sont immuables, mais les données
   personnelles de cette personne s’y trouvent, et le journal contient
   des événements concernant de nombreux utilisateurs, donc on ne peut
   pas simplement supprimer le journal d’une seule personne. Solution : stocker
   les données personnelles hors de l’événement (référencées par ID) et
   les supprimer là, ou les chiffrer avec une clé par utilisateur et
   supprimer la clé (crypto-shredding). Compromis : plus difficile de
   recalculer l’état dérivé qui a besoin de ces données.

3. E-mails à la reconstruction : retraiter les événements redéclenche des
   effets de bord visibles de l’extérieur. Solution : séparer les effets
   de bord de la construction des vues (par ex. enregistrer l’envoi d’une
   notification comme un événement à part, ou faire vérifier à
   l’expéditeur s’il a déjà traité un événement) pour que reconstruire
   une vue ne renvoie pas d’e-mails.

GRADING_RUBRIC:
- Doit expliquer le non-déterminisme lié aux données externes et donner
  la solution du livre (taux dans l’événement ou recherche historique
  déterministe)
- Doit expliquer l’immuabilité vs l’effacement et mentionner le stockage
  des données personnelles hors des événements ou le crypto-shredding
- Doit expliquer les effets de bord au rejeu et proposer un moyen de les
  éviter
- Bonus : remarquer que le crypto-shredding complique le recalcul
```

---

## 🧪 Quiz de contrôle

### Q1 : Commande ou événement ?
```
QUESTION:
Classez chaque élément comme commande ou événement, et réécrivez chaque
commande sous la forme de l’événement qu’elle produirait si elle était
valide :
a) « Réserver 3 places pour Dana »
b) « SeatsBooked : 3 places pour Dana à 10:42 »
c) « Annuler la réservation 4001 »
d) « VenueCapacityChanged à 1 800 »
```
```
CORRECT_ANSWER:
a) Commande (une demande, à valider) → si valide : « SeatsBooked :
   3 places pour Dana » avec un horodatage.
b) Événement (un fait au passé).
c) Commande → si valide : « BookingCanceled : réservation 4001 ».
d) Événement (au passé, un fait qui s’est produit).

GRADING_RUBRIC:
- a et c sont des commandes ; b et d des événements
- Les événements réécrits doivent être au passé
- Bonus : remarquer que les commandes peuvent être rejetées, pas les
  événements
```

### Q2 : Journal d’événements vs table de faits
```
QUESTION:
Un journal en event sourcing et une table de faits d’un schéma en étoile
enregistrent tous deux des événements passés. Donnez deux différences.
```
```
CORRECT_ANSWER:
1. Structure : toutes les lignes d’une table de faits ont le même
   ensemble de colonnes, alors qu’un journal d’événements a de nombreux
   types d’événements, chacun avec des propriétés différentes.
2. Ordre : une table de faits est une collection non ordonnée, alors
   qu’en event sourcing l’ordre des événements compte (une réservation
   puis son annulation ; les traiter dans le mauvais ordre n’aurait pas
   de sens).

GRADING_RUBRIC:
- Doit nommer les deux différences (colonnes uniformes vs types variés ;
  non ordonné vs ordonné)
```

### Q3 : Pourquoi ne pas rejeter ?
```
QUESTION:
Pourquoi le livre dit-il qu’un consommateur qui construit une vue
matérialisée n’a pas le droit de rejeter un événement ?
```
```
CORRECT_ANSWER:
Parce que la validation a lieu avant l’écriture de l’événement : une
commande est validée, et ce n’est que lorsqu’elle est valide qu’elle
devient un fait ajouté au journal. Le journal ne contient donc que des
événements valides, des faits qui se sont produits. Si une vue rejetait
des événements, les différentes vues seraient en désaccord sur ce qui
s’est passé et ne seraient plus reproductibles à partir du journal.

GRADING_RUBRIC:
- Doit expliquer que la validation a lieu au stade de la commande
- Doit expliquer que les événements sont des faits ; les rejeter
  casserait la cohérence entre les vues
```

---

## 💡 À retenir

> **L’event sourcing enregistre chaque changement comme un événement immuable, formulé au passé, dans un journal ordonné, et CQRS en dérive des vues optimisées pour la lecture : les vues sont reproductibles et faciles à ajouter, l’historique est auditable et les erreurs réversibles, mais les données externes, l’effacement RGPD et les effets de bord rejoués demandent une conception soignée.**

---

## 🔗 Et ensuite

Une dernière famille de modèles vit surtout dans l’analytique et la science : les DataFrames, les matrices et les tableaux.

→ [Module 9 : DataFrames, matrices et tableaux](./09-module-dataframes.md)
