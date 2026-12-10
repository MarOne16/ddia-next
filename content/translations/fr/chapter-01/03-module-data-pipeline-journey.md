---
book_pages: "31-34"
pdf_pages: "31-34"
---

# Module 3 : Le parcours des pipelines de données — entrepôts, lacs et au-delà

## 🎯 Objectif d’apprentissage
Comprendre l’évolution des entrepôts de données vers les lacs de données et au-delà, pourquoi chacun existe, et quand utiliser lequel. Maîtriser la distinction ETL/ELT et le « principe du sushi ».

---

## 🎭 Situation : le chaos des données chez MegaCorp

Vous venez d’être recruté comme responsable data engineering chez MegaCorp, une entreprise de 200 salariés. Voici ce dont vous héritez :

- **5 systèmes opérationnels :** un CRM Salesforce, une boutique Shopify, une application Node.js maison avec PostgreSQL, un outil de support Zendesk et une ancienne application Java avec une base Oracle
- **Le CEO veut :** « Un tableau de bord unique montrant la valeur vie client, combinant l’historique d’achat, les tickets de support et les données CRM »
- **L’équipe data science veut :** « Accéder aux données brutes de clickstream pour entraîner des modèles de recommandation avec Python et Spark »
- **L’équipe finance veut :** « Des rapports mensuels de chiffre d’affaires par ligne de produits et par région, dans un outil de BI »

La situation actuelle ? Chaque équipe interroge directement son propre système. Personne n’a de vue unifiée sur quoi que ce soit.

---

## 🤔 À VOUS — Concevez l’architecture

```
QUESTION_1:
Avant de lire la suite, esquissez (en mots) comment vous architectureriez
le flux de données chez MegaCorp :

1. Où réside actuellement chaque type de données ?
2. Comment l’unifiez-vous ?
3. Où s’exécute la requête du tableau de bord du CEO ?
4. Où l’équipe data science obtient-elle ses données brutes ?
5. Où la finance obtient-elle ses rapports ?

Décrivez les systèmes que vous introduiriez et comment les données circulent entre eux.
```

```
CORRECT_ANSWER_1:
Architecture :

SYSTÈMES SOURCES (opérationnels / OLTP) :
├── CRM Salesforce
├── Shopify (e-commerce)
├── PostgreSQL (application maison)
├── Zendesk (support)
└── Oracle DB (application historique)
    │
    ▼ [Pipelines ETL/ELT]
    │
    ├──→ ENTREPÔT DE DONNÉES (par ex. Snowflake, BigQuery)
    │    ├── Schéma nettoyé, transformé, unifié
    │    ├── Schéma en étoile/en flocon pour la BI
    │    ├── Tableau de bord du CEO (via Tableau/Looker) ← lit ici
    │    └── Rapports finance (via un outil de BI) ← lit ici
    │
    └──→ LAC DE DONNÉES (par ex. S3 + Delta Lake / Iceberg)
         ├── Données brutes au format d’origine (Parquet, JSON, CSV)
         ├── Données brutes de clickstream
         └── Équipe data science ← lit ici avec Spark/Python

Décisions clés :
- ENTREPÔT DE DONNÉES pour les requêtes BI structurées (tableau de bord du CEO, rapports finance)
- LAC DE DONNÉES pour les données brutes/non structurées (charges ML de la data science)
- Pipelines ETL (avec Airflow/Dagster/dbt) pour extraire des sources,
  transformer et charger dans les deux destinations
- Le lac peut aussi alimenter l’entrepôt (pattern lakehouse)

GRADING_RUBRIC:
- Doit introduire au moins un système analytique centralisé
- Doit décrire les données circulant DES systèmes opérationnels VERS les systèmes analytiques
- Doit répondre aux 3 besoins des consommateurs (CEO, data science, finance)
- Idée clé : des consommateurs différents ont besoin de formats de données différents
- Bonus : mentionner des outils précis (dbt, Airflow, Snowflake, etc.)
- Bonus : mentionner le pattern lakehouse
```

---

## 📖 La révélation : l’entreposage de données

### Pourquoi les entrepôts de données existent

Kleppmann identifie **quatre raisons** pour lesquelles les analystes ne devraient pas interroger directement les bases opérationnelles :

![ETL vers un entrepôt de données](./assets/etl_data_warehouse_lake.png)

1. **Silos de données** — Les données nécessaires sont réparties sur plusieurs systèmes opérationnels. On ne peut pas facilement faire un JOIN entre Salesforce et Shopify.

2. **Inadéquation des schémas** — Les schémas opérationnels sont normalisés pour l’efficacité des écritures. Les requêtes analytiques ont besoin de schémas dénormalisés en étoile/en flocon.

3. **Impact sur les performances** — Les requêtes analytiques sont coûteuses et dégraderaient les performances des systèmes opérationnels.

4. **Sécurité/conformité** — Les systèmes opérationnels peuvent se trouver dans des réseaux restreints. Donner un accès direct aux analystes crée des risques de sécurité.

### Le processus ETL

**E**xtraire → **T**ransformer → **C**harger (Load)

```
QUESTION_2:
Quelle est la différence entre ETL et ELT ?
Dans quel scénario préféreriez-vous l’ELT à l’ETL ?
Réfléchissez à l’endroit où a lieu la transformation et à ce que cela implique.
```

```
CORRECT_ANSWER_2:
ETL (Extract-Transform-Load) :
- Extraire les données des systèmes sources
- Les TRANSFORMER dans un système intermédiaire (nettoyage, jointures, remodelage)
- Charger les données transformées dans l’entrepôt
- La transformation a lieu EN DEHORS de l’entrepôt
- Exemple : utiliser Airflow + Python pour nettoyer les données, puis les charger dans BigQuery

ELT (Extract-Load-Transform) :
- Extraire les données des systèmes sources
- Charger d’abord les données BRUTES dans l’entrepôt
- Les TRANSFORMER dans l’entrepôt en SQL (par ex. dbt)
- La transformation a lieu DANS l’entrepôt
- Exemple : charger les données brutes de Salesforce dans Snowflake, puis utiliser dbt pour
  créer des modèles dimensionnels propres

Quand préférer l’ELT :
- Quand votre entrepôt est assez puissant pour gérer les transformations
  (les entrepôts cloud modernes comme Snowflake et BigQuery sont très puissants)
- Quand vous voulez conserver les données brutes (on peut toujours re-transformer)
- Quand votre équipe est plus à l’aise avec SQL qu’avec Python
- Quand vous voulez itérer plus vite (modifier un modèle dbt, relancer, terminé)
- Quand le volume de données est important (l’entrepôt parallélise mieux
  qu’un système externe)

L’ELT est devenu le pattern dominant du data engineering moderne parce que
les entrepôts cloud sont devenus très puissants et économiques.

GRADING_RUBRIC:
- Doit définir correctement l’ETL et l’ELT
- Doit identifier l’ENDROIT où a lieu la transformation comme différence clé
- Doit donner un scénario valable où l’ELT est préférable
- Bonus : mentionner dbt comme l’outil ELT de référence
- Idée fausse fréquente : « ELT signifie pas de transformation » — Non ! La
  transformation a toujours lieu, simplement dans l’entrepôt
```

---

## 📖 De l’entrepôt au lac de données

### Le problème des entrepôts pour la data science

Kleppmann explique que les entrepôts utilisent un **modèle relationnel** interrogé en SQL. Cela fonctionne très bien pour la BI, mais mal pour les data scientists qui ont besoin de :

```
QUESTION_3:
Les data scientists ne peuvent souvent pas travailler efficacement dans un entrepôt
de données relationnel. Avant de lire la réponse, listez 3 tâches que les data
scientists effectuent couramment et qui sont difficiles, voire impossibles, à exprimer en SQL.
```

```
CORRECT_ANSWER_3:
Tâches difficiles en SQL :

1. FEATURE ENGINEERING — Transformer des lignes et des colonnes en vecteurs/matrices
   numériques adaptés à l’entraînement de modèles de ML. Cela demande des
   opérations comme le one-hot encoding, la normalisation, le fenêtrage et
   les interactions entre variables, maladroites en SQL.

2. TRAITEMENT DU LANGAGE NATUREL — Traiter des données textuelles (par ex. des avis
   produits) pour en extraire le sentiment, les thèmes ou des embeddings. Nécessite
   des bibliothèques Python comme spaCy, transformers, NLTK — pas du SQL.

3. VISION PAR ORDINATEUR — Extraire des informations structurées d’images
   (par ex. des photos produits pour l’étiquetage automatique). Nécessite des
   frameworks de deep learning comme PyTorch/TensorFlow — pas du SQL.

4. ENTRAÎNEMENT ITÉRATIF DE MODÈLES — L’entraînement en ML consiste à ajuster
   répétitivement les paramètres du modèle selon une fonction de perte. C’est
   fondamentalement un calcul numérique itératif, pas une requête déclarative.

5. ANALYSE DE GRAPHES — Trouver des communautés, des plus courts chemins ou des
   scores d’influence dans un réseau social. Certaines requêtes de graphe peuvent
   s’exprimer en SQL (CTE récursives), mais elles sont bien plus naturelles dans
   des outils spécialisés.

C’est pourquoi les data scientists préfèrent Python (Pandas, scikit-learn), R
et Spark aux entrepôts basés sur SQL.

GRADING_RUBRIC:
- Doit lister au moins 3 tâches valides
- Idée clé : SQL est déclaratif et ensembliste ; le ML est impératif
  et itératif
- Bonus : mentionner des bibliothèques/frameworks précis
- Idée fausse fréquente : « BigQuery ML règle ça » — il gère les cas
  simples, mais les vrais workflows de ML ont toujours besoin de Python
```

### Qu’est-ce qu’un lac de données ?

Un **lac de données** (data lake) est un dépôt centralisé qui contient une copie de toutes les données susceptibles d’être utiles à l’analyse, **sans imposer de format de fichier, de modèle de données ou de schéma particulier**.

Différences clés avec un entrepôt de données :

| | Entrepôt de données | Lac de données |
|---|---|---|
| **Format des données** | Structuré (tables, colonnes) | N’importe quel format (Parquet, JSON, CSV, images, vidéo) |
| **Schéma** | Schéma à l’écriture (défini avant le chargement) | Schéma à la lecture (interprété à la requête) |
| **Utilisateurs** | Analystes métier (SQL) | Data scientists (Python, Spark, R) |
| **Stockage** | Coûteux (format propriétaire) | Bon marché (stockage objet comme S3) |
| **Qualité des données** | Organisées, nettoyées, transformées | Brutes, telles qu’issues de la source |

---

## 🤔 À VOUS — Le principe du sushi

```
QUESTION_4:
Kleppmann mentionne le « principe du sushi » : « les données brutes, c’est meilleur ».

L’idée est que le lac de données contient les données sous la forme BRUTE produite
par les systèmes opérationnels, sans transformation. Chaque consommateur des
données peut ensuite les transformer sous la forme qui convient le mieux à ses besoins.

1. Pourquoi des données brutes seraient-elles « meilleures » que des données transformées ?
2. Voyez-vous un scénario où ce principe pourrait se retourner contre vous ?
3. Que devient un lac de données si personne ne l’entretient ?
```

```
CORRECT_ANSWER_4:
1. Pourquoi les données brutes sont meilleures :
   - FLEXIBILITÉ : des consommateurs différents ont besoin de transformations différentes.
     Si vous pré-transformez, vous optimisez pour UN SEUL cas d’usage.
   - RÉVERSIBILITÉ : si une transformation contient un bug, vous pouvez la corriger et
     la relancer à partir des données brutes. Si vous n’aviez stocké que les données
     transformées, le bug serait permanent.
   - PÉRENNITÉ : vous pourriez découvrir de nouveaux cas d’usage nécessitant des champs
     que vous auriez supprimés pendant la transformation.
   - AUDITABILITÉ : les données brutes fournissent une piste d’audit complète.

2. Quand le principe du sushi se retourne contre vous :
   - MARÉCAGE DE DONNÉES : sans curation, le lac devient une décharge
     où personne ne sait quelles données existent, sous quel format, ni
     si elles sont encore pertinentes. « Un lac de données sans gouvernance est
     un marécage de données (data swamp). »
   - DUPLICATION : plusieurs équipes créent leurs propres transformations,
     ce qui mène à des définitions incohérentes (« Qu’est-ce qu’un “utilisateur
     actif” ? »)
   - COÛT : tout stocker indéfiniment finit par coûter cher, même sur un stockage
     objet bon marché, surtout avec des formats non compressés.
   - CONFORMITÉ : les données brutes peuvent contenir des données personnelles qui
     auraient dû être anonymisées ou supprimées selon le RGPD.

3. Un lac de données non entretenu :
   - Devient impossible à parcourir (pas de documentation, pas de catalogue)
   - Contient des données obsolètes, dupliquées et contradictoires
   - Personne ne fait confiance aux données, donc tout le monde retourne interroger la production
   - C’est le fameux anti-pattern du « data swamp »

GRADING_RUBRIC:
- Doit formuler au moins 2 avantages des données brutes
- Doit identifier le risque de « data swamp »
- Doit mentionner la gouvernance/curation comme exigence
- Bonus : mentionner les implications RGPD du stockage de données brutes
- Bonus : mentionner les catalogues de données (par ex. DataHub, Amundsen) comme solution
```

---

## 📖 Au-delà du lac de données : la modern data stack

Kleppmann décrit plusieurs tendances qui façonnent l’écosystème data moderne :

### 1. DataOps
L’application des principes DevOps aux pipelines de données : gestion de versions, CI/CD, tests, supervision et gestion des incidents pour l’infrastructure de données.

### 2. Le traitement de flux pour l’analytique
Au lieu de se limiter à de l’ETL par lots (quotidien/horaire), on utilise des pipelines en streaming pour rendre les données disponibles en quelques secondes :

```
QUESTION_5:
Considérez ce scénario : vous construisez un système de détection de fraude pour
un processeur de paiements.

Option A : lancer chaque heure une tâche par lots qui analyse toutes les transactions
de l’heure écoulée pour repérer des schémas suspects.

Option B : utiliser un système de traitement de flux qui analyse chaque transaction
en temps réel au moment où elle se produit.

Laquelle choisiriez-vous et pourquoi ? Quels sont les compromis ?
```

```
CORRECT_ANSWER_5:
L’OPTION B (traitement de flux) l’emporte clairement pour la détection de fraude.

Pourquoi :
- Une transaction frauduleuse non détectée pendant jusqu’à 1 heure signifie que
  l’argent est PERDU. Le fraudeur a déjà encaissé.
- Avec le streaming, on peut bloquer une transaction suspecte AVANT qu’elle
  ne soit finalisée (détection en moins d’une seconde).
- Les schémas de fraude évoluent en temps réel (une carte volée est utilisée plusieurs
  fois en peu de temps) — le traitement par lots rate la corrélation
  temporelle.

Compromis du streaming :
- PLUS COMPLEXE à construire et à exploiter (traitement avec état, sémantique
  exactly-once, gestion des événements en retard)
- MOINS DE DÉBIT par requête (traiter un événement à la fois vs
  parcourir un lot)
- PLUS DIFFICILE À DÉBOGUER (les événements passent et disparaissent — il faut de bons logs)
- PLUS CHER en infrastructure (consommateurs toujours actifs)

Compromis du traitement par lots :
- PLUS SIMPLE à construire (une simple requête SQL sur une partition temporelle)
- DÉBIT PLUS ÉLEVÉ (on peut optimiser les parcours sur de gros lots)
- PLUS FACILE À DÉBOGUER (relancer le lot, inspecter les données intermédiaires)
- MOINS CHER (les ressources de calcul ne servent que pendant la fenêtre du lot)

En pratique, beaucoup de systèmes utilisent LES DEUX : le streaming pour la détection
en temps réel (bloquer/signaler immédiatement) et les lots pour une analyse plus poussée
(détecter des schémas subtils difficiles à voir dans un flux).

GRADING_RUBRIC:
- Doit choisir le streaming avec le bon raisonnement (sensibilité au temps)
- Doit identifier au moins 2 compromis pour chaque approche
- Idée clé : le choix dépend de la SENSIBILITÉ AU TEMPS du cas d’usage
- Bonus : proposer une approche hybride (flux + lots)
- Bonus : mentionner l’« architecture lambda » ou l’« architecture kappa »
```

### 3. Reverse ETL
Les résultats des systèmes analytiques sont réinjectés DANS les systèmes opérationnels :

```
QUESTION_6:
Qu’est-ce que le « reverse ETL » ? Donnez un exemple concret de la façon dont un
résultat d’un système analytique pourrait être utilisé par un système opérationnel.
```

```
CORRECT_ANSWER_6:
Le reverse ETL consiste à prendre des données ou des enseignements issus des systèmes
analytiques (entrepôt/lac) et à les réinjecter DANS les systèmes opérationnels
pour les utiliser directement dans le produit ou les opérations métier.

Exemples concrets :

1. RECOMMANDATIONS ML : un modèle de recommandation est entraîné dans le
   système analytique (Spark/entrepôt). Le modèle entraîné est déployé
   en production pour afficher « Les clients qui ont acheté X ont aussi acheté Y » sur
   le site. Les prédictions du modèle vont de l’analytique → l’opérationnel.

2. LEAD SCORING : un modèle de ML évalue la probabilité de conversion de chaque prospect,
   calculée dans l’entrepôt de données. Ces scores sont poussés dans
   Salesforce pour que les commerciaux priorisent leurs appels.

3. SEGMENTATION CLIENT : l’équipe analytique identifie des segments de clients
   dans l’entrepôt. Ces segments sont poussés vers l’outil d’e-mail
   marketing (Mailchimp/Braze) pour déclencher des campagnes ciblées.

4. SCORES DE FRAUDE : un modèle de scoring de fraude entraîné sur des données historiques est
   déployé dans le service de traitement des paiements pour signaler les transactions
   suspectes en temps réel.

Le flux : opérationnel → ETL → analytique → reverse ETL → opérationnel

GRADING_RUBRIC:
- Doit définir correctement le reverse ETL (analytique → opérations)
- Doit donner au moins 1 exemple concret
- Idée clé : cela crée une BOUCLE entre systèmes opérationnels et analytiques,
  et non un simple flux à sens unique
- Bonus : mentionner des outils comme Hightouch, Census ou MLflow
```

---

## 🧪 Quiz de contrôle

### Q1 : Décision d’architecture
```
QUESTION:
Une startup de 10 personnes avec 100 Go de données vous demande :
« Devons-nous construire un entrepôt de données, un lac de données, ou les deux ? »

Quelle est votre recommandation et pourquoi ? Tenez compte de leur stade et de leurs ressources.
```

```
CORRECT_ANSWER:
Pour une startup de 10 personnes avec 100 Go :

RECOMMANDATION : commencer UNIQUEMENT avec un ENTREPÔT DE DONNÉES CLOUD (par ex. BigQuery,
Snowflake) — laisser le lac de côté pour l’instant.

Raisonnement :
- 100 Go, c’est MINUSCULE. Cela tient confortablement dans n’importe quel entrepôt cloud.
- Une équipe de 10 personnes ne peut pas se permettre de maintenir un entrepôt ET un lac
- Les entrepôts cloud modernes gèrent les données semi-structurées (JSON) et
  même des charges ML basiques
- L’équipe a probablement besoin de rapports BI MAINTENANT, pas de modèles ML sur mesure
- On peut toujours ajouter un lac plus tard quand le besoin apparaît

Quand ajouter un lac de données :
- Quand vous avez des data scientists qui ont besoin de données brutes en Python/Spark
- Quand vous avez des données non structurées (images, vidéo, logs) qui ne
  rentrent pas dans un modèle relationnel
- Quand les volumes atteignent le To et plus, et que les coûts de l’entrepôt deviennent importants
- Quand vous devez conserver des données pour la conformité sans avoir besoin de les interroger

Pas de sur-ingénierie ! À cette échelle, « un tableur peut suffire ».

GRADING_RUBRIC:
- Doit recommander de commencer simplement (entrepôt seul)
- Doit justifier selon la taille de l’équipe et le volume de données
- Doit décrire quand ajouter un lac de données
- Idée clé : les décisions d’ingénierie dépendent du CONTEXTE (équipe, échelle, besoins)
- Pénalité : recommander un lac + un entrepôt complexes pour une startup de 10 personnes
```

### Q2 : Associer la terminologie
```
QUESTION:
Associez chaque terme à sa définition :

Termes : ETL, ELT, entrepôt de données, lac de données, reverse ETL, OLTP, OLAP,
pipeline de données, silo de données

Définitions :

a) Une base analytique centralisée avec un schéma structuré

b) Des données présentes dans un système opérationnel mais inaccessibles aux autres

c) Extraire les données, les transformer en externe, puis les charger dans l’entrepôt

d) Prendre les résultats analytiques et les réinjecter dans les systèmes opérationnels

e) Online Transaction Processing (requêtes ponctuelles, faible latence)

f) Un dépôt stockant des données brutes dans n’importe quel format sans schéma imposé

g) Extraire les données, les charger brutes dans l’entrepôt, puis les transformer en SQL

h) Online Analytical Processing (agrégations, requêtes complexes)

i) Le processus automatisé de déplacement des données entre systèmes
```

```
CORRECT_ANSWER:
ETL → c) Extraire les données, les transformer en externe, puis les charger dans l’entrepôt
ELT → g) Extraire les données, les charger brutes dans l’entrepôt, puis les transformer en SQL
Entrepôt de données → a) Une base analytique centralisée avec un schéma structuré
Lac de données → f) Un dépôt stockant des données brutes dans n’importe quel format sans schéma imposé
Reverse ETL → d) Prendre les résultats analytiques et les réinjecter dans les systèmes opérationnels
OLTP → e) Online Transaction Processing (requêtes ponctuelles, faible latence)
OLAP → h) Online Analytical Processing (agrégations, requêtes complexes)
Pipeline de données → i) Le processus automatisé de déplacement des données entre systèmes
Silo de données → b) Des données présentes dans un système opérationnel mais inaccessibles aux autres

GRADING_RUBRIC:
- Les 9 doivent être correctement associés
- Attribuer un crédit partiel pour 7 bonnes réponses ou plus
```

---

## 💡 À retenir

> **Les données circulent des systèmes opérationnels vers les systèmes analytiques via des pipelines ETL. Les entrepôts de données servent les requêtes BI structurées ; les lacs de données servent les charges brutes et flexibles de la data science. Les architectures modernes combinent les deux, avec du streaming pour les besoins temps réel et du reverse ETL pour boucler vers la production.**

---

→ [Module 4 : Système de référence vs données dérivées](./04-module-system-of-record.md)
