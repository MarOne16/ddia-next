---
book_pages: "222-229"
pdf_pages: "246-253"
---

# Module 7 : Gérer les écritures conflictuelles

## 🎯 Objectif d’apprentissage
Comprendre ce qui rend deux écritures concurrentes, et comparer les façons de gérer les conflits : les éviter, le last write wins, la résolution manuelle avec des siblings, et la résolution automatique avec les CRDT et la transformation opérationnelle. Puis voir quels conflits aucun algorithme de fusion ne peut régler.

---

## 🎭 Situation : la liste de courses partagée

Une application d’épicerie permet aux familles de partager une liste de courses entre téléphones, avec prise en charge hors ligne. Sous le capot, chaque téléphone est un leader qui synchronise plus tard. La première version résout les conflits en **last write wins** avec l’horloge de chaque téléphone.

Les plaintes s’accumulent :

- *« Ma femme a renommé la liste "Barbecue du week-end" et moi "Fête de samedi" dans le train. Son nom a disparu sans laisser de trace. »*
- *« J’ai retiré le lait, mon fils a retiré les œufs, tous les deux hors ligne. Après la synchronisation, les deux articles étaient revenus ! »* (C’est arrivé après que l’équipe est passée à une fusion par union des deux versions.)
- *« L’horloge de mon téléphone avait 10 minutes d’avance, et les modifications des autres ne semblaient jamais l’emporter sur les miennes. »*

Le CTO veut régler les conflits une bonne fois pour toutes :

> *« Quelles sont nos options, que nous coûte chacune, et laquelle utiliser pour les titres de liste, les articles et le compteur "nombre d’achats" ? »*

---

## 🤔 À VOUS — Diagnostiquer les conflits

```
QUESTION_1:
1. Que signifie que deux écritures sont concurrentes ? Doivent-elles se
   produire au même moment ?
2. Que fait réellement le last write wins (LWW) avec des écritures
   concurrentes ? Quand est-il acceptable ?
3. Pourquoi l’utilisateur à l’horloge en avance voyait-il les
   modifications ultérieures des autres ignorées ? Que suggère le livre
   pour corriger cela ?
4. Pourquoi les articles supprimés sont-ils réapparus après la fusion par
   union ? Quel système célèbre avait ce bug ?
5. L’équipe pourrait-elle simplement éviter les conflits ? Expliquez
   l’évitement des conflits et pourquoi il ne marchera pas pour cette
   application.
```

```
CORRECT_ANSWER_1:
1. Deux écritures sont concurrentes si aucune n’avait « connaissance » de
   l’autre au moment où elle a été faite. Le moment exact importe peu :
   des écritures hors ligne peuvent être espacées de plusieurs heures et
   rester concurrentes. Ce qui compte, c’est de savoir si une écriture
   s’est produite dans un état où l’autre avait déjà pris effet.

2. Le LWW attache un horodatage à chaque écriture et garde celle dont
   l’horodatage est le plus grand (les égalités sont départagées en
   comparant les valeurs). Avec des écritures concurrentes, « la plus
   récente » n’est pas définie, donc l’ordre des horodatages est
   essentiellement aléatoire : une écriture est choisie au hasard comme
   gagnante et les autres sont jetées en silence, bien qu’elles aient été
   traitées avec succès. Les réplicas convergent, au prix d’une perte de
   données. C’est acceptable quand les conflits ne peuvent pas se produire
   (par ex. on n’insère que des enregistrements à clé unique, sans jamais
   les mettre à jour) ou quand les mises à jour perdues n’ont pas
   d’importance.

3. Avec des horloges temps réel, un nœud dont l’horloge avance écrit des
   horodatages élevés ; une écriture ultérieure d’un autre nœud peut avoir
   un horodatage plus faible et être ignorée alors qu’elle a clairement eu
   lieu plus tard. Correction : utiliser une horloge logique plutôt que
   l’heure murale.

4. L’union garde chaque article présent dans au moins un sibling. Un
   sibling avait retiré le lait mais l’autre l’avait encore, et
   inversement pour les œufs, donc les deux sont revenus. Le panier
   d’Amazon avait cette anomalie. Une fusion correcte doit aussi suivre
   les suppressions.

5. L’évitement des conflits fait passer toutes les écritures d’un
   enregistrement par le même leader (par ex. les données de chaque
   utilisateur dans sa région « domicile »), ce qui revient à un leader
   unique par enregistrement. C’est impossible pour des clients de moteur
   de synchronisation modifiés hors ligne, ce qui est exactement le cas
   ici : deux membres de la famille modifient la même liste sur leur
   propre téléphone. (Cela ne tient plus non plus dès que le leader
   désigné change.)

GRADING_RUBRIC:
- Doit définir la concurrence comme une ignorance mutuelle, pas une
  simultanéité
- Doit dire que le LWW jette au hasard des écritures concurrentes (perte
  de données) et indiquer quand c’est acceptable
- Doit expliquer le problème de décalage d’horloge et les horloges
  logiques
- Doit expliquer l’anomalie de l’union et nommer le panier d’Amazon
- Doit expliquer l’évitement des conflits et pourquoi les clients hors
  ligne ne peuvent pas l’utiliser
```

---

## 📖 La révélation : quatre façons de gérer les conflits

Le plus gros problème de la réplication multi-leader, dans les bases géodistribuées comme sur les appareils, est que **des écritures concurrentes sur différents leaders peuvent entrer en conflit**. Les bases à leader unique n’ont pas ce problème.

```
user 1:  title A ──► B   (leader 1)  ─┐
                                      ├── async replication ──► CONFLICT: B or C?
user 2:  title A ──► C   (leader 2)  ─┘
```

| Stratégie | Fonctionnement | Coût |
|---|---|---|
| **Évitement des conflits** | Toutes les écritures d’un enregistrement passent par un seul leader (la région « domicile » d’un utilisateur) ; ou deux leaders génèrent des ID pairs/impairs | Impossible pour les clients hors ligne ; ne tient plus quand le leader désigné change |
| **Last write wins (LWW)** | Garder l’écriture au plus grand horodatage | **Perte de données silencieuse** ; avec l’heure murale, sensible au décalage des horloges (utiliser des horloges logiques) |
| **Résolution manuelle (siblings)** | Stocker toutes les valeurs concurrentes ; les renvoyer à la lecture ; l’application ou l’utilisateur fusionne et réécrit (par ex. CouchDB) | L’API devient un ensemble de valeurs ; travail d’interface ; des fusions négligées surprennent les utilisateurs |
| **Résolution automatique** | Un algorithme fusionne les écritures concurrentes en un seul état | Certaines contraintes ne peuvent être préservées par aucune fusion |

**Les problèmes des siblings** (résolution manuelle) :
- L’API change : un titre de type chaîne devient un ensemble de chaînes qui ne contient généralement qu’un élément.
- Demander aux utilisateurs de fusionner représente beaucoup de travail, pour le développeur (interface de conflit) comme pour l’utilisateur (perdu face à ce qu’on lui demande).
- Les fusions automatiques de siblings peuvent surprendre, comme avec le **panier d’Amazon** : une fusion par union faisait **réapparaître les articles retirés**.
- Plusieurs nœuds peuvent résoudre le même conflit en même temps et de façon incohérente (B/C contre C/B), créant de nouveaux conflits comme B/C/C/B.

---

## 🔑 Concept critique : la cohérence à terme forte

La **résolution automatique des conflits** garantit que tous les réplicas **convergent** : des réplicas qui ont traité le même ensemble d’écritures ont le même état, **quel que soit l’ordre** d’arrivée des écritures. La cohérence à terme assortie de cette garantie de convergence s’appelle la **cohérence à terme forte** (strong eventual consistency).

Le LWW est l’algorithme le plus simple de ce type, mais il perd des données. De meilleurs algorithmes cherchent à **préserver l’effet voulu de chaque mise à jour** :

| Type de données | Approche de fusion |
|---|---|
| **Texte** | Suivre les caractères insérés/supprimés ; garder toutes les insertions et suppressions ; ordonner de façon déterministe les insertions concurrentes au même endroit |
| **Collections** (liste de tâches, panier) | Suivre les insertions **et les suppressions**, pour que le panier fusionne en {Soap}, et non à nouveau en {Book, DVD, Soap} |
| **Compteurs** (likes) | Compter les incréments et décréments de chaque sibling ; ni double comptage ni mise à jour perdue |
| **Dictionnaires clé-valeur** | Fusionner chaque clé avec l’algorithme adapté ; les clés différentes sont indépendantes |

---

## 🤔 À VOUS — CRDT, OT et leurs limites

```
QUESTION_2:
1. Deux réplicas partent du texte "ice". Le réplica A ajoute "n" au début
   (→ "nice") ; le réplica B ajoute "!" à la fin (→ "ice!"). Expliquez
   comment la transformation opérationnelle (OT) et un CRDT arrivent
   chacun à "nice!".
2. Où sont utilisés l’OT et les CRDT, selon le livre ?
3. Un système de réservation de salles insère un nouvel enregistrement
   par réservation. Deux utilisateurs, sur des leaders différents,
   réservent la salle 4 à 10 h presque au même moment ; chacun a d’abord
   vérifié la disponibilité. Pourquoi est-ce un conflit alors qu’aucun
   champ n’a été modifié deux fois, et un CRDT peut-il le régler ?
4. Que choisiriez-vous pour le titre de la liste, ses articles et son
   compteur « nombre d’achats » ?
```

```
CORRECT_ANSWER_2:
1. L’OT enregistre des indices : insérer "n" à 0, insérer "!" à 3. Quand
   le réplica A (désormais "nice") reçoit « insérer ! à 3 », l’appliquer
   tel quel donnerait "nic!e" ; l’opération est donc transformée en
   indice 4 pour tenir compte de l’insertion concurrente à un indice
   antérieur. CRDT : chaque caractère reçoit un ID unique et immuable (par
   ex. i=1A, c=2A, e=3A) ; l’insertion de "!" (ID 4B) s’exprime comme
   « après 3A », et celle de "n" comme « après nil » (début de chaîne).
   Les positions sont définies par des ID, pas par des indices, donc les
   réplicas convergent sans aucune transformation ; les insertions
   concurrentes au même endroit sont ordonnées par leurs ID.

2. L’OT est surtout utilisée pour l’édition collaborative de texte en
   temps réel, comme dans Google Docs. Les CRDT se trouvent dans des bases
   distribuées comme Redis Enterprise, Riak et Azure Cosmos DB. Les
   moteurs de synchronisation JSON utilisent des CRDT (Automerge, Yjs) ou
   l’OT (ShareDB). On peut combiner les avantages des deux dans un même
   algorithme.

3. Chaque insertion est correcte isolément, mais ensemble elles violent
   la règle selon laquelle une salle ne peut pas avoir de réservations qui
   se chevauchent. Les deux utilisateurs ont vu la salle libre avant
   d’insérer. C’est un conflit subtil qu’un algorithme de fusion ne peut
   pas régler en fusionnant des valeurs : comme la limite « pas plus de
   cinq éléments », la seule option après coup est de supprimer ou rejeter
   une réservation. Il n’y a pas de réponse toute faite ; le livre y
   revient aux chapitres 8 et 13.

4. Titre : un registre où perdre un renommage concurrent peut être
   acceptable (LWW avec horloge logique), ou garder les siblings et
   laisser l’utilisateur choisir. Articles : un CRDT de liste/ensemble qui
   suit les insertions et les suppressions, pour que les articles retirés
   le restent. Compteur : un CRDT compteur qui additionne les incréments
   par réplica sans double comptage.

GRADING_RUBRIC:
- Doit expliquer la transformation d’indice de l’OT (3 → 4) et les ID
  uniques des CRDT avec des références « insérer après »
- Doit citer Google Docs pour l’OT et au moins une base ou un moteur de
  synchronisation pour les CRDT
- Doit identifier la réservation comme un conflit violant une contrainte
  qu’aucune fusion ne règle
- Doit choisir des stratégies sensées par type (ensemble avec suivi des
  suppressions pour les articles, CRDT compteur)
- Bonus : mentionner que l’OT et les CRDT peuvent être combinés
```

---

## 📖 La révélation : OT contre CRDT, et les conflits qu’on ne peut pas fusionner

```
start: "ice"         A: insert "n" at 0  → "nice"     B: insert "!" at 3 → "ice!"

OT:    A receives "insert ! at 3" ──transform──► "insert ! at 4" ──► "nice!"

CRDT:  chars have IDs: i=1A c=2A e=3A
       B's op: insert "!"(4B) after 3A      A's op: insert "n"(new ID) after nil
       apply in any order ──────────────────────────────────────► "nice!"
```

| | Transformation opérationnelle (OT) | CRDT |
|---|---|---|
| Positions | Indices, **transformés** en fonction des opérations concurrentes | **ID uniques et immuables**, sans transformation |
| Usage typique | Édition de texte en temps réel (Google Docs) | Bases de données (Redis Enterprise, Riak, Azure Cosmos DB) |
| Moteurs de synchronisation JSON | ShareDB | Automerge, Yjs |

Les deux gèrent texte, listes, dictionnaires et compteurs. Ils ont des compromis différents de performances et de fonctionnalités, et les deux approches peuvent être combinées.

**Les limites de la résolution de conflits.** Certains conflits sont évidents (deux valeurs différentes pour le même champ). D’autres sont subtils : deux réservations de la même salle au même moment, chacune insérée comme nouvel enregistrement après une vérification de disponibilité. Aucune fusion ne peut préserver une contrainte comme « pas de réservations qui se chevauchent » ou « au plus cinq éléments » ; on ne peut que supprimer quelque chose. La résolution automatique suffit néanmoins pour beaucoup d’applications utiles. Si vous construisez une application collaborative offline-first ou local-first, la résolution de conflits est **inévitable**, et l’automatiser est souvent la meilleure approche.

---

## 🧪 Quiz de contrôle

### Q1 : Concurrentes ou pas ?
```
QUESTION:
Ces écritures sont-elles concurrentes ?
a) Alice modifie un document hors ligne lundi ; Bob modifie le même
   paragraphe en ligne mardi ; Alice synchronise mercredi.
b) Bob lit la modification synchronisée d’Alice puis la change.
```
```
CORRECT_ANSWER:
a) Concurrentes : aucune modification n’a été faite en connaissance de
   l’autre, même à un jour d’écart.
b) Pas concurrentes : l’écriture de Bob s’appuie sur celle d’Alice (elle
   s’est produite dans un état où celle d’Alice avait pris effet), donc
   l’écriture d’Alice a eu lieu avant celle de Bob.

GRADING_RUBRIC:
- a concurrentes, b pas concurrentes
- Doit justifier par la connaissance mutuelle, pas par le moment
```

### Q2 : Quand le LWW convient
```
QUESTION:
Donnez un exemple, selon le raisonnement du livre, où le LWW ne pose aucun
problème et un où il provoque une perte de données silencieuse.
```
```
CORRECT_ANSWER:
Sans problème : les enregistrements sont seulement insérés avec des clés
uniques (par ex. des ID uniques) et jamais mis à jour, donc il n’y a
jamais d’écritures concurrentes sur la même clé. Perte de données : deux
leaders mettent à jour le même enregistrement en même temps (par ex. un
titre de page wiki mis à B et à C) ; une écriture est choisie
essentiellement au hasard et l’autre est jetée en silence alors qu’elle
avait réussi.

GRADING_RUBRIC:
- Insertion seule avec clés uniques = sans problème
- Mises à jour concurrentes de la même clé = perte silencieuse
```

### Q3 : Pairs et impairs
```
QUESTION:
Deux leaders génèrent chacun des ID auto-incrémentés. Comment les
configurer pour éviter les conflits d’ID, et quelle stratégie cela
illustre-t-il ?
```
```
CORRECT_ANSWER:
Faire générer à un leader uniquement des nombres impairs et à l’autre
uniquement des nombres pairs, pour qu’ils ne puissent jamais attribuer le
même ID en même temps. C’est l’évitement des conflits : empêcher les
conflits au lieu de les résoudre.

GRADING_RUBRIC:
- Pairs/impairs (ou plages disjointes)
- Nomme l’évitement des conflits
```

---

## 💡 À retenir

> **Les écritures concurrentes (aucune n’ayant connaissance de l’autre) entrent en conflit dans tout système multi-leader ; les éviter ne marche qu’avec un leader fixe par enregistrement, le LWW converge en perdant des données en silence, les siblings reportent le travail sur les utilisateurs, et les CRDT ou l’OT fusionnent automatiquement en préservant l’intention, mais aucune fusion ne peut garantir des contraintes comme l’unicité des réservations.**

---

## 🔗 Et ensuite

Jusqu’ici, chaque écriture passait par un leader. Certaines bases abandonnent complètement les leaders et laissent les clients écrire sur plusieurs réplicas à la fois.

→ [Module 8 : Réplication sans leader et quorums](./08-module-leaderless-quorums.md)
