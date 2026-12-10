---
book_pages: "45-46"
pdf_pages: "45-46"
---

# Module 8 : Microservices, serverless et patterns d’architecture

## 🎯 Objectif d’apprentissage
Comprendre quand les microservices ont du sens (et quand ils n’en ont pas), le pattern « une base de données par service », les défis de l’évolution des API et le modèle d’exécution serverless.

---

## 🎭 Situation : la réunion d’architecture

Deux architectes débattent dans votre entreprise (15 ingénieurs, startup en série A) :

**Architecte A (défenseur du monolithe) :**
> *« Nous avons 15 ingénieurs et un monolithe Django qui fonctionne bien. Pourquoi le découper en 20 microservices ? Nous passerions tout notre temps à gérer l’infrastructure au lieu de développer des fonctionnalités. »*

**Architecte B (défenseur des microservices) :**
> *« Netflix, Amazon et Uber utilisent tous des microservices. Notre monolithe ne tiendra pas la charge. Chaque équipe devrait posséder son propre service avec sa propre base de données. C’est comme ça que fonctionnent les entreprises modernes. »*

---

## 🤔 À VOUS — Qui a raison ?

```
QUESTION_1:
1. Avec qui êtes-vous d’accord, et pourquoi ?
2. À partir de quelle taille d’entreprise ou de quelle structure d’équipes les microservices
   commencent-ils à avoir du sens ?
3. Quels problèmes précis les microservices résolvent-ils qu’un monolithe ne peut pas résoudre ?
4. Quels problèmes précis les microservices CRÉENT-ils ?
```

```
CORRECT_ANSWER_1:
Avec 15 ingénieurs, L’ARCHITECTE A A RAISON. Voici pourquoi :

L’idée clé de Kleppmann : « Les microservices sont avant tout une solution technique
à un problème HUMAIN : permettre à différentes équipes d’avancer
indépendamment sans avoir à se coordonner. »

Avec 15 ingénieurs, vous avez probablement 2 ou 3 équipes. La coordination reste gérable
grâce aux points quotidiens et aux revues de code. Le surcoût des microservices
vous RALENTIRAIT.

Quand les microservices ont du sens (repères approximatifs) :
- 50 ingénieurs ou plus, 5 équipes ou plus sur le même produit
- Les équipes se marchent constamment sur le code les unes des autres
- Différentes parties du système ont des besoins de mise à l’échelle différents
- Le déploiement d’une fonctionnalité bloque le déploiement d’une autre
- Vous avez besoin de stacks techniques différentes selon les composants

Problèmes que les microservices RÉSOLVENT :
1. DÉPLOIEMENT INDÉPENDANT : les équipes déploient sans se coordonner
2. MISE À L’ÉCHELLE INDÉPENDANTE : faire monter en charge le service sollicité sans tout faire monter
3. FLEXIBILITÉ TECHNIQUE : chaque service peut utiliser le meilleur langage/framework
4. AUTONOMIE DES ÉQUIPES : des frontières de responsabilité claires (you build it, you run it)
5. RAYON D’IMPACT : un bug dans un service ne fait pas tomber tout le système

Problèmes que les microservices CRÉENT :
1. SURCOÛT D’INFRASTRUCTURE : chaque service a besoin de pipelines de déploiement,
   de supervision, de logs, d’alertes, de répartition de charge
2. COMPLEXITÉ RÉSEAU : les appels entre services ajoutent de la latence et des modes
   de défaillance
3. COHÉRENCE DES DONNÉES : chaque service a sa propre base → la cohérence
   entre services est extrêmement difficile
4. COMPLEXITÉ DES TESTS : les tests d’intégration exigent de faire tourner tous
   les services dépendants
5. ÉVOLUTION DES API : modifier l’API d’un service peut casser ses clients
6. DÉBOGAGE : suivre une requête à travers 20 services est bien plus difficile
   que de faire un grep dans le log d’une seule application
7. COÛT D’EXPLOITATION : il faut Kubernetes, un service mesh, du tracing
   distribué, etc.

EN RÉSUMÉ : « Dans une petite entreprise avec peu d’équipes, utiliser des microservices
est probablement un surcoût inutile, et il est préférable d’implémenter l’application
de la façon la plus simple possible. »

GRADING_RUBRIC:
- DOIT donner raison à l’architecte A pour une startup de 15 personnes
- DOIT expliquer que les microservices résolvent un problème HUMAIN, pas un
  problème technique
- DOIT lister les problèmes que les microservices CRÉENT
- Idée clé : c’est la taille de l’équipe et la structure de l’organisation qui guident la décision,
  pas le choix technologique
- Bonus : donner un seuil précis de taille d’équipe
- Pénalité : recommander les microservices pour une startup de 15 personnes
```

---

## 📖 Le pattern « une base de données par service »

L’un des principes les plus importants (et les plus débattus) des microservices :

> Chaque service doit avoir **sa propre base de données** et **ne pas partager de base** avec d’autres services.

```
QUESTION_2:
Pourquoi chaque microservice a-t-il besoin de sa propre base de données ? Que se passe-t-il
si deux services partagent la même base PostgreSQL ?

Réfléchissez-y sous trois angles :
1. Couplage et indépendance
2. Isolation des performances
3. Évolution du schéma
```

```
CORRECT_ANSWER_2:
Pourquoi une base de données par service :

1. COUPLAGE ET INDÉPENDANCE :
   Si le service A et le service B partagent une base, le schéma de la base
   devient une API PARTAGÉE. Modifier une table utilisée par les deux services exige
   de coordonner les deux équipes. Cela annule tout l’intérêt des
   microservices (le déploiement indépendant).

   Avec des bases séparées, chaque équipe possède son schéma et peut le faire évoluer
   indépendamment.

2. ISOLATION DES PERFORMANCES :
   Si le service A exécute une migration lourde ou une requête coûteuse sur la base
   partagée, cela impacte les performances du service B. On retombe sur
   le problème OLTP vs OLAP du module 2 — mais cette fois entre
   deux services opérationnels.

   Des bases séparées garantissent que la charge d’un service ne peut pas dégrader
   celle d’un autre.

3. ÉVOLUTION DU SCHÉMA :
   Le service A veut ajouter une colonne à une table partagée. Le code du service B
   ne connaît pas cette colonne. Le service A veut changer le type d’une
   colonne. Les requêtes du service B cassent.

   Avec des bases séparées, chaque service peut faire évoluer son schéma à son
   rythme sans casser les autres services.

LE COÛT : les données qui doivent être présentes dans LES DEUX services doivent être répliquées
ou consultées via des appels d’API. Cela introduit de la cohérence à terme et un
surcoût réseau. Mais c’est le compromis assumé des microservices.

GRADING_RUBRIC:
- Doit traiter les 3 angles (couplage, performance, schéma)
- Doit identifier le schéma de base de données comme un problème d’« API partagée »
- Doit reconnaître le COÛT (duplication des données / appels d’API)
- Bonus : faire le lien avec la discussion OLTP/OLAP du module 2
```

---

## 🤔 À VOUS — Le défi de l’évolution des API

```
QUESTION_3:
Vous maintenez le microservice « Users ». Vous exposez cette API :

GET /api/users/:id
Réponse : { "id": 42, "name": "Alice", "email": "alice@example.com" }

Trois autres services dépendent de cette API. Vous devez faire ces modifications :

a) Ajouter un nouveau champ « phone_number »

b) Renommer « name » en « full_name »

c) Supprimer le champ « email » (il part dans un service d’authentification séparé)

Pour chaque modification, expliquez :
- Peut-on la déployer sans risque sans se coordonner avec les 3 services clients ?
- Qu’est-ce qui pourrait casser ?
- Comment la géreriez-vous ?
```

```
CORRECT_ANSWER_3:
a) AJOUTER « phone_number » — SANS RISQUE (rétrocompatible)
   - Les clients existants ignorent les champs qu’ils ne connaissent pas
   - Les nouveaux clients peuvent l’utiliser immédiatement
   - C’est un changement NON CASSANT (additif)
   - Déploiement libre, aucune coordination nécessaire

b) RENOMMER « name » en « full_name » — DANGEREUX (changement cassant)
   - Les 3 services clients lisent le champ « name »
   - Si vous le renommez, leur code casse (KeyError, pointeur nul, etc.)
   - Comment le gérer :
     Option 1 : renvoyer LES DEUX champs pendant une période de transition :
     { "name": "Alice", "full_name": "Alice", "email": "..." }
     Puis coordonner la bascule des clients, puis supprimer « name »
     Option 2 : versionner l’API : /api/v2/users/:id renvoie le nouveau format
     Garder la v1 en service jusqu’à la migration de tous les clients

c) SUPPRIMER « email » — DANGEREUX (changement cassant)
   - Tous les clients peuvent dépendre du champ email
   - Comment le gérer :
     Phase 1 : marquer « email » comme obsolète dans la documentation de l’API
     Phase 2 : les services clients récupèrent l’e-mail depuis le service d’authentification
     Phase 3 : une fois tous les clients migrés, supprimer le champ
     Calendrier : de quelques semaines à quelques mois, selon la vélocité des équipes

   Alternative : ne jamais le supprimer. Continuer à le renvoyer à partir des données
   du service d’authentification, par commodité. Parfois, conserver un
   champ historique coûte moins cher que de coordonner sa suppression.

IDÉE CLÉ : c’est pourquoi les API de microservices sont difficiles à faire évoluer.
Dans un monolithe, renommer un champ est un simple refactoring dans l’IDE. Avec des
microservices, c’est un exercice de coordination entre plusieurs équipes, sur plusieurs sprints.

Les standards de description d’API comme OpenAPI et gRPC aident en :
- Générant automatiquement le code client
- Détectant les changements cassants avant le déploiement
- Assurant la sûreté des types à travers les frontières entre services

GRADING_RUBRIC:
- Doit classer correctement a) comme sans risque et b), c) comme cassants
- Doit proposer une stratégie de migration pour au moins un changement cassant
- Doit mentionner la période de transition / l’approche à double format
- Idée clé : l’évolution des API est l’un des coûts les PLUS ÉLEVÉS des microservices
- Bonus : mentionner le versionnement d’API ou OpenAPI/gRPC
```

---

## 📖 Serverless / Function as a Service (FaaS)

```
QUESTION_4:
Le serverless (FaaS) est décrit comme apportant « la facturation à l’usage à
l’exécution de code ». L’analogie est la suivante :

- Le stockage cloud a remplacé la planification de capacité par la facturation à l’usage
  (on paie ce qu’on stocke, pas la capacité des disques)
- Le serverless remplace le provisionnement de serveurs par la facturation à l’usage
  (on paie le temps d’exécution, pas des serveurs allumés)

1. Quels sont les avantages de ce modèle ?
2. Quelles sont ses limites ?
3. Le terme « serverless » est trompeur. Pourquoi ?
```

```
CORRECT_ANSWER_4:
1. Avantages :
   - AUCUN COÛT À L’ARRÊT : si votre fonction ne tourne pas, vous ne payez rien.
     Parfait pour les charges sporadiques.
   - AUCUNE GESTION DE SERVEUR : pas de correctifs, pas de planification de capacité, pas de
     supervision d’infrastructure.
   - MISE À L’ÉCHELLE AUTOMATIQUE : la plateforme gère la montée en charge de 0 à 1 000
     exécutions simultanées sans effort.
   - DÉPLOIEMENT RAPIDE : déployer une fonction en quelques secondes, pas en quelques heures.

2. Limites :
   - DÉMARRAGES À FROID : la première invocation après une période d’inactivité peut être lente
     (100 ms à 10 s) le temps que la plateforme provisionne les ressources.
   - LIMITES DE DURÉE D’EXÉCUTION : la plupart des fournisseurs plafonnent l’exécution des
     fonctions (par ex. AWS Lambda : 15 minutes maximum).
   - ENVIRONNEMENT LIMITÉ : ensemble restreint de langages, de bibliothèques et
     d’accès au système.
   - ABSENCE D’ÉTAT : chaque invocation peut tourner sur une machine différente.
     Pas d’état local entre les invocations.
   - DÉBOGAGE DIFFICILE : plus difficile de reproduire et de déboguer les problèmes
     qu’avec un serveur persistant.
   - DÉPENDANCE AU FOURNISSEUR : les API serverless sont très propriétaires.

3. Pourquoi « serverless » est trompeur :
   - La fonction TOURNE TOUJOURS SUR UN SERVEUR — simplement, vous ne le gérez pas.
   - Les exécutions suivantes peuvent tourner sur des serveurs DIFFÉRENTS.
   - Certains services (BigQuery, offres Kafka) utilisent « serverless » pour
     dire « mise à l’échelle automatique avec facturation à l’usage » — pas littéralement
     « sans serveurs ».
   - Le terme masque le fait que l’infrastructure existe toujours ;
     elle est simplement devenue le problème de quelqu’un d’autre.

GRADING_RUBRIC:
- Doit lister au moins 3 avantages et 3 limites
- Doit expliquer pourquoi le terme est trompeur
- Idée clé : le serverless transfère l’exploitation de vous vers le fournisseur,
  mais l’exploitation existe toujours
- Bonus : mentionner spécifiquement la latence des démarrages à froid
```

---

## 🧪 Quiz de contrôle

### Q1 : Matrice de décision d’architecture
```
QUESTION:
Pour chaque scénario, choisissez la meilleure architecture :
monolithe, microservices ou serverless

a) Une startup de 3 personnes qui construit le MVP d’un site e-commerce

b) Une entreprise de 500 personnes et 30 équipes qui construit une plateforme bancaire

c) Un gestionnaire de webhooks qui traite des événements GitHub (tâches sporadiques
   et de courte durée)

d) Une application de chat en temps réel avec des connexions WebSocket persistantes

e) Une équipe de 20 ingénieurs qui construit un outil RH interne
```

```
CORRECT_ANSWER:
a) MONOLITHE — 3 personnes ne peuvent pas exploiter des microservices. Livrez vite avec
   Django/Rails/Next.js. Optimisez plus tard.

b) MICROSERVICES — 30 équipes ONT BESOIN de déploiement et de responsabilité indépendants.
   La banque exige des frontières strictes entre services (paiements, comptes,
   conformité, etc.)

c) SERVERLESS — Les tâches sporadiques et courtes sont le cas d’usage idéal du
   serverless. Coût nul sans événement. Montée en charge automatique quand les
   événements affluent.

d) PAS DE SERVERLESS — Les connexions WebSocket sont de longue durée ; le serverless
   a des limites de durée d’exécution. Utilisez un service dédié (monolithe ou
   microservice) qui prend en charge les WebSocket.

e) MONOLITHE (éventuellement monolithe modulaire) — 20 ingénieurs sur un même produit
   peuvent se coordonner. Un outil RH interne n’a pas besoin de la complexité des
   microservices. S’il grandit, on le découpera plus tard.

GRADING_RUBRIC:
- Les 5 doivent être correctement recommandés
- d) doit explicitement rejeter le serverless avec le raisonnement sur les WebSocket
- Idée clé : le choix d’architecture dépend de la taille de l’équipe, du profil
  de charge et de la capacité d’exploitation
```

### Q2 : L’évolution DevOps
```
QUESTION:
Kleppmann décrit comment la philosophie DevOps/SRE a transformé l’exploitation.
Listez 5 principes de l’approche DevOps/SRE et expliquez en quoi chacun
diffère du travail d’administrateur système traditionnel.
```

```
CORRECT_ANSWER:
1. L’AUTOMATISATION PLUTÔT QUE LE TRAVAIL MANUEL :
   Traditionnel : se connecter en SSH aux serveurs, lancer des commandes à la main
   DevOps : Infrastructure as Code (Terraform), pipelines CI/CD,
   déploiements automatisés

2. DES VM ÉPHÉMÈRES PLUTÔT QUE DES SERVEURS DE LONGUE DURÉE :
   Traditionnel : « le serveur de production » — une machine unique, configurée
   à la main (un animal de compagnie)
   DevOps : les serveurs sont jetables (du bétail). On les détruit et on les recrée
   par automatisation.

3. DES DÉPLOIEMENTS FRÉQUENTS :
   Traditionnel : des versions mensuelles ou trimestrielles, soigneusement planifiées
   DevOps : plusieurs déploiements par jour, déploiements canary, feature flags

4. APPRENDRE DES INCIDENTS :
   Traditionnel : chercher le coupable (culture du blâme)
   DevOps : des post-mortems sans blâme — se concentrer sur l’amélioration du système,
   pas sur les erreurs individuelles

5. PRÉSERVER LA CONNAISSANCE COLLECTIVE :
   Traditionnel : la connaissance vit dans la tête d’une seule personne (« seul Bob sait
   comment fonctionne le système de sauvegarde »)
   DevOps : runbooks, documentation, astreintes tournantes, formation croisée
   pour que la connaissance survive au départ des personnes

GRADING_RUBRIC:
- Doit lister au moins 4 des 5 principes
- Doit les comparer à l’approche traditionnelle pour chacun
- Idée clé : le DevOps concerne les SYSTÈMES et les PROCESSUS, pas seulement les outils
- Bonus : mentionner des outils précis (Terraform, Kubernetes, etc.)
```

---

## 💡 À retenir

> **Les microservices résolvent un problème humain (l’indépendance des équipes), pas un problème technique. Ils ont du sens à grande échelle (50 ingénieurs ou plus) mais représentent un surcoût inutile pour les petites équipes. Chaque service devrait posséder sa base de données pour une véritable indépendance, mais cela crée des défis de cohérence des données. Le serverless est puissant pour les charges sporadiques mais inadapté aux processus longs ou avec état. Choisissez toujours l’architecture la plus simple qui résout vos problèmes réels.**

---

→ [Module 9 : Systèmes de données, droit et société](./09-module-law-and-society.md)
