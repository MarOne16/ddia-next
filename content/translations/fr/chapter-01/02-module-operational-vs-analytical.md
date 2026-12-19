---
book_pages: "27-30"
pdf_pages: "27-30"
---

# Module 2 : Systèmes opérationnels vs analytiques

## 🎯 Objectif d’apprentissage
Comprendre pourquoi les systèmes opérationnels (OLTP) et analytiques (OLAP) doivent être séparés, qui utilise chacun d’eux, et en quoi leurs schémas d’accès diffèrent fondamentalement.

---

## 🎭 Situation : la crise du vendredi après-midi

Vous êtes ingénieur data senior dans une entreprise e-commerce de taille moyenne. Il est 16 h, un vendredi. Le VP des ventes débarque sur Slack :

> *« J’ai besoin de savoir : quel était notre panier moyen par région au T1, ventilé par catégorie de produit, comparé à l’an dernier ? Le conseil d’administration est lundi. »*

Pendant ce temps, l’ingénieur d’astreinte panique :

> *« Le site rame ! Les temps de réponse sont passés de 50 ms à 3 secondes. Les utilisateurs abandonnent leur panier. On perd de l’argent à chaque minute ! »*

Votre DBA enquête et découvre que l’analyste du VP vient de lancer un énorme `SELECT` avec `GROUP BY`, `JOIN` et `AVG()` sur 50 millions de lignes… **directement sur la base de production.**

---

## 🤔 À VOUS — Diagnostiquez le problème

```
QUESTION_1:
Avant de lire la suite, répondez à ces questions :

1. Pourquoi la requête de l’analyste a-t-elle ralenti le site ?
2. Pourquoi ne pas simplement dire à l’analyste de « la lancer plus tard » ?
3. Quelle est l’erreur d’architecture fondamentale ici ?
4. Si vous pouviez repenser ce système, comment sépareriez-vous les responsabilités ?
```

```
CORRECT_ANSWER_1:
1. La requête de l’analyste a parcouru 50 millions de lignes, consommant CPU, mémoire
   et E/S sur la même base de données que celle qui sert le site.
   Les ressources de la base sont partagées : verrous, buffer pool, CPU, E/S disque.
   La requête analytique a privé de ressources les requêtes opérationnelles.

2. « La lancer plus tard » est un pansement, pas une solution :
   - Les analystes ont besoin d’explorer les données de façon interactive (ils ne
     connaissent pas la requête exacte à l’avance — ils itèrent)
   - Les décisions métier ne peuvent pas toujours attendre
   - Même la nuit, les traitements par lots peuvent entrer en conflit avec les fenêtres de maintenance

3. L’erreur fondamentale est d’utiliser UNE base de données pour DEUX schémas d’accès
   fondamentalement différents :
   - Le site a besoin de : requêtes ponctuelles rapides (lire la commande n° 12345), faible
     latence, forte concurrence, lecture/écriture
   - L’analyste a besoin de : parcours complets de tables, agrégations sur des millions de lignes,
     jointures complexes, lecture seule

4. Séparer en :
   - SYSTÈME OPÉRATIONNEL (OLTP) : gère le site. Optimisé pour les requêtes
     ponctuelles, la faible latence, la forte concurrence, la lecture/écriture.
   - SYSTÈME ANALYTIQUE (OLAP) : une base séparée (entrepôt de données) où les
     analystes peuvent lancer des requêtes lourdes sans affecter la production.
   - Un pipeline de données (ETL) pour copier les données de l’opérationnel → l’analytique.

GRADING_RUBRIC:
- Doit identifier la contention des ressources comme cause racine
- Doit formuler les deux schémas d’accès différents
- Doit proposer la séparation comme solution
- Bonus : mentionner des mécanismes internes précis de la base (verrous, buffer pool, E/S)
- Idée fausse fréquente : « Il suffit d’ajouter des réplicas en lecture » — cela aide, mais
  les requêtes analytiques ont toujours des besoins d’optimisation fondamentalement différents
```

---

## 📖 La révélation : OLTP vs OLAP

Kleppmann identifie **trois types de personnes** qui travaillent avec les données dans une organisation :

1. **Les ingénieurs backend** — Construisent des services qui traitent des requêtes (lecture/écriture de données pour les utilisateurs)
2. **Les analystes métier** — Produisent des rapports pour la direction (BI, tableaux de bord)
3. **Les data scientists** — Cherchent de nouvelles connaissances, construisent des modèles de ML

Les groupes 2 et 3 font de l’**analytique** : ils examinent les données générées par les utilisateurs et les services, mais en général **ne modifient pas** ces données.

Cela mène à la séparation fondamentale :

![Comparaison OLTP vs OLAP](./assets/oltp_vs_olap.png)

### Les différences clés

| Caractéristique | Opérationnel (OLTP) | Analytique (OLAP) |
|---|---|---|
| **Schéma de lecture** | Requêtes ponctuelles (lecture par clé) | Agrégation sur des millions de lignes |
| **Schéma d’écriture** | Créer/mettre à jour/supprimer des enregistrements individuels | Import en masse (ETL) ou flux d’événements |
| **Utilisateurs humains** | Utilisateurs finaux de l’app web/mobile | Analystes internes, data scientists |
| **Utilisateurs machines** | Contrôles d’autorisation | Détection de fraude/abus |
| **Types de requêtes** | Fixes, prédéfinies par l’application | Arbitraires, exploration ad hoc |
| **Volume de requêtes** | Beaucoup de petites requêtes | Peu de requêtes complexes |
| **Les données représentent** | L’état le plus récent (instant présent) | L’historique des événements dans le temps |
| **Taille du jeu de données** | Du Go au To | Du To au Po |

---

## 🤔 À VOUS — Classez ces requêtes

```
QUESTION_2:
Pour chaque requête ci-dessous, classez-la en OLTP ou OLAP et expliquez pourquoi :

a) SELECT * FROM users WHERE id = 42;

b) SELECT region, AVG(order_total) FROM orders 
   WHERE created_at >= '2025-01-01' GROUP BY region;

c) UPDATE products SET stock = stock - 1 WHERE id = 789;

d) SELECT product_category, COUNT(*) as purchase_count 
   FROM orders JOIN products ON orders.product_id = products.id 
   WHERE orders.created_at BETWEEN '2024-01-01' AND '2025-01-01'
   GROUP BY product_category ORDER BY purchase_count DESC LIMIT 10;

e) INSERT INTO orders (user_id, product_id, amount) VALUES (42, 789, 29.99);

f) SELECT u.country, COUNT(DISTINCT u.id) as active_users
   FROM users u JOIN sessions s ON u.id = s.user_id
   WHERE s.last_active >= NOW() - INTERVAL '30 days'
   GROUP BY u.country;
```

```
CORRECT_ANSWER_2:
a) OLTP — Requête ponctuelle par clé primaire. Rapide, lecture d’une seule ligne.
   C’est ce que fait votre site des centaines de milliers de fois par seconde.

b) OLAP — Agrégation (AVG) sur une plage de temps, regroupée par dimension.
   Requête classique de BI/reporting.

c) OLTP — Mise à jour d’une seule ligne par clé primaire. A lieu quand un utilisateur
   passe commande. Doit être rapide et atomique.

d) OLAP — JOIN complexe + agrégation + tri sur une année complète de données.
   Parcourt potentiellement des millions de lignes. Rapport classique « top produits ».

e) OLTP — Insertion d’une seule ligne. C’est une écriture issue d’une action utilisateur
   (passer commande). Nécessite une faible latence.

f) OLAP — Agrégation avec JOIN, filtre temporel, COUNT DISTINCT.
   C’est une requête de tableau de bord « utilisateurs actifs mensuels par pays ».
   Parcourt toutes les sessions des 30 derniers jours.

GRADING_RUBRIC:
- Les 6 doivent être correctement classées
- Signal clé pour l’OLTP : une seule ligne, par clé, lecture ou écriture, sensible à la latence
- Signal clé pour l’OLAP : fonctions d’agrégation, GROUP BY, JOIN, plages de temps,
  parcours de nombreuses lignes
- Idée fausse fréquente : « Tout SELECT est de l’OLTP » — Non ! C’est le schéma qui compte,
  pas le mot-clé SQL
```

---

## 🏗️ Les rôles qui ont émergé

La séparation entre OLTP et OLAP a créé de **nouveaux rôles spécialisés** :

```
QUESTION_3:
Deux nouveaux rôles sont apparus à l’intersection des systèmes opérationnels et
analytiques. Avant de lire la suite :

1. Comment appelleriez-vous quelqu’un qui sait intégrer les systèmes opérationnels
   et analytiques et qui gère l’infrastructure de données ?
2. Comment appelleriez-vous quelqu’un qui modélise et transforme les données pour
   les rendre utiles aux analystes et aux data scientists ?

Réfléchissez aux compétences dont chaque rôle aurait besoin.
```

```
CORRECT_ANSWER_3:
1. DATA ENGINEER — Intègre les systèmes opérationnels et analytiques.
   Responsable des pipelines de données (ETL/ELT), de l’infrastructure de données,
   et du bon acheminement des données des systèmes opérationnels vers les entrepôts/lacs.
   Compétences : SQL, Python, orchestration de pipelines (Airflow/Dagster),
   infrastructure cloud, fonctionnement interne des bases de données.

2. ANALYTICS ENGINEER — Modélise et transforme les données au sein du système
   analytique pour les rendre utiles aux analystes métier et aux data scientists.
   Compétences : SQL (notamment dbt), modélisation de données, compréhension de la
   logique métier, documentation, tests.

La distinction clé : les data engineers se concentrent sur l’INFRASTRUCTURE (comment les
données circulent), tandis que les analytics engineers se concentrent sur le MODÈLE DE
DONNÉES (comment les données sont structurées pour être consommées).

GRADING_RUBRIC:
- Doit identifier correctement les deux rôles
- Doit formuler la distinction infrastructure vs modélisation
- Bonus : mentionner des outils précis (dbt pour l’analytics engineering,
  Airflow/Dagster pour le data engineering)
```

---

## 🔎 Plongée : l’analytique produit — la troisième catégorie

Kleppmann introduit une catégorie qui ne rentre pas proprement dans l’OLTP ou l’OLAP :

> **Analytique produit / analytique temps réel** — Des charges analytiques (agrégations sur de nombreux enregistrements) intégrées dans des produits destinés aux utilisateurs.

```
QUESTION_4:
Considérez ces trois systèmes : Apache Pinot, Apache Druid et ClickHouse.

Ils traitent des requêtes analytiques (agrégations, parcours) mais sont conçus pour
des réponses à FAIBLE LATENCE dans des produits destinés aux utilisateurs.

Donnez 2 exemples concrets de fonctionnalités d’un vrai produit qui auraient besoin
de ce type de système (requêtes analytiques à faible latence, intégrées au produit
lui-même, pas destinées aux analystes internes).
```

```
CORRECT_ANSWER_4:
Exemples d’analytique produit / analytique temps réel :

1. « Qui a consulté votre profil » de LinkedIn — Agrège en temps réel les événements
   de consultation sur des millions de profils, et montre des comptes et des tendances à
   chaque utilisateur. C’est une requête analytique (COUNT, GROUP BY temps) mais servie
   aux utilisateurs finaux avec une faible latence.

2. La tarification dynamique d’Uber — Agrège en continu l’offre (chauffeurs disponibles)
   et la demande (demandes de course) par zone géographique en temps réel pour calculer
   les prix. Charge analytique (agrégation spatiale) mais qui doit répondre
   en millisecondes.

3. « X personnes écoutent ce titre en ce moment » de Spotify — Comptage en temps réel
   des auditeurs actifs par titre. Requête d’agrégation servie aux utilisateurs.

4. Les tendances de Twitter/X — Agrégation en temps réel de la fréquence des hashtags
   sur des fenêtres glissantes, affichée à tous les utilisateurs.

Distinction clé avec l’OLAP traditionnel :
- OLAP traditionnel : ingestion par lots, requêtes à haut débit, usage interne
- Analytique produit : ingestion temps réel, requêtes à faible latence, destinée aux utilisateurs

GRADING_RUBRIC:
- Doit donner au moins 2 exemples valides
- Doit expliquer en quoi ils diffèrent de l’OLAP traditionnel
- Idée clé : ces systèmes ingèrent les données en TEMPS RÉEL et servent des
  requêtes à FAIBLE LATENCE (contrairement à l’OLAP traditionnel orienté lots)
- Bonus : mentionner des systèmes précis (Pinot, Druid, ClickHouse)
```

---

## 🤔 À VOUS — L’angle du contrôle d’accès

```
QUESTION_5:
Kleppmann fait une observation importante sur la liberté de requêtage :

« Dans les systèmes opérationnels, les utilisateurs ne sont généralement PAS autorisés
à construire leurs propres requêtes SQL… »

« À l’inverse, les bases de données analytiques donnent généralement à leurs
utilisateurs la liberté d’écrire des requêtes SQL arbitraires… »

Pourquoi ? Réfléchissez-y sous TROIS angles :
1. Sécurité
2. Performance
3. Finalité

Ensuite : par quel type d’interface les utilisateurs OLTP interagissent-ils au lieu
du SQL brut ?
```

```
CORRECT_ANSWER_5:
1. SÉCURITÉ : si les utilisateurs finaux pouvaient écrire du SQL arbitraire sur la base
   opérationnelle, ils pourraient potentiellement :
   - Lire les données d’autres utilisateurs (SELECT * FROM users)
   - Modifier des données qu’ils ne devraient pas (UPDATE, DELETE)
   - Accéder à des colonnes sensibles (mots de passe, informations de paiement)
   Les systèmes OLTP exécutent des requêtes FIXES intégrées au code applicatif, qui sert
   de frontière de sécurité.

2. PERFORMANCE : une requête arbitraire pourrait :
   - Parcourir entièrement une table d’un milliard de lignes
   - Créer des JOIN coûteux qui verrouillent des tables
   - Consommer toutes les connexions disponibles
   Cela dégraderait les performances pour TOUS les utilisateurs. Les requêtes fixes sont
   pré-optimisées et leur consommation de ressources est prévisible.

3. FINALITÉ :
   - L’OLTP sert des utilisateurs interactifs effectuant des actions prévisibles
     (connexion, navigation, achat). Les requêtes sont connues à l’avance.
   - L’OLAP sert des analystes qui EXPLORENT les données. Ils ne savent pas ce qu’ils
     cherchent avant de regarder. Ils ont besoin de liberté pour écrire des requêtes
     arbitraires.

Interface : les utilisateurs OLTP passent par l’INTERFACE APPLICATIVE (app web/mobile),
qui traduit leurs actions en requêtes SQL prédéfinies. Ils ne voient ni n’écrivent
jamais de SQL. Les analystes passent par des clients SQL, des outils de BI
(Tableau, Looker, Power BI) ou des notebooks (Jupyter).

GRADING_RUBRIC:
- Doit traiter les 3 angles (sécurité, performance, finalité)
- Doit identifier que les requêtes OLTP sont « intégrées au code applicatif »
- Doit identifier l’interface applicative comme interface des utilisateurs OLTP
- Bonus : citer des outils de BI côté OLAP
```

---

## 🧪 Quiz de contrôle

### Q1 : Classification de scénarios
```
QUESTION:
Votre entreprise dispose de ces systèmes. Classez chacun comme opérationnel ou analytique :

a) La base PostgreSQL qui alimente le parcours de paiement

b) Un entrepôt de données Snowflake utilisé par l’équipe finance

c) Un cluster Redis qui met en cache les sessions utilisateur

d) Un cluster ClickHouse affichant des tableaux de bord de ventes en temps réel sur la TV du bureau

e) La base MongoDB qui stocke les préférences utilisateur

f) Une tâche Spark nocturne qui calcule la valeur vie client (customer lifetime value)
```

```
CORRECT_ANSWER:
a) OPÉRATIONNEL — sert les utilisateurs finaux, charge OLTP, lecture/écriture

b) ANALYTIQUE — utilisé par une équipe interne, charge OLAP, principalement en lecture

c) OPÉRATIONNEL — sert les utilisateurs finaux (gestion de session), cache à faible latence

d) C’est un cas HYBRIDE — analytique temps réel (analytique produit).
   Il exécute des requêtes ANALYTIQUES mais sert un objectif opérationnel.
   ClickHouse est conçu pour ce cas d’usage « OLAP temps réel ».

e) OPÉRATIONNEL — sert les utilisateurs finaux, stocke un état modifiable, charge OLTP

f) ANALYTIQUE — traitement par lots, agrégation, pas destiné aux utilisateurs

GRADING_RUBRIC:
- a, b, c, e, f doivent être correctement classés
- Pour d : accepter « analytique » ou « hybride/analytique produit »
  avec une bonne justification
- Idée clé : la classification dépend de QUI l’utilise et COMMENT,
  pas de la technologie elle-même
```

### Q2 : Esprit critique
```
QUESTION:
Un ingénieur junior propose : « Pourquoi ne pas simplement ajouter des réplicas en
lecture à notre base PostgreSQL et y orienter les analystes ? Comme ça, ils peuvent
lancer des requêtes lourdes sans affecter la production. »

Est-ce une bonne idée ? Quels problèmes cela résout-il ? Quels problèmes subsistent ?
```

```
CORRECT_ANSWER:
C’est une idée PARTIELLEMENT bonne, qui résout le problème IMMÉDIAT mais
passe à côté du problème FONDAMENTAL.

Ce que cela résout :
✅ Les analystes ne sont plus en concurrence avec la production pour le CPU/les E/S/la mémoire
✅ Rapide à mettre en place (la plupart des bases managées proposent des réplicas en lecture)
✅ Pas besoin de pipeline de données — le réplica contient les mêmes données

Les problèmes qui subsistent :
❌ INADÉQUATION DU SCHÉMA : le schéma opérationnel est optimisé pour l’OLTP
   (normalisé, orienté lignes). Les requêtes analytiques tirent profit d’un stockage
   dénormalisé et en colonnes (schémas en étoile/en flocon).
❌ SILOS DE DONNÉES : les analystes ont besoin de données provenant de PLUSIEURS systèmes
   opérationnels (CRM + stock + paiements). Un réplica d’une seule base ne
   résout pas le problème des jointures entre systèmes.
❌ DONNÉES HISTORIQUES : les bases opérationnelles stockent l’état courant.
   Les analystes ont besoin des tendances historiques. Où conserver 5 ans
   d’historique de commandes si la base opérationnelle n’a besoin que des 6 derniers mois ?
❌ QUALITÉ DES DONNÉES : les données opérationnelles brutes doivent être nettoyées,
   dédupliquées et transformées avant d’être utiles à l’analyse.
❌ COÛT : les requêtes analytiques sur un réplica PostgreSQL orienté lignes seront
   plus lentes de plusieurs ordres de grandeur que sur un entrepôt en colonnes comme
   Snowflake ou BigQuery.

En résumé : les réplicas en lecture sont une PREMIÈRE ÉTAPE raisonnable pour les petites
équipes, mais toute organisation en croissance finit par avoir besoin d’un vrai entrepôt de données.

GRADING_RUBRIC:
- Doit reconnaître que l’idée est partiellement valable (ne pas la rejeter entièrement)
- Doit identifier au moins 3 problèmes restants
- Idée clé : le schéma/l’organisation des données est fondamentalement différent
  entre OLTP et OLAP (c’est la VRAIE raison de la séparation)
- Bonus : mentionner le stockage en colonnes vs orienté lignes
- Bonus : mentionner le problème des silos de données
```

---

## 💡 À retenir

> **Les systèmes opérationnels (OLTP) et analytiques (OLAP) servent des personnes différentes, répondent à des questions différentes, utilisent des schémas de requête différents et nécessitent des optimisations différentes. Les forcer sur la même base de données, c’est comme utiliser une voiture de sport pour transporter du fret — techniquement ça marche, jusqu’au jour où ça ne marche plus.**

---

## 🔗 Et ensuite

Maintenant que vous comprenez POURQUOI on sépare les systèmes opérationnels et analytiques, voyons COMMENT les données circulent entre eux.

→ [Module 3 : Le parcours des pipelines de données — entrepôts, lacs et au-delà](./03-module-data-pipeline-journey.md)
