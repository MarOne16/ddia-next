---
book_pages: "43-47"
pdf_pages: "43-47"
---

# Module 7 : Systèmes distribués vs mono-nœud

## 🎯 Objectif d’apprentissage
Comprendre quand la distribution est nécessaire, quand elle est prématurée, et ce que coûte réellement le passage au distribué. Apprendre à résister au réflexe « ajoutons simplement des serveurs ».

---

## 🎭 Situation : le dilemme de la startup

Vous êtes tech lead dans une startup SaaS en forte croissance. Votre unique base PostgreSQL gère :
- 2 000 requêtes/seconde
- 500 Go de données
- 99,9 % de disponibilité (environ 8,7 heures d’indisponibilité par an)

Le CEO lit un article de blog sur la façon dont Netflix utilise des centaines de microservices et des bases de données distribuées.

> *« Notre base de données est un point de défaillance unique ! Il faut la distribuer sur plusieurs nœuds pour la scalabilité et la tolérance aux pannes. Passons à CockroachDB ou Cassandra ! »*

---

## 🤔 À VOUS — Faut-il distribuer ?

```
QUESTION_1:
Avant de lire la suite, répondez honnêtement :

1. L’inquiétude du CEO au sujet du « point de défaillance unique » est-elle fondée ?
2. 2 000 req/s, est-ce beaucoup ? Une seule instance PostgreSQL peut-elle tenir ?
3. 500 Go, est-ce beaucoup ? Faut-il NÉCESSAIREMENT distribuer ?
4. Que recommanderiez-vous réellement, et que diriez-vous au CEO ?
```

```
CORRECT_ANSWER_1:
1. L’inquiétude sur le SPOF est en PARTIE fondée, mais exagérée :
   - Un nœud unique EST un point de défaillance unique en cas de panne matérielle
   - MAIS : PostgreSQL prend en charge la réplication en continu (primaire + secours)
   - Une configuration primaire + secours gère la plupart des scénarios de panne SANS
     passer au distribué
   - Ce n’est PAS la même chose qu’une base distribuée — c’est simplement de la haute
     disponibilité de base

2. 2 000 req/s, est-ce beaucoup ? NON.
   - Un PostgreSQL bien réglé sur du matériel moderne peut traiter 10 000 à 50 000
     requêtes simples par seconde
   - 2 000 req/s, c’est confortable pour un seul nœud
   - Vous êtes à ~4-20 % de la capacité de PostgreSQL

3. 500 Go, est-ce beaucoup ? NON.
   - Une seule machine peut aujourd’hui avoir facilement 2 à 16 To de SSD
   - 500 Go, c’est minuscule au regard du matériel moderne
   - DuckDB peut interroger 500 Go sur un ordinateur portable

4. Recommandation :
   « Nous n’avons PAS besoin d’une base distribuée. Voici ce dont nous avons besoin :
   - Un réplica en continu pour le basculement (PostgreSQL + Patroni)
   - Un pool de connexions (PgBouncer) pour gérer plus de connexions
   - Des réplicas en lecture si la charge en lecture augmente
   - Une indexation et une optimisation des requêtes correctes

   Passer à CockroachDB ou Cassandra ajouterait une complexité énorme
   (transactions distribuées, cohérence à terme, partitions réseau)
   pour un bénéfice NUL à notre échelle. Nous résoudrions des problèmes que nous
   n’avons pas tout en créant de nouveaux problèmes que nous n’avons pas les moyens de déboguer. »

   Citation de Kleppmann : « Un simple programme mono-thread sur un seul ordinateur
   peut être nettement plus performant qu’un cluster de plus de 100
   cœurs CPU. »

GRADING_RUBRIC:
- DOIT s’opposer à la distribution à cette échelle
- DOIT fournir des chiffres concrets montrant que PostgreSQL peut tenir
- DOIT proposer des alternatives plus simples (réplication, pool de connexions)
- Idée clé : la distribution ajoute une complexité ÉNORME ; ne le faites pas
  sauf si vous y êtes contraint
- Bonus : mentionner Patroni pour la haute disponibilité de PostgreSQL
- Bonus : citer le principe du « gros serveur unique »
- Pénalité : recommander une base distribuée pour 500 Go / 2 000 req/s
```

---

## 📖 La révélation : quand la distribution EST nécessaire

![Systèmes distribués vs mono-nœud](./assets/distributed_vs_single.png)

Kleppmann identifie **huit raisons valables** de passer au distribué :

### Les huit raisons

```
QUESTION_2:
Avant de lire la liste, essayez de trouver au moins 5 raisons légitimes
pour lesquelles un système DOIT être distribué sur plusieurs machines.
Pensez au-delà de « plus de données ».
```

```
CORRECT_ANSWER_2:
Les huit raisons :

1. DISTRIBUTION INHÉRENTE : plusieurs utilisateurs sur des appareils différents. Si votre
   application a deux utilisateurs, elle est déjà distribuée (leurs appareils communiquent
   via un réseau).

2. INTERACTIONS ENTRE SERVICES CLOUD : si les données sont dans un service mais traitées
   dans un autre (par ex. S3 → Spark), elles doivent traverser le réseau. Cloud
   native = intrinsèquement distribué.

3. TOLÉRANCE AUX PANNES / HAUTE DISPONIBILITÉ : si une machine meurt, une autre
   prend le relais. Cela exige de la redondance entre machines.

4. SCALABILITÉ : le volume de données ou de calcul dépasse ce qu’une machine
   peut gérer. (Mais vérifiez d’abord que vous avez vraiment atteint cette limite !)

5. LATENCE : des utilisateurs partout dans le monde ont besoin de serveurs géographiquement
   proches. Un utilisateur à Tokyo ne devrait pas attendre qu’un paquet aille jusqu’en
   Virginie et revienne.

6. ÉLASTICITÉ : la charge varie énormément (Black Friday). Le cloud peut
   monter/descendre en charge dynamiquement — impossible sur une seule machine.

7. MATÉRIEL SPÉCIALISÉ : différentes parties du système ont besoin de matériels différents
   (stockage objet = beaucoup de disques, entraînement ML = GPU,
   analytique = beaucoup de RAM).

8. CONFORMITÉ LÉGALE : les lois sur la localisation des données exigent que les données
   concernant des personnes de certaines juridictions soient stockées dans ce pays.
   Des utilisateurs dans plusieurs pays = des données à plusieurs endroits.

9. DURABILITÉ ENVIRONNEMENTALE : exécuter les tâches là où et quand l’énergie renouvelable
   est disponible. Des lieux différents à des moments différents.

GRADING_RUBRIC:
- Doit identifier au moins 5 des 9 raisons
- Doit inclure au moins une raison non évidente (légale, environnementale,
  latence)
- Idée clé : beaucoup de ces raisons NE concernent PAS l’échelle — elles concernent
  la géographie, le droit et la spécialisation du matériel
```

---

## 🤔 À VOUS — Les problèmes de la distribution

```
QUESTION_3:
Passons maintenant à l’AUTRE versant. Kleppmann affirme que la distribution a de
sérieux inconvénients. Pour chaque problème ci-dessous, expliquez-le avec vos propres mots
et donnez un exemple concret de la façon dont il vous rattraperait :

1. Les pannes réseau
2. Le surcoût de latence
3. Le débogage distribué
4. La cohérence des données entre services
5. Le problème du « parfois, un gros serveur unique est plus rapide »
```

```
CORRECT_ANSWER_3:
1. PANNES RÉSEAU :
   Chaque appel réseau peut échouer, expirer ou se perdre. Vous ne savez pas
   si la requête a été reçue ou non.
   Exemple : votre service de paiement appelle le service de stock pour réserver
   un article. Le réseau coupe. La réservation a-t-elle eu lieu ? Si vous réessayez,
   vous risquez de réserver deux fois. Sinon, l’article risque de ne pas être réservé.

2. SURCOÛT DE LATENCE :
   Un appel de fonction dans le même processus : ~nanosecondes. Un appel réseau
   vers un autre service : ~millisecondes (1 000 à 1 000 000 fois plus lent).
   Exemple : un chargement de page qui nécessite des données de 5 microservices implique
   5 appels réseau successifs. Même à 10 ms chacun, cela fait 50 ms rien qu’en
   surcoût réseau — avant tout calcul réel.

3. DÉBOGAGE DISTRIBUÉ :
   Quand le système est lent, OÙ est le goulot d’étranglement ? Dans le service A,
   le réseau entre A et B, le service B, ou la base derrière B ?
   Exemple : des utilisateurs signalent un paiement lent. La requête traverse 8 services.
   Il vous faut du tracing distribué (OpenTelemetry, Jaeger) rien que pour
   COMMENCER à diagnostiquer. Sans tracing, c’est déboguer dans le noir.

4. COHÉRENCE DES DONNÉES :
   Chaque service a sa propre base. Quand deux services doivent s’accorder
   sur des données, il n’existe pas de moyen simple de le faire de façon atomique.
   Exemple : une commande est passée (le service de commandes écrit dans sa base) et
   le paiement est débité (le service de paiement écrit dans sa base). Et si la
   commande est créée mais que le paiement échoue ? Vous avez alors un état incohérent
   entre deux bases. Les transactions distribuées sont théoriquement
   possibles, mais évitées en pratique dans les microservices.

5. UN GROS SERVEUR UNIQUE PEUT ÊTRE PLUS RAPIDE :
   Le surcoût réseau, la sérialisation, la coordination et les protocoles de consensus
   peuvent rendre un système distribué PLUS LENT qu’une seule machine.
   Exemple : les travaux de Frank McSherry ont montré qu’un programme mono-thread
   sur un seul ordinateur battait un cluster Spark de 128 cœurs sur des
   benchmarks de traitement de graphes. Le surcoût de la distribution du
   calcul dépassait le bénéfice du parallélisme.

GRADING_RUBRIC:
- Doit expliquer les 5 problèmes avec des exemples concrets
- Idée clé pour le n° 5 : la distribution a un SURCOÛT qui peut dépasser ses bénéfices
- Bonus : mentionner des outils précis (OpenTelemetry, Jaeger, Zipkin)
- Bonus : mentionner l’article de Frank McSherry « Scalability! But at what COST? »
```

---

## 🤔 À VOUS — Cadre de décision

```
QUESTION_4:
Vous conseillez trois entreprises différentes. Pour chacune, recommandez
de rester mono-nœud ou de passer au distribué. JUSTIFIEZ votre réponse
par des raisons précises.

Entreprise A : le site de commande d’une boulangerie de quartier
- 50 commandes/jour
- 100 produits au catalogue
- 3 employés

Entreprise B : une application de VTC présente dans 15 pays
- 100 000 courses/jour
- Mise en relation chauffeurs-passagers en temps réel
- Les utilisateurs attendent des temps de réponse < 2 secondes partout dans le monde

Entreprise C : un laboratoire de recherche en génomique
- Traitement de 50 To de données de séquençage ADN
- Lance des analyses par lots qui prennent 72 heures sur une seule machine
- Résultats nécessaires en moins de 8 heures pour des décisions cliniques
- Aucun utilisateur externe — outil interne uniquement
```

```
CORRECT_ANSWER_4:
Entreprise A : MONO-NŒUD. Sans hésitation.
- 50 commandes/jour, c’est dérisoire. SQLite suffirait.
- 100 produits tiennent en mémoire sur n’importe quelle machine.
- Pas besoin de tolérance aux pannes au-delà de sauvegardes régulières.
- Un Raspberry Pi pourrait faire tourner ce site. Pas de sur-ingénierie.
- « Un tableur peut suffire ! » (Kleppmann)

Entreprise B : DISTRIBUÉ. Nécessairement.
- LATENCE : des utilisateurs dans 15 pays ont besoin de serveurs proches. Un utilisateur
  à São Paulo ne peut pas attendre que les paquets aillent jusqu’à Tokyo.
- SCALABILITÉ : 100 000 courses/jour = ~70 courses/minute = la mise en relation en temps réel
  exige une puissance de calcul importante.
- TOLÉRANCE AUX PANNES : une application de VTC doit être hautement disponible —
  les gens en dépendent pour se déplacer.
- CONFORMITÉ LÉGALE : chaque pays a ses propres exigences de localisation
  des données (données européennes dans l’UE, etc.)
- Architecture concrète : centres de données régionaux avec bases locales,
  coordination globale pour les fonctionnalités inter-régions.

Entreprise C : DISTRIBUÉ pour le calcul, éventuellement mono-nœud pour le stockage.
- SCALABILITÉ : 50 To de traitement qui prennent 72 heures sur une machine
  mais doivent se terminer en 8 heures → il faut un parallélisme ~×9 → répartir
  sur ~9 à 12 machines.
- MAIS : aucun utilisateur externe, donc pas d’exigence de latence ni de disponibilité.
- Les DONNÉES peuvent éventuellement résider sur un seul gros serveur de stockage (NAS/SAN).
- Le CALCUL doit être réparti sur plusieurs machines.
- Cela ressemble davantage au HPC/supercalcul qu’au cloud computing.
- À envisager : une seule machine avec 128 cœurs et 1 To de RAM pourrait-elle
  suffire ? Peut-être — vérifiez avant de distribuer.

GRADING_RUBRIC:
- Entreprise A : DOIT recommander un seul nœud
- Entreprise B : DOIT recommander le distribué avec plusieurs raisons
- Entreprise C : nuancé — DOIT envisager si une grosse machine unique
  pourrait suffire avant d’opter par défaut pour la distribution
- Idée clé : la décision dépend des exigences PRÉCISES, pas de règles
  générales
- Pénalité : recommander le distribué pour l’entreprise A
```

---

## 📖 Cloud computing vs supercalcul

Kleppmann établit une distinction importante entre deux types de calcul à grande échelle :

```
QUESTION_5:
Quelles sont les différences clés entre le cloud computing et le supercalcul
(HPC) ? Pensez à :
- Les types de problèmes que chacun résout
- La gestion des pannes
- L’architecture réseau
- Le modèle de confiance
```

```
CORRECT_ANSWER_5:
| Aspect | Cloud computing | Supercalcul (HPC) |
|--------|----------------|---------------------|
| Finalité | Services en ligne, systèmes métier, traitement de données | Calcul scientifique (météo, dynamique moléculaire, climat) |
| Gestion des pannes | Les services continuent malgré les pannes de nœuds (haute disponibilité) | Tout le cluster s’arrête, est réparé, redémarre depuis un point de contrôle |
| Réseau | IP/Ethernet, topologie de Clos, partagé entre locataires | Spécialisé (RDMA, topologies maillage/tore), dédié |
| Confiance | Locataires qui ne se font pas confiance (forte isolation) | Forte confiance entre utilisateurs (environnement de recherche partagé) |
| Géographie | Réparti sur plusieurs régions dans le monde | Tous les nœuds au même endroit |
| Type de charge | Beaucoup de petites requêtes ou des traitements par lots modérés | D’énormes calculs par lots monolithiques |
| Exigence de disponibilité | 99,99 %+ (les services doivent toujours tourner) | Non requise (les traitements par lots ont une fin définie) |

POURQUOI C’EST IMPORTANT POUR LES DATA ENGINEERS :
Les systèmes analytiques à grande échelle (comme les clusters Spark) partagent certaines
caractéristiques avec le supercalcul :
- Traitement par lots de gros jeux de données
- Point de contrôle et redémarrage en cas de panne
- Exigences réseau à haut débit

Comprendre les deux paradigmes vous aide à choisir la bonne approche
pour votre charge de travail.

GRADING_RUBRIC:
- Doit identifier au moins 4 différences
- Doit mentionner la différence de gestion des pannes (dégradation progressive
  vs arrêt et redémarrage)
- Doit mentionner la différence réseau (partagé vs dédié)
- Bonus : faire le lien avec le data engineering (Spark ressemble au HPC)
```

---

## 🧪 Quiz de contrôle

### Q1 : La check-list de la distribution
```
QUESTION:
Créez une check-list de décision « dois-je distribuer ? ». Un nouveau système est
proposé. Quelles 5 questions devriez-vous poser AVANT de décider de le distribuer
sur plusieurs machines ?
```

```
CORRECT_ANSWER:
La check-list de décision de distribution :

1. « UNE SEULE MACHINE PEUT-ELLE TENIR ? »
   Vérifier : les données tiennent-elles sur une seule machine ? Une machine peut-elle
   absorber la charge de requêtes ? Les machines modernes ont plus de 128 cœurs, des
   téraoctets de RAM et des pétaoctets de SSD. Souvent, la réponse est oui.

2. « QUELLE EST L’EXIGENCE DE DISPONIBILITÉ ? »
   Si 99,9 % de disponibilité suffit, une seule machine avec des sauvegardes régulières
   et un basculement manuel peut suffire. Si 99,99 %+ est requis, il faut
   de la redondance entre machines.

3. « LES UTILISATEURS SONT-ILS GÉOGRAPHIQUEMENT RÉPARTIS ? »
   Si tous les utilisateurs sont dans une région, un seul centre de données suffit.
   S’ils sont dans le monde entier, il faut un déploiement multi-régions pour la latence.

4. « Y A-T-IL DES EXIGENCES LÉGALES/DE CONFORMITÉ ? »
   Les lois sur la localisation des données peuvent imposer de répartir les données entre
   juridictions, indépendamment des besoins techniques.

5. « QUELLE EST L’EXPERTISE DE L’ÉQUIPE ? »
   Un système distribué exige des compétences en : consensus distribué,
   débogage réseau, cohérence à terme, transactions distribuées,
   observabilité. L’équipe les a-t-elle ? Peut-elle se permettre
   la courbe d’apprentissage ?

QUESTION BONUS : « Avons-nous d’abord optimisé la solution mono-nœud ? »
   Avant de distribuer, essayez : de meilleurs index, l’optimisation des requêtes,
   un pool de connexions, du cache, la montée en charge verticale (une machine plus grosse).

GRADING_RUBRIC:
- Doit inclure la question « une seule machine peut-elle tenir ? »
- Doit inclure au moins un facteur non technique (légal, expertise de l’équipe)
- Doit insister sur l’optimisation avant la distribution
- Idée clé : la distribution doit être le DERNIER recours, pas le premier
```

### Q2 : Observabilité
```
QUESTION:
Kleppmann cite l’« observabilité » comme un défi clé des systèmes
distribués. Que signifie l’observabilité dans ce contexte ? Citez 3
outils ou techniques précis utilisés pour l’assurer.
```

```
CORRECT_ANSWER:
OBSERVABILITÉ : la capacité à comprendre l’état interne d’un
système distribué en examinant ses sorties (logs, métriques, traces).
Il s’agit de pouvoir poser de NOUVELLES questions sur le comportement du système,
et pas seulement de consulter des tableaux de bord prédéfinis.

Les trois piliers de l’observabilité :

1. LOGS : enregistrer les événements au fil de l’eau.
   Outils : stack ELK (Elasticsearch, Logstash, Kibana), Grafana Loki
   Exemple : « Le service A a reçu la requête X à l’instant T et a renvoyé
   le code d’erreur 500 »

2. MÉTRIQUES : mesures numériques agrégées dans le temps.
   Outils : Prometheus, Grafana, Datadog
   Exemple : « La latence p99 des requêtes est de 250 ms, le taux d’erreur est de 0,1 % »

3. TRACING DISTRIBUÉ : suivre une requête à travers plusieurs services,
   en montrant la durée de chaque étape.
   Outils : OpenTelemetry, Jaeger, Zipkin
   Exemple : « La requête R est passée par : API Gateway (2 ms) → service d’auth (5 ms)
   → service produit (150 ms) → base de données (145 ms). Le goulot d’étranglement est
   la requête en base. »

POURQUOI C’EST DIFFICILE : dans une application monolithique, on peut consulter un seul
fichier de log et un seul ensemble de métriques. Dans un système distribué, l’information
pertinente est éparpillée dans des dizaines de services, chacun avec ses
propres logs et métriques. Le tracing permet de les CORRÉLER entre services.

GRADING_RUBRIC:
- Doit définir correctement l’observabilité (pas seulement « supervision »)
- Doit citer au moins 3 outils précis
- Doit mentionner spécifiquement le tracing distribué
- Bonus : expliquer les trois piliers (logs, métriques, traces)
```

---

## 💡 À retenir

> **Ne passez pas au distribué tant que vous n’y êtes pas obligé. Un seul serveur bien optimisé encaisse bien plus que ce que la plupart des ingénieurs imaginent. Quand la distribution EST nécessaire (pour la latence, la conformité, la tolérance aux pannes ou une échelle réelle), assumez-la — mais comprenez ses coûts : pannes réseau, complexité du débogage, défis de cohérence et surcoût d’exploitation. Demandez-vous toujours : « Avons-nous exploité au maximum ce qu’une seule machine peut faire ? »**

---

→ [Module 8 : Microservices, serverless et patterns d’architecture](./08-module-microservices-serverless.md)
