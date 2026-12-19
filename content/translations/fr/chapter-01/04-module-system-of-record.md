---
book_pages: "34-35"
pdf_pages: "34-35"
---

# Module 4 : Système de référence vs données dérivées

## 🎯 Objectif d’apprentissage
Comprendre la distinction entre les systèmes de référence (source de vérité) et les systèmes de données dérivées, et pourquoi cette clarté est essentielle pour construire des architectures fiables.

---

## 🎭 Situation : les bases de données contradictoires

Il est 2 h du matin. Votre téléphone d’astreinte sonne. La réclamation d’un client a été escaladée :

> *« Votre site indique que j’ai 1 247,50 $ sur mon compte, mais quand j’essaie de retirer, le distributeur dit que je n’ai que 892,30 $. Lequel est correct ? Je veux mon argent ! »*

Votre équipe enquête :
- La **base PostgreSQL** (la base transactionnelle principale) indique : **892,30 $**
- Le **cache Redis** (utilisé par l’application web pour des lectures rapides) indique : **1 247,50 $**
- L’**index Elasticsearch** (utilisé par la recherche du service client) indique : **1 100,00 $**

Trois nombres différents. Le client est furieux.

---

## 🤔 À VOUS — Quel nombre est le bon ?

```
QUESTION_1:
1. Lequel des trois nombres (892,30 $, 1 247,50 $, 1 100,00 $) est le
   bon solde ? Comment le déterminez-vous ?
2. Comment cette situation s’est-elle produite ?
3. Comment concevriez-vous le système pour éviter que cela se reproduise ?
```

```
CORRECT_ANSWER_1:
1. Le bon solde est 892,30 $ (issu de PostgreSQL).

   Comment décider : PostgreSQL est le SYSTÈME DE RÉFÉRENCE pour les soldes.
   C’est là que les écritures (dépôts, retraits, virements) ont lieu en premier.
   Le cache Redis et l’index Elasticsearch sont des DONNÉES DÉRIVÉES — ce sont
   des copies créées à partir du système de référence pour optimiser les performances.

   Règle : en cas de divergence, le système de référence a TOUJOURS
   raison (par définition).

2. Comment c’est arrivé :
   - Un retrait a été traité et écrit dans PostgreSQL → 892,30 $ ✓
   - L’invalidation du cache a échoué ou a été retardée → Redis affiche encore
     l’ancien solde de 1 247,50 $ ✗
   - La tâche de réindexation Elasticsearch tourne selon un planning et n’a pas
     encore intégré les derniers changements → affiche des données obsolètes 1 100,00 $ ✗
   - C’est un problème classique de COHÉRENCE : les systèmes dérivés sont
     en retard sur le système de référence.

3. Stratégies de prévention :
   - CACHE WRITE-THROUGH : lors de l’écriture dans PostgreSQL, mettre à jour
     Redis en même temps (ou invalider l’entrée du cache)
   - MISES À JOUR ÉVÉNEMENTIELLES : utiliser la capture des changements (CDC) pour
     diffuser les modifications de PostgreSQL vers tous les systèmes dérivés en quasi temps réel
   - TTL DU CACHE : fixer des durées d’expiration courtes sur les soldes en cache (par ex.
     30 secondes) pour que les données obsolètes soient rafraîchies automatiquement
   - LIRE À LA SOURCE POUR LES DONNÉES CRITIQUES : pour les données financières, toujours
     lire depuis le système de référence (PostgreSQL), pas depuis le cache
   - CONSCIENCE DE LA COHÉRENCE À TERME : accepter que les systèmes dérivés puissent
     avoir un léger retard, mais concevoir l’interface pour le gérer proprement

GRADING_RUBRIC:
- DOIT identifier PostgreSQL comme système de référence
- DOIT expliquer POURQUOI c’est le bon (les écritures y ont lieu en premier)
- DOIT décrire au moins 2 stratégies de prévention
- Idée clé : ce n’est PAS un bug d’un système en particulier — c’est un
  problème de COHÉRENCE DES DONNÉES entre systèmes
- Bonus : mentionner le CDC (Change Data Capture)
- Bonus : mentionner que les données financières ne doivent jamais être lues depuis un cache
```

---

## 📖 La révélation : systèmes de référence vs données dérivées

![Système de référence vs données dérivées](./assets/system_of_record.png)

### Système de référence (source de vérité)
- Contient la version **faisant autorité, canonique** des données
- Les nouvelles données sont **d’abord écrites ici**
- Chaque fait est représenté **exactement une fois** (normalisé)
- En cas de divergence avec un autre système, le système de référence a raison **par définition**

### Systèmes de données dérivées
- Les données sont **le résultat de la prise de données existantes** dans un autre système, puis de leur **transformation** ou de leur **traitement**
- Si vous **perdez** des données dérivées, vous pouvez **les recréer** à partir de la source d’origine
- Les données dérivées sont **redondantes** (elles dupliquent une information existante)
- Mais elles sont souvent **essentielles aux performances**

### Exemples de données dérivées

```
QUESTION_2:
Classez chacun des éléments suivants en « système de référence » ou « données dérivées » :

a) La table users de PostgreSQL où s’inscrivent les nouveaux utilisateurs

b) Un cache Redis des profils utilisateur pour la page d’accueil

c) Un index Elasticsearch de tous les articles de blog

d) Une vue matérialisée qui pré-calcule le chiffre d’affaires quotidien

e) Un modèle de ML entraîné pour la détection de spam

f) Le bucket S3 où sont stockées les images téléversées

g) Une version de ces images mise en cache sur un CDN

h) Le topic Kafka qui reçoit les événements bruts de clickstream
```

```
CORRECT_ANSWER_2:
a) Système de référence — C’est là que les données utilisateur sont écrites EN PREMIER

b) Données dérivées — Copiées depuis PostgreSQL, recréables

c) Données dérivées — Construites à partir de la base des articles, recréables

d) Données dérivées — Calculées à partir des transactions, recréables

e) Données dérivées — Entraîné sur un jeu de données étiqueté, peut être ré-entraîné

f) Système de référence — C’est là que se trouvent les images d’origine

g) Données dérivées — Copiées depuis S3, recréables

h) C’est nuancé : si Kafka est le PREMIER endroit où les événements sont écrits
   (avant toute base de données), alors c’EST le système de référence pour ces
   événements. Si Kafka reçoit des événements écrits d’abord ailleurs,
   il s’agit de données dérivées.

IDÉE CLÉ : « Une base de données n’est qu’un outil ; c’est à vous de décider comment
l’utiliser. La distinction ne dépend pas de l’outil, mais de la façon dont vous
l’utilisez dans votre application. »

PostgreSQL peut être un système de référence OU des données dérivées — cela dépend
de si les données y sont écrites en premier ou copiées depuis ailleurs.

GRADING_RUBRIC:
- Doit classer correctement au moins 6 éléments sur 8
- Le cas Kafka (h) est volontairement piégeux — accepter l’une ou l’autre réponse
  avec une bonne justification
- Idée clé : la classification dépend de COMMENT vous utilisez le système,
  pas de CE QU’EST le système
- Bonus : reconnaître que la même technologie peut être l’un ou l’autre
```

---

## 🤔 À VOUS — Le problème de la propagation

```
QUESTION_3:
C’est le concept le plus difficile de ce module. Réfléchissez bien :

Vous avez un système de référence (PostgreSQL) et trois systèmes dérivés
(cache Redis, index Elasticsearch, entrepôt analytique). Quand des données
changent dans PostgreSQL, les trois doivent être mis à jour.

Approche A : le code applicatif met à jour les quatre systèmes à la suite :
  1. Écrire dans PostgreSQL
  2. Invalider le cache Redis
  3. Mettre à jour Elasticsearch
  4. Écrire dans l’entrepôt

Approche B : PostgreSQL émet des événements de changement, et chaque système
dérivé consomme ces événements de façon indépendante :
  1. Écrire dans PostgreSQL
  2. PostgreSQL émet un événement CDC
  3. Le consommateur Redis récupère l’événement → met à jour le cache
  4. Le consommateur ES récupère l’événement → met à jour l’index
  5. Le consommateur de l’entrepôt récupère l’événement → met à jour l’entrepôt

Quels sont les avantages et inconvénients de chaque approche ? Laquelle choisiriez-vous
pour un système en production, et pourquoi ?
```

```
CORRECT_ANSWER_3:
APPROCHE A (coordination au niveau applicatif) :
Avantages :
  - Simple à comprendre et à implémenter au départ
  - Les mises à jour sont synchrones (faible latence)
Inconvénients :
  - FRAGILE : si l’étape 3 échoue, Elasticsearch est incohérent alors que
    PostgreSQL et Redis sont à jour. Échec partiel = cohérence
    partielle.
  - COUPLAGE : le code applicatif doit connaître TOUS les systèmes dérivés.
    Ajouter un nouveau système dérivé implique de modifier le code applicatif.
  - PERFORMANCE : la latence d’écriture est la SOMME des quatre écritures.
    Si Elasticsearch est lent, la requête de l’utilisateur est lente.
  - FIABILITÉ : si l’application plante entre l’étape 2 et l’étape 3, les
    systèmes sont incohérents sans aucun moyen de récupération automatique.

APPROCHE B (événementielle / CDC) :
Avantages :
  - DÉCOUPLÉE : chaque consommateur est indépendant. Ajouter un nouveau système dérivé
    revient à ajouter un consommateur — aucune modification du code applicatif.
  - RÉSILIENTE : si le consommateur ES échoue, il peut réessayer à partir du journal
    d’événements. Les consommateurs Redis et entrepôt ne sont pas affectés.
  - PERFORMANCE : l’écriture de l’utilisateur n’attend que PostgreSQL. Toutes les
    mises à jour dérivées ont lieu de façon asynchrone.
  - RÉCUPÉRABLE : si un consommateur plante, il reprend là où il s’était arrêté.
Inconvénients :
  - COHÉRENCE À TERME : les systèmes dérivés peuvent avoir un retard de quelques
    secondes ou minutes sur le système de référence.
  - COMPLEXITÉ : nécessite de l’infrastructure (Kafka, Debezium) et une expertise
    d’exploitation.
  - ORDONNANCEMENT : les événements doivent être traités dans l’ordre pour chaque entité
    afin d’éviter un état incorrect.

RECOMMANDATION : l’approche B pour les systèmes en production. Les bénéfices de
découplage et de résilience dépassent largement le coût en complexité, surtout à mesure
que le nombre de systèmes dérivés augmente. La plupart des stacks data modernes
utilisent le CDC (par ex. Debezium + Kafka) précisément pour ce pattern.

GRADING_RUBRIC:
- Doit identifier l’échec partiel comme la plus grande faiblesse de l’approche A
- Doit identifier le découplage comme la plus grande force de l’approche B
- Doit mentionner la cohérence à terme comme compromis de l’approche B
- Idée clé : l’architecture événementielle est la façon dont les systèmes en production
  résolvent le problème de propagation des données
- Bonus : mentionner des outils précis (Debezium, Kafka, CDC)
- Bonus : mentionner que l’approche B revient à construire un
  « pipeline de données » (lien avec le module 3)
```

---

## 🧪 Quiz de contrôle

### Q1 : Le test de reconstruction
```
QUESTION:
Comment savoir si quelque chose relève des données dérivées ?
Kleppmann propose un test simple. Lequel ?
```

```
CORRECT_ANSWER:
LE TEST DE RECONSTRUCTION : « Si vous perdez des données dérivées, vous pouvez les
recréer à partir de la source d’origine. »

Si vous pouvez supprimer un jeu de données et le reconstruire à partir d’autres données, il est dérivé.
Si le supprimer signifie que les données sont perdues à jamais, c’est un système de référence.

Exemples :
- Supprimer votre cache Redis → reconstruire depuis PostgreSQL ✓ (dérivé)
- Supprimer votre index de recherche → reconstruire depuis la base ✓ (dérivé)
- Supprimer votre table users PostgreSQL → les données sont PERDUES ✗ (système de référence)
- Supprimer un modèle de ML entraîné → le ré-entraîner à partir des données d’entraînement ✓ (dérivé)

GRADING_RUBRIC:
- Doit énoncer le test : « peut-on le recréer à partir d’une autre source ? »
- Doit donner au moins un exemple
```

### Q2 : Application concrète
```
QUESTION:
Vous concevez une nouvelle fonctionnalité : un « fil d’activité utilisateur » qui montre
à chaque utilisateur ses actions récentes (commandes passées, avis rédigés,
articles mis en favoris).

1. Le fil d’activité est-il un système de référence ou des données dérivées ?
2. Quel est le système de référence pour ces données ?
3. Que se passe-t-il si le fil d’activité affiche une commande qui a été
   annulée par la suite ?
4. Comment géreriez-vous ce problème de cohérence ?
```

```
CORRECT_ANSWER:
1. Le fil d’activité relève des DONNÉES DÉRIVÉES — il agrège des événements issus de
   plusieurs systèmes de référence.

2. Les systèmes de référence sont :
   - La base des commandes (pour les événements de commande)
   - La base des avis (pour les événements d’avis)
   - La base des favoris (pour les événements de favoris)
   Le fil d’activité DÉRIVE des trois.

3. Si le fil d’activité affiche une commande annulée, il montre des données dérivées
   OBSOLÈTES. Le système de référence (base des commandes) a été mis à jour,
   mais le fil dérivé n’a pas encore rattrapé son retard. C’est un scénario
   de cohérence à terme.

4. Solutions :
   - Utiliser le CDC/des événements : quand une commande est annulée, émettre un
     événement « annulation » que le consommateur du fil traite pour supprimer/mettre
     à jour l’entrée.
   - Fixer un TTL court sur les entrées du fil et le reconstruire périodiquement.
   - Lors de l’affichage d’une commande dans le fil, vérifier en temps réel auprès
     du système de référence qu’elle est toujours valide.
   - Concevoir l’interface pour gérer proprement les données obsolètes (par ex. afficher
     des états « Mise à jour… »).

GRADING_RUBRIC:
- Doit identifier le fil comme des données dérivées
- Doit identifier les bons systèmes de référence
- Doit décrire le problème de cohérence
- Doit proposer au moins une solution
```

---

## 💡 À retenir

> **Chaque donnée de votre système relève soit d’un système de référence (la source faisant autorité, où la donnée est écrite en premier), soit de données dérivées (une copie transformée dans un but précis). Expliciter qui est quoi clarifie votre architecture et vous indique exactement où regarder quand les données sont incohérentes : le système de référence a toujours raison.**

---

→ [Module 5 : Cloud vs auto-hébergement](./05-module-cloud-vs-selfhost.md)
