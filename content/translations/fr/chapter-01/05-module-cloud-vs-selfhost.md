---
book_pages: "36-38"
pdf_pages: "36-38"
---

# Module 5 : Cloud vs auto-hébergement

## 🎯 Objectif d’apprentissage
Évaluer les compromis entre services cloud et infrastructure auto-hébergée, et développer le jugement nécessaire pour formuler des recommandations adaptées au contexte.

---

## 🎭 Situation : le débat en salle du conseil

Vous êtes responsable data engineering dans une startup en série B (50 ingénieurs, 30 M$ levés). Le CTO et le CFO se disputent vivement :

**CTO :** *« Nous devrions tout migrer vers les services managés d’AWS. Aurora pour la base de données, ElastiCache pour le cache, OpenSearch pour la recherche. Nos ingénieurs passent 40 % de leur temps à gérer l’infrastructure au lieu de développer des fonctionnalités. »*

**CFO :** *« Je viens de voir la facture AWS : 180 000 $/mois et elle ne cesse d’augmenter. Un article de Basecamp expliquait qu’ils ont économisé 7 millions de dollars sur 5 ans en quittant le cloud. Nous devrions acheter nos propres serveurs. »*

Ils se tournent tous les deux vers vous : *« Que devons-nous faire ? »*

---

## 🤔 À VOUS — Prenez position

```
QUESTION_1:
Avant de lire la suite, formulez votre recommandation :

1. Avec qui êtes-vous d’accord, le CTO ou le CFO ? Pourquoi ?
2. Quelles questions poseriez-vous avant de prendre une décision finale ?
3. Quels facteurs rendent le cloud PLUS rentable ?
4. Quels facteurs rendent l’auto-hébergement PLUS rentable ?
```

```
CORRECT_ANSWER_1:
La réponse est : ÇA DÉPEND. Aucun des deux n’a universellement raison. Voici le
cadre de décision :

Questions à poser d’abord :
- Quelle part des 180 k$ correspond au calcul, au stockage, au transfert de données ?
- La charge est-elle variable ? (En pics = avantage cloud, stable = auto-hébergement)
- L’équipe a-t-elle une expertise ops/infrastructure ? (Non = avantage cloud)
- Quelle est la trajectoire de croissance ? (Croissance rapide = cloud pour l’élasticité)
- Y a-t-il des exigences de conformité ? (Certaines imposent un hébergement spécifique)
- Quel est le coût d’opportunité du temps des ingénieurs passé sur l’infrastructure ?

Le CLOUD est plus rentable quand :
- La charge est très VARIABLE (montée/descente en charge dynamique)
- L’équipe MANQUE d’expertise en infrastructure (recruter des DBA coûte cher)
- Il faut ALLER VITE (les services cloud sont instantanés, acheter des serveurs
  prend des semaines)
- On a besoin d’ÉLASTICITÉ (pics de trafic du Black Friday)
- Le jeu de données est volumineux pour l’ANALYTIQUE (paiement à la requête, pas au serveur)

L’AUTO-HÉBERGEMENT est plus rentable quand :
- La charge est PRÉVISIBLE et STABLE (même nombre de serveurs nécessaires 24 h/24)
- L’équipe POSSÈDE déjà l’expertise en infrastructure
- On est à GRANDE ÉCHELLE (à l’échelle de Basecamp, l’équation économique s’inverse)
- On a besoin d’un CONTRÔLE total (réglages fins, débogage, demandes de fonctionnalités)
- On fait du travail SENSIBLE À LA LATENCE (trading haute fréquence)

Pour une startup en série B : le CTO a probablement raison POUR L’INSTANT. Les 40 %
de temps passés sur l’infrastructure représentent un énorme coût d’opportunité. Mais
l’inquiétude du CFO est légitime — il faut optimiser les dépenses cloud (dimensionnement
adapté, instances réservées, instances spot) plutôt que de quitter complètement le cloud.

GRADING_RUBRIC:
- DOIT dire « ça dépend » ou équivalent — sans choisir un camp de façon définitive
- DOIT lister au moins 3 questions à poser
- DOIT décrire des scénarios favorables à chaque option
- Idée clé : tout dépend du CONTEXTE (compétences de l’équipe, profil de charge, croissance)
- Bonus : mentionner les instances réservées/savings plans comme compromis
- Pénalité : donner une réponse universelle sans nuance
```

---

## 📖 La révélation : le spectre construire vs acheter

![Spectre de décision cloud vs auto-hébergement](./assets/cloud_vs_selfhost.png)

Kleppmann présente la question comme un **spectre**, et non comme un choix binaire :

```
Entièrement auto-hébergé ←──────────────→ Entièrement cloud/SaaS

Logiciel      → Open source   → IaaS    → Services   → SaaS
maison           auto-géré      (VM)      managés      (API seule)
sur mesure       (par ex.      (par ex.  (par ex.     (par ex.
                 PostgreSQL    EC2)      RDS,         Snowflake,
                 sur serveur             Aurora)      BigQuery)
                 physique)
```

La **règle empirique** courante : ce qui relève d’une **compétence clé** ou d’un **avantage concurrentiel** doit être fait en interne. Ce qui est **non essentiel, routinier ou banal** doit être externalisé.

---

## 🤔 À VOUS — Les risques du cloud

```
QUESTION_2:
Kleppmann identifie six inconvénients majeurs des services cloud. Avant
de les lire, essayez de lister autant de risques que possible.

Pensez-y : que se passe-t-il quand les choses tournent mal ? Quel contrôle perdez-vous ?
```

```
CORRECT_ANSWER_2:
Les six risques majeurs :

1. FONCTIONNALITÉS MANQUANTES : si vous avez besoin d’une fonctionnalité que le service n’a pas,
   vous ne pouvez que la demander poliment au fournisseur. Vous ne pouvez pas l’implémenter vous-même.
   Exemple : vous avez besoin d’une extension PostgreSQL précise que RDS ne prend pas en charge.

2. PANNES : quand le service tombe, tout ce que vous pouvez faire, c’est ATTENDRE. Vous ne
   pouvez ni redémarrer le service, ni basculer manuellement, ni diagnostiquer la
   cause racine. Vous dépendez entièrement du fournisseur.
   Exemple : la panne de S3 en 2017 a fait tomber la moitié d’Internet.

3. ANGLES MORTS DU DÉBOGAGE : vous n’avez pas accès aux métriques côté serveur, aux compteurs
   de performance du système d’exploitation ni aux logs internes. Quand les performances se
   dégradent, vous déboguez avec une main attachée dans le dos.

4. DÉPENDANCE AU FOURNISSEUR (VENDOR LOCK-IN) : si le service ferme, devient trop cher ou
   évolue d’une manière qui ne vous convient pas, migrer est douloureux et coûteux.
   La plupart des services cloud ont des API PROPRIÉTAIRES (pas de standard), ce qui
   rend le changement coûteux.
   Exemple : la réputation de Google qui abandonne ses produits.

5. RISQUE GÉOPOLITIQUE : si le fournisseur cloud est dans un autre pays et que des
   sanctions politiques surviennent, vous pourriez perdre l’accès à vos données.

6. CONFIANCE DANS LA SÉCURITÉ DES DONNÉES : vous devez faire confiance au fournisseur pour
   sécuriser vos données. Cela complique la conformité aux réglementations sur la vie privée.

GRADING_RUBRIC:
- Doit identifier au moins 4 des 6 risques
- Risques clés : la dépendance au fournisseur et les angles morts du débogage sont les plus
  souvent sous-estimés
- Bonus : donner un exemple réel pour chaque risque
- Idée fausse fréquente : « Le cloud est toujours plus fiable » — Non !
  Les pannes cloud touchent TOUT LE MONDE en même temps
```

---

## 🤔 À VOUS — Scénario d’analyse des coûts

```
QUESTION_3:
Vous exploitez une charge analytique avec ces caractéristiques :
- Jeu de données : 10 To
- Profil de requêtes : les analystes lancent des requêtes complexes de façon sporadique
  pendant les heures de bureau (9 h - 18 h, du lundi au vendredi)
- Pic : 20 requêtes complexes simultanées à l’heure la plus chargée
- Hors pic : quasiment aucune requête la nuit et le week-end

Option A : exploiter un cluster ClickHouse auto-hébergé (8 machines, toujours allumées)
Option B : utiliser BigQuery (serverless, paiement à la requête)

Déroulez le raisonnement de coût pour chaque option.
Laquelle est probablement la moins chère, et pourquoi ?
```

```
CORRECT_ANSWER_3:
L’OPTION B (BigQuery) est probablement bien moins chère pour cette charge.

Raisonnement :

OPTION A (ClickHouse auto-hébergé) :
- 8 machines qui tournent 24 h/24, 365 jours par an
- Utilisées seulement ~45 heures/semaine sur 168 heures/semaine = 27 % d’utilisation
- Vous payez 73 % de temps d’inactivité
- En plus : maintenance des serveurs, supervision, correctifs de sécurité, recruter quelqu’un
  qui sait exploiter ClickHouse
- Estimation grossière : 8 × 500 $/mois/machine = 4 000 $/mois de matériel
  + 0,5 ETP pour l’exploitation = ~7 000 $/mois ou plus au total

OPTION B (BigQuery) :
- Paiement par To parcouru par requête (tarif à la demande : ~6,25 $/To)
- Les analystes ne lancent des requêtes que pendant les heures de bureau
- Jeu de données de 10 To, mais la plupart des requêtes n’en parcourent qu’une fraction
  (grâce au partitionnement et au clustering)
- Hors heures de bureau : 0 $
- Week-ends : 0 $
- Aucun coût d’exploitation — Google gère tout
- Estimation grossière : peut-être 2 000 à 4 000 $/mois selon le volume de requêtes

L’IDÉE CLÉ : les services cloud excellent quand la charge est VARIABLE ou SPORADIQUE.
Plus votre charge est « en rafales », plus le modèle de paiement à l’usage du cloud
vous fait économiser.

CEPENDANT, si les analystes lançaient des requêtes 24 h/24 avec une charge constante,
un ClickHouse auto-hébergé pourrait être moins cher, car les machines seraient
pleinement utilisées.

GRADING_RUBRIC:
- Doit identifier que le profil d’usage SPORADIQUE favorise le cloud
- Doit calculer ou estimer le taux d’utilisation de l’option auto-hébergée
- Doit mentionner que l’option auto-hébergée paie le temps d’inactivité
- Idée clé : dans le cloud, « la planification de capacité devient de la planification financière »
- Bonus : mentionner la tarification par slots de BigQuery comme alternative
- Bonus : mentionner que stockage et calcul sont séparés dans BigQuery
```

---

## 📖 Plongée : quand le cloud tourne mal

### Le piège de la dépendance au fournisseur

```
QUESTION_4:
Votre entreprise utilise AWS DynamoDB depuis 3 ans. Vous avez 500
tables, des millions de lignes de code applicatif avec des schémas de requête
propres à DynamoDB, et toute l’expertise de votre équipe porte sur DynamoDB.

Un concurrent propose une alternative 50 % moins chère. À quel point la migration
serait-elle douloureuse ? Quels facteurs créent la « dépendance » ?
```

```
CORRECT_ANSWER_4:
La migration serait EXTRÊMEMENT douloureuse. Les facteurs de dépendance :

1. API PROPRIÉTAIRE : l’API de DynamoDB est propre à AWS. Il n’existe pas
   d’« API NoSQL standard » qui fonctionne chez tous les fournisseurs. Chaque requête
   de votre code applicatif doit être réécrite.

2. MODÈLE DE DONNÉES : DynamoDB a des concepts spécifiques (clés de partition, clés de tri,
   GSI, LSI) qui ne se transposent pas 1:1 vers d’autres bases. Tout votre modèle
   de données pourrait devoir être repensé.

3. COUPLAGE DU CODE : des millions de lignes de code avec des appels au SDK DynamoDB,
   une gestion d’erreurs propre à DynamoDB, une logique de pagination propre à DynamoDB.

4. EXPERTISE DE L’ÉQUIPE : votre équipe a passé 3 ans à apprendre les subtilités de DynamoDB,
   son optimisation et ses bonnes pratiques. Ces connaissances ne se
   transfèrent pas à un nouveau système.

5. OUTILLAGE D’EXPLOITATION : toute votre supervision, vos alertes, vos pipelines CI/CD
   et vos politiques IAM sont construits autour de DynamoDB. Il faut tout
   reconstruire.

6. MIGRATION DES DONNÉES : déplacer les données elles-mêmes : transformation du schéma,
   validation, interruption de service ou période de double écriture, vérification de la cohérence.

STRATÉGIES D’ATTÉNUATION (pour les nouveaux projets) :
- Utiliser des couches d’abstraction (par ex. le pattern repository) pour isoler le code
  propre à la base de données
- Privilégier les services aux API compatibles ou aux standards ouverts
- Évaluer périodiquement les coûts de sortie dans les revues d’architecture
- Utiliser le multi-cloud là où c’est critique (mais cela ajoute de la complexité)

LA DURE VÉRITÉ : l’alternative 50 % moins chère devrait faire économiser des MILLIONS
pour justifier le coût d’ingénierie de la migration. C’est pourquoi la dépendance est si
puissante — le coût du changement dépasse l’écart de prix.

GRADING_RUBRIC:
- Doit identifier au moins 4 facteurs de dépendance
- Doit expliquer pourquoi la migration est irréaliste malgré les économies
- Idée clé : la dépendance ne concerne pas que l’API — elle touche
  le code, l’expertise, l’outillage et les processus
- Bonus : mentionner des stratégies d’atténuation
```

---

## 🧪 Quiz de contrôle

### Q1 : Cadre de décision
```
QUESTION:
Pour chaque scénario, recommanderiez-vous le cloud ou l’auto-hébergement ?
Justifiez chaque réponse en une phrase.

a) Une société de trading haute fréquence qui traite des ordres boursiers en microsecondes

b) Une startup qui construit un MVP avec 2 ingénieurs et 3 mois de trésorerie

c) Un réseau hospitalier qui stocke des dossiers médicaux de patients en Allemagne

d) Un service de streaming qui traite 500 To d’encodage vidéo par jour
   avec une charge prévisible et constante

e) Une boutique e-commerce saisonnière qui reçoit 10 fois plus de trafic au Black Friday
```

```
CORRECT_ANSWER:
a) AUTO-HÉBERGÉ — Une latence à la microseconde exige un contrôle total du matériel
   (cartes réseau spécifiques, contournement du noyau, serveurs colocalisés) ; le cloud
   ajoute trop de variabilité de latence.

b) CLOUD — 2 ingénieurs ne peuvent pas se permettre de gérer l’infrastructure ; ils
   doivent livrer le produit, pas faire tourner des serveurs.

c) HYBRIDE — Les lois allemandes sur la localisation des données peuvent exiger que les
   données restent en Allemagne (les fournisseurs cloud ont des régions allemandes, mais
   l’hôpital peut préférer l’hébergement sur site pour un contrôle maximal des données
   patients, avec le cloud pour les charges non sensibles).

d) AUTO-HÉBERGÉ probablement moins cher — Une charge prévisible et constante signifie
   des machines pleinement utilisées 24 h/24 ; à l’échelle de 500 To/jour, les coûts
   de sortie de données (egress) et de calcul dans le cloud seraient énormes.

e) CLOUD — Le pic de trafic ×10 du Black Friday obligerait à provisionner
   (et payer) 10 fois plus de machines toute l’année en
   auto-hébergement ; l’élasticité du cloud gère parfaitement ce cas.

GRADING_RUBRIC:
- Les 5 doivent être correctement recommandés avec une justification valable
- c) est volontairement ambigu — accepter l’une ou l’autre réponse avec un bon raisonnement
- Idée clé : la recommandation dépend du profil de charge, de la conformité,
  de la taille de l’équipe et des exigences de latence
```

### Q2 : Économie du cloud
```
QUESTION:
Kleppmann affirme que, dans le cloud, « la planification de capacité devient de la
planification financière ». Que veut-il dire ? Comment les compétences d’une
équipe d’exploitation évoluent-elles lors du passage au cloud ?
```

```
CORRECT_ANSWER:
EXPLOITATION TRADITIONNELLE (auto-hébergée) :
- Planification de capacité : « Combien de disques dois-je acheter ? Quand allons-nous
  manquer d’espace ? Dois-je commander plus de serveurs ? »
- Compétences : achat de matériel, administration système, gestion des disques,
  configuration réseau, sécurité physique

EXPLOITATION CLOUD :
- Planification financière : « Combien dépensons-nous pour chaque service ? Ces
  ressources sont-elles vraiment nécessaires ? Pouvons-nous redimensionner nos instances ?
  Faut-il utiliser une tarification réservée ou à la demande ? »
- Compétences : optimisation des coûts cloud, choix des services, intégration de services,
  suivi des dépenses cloud, compréhension des modèles de tarification

Le changement : au lieu de « Avons-nous assez de machines ? », la question
devient « Payons-nous plus que ce dont nous avons besoin ? ». La capacité physique est
illimitée dans le cloud (il suffit de monter en charge), mais le COÛT augmente avec elle.

Autres changements :
- Optimisation des performances → Optimisation des coûts
- Provisionnement de machines → Intégration de services
- Supervision machine par machine → Supervision au niveau des services
- Réponse aux pannes matérielles → Gestion des quotas/limites cloud

GRADING_RUBRIC:
- Doit expliquer le passage de la capacité physique à la capacité financière
- Doit mentionner l’optimisation des coûts comme nouvelle préoccupation de l’exploitation
- Doit donner au moins 2 exemples d’évolution des compétences
```

---

## 💡 À retenir

> **Cloud vs auto-hébergement n’est pas un débat religieux — c’est une analyse coûts-bénéfices qui dépend de vos profils de charge, de l’expertise de votre équipe, de votre trajectoire de croissance et de vos besoins de contrôle. Le cloud excelle pour les charges variables et les petites équipes ; l’auto-hébergement excelle pour les charges prévisibles à grande échelle. Le plus grand risque du cloud n’est pas le coût — c’est la dépendance au fournisseur.**

---

→ [Module 6 : Plongée dans l’architecture cloud native](./06-module-cloud-native-architecture.md)
