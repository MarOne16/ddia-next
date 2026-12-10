# Module 10 : Chapitre 1 — Évaluation finale

## 🎯 Objectif
Il s’agit d’un examen complet, fondé sur des scénarios, couvrant TOUS les compromis du chapitre 1. Aucun indice ici — seulement des situations réalistes qui demandent votre jugement. Chaque scénario teste plusieurs concepts à la fois.

---

## 📋 Structure de l’évaluation

- **6 scénarios**, de complexité croissante
- **Durée estimée :** 30 à 45 minutes
- **Notation :** chaque scénario dispose d’une grille d’évaluation pour le LLM
- **Critère de réussite :** démontrer votre compréhension des compromis (pas seulement donner les « bonnes réponses »)

---

## Scénario 1 : l’architecture de la startup
**Difficulté : ⭐⭐**

```
QUESTION:
Vous êtes l’ingénieur fondateur d’une nouvelle startup fintech. Vous avez :
- 3 ingénieurs (vous compris)
- Un frontend React
- Le métier : des paiements entre particuliers (pensez à Venmo / Lydia)
- Utilisateurs attendus la 1re année : 10 000
- Transactions attendues : 500/jour
- Exigence réglementaire : conserver les données financières pendant 7 ans
- Obligation de conformité au RGPD (utilisateurs européens)
- Budget : 5 000 $/mois pour l’infrastructure

Concevez l’architecture de données initiale. Plus précisément :
1. Quelle(s) base(s) de données utiliseriez-vous et pourquoi ?
2. Cloud ou auto-hébergement ?
3. Distribué ou mono-nœud ?
4. Comment gérez-vous l’obligation de conservation de 7 ans ?
5. Comment gérez-vous les demandes d’effacement RGPD compte tenu de l’obligation de 7 ans ?
6. Avez-vous déjà besoin d’un entrepôt de données ?

Justifiez chaque décision.
```

```
CORRECT_ANSWER:
ARCHITECTURE RECOMMANDÉE :

1. BASE DE DONNÉES : un seul PostgreSQL (managé, par ex. RDS ou Cloud SQL)
   - Le modèle relationnel est parfait pour les transactions financières (garanties
     ACID, intégrité référentielle)
   - 500 transactions/jour, c’est dérisoire — PostgreSQL en gère des millions
   - 10 000 utilisateurs × 7 ans de données ≈ quelques Go — une seule machine
     suffit largement

2. CLOUD (services managés)
   - 3 ingénieurs ne peuvent pas se permettre de gérer l’infrastructure
   - Un budget de 5 000 $/mois suffit largement pour un PostgreSQL managé + des
     services cloud de base
   - Le délai de mise sur le marché compte plus que l’optimisation des coûts à ce stade
   - À utiliser : PostgreSQL managé, Redis managé (si nécessaire pour les sessions),
     S3 pour le stockage de documents

3. MONO-NŒUD avec un réplica de secours
   - 500 transactions/jour ne justifient PAS la distribution
   - Un réplica de secours assure le basculement pour la disponibilité
   - Envisager un déploiement multi-AZ pour la reprise après sinistre

4. CONSERVATION DE 7 ANS :
   - Garder toutes les transactions dans PostgreSQL (le volume est minuscule)
   - Envisager un partitionnement par année pour faciliter la gestion
   - Archiver les anciennes partitions vers un stockage moins cher (S3) après 2 ans
     si le coût devient un sujet (ce ne sera pas le cas à cette échelle)

5. RGPD vs CONSERVATION DE 7 ANS (le point difficile) :
   - Ces exigences ENTRENT EN CONFLIT : le RGPD dit « supprimer sur demande »,
     la réglementation financière dit « conserver 7 ans »
   - Résolution : la réglementation financière prime généralement sur le RGPD pour
     les enregistrements de transactions (l’article 17(3)(b) du RGPD exempte les
     obligations légales)
   - MAIS : vous devez supprimer toutes les données NON REQUISES LÉGALEMENT (profil,
     historique de navigation, préférences marketing)
   - Vous devez ANONYMISER les enregistrements financiers conservés (retirer les données
     personnelles, garder les montants et les dates des transactions)
   - Consultez un juriste — c’est une décision juridique, pas seulement technique

6. ENTREPÔT DE DONNÉES : NON, pas encore.
   - 10 000 utilisateurs et 500 transactions/jour → l’analytique peut tourner directement
     sur PostgreSQL (ou sur un réplica en lecture)
   - Ajouter un entrepôt quand vous aurez plusieurs sources de données à combiner
     OU quand les requêtes analytiques commenceront à impacter la production
   - À réévaluer à 100 000 utilisateurs ou à l’embauche d’un data analyst

ESTIMATION DU COÛT TOTAL :
- PostgreSQL managé (db.r5.large) : ~400 $/mois
- Redis managé (cache.t3.small) : ~50 $/mois
- Stockage S3 : ~10 $/mois
- EC2 pour l’application (2 × t3.medium) : ~120 $/mois
- Total : ~580 $/mois (bien en deçà du budget de 5 000 $)

GRADING_RUBRIC:
- Doit choisir PostgreSQL ou une base ACID similaire (pas de NoSQL
  pour des données financières)
- Doit recommander le cloud (3 ingénieurs ne peuvent pas auto-héberger)
- Doit recommander le mono-nœud (pas de distribution pour 500 transactions/jour)
- Doit identifier le conflit RGPD vs conservation
- Doit mentionner l’exemption légale pour les enregistrements financiers
- Doit dire « pas d’entrepôt pour l’instant »
- Idée clé : le compromis RGPD vs conservation est la partie la plus intéressante
  de ce scénario
- Pénalité : sur-ingénierie (Kafka, microservices, lac de données pour 500 transactions/jour)
```

---

## Scénario 2 : la crise de croissance
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Trois ans plus tard. La startup fintech du scénario 1 compte désormais :
- 80 ingénieurs répartis en 8 équipes
- 5 millions d’utilisateurs
- 200 000 transactions/jour
- Une base PostgreSQL qui ralentit sous la charge
- Des analystes qui se plaignent de ne pas pouvoir lancer de rapports sans affecter la production
- Une équipe data science qui veut construire des modèles de détection de fraude
- Des utilisateurs dans 20 pays (RGPD, CCPA et réglementations locales)

Que faut-il changer ? Décrivez :
1. Quels changements d’architecture sont nécessaires ?
2. Quels nouveaux systèmes faut-il introduire ?
3. Faut-il passer du monolithe aux microservices ?
4. À quoi ressemble désormais le pipeline de données ?
5. Quelles sont les nouvelles préoccupations d’exploitation ?
```

```
CORRECT_ANSWER:
ÉVOLUTION DE L’ARCHITECTURE :

1. BASE DE DONNÉES :
   - Garder PostgreSQL comme système de référence pour les données financières essentielles
   - Ajouter des réplicas en lecture pour absorber la charge de lecture de l’API
   - Envisager un sharding par user_id si le volume d’écriture dépasse la capacité
     d’un seul nœud (200 000 transactions/jour passent probablement encore sur un nœud)
   - Ajouter un pool de connexions (PgBouncer)

2. NOUVEAUX SYSTÈMES À INTRODUIRE :
   - ENTREPÔT DE DONNÉES (Snowflake/BigQuery) : pour que les analystes lancent leurs rapports
     sans toucher à la production
   - LAC DE DONNÉES (S3 + Parquet) : pour que les data scientists accèdent aux données brutes
     pour entraîner des modèles de ML
   - PIPELINE ETL (Airflow/Dagster + dbt) : pour déplacer les données de PostgreSQL
     → entrepôt/lac
   - PIPELINE DE STREAMING (Kafka + CDC) : pour la détection de fraude en temps réel
     (impossible d’attendre un ETL par lots — il faut détecter la fraude en temps réel)
   - COUCHE DE CACHE (Redis) : pour les chemins de lecture à fort trafic
   - RECHERCHE (si besoin) : pour la recherche de transactions et de clients

3. MICROSERVICES : OUI, maintenant c’est pertinent.
   - 80 ingénieurs en 8 équipes → les équipes ont besoin de déploiements indépendants
   - Découpage suggéré :
     - Service de paiements (transactions financières essentielles)
     - Service utilisateurs (profils, authentification)
     - Service conformité (KYC, LCB-FT, RGPD)
     - Service de notifications (e-mails, push)
     - Service analytique (tableaux de bord internes)
     - Service de détection de fraude (scoring en temps réel)
   - Chaque service a sa propre base de données

4. PIPELINE DE DONNÉES :
   Bases opérationnelles → CDC (Debezium/Kafka) → lac de données (S3)
   Lac de données → dbt → entrepôt de données (Snowflake)
   Entrepôt de données → outils de BI (pour les analystes)
   Lac de données → Spark/Python (pour les data scientists)
   Modèle de fraude → reverse ETL → service de détection de fraude (production)

5. NOUVELLES PRÉOCCUPATIONS D’EXPLOITATION :
   - Déploiement multi-régions (20 pays, localisation des données)
   - Tracing distribué (OpenTelemetry à travers les microservices)
   - Gouvernance des données (qui peut accéder à quelles données)
   - Pipeline d’effacement RGPD (doit se propager à tous les systèmes)
   - Optimisation des coûts (la facture cloud sera bien plus élevée)
   - SRE/astreinte pour chaque équipe de service
   - Versionnement des API et rétrocompatibilité

GRADING_RUBRIC:
- Doit introduire un entrepôt de données pour isoler les analystes
- Doit introduire un lac de données ou équivalent pour la data science
- Doit recommander les microservices avec une justification valable liée aux équipes
- Doit traiter la détection de fraude en temps réel (streaming)
- Doit mentionner la localisation des données comme enjeu multi-pays
- Doit décrire l’architecture du pipeline de données
- Idée clé : la même entreprise qui n’aurait pas dû utiliser de microservices
  à 3 ingénieurs en a MAINTENANT besoin à 80 ingénieurs
```

---

## Scénario 3 : la crise des coûts cloud
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Votre entreprise reçoit sa facture AWS trimestrielle : 2,4 millions de dollars (contre
1,8 million le trimestre précédent). Le CFO exige une réduction des coûts de 30 %.

Votre infrastructure :
- 200 instances EC2 (mélange d’instances à la demande et réservées)
- 500 To dans S3
- RDS PostgreSQL (db.r5.4xlarge) pour la production
- Un cluster ElastiCache Redis
- Un entrepôt de données Snowflake (400 000 $/trimestre à lui seul)
- Un cluster Kafka MSK
- Plus de 50 fonctions Lambda

Proposez un plan de réduction des coûts. Pour chaque recommandation :
1. Que changeriez-vous ?
2. Combien cela pourrait-il faire économiser (pourcentage approximatif) ?
3. Quels risques ce changement introduit-il ?
```

```
CORRECT_ANSWER:
PLAN DE RÉDUCTION DES COÛTS :

1. REDIMENSIONNER LES INSTANCES EC2 (économie ~15-25 %) :
   - Auditer l’utilisation des instances (beaucoup sont probablement utilisées à < 30 %)
   - Réduire les instances surdimensionnées
   - Convertir les instances à la demande en instances réservées (engagement d’1 an =
     30-40 % d’économie) ou en savings plans
   - Utiliser des instances spot pour les charges tolérantes aux pannes (traitement par lots)
   Risque : un sous-dimensionnement peut causer des problèmes de performance aux pics de charge

2. POLITIQUES DE CYCLE DE VIE S3 (économie ~5-10 % du stockage) :
   - Déplacer les données rarement consultées vers S3 Infrequent Access (~40 % moins cher)
   - Déplacer les données d’archive vers S3 Glacier (~80 % moins cher)
   - Supprimer les données ayant dépassé leur durée de conservation obligatoire
   - Activer l’intelligent tiering pour les profils d’accès imprévisibles
   Risque : la récupération depuis Glacier prend des heures — inadapté aux données chaudes

3. OPTIMISATION DE SNOWFLAKE (économie ~30-50 % de la facture Snowflake = 120-200 k$) :
   - Auditer la taille des warehouses (les analystes utilisent souvent du XXL quand du S suffit)
   - Mise en veille automatique des warehouses après 5 minutes d’inactivité
   - Optimiser les requêtes (supprimer les SELECT *, ajouter des filtres adaptés)
   - Utiliser des clés de clustering pour réduire les données parcourues
   - Envisager une tarification à capacité réservée
   Risque : des warehouses plus petits = des requêtes plus lentes pour les analystes

4. OPTIMISATION DES LAMBDA (économie ~10-20 % des coûts Lambda) :
   - Réduire la mémoire allouée aux fonctions surdimensionnées
   - Augmenter la taille des lots pour les fonctions de traitement d’événements
   - Migrer les fonctions Lambda à fort volume vers des conteneurs (Fargate ou ECS),
     qui peuvent être moins chers à fort volume
   Risque : les conteneurs exigent plus de gestion opérationnelle

5. OPTIMISATION DES TRANSFERTS DE DONNÉES (souvent négligée) :
   - Auditer les sorties inter-régions et vers Internet (AWS facture les données SORTANTES)
   - Utiliser des VPC endpoints pour éviter les frais de NAT Gateway
   - Utiliser CloudFront pour le contenu cachable (moins cher que l’accès direct à S3)
   Risque : nécessite des changements d’architecture

6. NETTOYAGE DES RESSOURCES INUTILISÉES :
   - Supprimer les volumes EBS non attachés
   - Libérer les Elastic IP inutilisées
   - Nettoyer les anciens snapshots et AMI
   - Arrêter les environnements de test qui tournent 24 h/24
   Risque : minime — il faut juste auditer soigneusement

ÉCONOMIES TOTALES ESTIMÉES : 25-40 % (~600 000 à 960 000 $/trimestre)

GRADING_RUBRIC:
- Doit proposer au moins 5 mesures précises de réduction des coûts
- Doit inclure le redimensionnement ET les instances réservées
- Doit inclure l’optimisation de Snowflake (c’est le plus gros poste unique)
- Doit inclure les politiques de cycle de vie S3
- Doit identifier les risques de chaque changement
- Idée clé : « l’optimisation des performances devient de l’optimisation des coûts »
  (Kleppmann)
- Bonus : mentionner les coûts de transfert de données/egress
```

---

## Scénario 4 : l’énigme du système de référence
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
Vous avez ce flux de données en production :

Users → API → PostgreSQL (primary DB)
                   ↓ (CDC via Debezium)
                 Kafka
              ↙    ↓    ↘
         Redis   Elastic   Snowflake
        (cache)  (search)  (analytics)

Un bug dans le connecteur Debezium lui a fait perdre silencieusement des événements
pendant 6 heures la nuit dernière. Pendant ces 6 heures :
- 50 000 nouveaux utilisateurs se sont inscrits
- 200 000 commandes ont été passées
- 10 000 produits ont été mis à jour

PostgreSQL contient maintenant les bonnes données, mais Redis, Elasticsearch et
Snowflake ont tous 6 heures de mises à jour manquantes.

1. Comment détectez-vous que c’est arrivé ? (C’était « silencieux »)
2. Comment rétablissez-vous CHACUN des trois systèmes dérivés ?
3. Comment empêchez-vous que cela se reproduise ?
4. L’incohérence de quel système est la plus critique à corriger en premier ?
```

```
CORRECT_ANSWER:
1. DÉTECTION :
   - Surveiller l’écart entre la position du WAL PostgreSQL et l’offset du consommateur
     Kafka (Debezium suit cette information)
   - Réconciliation du nombre de lignes : comparer périodiquement les comptes entre
     PostgreSQL et les systèmes dérivés
   - Vérifications canary : écrire un enregistrement de test connu et vérifier qu’il apparaît
     dans tous les systèmes en aval dans le délai attendu
   - Alertes sur l’état/la santé du connecteur Debezium
   - Signalements d’utilisateurs : « Je viens de m’inscrire mais la recherche ne me trouve pas »

2. RÉTABLISSEMENT :
   Redis (cache) :
   - LE PLUS FACILE — vider simplement le cache. Il se reconstruira au fil des accès
     des utilisateurs (pattern cache-aside).
   - Ou : fixer des TTL courts pour que les entrées obsolètes expirent naturellement.
   - Délai : quelques minutes.

   Elasticsearch :
   - Réindexer depuis PostgreSQL pour la fenêtre de temps concernée.
   - Exécuter : SELECT * FROM users WHERE created_at > 'il y a 6 heures'
     → indexation en masse dans Elasticsearch.
   - Idem pour les commandes et les produits.
   - Délai : 30 à 60 minutes pour 260 000 enregistrements.

   Snowflake :
   - Relancer le rattrapage ETL/CDC pour la fenêtre de 6 heures manquée.
   - Interroger PostgreSQL pour tous les changements de cette fenêtre et les charger dans
     Snowflake.
   - Relancer tous les modèles dbt qui dépendent des données concernées.
   - Délai : 1 à 2 heures.

3. PRÉVENTION :
   - Surveiller la santé du connecteur Debezium avec des alertes (PagerDuty/Slack)
   - Suivre les métriques de retard du CDC (retard d’offset, débit d’événements)
   - Mettre en place des contrôles de qualité des données de bout en bout (tâches de réconciliation)
   - Ajouter des dead letter queues pour les événements en échec
   - Tester régulièrement les procédures de basculement et de reprise
   - Envisager la supervision intégrée de Kafka Connect

4. PRIORITÉ (quoi corriger en premier) :

   a) Cache Redis — à corriger EN PREMIER car il affecte directement l’expérience
      utilisateur (les nouveaux utilisateurs ne peuvent pas se connecter si leur profil n’est pas
      en cache, même si idéalement un défaut de cache retombe sur PostgreSQL)

   b) Elasticsearch — à corriger EN DEUXIÈME car la fonctionnalité de recherche est
      dégradée (nouveaux utilisateurs et produits introuvables)

   c) Snowflake — à corriger EN DERNIER car l’analytique tolère un délai
      (les analystes ne remarqueront un trou de 6 heures qu’avec leurs rapports du matin)

   EN RÉALITÉ : si le cache retombe sur PostgreSQL (pattern cache-aside),
   l’incohérence du cache n’affecte pas du tout les utilisateurs.
   Dans ce cas : corriger Elasticsearch en premier.

GRADING_RUBRIC:
- Doit proposer un mécanisme de détection
- Doit décrire le rétablissement des TROIS systèmes
- Doit prioriser correctement selon l’impact utilisateur
- Doit proposer des mesures de prévention
- Idée clé : le cache est le plus facile à corriger (il suffit de le vider) ;
  le système analytique est le moins urgent
- Bonus : mentionner qu’un cache-aside bien fait rend l’incohérence du cache
  transparente
- Bonus : mentionner les tâches de réconciliation
```

---

## Scénario 5 : l’entretien de revue d’architecture
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
C’est une question de type entretien. Répondez comme vous le feriez lors d’un
entretien pour un poste de data engineer senior.

« Décrivez-moi comment les données circulent dans une entreprise e-commerce moderne,
depuis le moment où un utilisateur clique sur “Acheter maintenant” jusqu’au moment où le
CEO voit “Chiffre d’affaires T1” sur son tableau de bord. Couvrez chaque système que
les données traversent, le rôle de chacun, et les compromis
de cette architecture. »

Prenez votre temps et soyez exhaustif.
```

```
CORRECT_ANSWER:
LE PARCOURS COMPLET DES DONNÉES :

1. L’UTILISATEUR CLIQUE SUR « ACHETER MAINTENANT » → Frontend
   - L’app React/mobile envoie une requête POST à l’API backend
   - C’est le début d’une TRANSACTION

2. SERVEUR D’API → code applicatif (sans état)
   - Valide la requête (authentification, autorisation, validation des entrées)
   - Vérifie le stock (lecture dans la base ou le cache)
   - Calcule le prix, applique les remises
   - C’est le BACKEND — du code applicatif sans état

3. ÉCRITURE DANS LE SYSTÈME DE RÉFÉRENCE → PostgreSQL (OLTP)
   - BEGIN TRANSACTION
   - INSERT INTO orders (user_id, product_id, amount, ...)
   - UPDATE inventory SET stock = stock - 1 WHERE product_id = ...
   - COMMIT
   - C’est le SYSTÈME DE RÉFÉRENCE des commandes
   - Caractéristiques : requête ponctuelle, faible latence, garanties ACID

4. MISE À JOUR DU CACHE → Redis
   - Invalider le stock en cache
   - Mettre à jour les commandes récentes de l’utilisateur en cache
   - Ce sont des DONNÉES DÉRIVÉES — pour optimiser les performances de lecture

5. ÉMISSION D’UN ÉVÉNEMENT → Kafka (via CDC ou un événement applicatif)
   - Un événement « order_placed » est publié dans un topic Kafka
   - Il contient : order_id, user_id, product_id, amount, timestamp
   - Cela déclenche le flux de données ASYNCHRONE

6. CONSOMMATEURS TEMPS RÉEL (traitement de flux) :

   a) Service de détection de fraude
      - Consomme l’événement en temps réel
      - Vérifie des schémas (montant inhabituel, nouvel appareil, achats rapprochés)
      - En cas de suspicion : signaler la commande, éventuellement bloquer le paiement
      - Utilise de l’ANALYTIQUE PRODUIT (OLAP temps réel comme ClickHouse/Druid)

   b) Service de notifications
      - Envoie l’e-mail de confirmation de commande
      - Déclenche une notification push

   c) Mise à jour de l’index de recherche (Elasticsearch)
      - Met à jour l’historique de commandes de l’utilisateur dans l’index de recherche
      - DONNÉES DÉRIVÉES

7. ETL → lac de données (S3)
   - Le CDC diffuse les événements de commande vers S3 sous forme de fichiers Parquet
   - Les événements bruts sont conservés sous leur forme d’origine (principe du sushi)
   - C’est le LAC DE DONNÉES — schéma à la lecture, format flexible

8. TRANSFORMATION → dbt / pipeline de données (ELT)
   - Les modèles dbt transforment les événements bruts en modèles analytiques :
     - fact_orders (une ligne par commande)
     - dim_users (attributs des utilisateurs)
     - dim_products (attributs des produits)
     - agg_daily_revenue (chiffre d’affaires quotidien pré-calculé par région)
   - C’est le schéma de l’ENTREPÔT DE DONNÉES (schéma en étoile)

9. CHARGEMENT → Snowflake/BigQuery (OLAP)
   - Les données transformées sont chargées dans l’entrepôt de données
   - Optimisé pour les requêtes analytiques (stockage en colonnes, parcours parallèle)
   - C’est le SYSTÈME ANALYTIQUE

10. TABLEAU DE BORD DU CEO → Tableau/Looker
    - Se connecte à Snowflake
    - Exécute : SELECT region, SUM(amount) FROM fact_orders
      WHERE quarter = 'Q1' GROUP BY region;
    - C’est de l’OLAP : une requête d’agrégation sur des millions de lignes
    - Le CEO voit « Chiffre d’affaires T1 : 12,4 M$ »

COMPROMIS DE CETTE ARCHITECTURE :
- COHÉRENCE vs LATENCE : le tableau de bord du CEO peut être en retard sur la réalité
  de quelques minutes/heures (cohérence à terme du pipeline ETL)
- COMPLEXITÉ vs SPÉCIALISATION : on utilise plus de 6 systèmes car chacun est
  optimisé pour sa tâche, mais l’intégration est complexe
- COÛT vs PERFORMANCE : les services cloud sont élastiques mais chers ;
  l’auto-hébergement est moins cher mais exige de l’expertise
- DUPLICATION DES DONNÉES vs PERFORMANCE : les mêmes données de commande existent dans
  PostgreSQL, Redis, Elasticsearch, S3 et Snowflake — redondantes
  mais nécessaires aux caractéristiques de performance de chaque système
- BRUT vs TRANSFORMÉ : on garde les données brutes (principe du sushi) ET
  les données transformées — plus de stockage, mais une flexibilité maximale

GRADING_RUBRIC:
- Doit retracer le flux complet du clic au tableau de bord
- Doit identifier au moins 5 systèmes (base de données, cache, flux d’événements,
  entrepôt, outil de BI)
- Doit distinguer correctement système de référence et données dérivées
- Doit distinguer OLTP et OLAP
- Doit mentionner l’ETL/le pipeline de données
- Doit formuler au moins 3 compromis
- Idée clé : c’est une VRAIE architecture, pas un exercice de manuel
- Bonus : mentionner la détection de fraude comme cas d’usage du traitement de flux
- Bonus : mentionner le principe du sushi pour la conservation des données brutes
```

---

## Scénario 6 : le compromis difficile
**Difficulté : ⭐⭐⭐⭐⭐**

```
QUESTION:
Vous êtes architecte data dans une entreprise de e-santé qui propose
une application de suivi de la santé mentale. Vous collectez :
- Des notes d’humeur quotidiennes
- Des entrées de journal (texte libre sur l’état émotionnel de l’utilisateur)
- Des journaux de prise de médicaments
- Des notes de séances de thérapie (synchronisées depuis le système du thérapeute)
- Des données de sommeil (via l’intégration d’objets connectés)

L’équipe produit veut :

a) Construire une fonctionnalité d’IA qui détecte les signes précoces de dépression en
   analysant les tendances d’humeur + le texte du journal + les schémas de sommeil

b) Conserver toutes les données pendant 10 ans pour de la recherche longitudinale en santé

c) Vendre des enseignements anonymisés et agrégés à des laboratoires pharmaceutiques

d) Se conformer au RGPD et à HIPAA (réglementation américaine sur les données de santé)

Analysez cela sous TOUS les angles couverts dans le chapitre 1 :
1. Architecture système (OLTP, OLAP, pipeline de données)
2. Cloud vs auto-hébergement pour des données de santé
3. Considérations distribué vs mono-nœud
4. Système de référence vs données dérivées
5. Enjeux juridiques et éthiques
6. Les compromis que vous présenteriez au CEO

C’est une question ouverte. Il n’y a pas de réponse unique —
la qualité de votre RAISONNEMENT compte plus que la conclusion.
```

```
CORRECT_ANSWER:
Cette question est volontairement complexe et multidimensionnelle. Une bonne réponse
traite les 6 domaines :

1. ARCHITECTURE SYSTÈME :
   OLTP : le backend de l’application (comptes utilisateurs, saisies quotidiennes, journaux
   de médicaments). PostgreSQL ou une base ACID similaire.
   OLAP : le système d’IA/analytique. Séparé des données opérationnelles.
   Utilise un entrepôt ou un lac pour l’entraînement des modèles et la recherche.
   Pipeline : CDC → lac de données (chiffré) → pipeline d’entraînement ML →
   déploiement du modèle (reverse ETL)

   CRITIQUE : les entrées de journal sont du texte non structuré → un lac de données est
   plus adapté qu’un entrepôt pour le traitement du langage naturel.

2. CLOUD VS AUTO-HÉBERGEMENT :
   HIPAA impose des contrôles spécifiques :
   - Les données doivent être chiffrées au repos et en transit
   - Les accès doivent être journalisés et audités
   - Des Business Associate Agreements (BAA) sont nécessaires avec les fournisseurs

   Recommandation : utiliser des services cloud conformes HIPAA (AWS GovCloud,
   Azure for Government, ou des fournisseurs signant des BAA). Auto-héberger des données
   de santé exige une expertise de sécurité considérable.

   MAIS : tenir compte de la juridiction — certains pays exigent que les données de santé
   restent sur le territoire national (en France, par exemple, l’hébergement certifié HDS).

3. DISTRIBUÉ VS MONO-NŒUD :
   Pour une application de santé mentale, un seul nœud suffit probablement, sauf si :
   - Les utilisateurs sont dans le monde entier (multi-régions nécessaire pour la latence et la localisation des données)
   - Le pipeline d’entraînement ML nécessite du calcul distribué (Spark)

   La charge opérationnelle (saisies d’humeur quotidiennes) est légère.
   Ne distribuez pas inutilement.

4. SYSTÈME DE RÉFÉRENCE VS DONNÉES DÉRIVÉES :
   Systèmes de référence :
   - Comptes utilisateurs, entrées de journal, notes d’humeur, journaux de médicaments
   - Ce sont les données PRIMAIRES — saisies par les utilisateurs

   Données dérivées :
   - Scores de risque de dépression (sortie du modèle de ML)
   - Jeux de données de recherche agrégés
   - Enseignements anonymisés pour les laboratoires
   - Données de tableau de bord en cache

   CLÉ : le modèle de ML relève des données dérivées. Si vous supprimez les données
   d’un utilisateur (RGPD), le modèle peut devoir être ré-entraîné.

5. ENJEUX JURIDIQUES ET ÉTHIQUES — LA PARTIE LA PLUS DIFFICILE :

   a) Détection de la dépression par IA : qui est responsable si l’IA MANQUE un signe
      et qu’un utilisateur se fait du mal ? Et si l’IA produit un FAUX POSITIF
      et cause une anxiété inutile ? L’AI Act européen pourrait classer cela comme
      « IA à haut risque », exigeant une documentation et des tests approfondis.

   b) Conservation de 10 ans : le RGPD dit « pas plus longtemps que nécessaire ». 10 ans
      sont-ils « nécessaires » pour la recherche en santé ? Il faut une base légale
      (par ex. l’exemption pour la recherche scientifique de l’article 89 du RGPD).

   c) Vente aux laboratoires : le RGPD exige un CONSENTEMENT EXPLICITE pour tout usage
      au-delà de la finalité initiale. Des données « anonymisées » peuvent être
      ré-identifiables (surtout des données de santé mentale + horodatages).
      C’est éthiquement contestable, même si c’est légalement permis.

   d) Les entrées de journal sont EXTRÊMEMENT sensibles : du texte sur des pensées
      suicidaires, des traumatismes, des abus. Une fuite serait dévastatrice.
      Le chiffrement est obligatoire, mais même des données chiffrées restent exposées.

   e) Notes de séances de thérapie : elles bénéficient de protections juridiques SUPPLÉMENTAIRES
      (secret professionnel du psychothérapeute). Les stocker dans votre système
      n’est peut-être pas légal dans toutes les juridictions.

6. COMPROMIS POUR LE CEO :

   « Voici ce que je présenterais :

   Nous POUVONS construire la fonctionnalité d’IA, MAIS :
   - Elle exige des tests rigoureux et une évaluation de la responsabilité
   - Il nous faut un processus de validation clinique avant le déploiement
   - Nous devrions commencer par l’humeur/le sommeil (moins sensibles) avant d’ajouter
     l’analyse du texte du journal

   Nous POUVONS conserver les données 10 ans, MAIS :
   - Il nous faut une base légale (exemption pour la recherche)
   - Nous devons offrir aux utilisateurs des options de suppression granulaires
   - Nous devons chiffrer par utilisateur pour la conformité RGPD

   Nous NE DEVRIONS PAS vendre aux laboratoires pharmaceutiques, PARCE QUE :
   - Le risque pour la réputation dépasse de loin les revenus
   - Des données de santé mentale « anonymisées » peuvent être ré-identifiées
   - Cela détruirait la confiance des utilisateurs, notre actif principal
   - Un seul gros titre : “Une appli de santé mentale vend vos données de dépression
     aux géants pharmaceutiques” mettrait fin à l’entreprise

   L’architecture doit donner la priorité à :
   1. La sécurité (chiffrement partout, contrôle d’accès, journaux d’audit)
   2. La protection de la vie privée dès la conception (minimisation des données, local-first si possible)
   3. Le contrôle par l’utilisateur (export facile des données, suppression, gestion du consentement)
   4. La simplicité (pas de sur-ingénierie — commencer petit, ajouter de la complexité
      quand le besoin est avéré) »

GRADING_RUBRIC:
- Doit traiter les 6 domaines
- Doit identifier les risques éthiques de la vente de données de santé mentale
- Doit mentionner les exigences HIPAA et RGPD
- Doit recommander de NE PAS vendre de données aux laboratoires (ou au minimum
  le signaler comme à haut risque)
- Doit identifier les entrées de journal comme particulièrement sensibles
- Doit relier les exigences juridiques aux décisions d’architecture
- Idée clé : dans la e-santé, les contraintes éthiques et juridiques PILOTENT
  l’architecture, et non l’inverse
- Bonus : mentionner l’AI Act pour la fonctionnalité de détection de la dépression
- Bonus : mentionner le risque de ré-identification des données « anonymisées »
- Bonus : mentionner l’architecture local-first comme stratégie de protection de la vie privée
```

---

## 🏆 Chapitre 1 terminé !

Si vous avez parcouru les 10 modules, vous maîtrisez désormais en profondeur :

- ✅ Les cinq briques de base des applications à forte intensité de données
- ✅ Pourquoi les systèmes OLTP et OLAP doivent être séparés
- ✅ Les entrepôts de données, les lacs de données et la modern data stack
- ✅ Systèmes de référence vs données dérivées
- ✅ Les compromis cloud vs auto-hébergement
- ✅ L’architecture cloud native (séparation stockage/calcul)
- ✅ Quand distribuer et quand rester sur un seul nœud
- ✅ Les patterns microservices et serverless
- ✅ La vie privée, l’éthique et les contraintes juridiques sur l’architecture des données

**La leçon de fond du chapitre 1 :** il n’y a pas de bonnes réponses en architecture des systèmes de données — seulement des compromis. La compétence d’un ingénieur senior n’est pas de connaître le « meilleur » système, mais de savoir **quels compromis comptent le plus** dans un contexte donné.

---

## 📝 Retour sur soi

Avant de passer au chapitre 2, posez-vous ces questions :

1. Quels concepts m’ont le plus surpris ou étaient nouveaux pour moi ?
2. Quel compromis ai-je le plus de mal à raisonner ?
3. Dans mon travail actuel ou passé, où ai-je vu ces compromis à l’œuvre ?
4. Que ferais-je différemment dans un projet passé, avec ce que je sais maintenant ?

---

→ Retour à la [présentation du chapitre](./00-chapter-overview.md)
