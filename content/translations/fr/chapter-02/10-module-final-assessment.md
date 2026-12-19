# Module 10 : Chapitre 2 — Évaluation finale

## 🎯 Objectif
Voici un examen complet par scénarios couvrant TOUTES les exigences non fonctionnelles du chapitre 2 : performance, fiabilité, scalabilité et maintenabilité. Pas d’indices ici, seulement des situations réalistes qui demandent votre jugement. Chaque scénario teste plusieurs concepts à la fois.

---

## 📋 Structure de l’évaluation

- **6 scénarios**, de complexité croissante
- **Durée estimée :** 30 à 45 minutes
- **Notation :** chaque scénario dispose d’une grille pour l’évaluation par LLM
- **Critère de réussite :** démontrer votre compréhension des compromis (pas seulement des « bonnes réponses »)

---

## Scénario 1 : le fan-out des notifications
**Difficulté : ⭐⭐**

```
QUESTION:
Vous construisez les notifications d’une application de réseau
professionnel. Quand une entreprise publie une offre d’emploi, chaque
abonné de cette entreprise doit recevoir une notification dans sa boîte
de réception in-app.

- 20 000 offres publiées par jour ; au pic de la saison des recrutements,
  50 offres/seconde
- L’entreprise médiane a 300 abonnés ; les 50 plus grandes entreprises
  ont chacune entre 2 et 15 millions d’abonnés
- Les utilisateurs ouvrent leur boîte ~40 millions de fois par jour
- Exigence produit : les notifications doivent apparaître en moins d’une
  minute

1. Comparez le calcul de chaque boîte à la lecture et le fan-out à
   l’écriture. Estimez le travail impliqué.
2. Quelle conception choisissez-vous, et comment gérez-vous les 50
   très grandes entreprises ?
3. Que se passe-t-il au pic de la saison des recrutements, et comment
   votre conception garde-t-elle les lectures de boîte rapides ?
```

```
CORRECT_ANSWER:
1. Estimations de charge :
   - Taux moyen de publication : 20 000 / 86 400 ≈ 0,23 offre/seconde ;
     avec le fan-out à 300 abonnés médians ≈ 70 écritures de boîte par
     seconde en moyenne (bien plus au pic : 50 offres/s × 300 = 15 000
     écritures/s pour les entreprises typiques).
   - Lectures de boîte : 40 M / 86 400 ≈ 460 lectures/seconde en
     moyenne. Avec le calcul à la lecture, chaque lecture devrait
     interroger les offres de chaque entreprise suivie et les fusionner.
   Le fan-out à l’écriture est modeste pour les entreprises typiques ; le
   calcul à la lecture répète la fusion à chaque ouverture de boîte.

2. Hybride (comme la solution du livre pour les célébrités) : fan-out à
   l’écriture pour les entreprises normales (boîte précalculée /
   matérialisée), mais stocker à part les offres des très grandes
   entreprises et les fusionner à la lecture (une seule offre d’une
   entreprise à 15 M d’abonnés créerait sinon 15 millions d’écritures).
   Le seuil doit reposer sur le coût de fan-out mesuré. Les offres de ces
   entreprises peuvent être mises en cache, car beaucoup d’utilisateurs
   les lisent.

3. Au pic, mettre le travail de fan-out en file d’attente. La file
   absorbe le pic ; les notifications peuvent mettre plus de temps à
   apparaître (et manquer brièvement l’objectif d’une minute), mais les
   lectures de boîte restent rapides car elles sont servies depuis la
   boîte matérialisée. On échange de la fraîcheur contre de la
   performance de lecture.

GRADING_RUBRIC:
- Doit produire des estimations de charge raisonnables (l’ordre de
  grandeur suffit)
- Doit choisir le fan-out à l’écriture pour les entreprises typiques,
  avec justification
- Doit traiter les grandes entreprises à part (fusion à la lecture)
- Doit utiliser une file pour absorber les pics et expliquer que les
  lectures restent rapides
- Doit reconnaître le compromis sur la fraîcheur pendant les pics
- Idée clé : ce sont les cas extrêmes (très grandes entreprises), pas la
  médiane, qui pilotent la conception
- Pénalité : diffuser 15 millions d’écritures de façon synchrone par offre
```

---

## Scénario 2 : l’audit du tableau de bord de latence
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Vous rejoignez une fintech et passez en revue son monitoring. Vous
trouvez :

- Le tableau de bord principal affiche « temps de réponse moyen : 95 ms »
  pour l’API de paiement
- Le panneau « p99 global » est calculé en moyennant le p99 de chacun des
  12 serveurs, chaque minute, puis en moyennant ces valeurs par minute en
  un chiffre horaire
- Le temps de réponse est mesuré dans le handler applicatif, de sa
  première à sa dernière ligne
- La page de paiement fait 25 appels parallèles à des services internes ;
  chaque service annonce « p99 < 300 ms »
- Le SLA promet aux clients entreprises des « paiements rapides »

Listez tous les problèmes que vous voyez, expliquez pourquoi chacun
compte, et proposez un dispositif corrigé de monitoring et de SLO/SLA.
```

```
CORRECT_ANSWER:
Problèmes :
1. Temps de réponse moyen : la moyenne ne dit pas combien d’utilisateurs
   ont subi ce délai ; elle masque la queue. Utiliser la médiane (p50)
   pour l’expérience typique et p95/p99/p999 pour la queue.

2. Moyenner des p99 entre serveurs et dans le temps n’a aucun sens
   mathématique. Approche correcte : chaque serveur enregistre des
   histogrammes (HdrHistogram, t-digest, DDSketch…) ; on fusionne
   (additionne) les histogrammes entre serveurs et fenêtres de temps,
   puis on calcule les percentiles.

3. Mesurer dans le handler ne capture que le temps de service. Cela rate
   les délais d’attente en file (attente d’un thread/CPU, files du
   répartiteur de charge, tampons sortants), la latence réseau et le
   blocage en tête de file. Mesurer le temps de réponse côté client (ou
   au moins au répartiteur de charge).

4. 25 appels parallèles avec chacun un p99 < 300 ms : amplification de
   la latence de queue. Probabilité qu’au moins un appel dépasse
   300 ms ≈ 1 − 0,99^25 ≈ 22 %. Donc environ 1 page de paiement sur 5
   dépasse 300 ms alors que chaque backend « respecte son p99 ». Les
   services internes appelés en fan-out ont besoin d’objectifs sur des
   percentiles plus élevés (p999), ou il faut réduire le fan-out.

5. « Paiements rapides » dans le SLA n’est pas mesurable. Un SLA doit
   reposer sur un SLO concret et préciser les conséquences.

Dispositif corrigé :
- Histogrammes de temps de réponse côté client (ou répartiteur),
  correctement fusionnés
- SLO, par ex. : p50 < 200 ms, p99 < 1 s pour la page de paiement ;
  ≥ 99,9 % des requêtes valides sans erreur ; sur une fenêtre de
  30 jours ; avec une définition claire de « requête valide »
- SLA : le contrat par-dessus le SLO, par ex. des avoirs si la cible de
  disponibilité est manquée, avec des exclusions définies
- Des SLO internes sur des percentiles plus élevés pour les backends en
  fan-out

GRADING_RUBRIC:
- Doit identifier les cinq problèmes (moyenne, percentiles moyennés,
  mesure côté serveur, amplification de la latence de queue, SLA vague)
- Doit donner la bonne correction pour chacun (percentiles, fusion
  d’histogrammes, mesure côté client, objectifs backend plus stricts /
  moins de fan-out, SLO concret + conséquences)
- Doit calculer ou estimer l’amplification (~22 %)
- Idée clé : chacune de ces erreurs fait paraître le système meilleur
  que ce que vivent les utilisateurs
```

---

## Scénario 3 : la surcharge qui ne s’arrêtait pas
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Une plateforme de billetterie ouvre les ventes d’un concert au stade à
10:00.

- Capacité normale de l’API d’achat : 5 000 req/s
- 10:00:00 : 40 000 personnes appuient sur « Acheter » en quelques
  secondes
- L’appli mobile relance immédiatement les requêtes échouées, jusqu’à
  3 fois, avec un timeout de 2 secondes
- 10:02 : les temps de réponse dépassent 20 secondes ; taux d’erreur
  85 %
- 10:30 : la demande réelle est tombée à 3 000 req/s, mais l’API reçoit
  toujours 11 000 req/s et reste inutilisable jusqu’à ce que les
  ingénieurs redémarrent tout à 10:55

1. Expliquez, étape par étape, ce qui s’est passé, avec la terminologie
   du livre.
2. Pourquoi le système ne s’est-il pas rétabli à 10:30, alors que la
   demande réelle était sous la capacité ?
3. Proposez une refonte couvrant le comportement client, le
   comportement serveur et l’expérience utilisateur.
```

```
CORRECT_ANSWER:
1. Étape par étape :
   - La demande a largement dépassé le débit maximal, donc les requêtes
     se sont accumulées en file. Les temps de réponse ont augmenté
     brutalement quand le débit a approché puis dépassé la capacité
     (attente en file).
   - Avec un timeout de 2 secondes, les clients ont abandonné alors que
     leurs requêtes étaient encore en file (le serveur continuait de
     travailler pour des clients partis), et ont immédiatement réessayé
     jusqu’à 3 fois. Chaque requête d’origine est devenue jusqu’à 4.
     C’est une tempête de tentatives.
   - Le serveur a dépensé sa capacité sur des requêtes dont les clients
     avaient déjà expiré, devenant moins efficace pendant que la charge
     augmentait.

2. C’est une défaillance métastable : un cercle vicieux où la surcharge
   rend le système moins efficace, ce qui le maintient surchargé. Les
   tentatives (et le travail sur les requêtes abandonnées) ont maintenu
   la charge effective à 11 000 req/s, au-dessus de la capacité, alors
   que la demande réelle était de 3 000. Un tel système peut rester
   surchargé jusqu’à ce qu’on le redémarre ou qu’on le réinitialise.

3. Refonte :
   - Client : backoff exponentiel avec aléa (jitter) ; moins de
     tentatives ; un disjoncteur ou un seau à jetons pour cesser de
     marteler un service défaillant.
   - Serveur : délestage (rejeter vite et à moindre coût les requêtes en
     excès au lieu de les mettre en file jusqu’à expiration) ;
     contre-pression (dire aux clients de ralentir / de réessayer dans N
     secondes) ; files bornées ; abandonner les requêtes dont les
     clients ont déjà expiré.
   - Expérience utilisateur : une salle d’attente virtuelle qui admet
     les utilisateurs au rythme que le système peut absorber. Cela
     transforme un pic incontrôlé en débit maîtrisé (c’est aussi une
     file d’attente, mais explicite et équitable).

GRADING_RUBRIC:
- Doit expliquer l’attente en file comme cause de la hausse des temps de
  réponse
- Doit identifier la tempête de tentatives et la multiplication de la
  charge
- Doit nommer la défaillance métastable et expliquer pourquoi elle a
  persisté
- Doit proposer des mesures côté client (backoff, disjoncteur) ET côté
  serveur (délestage, contre-pression)
- Bonus : remarquer que le serveur a gaspillé du travail sur des requêtes
  abandonnées
- Bonus : une salle d’attente / un contrôle d’admission pour l’expérience
  utilisateur
```

---

## Scénario 4 : la revue de fiabilité
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
On vous demande d’évaluer la fiabilité d’un système de résultats
d’analyses médicales avant son déploiement dans 30 hôpitaux.

Architecture :
- Un primaire PostgreSQL avec une réplique dans la même baie
- 6 serveurs applicatifs identiques, déployés tous à la fois par un script
- Une instance unique de broker de messages qui livre les résultats aux
  appareils des médecins
- Des sauvegardes nocturnes sur un disque du même datacenter ; la
  restauration n’a jamais été testée
- La configuration est modifiée directement sur les serveurs de
  production

Historique récent : le mois dernier, une modification de configuration
par une personne d’astreinte a causé 2 heures de résultats manquants. La
réponse de la direction a été d’exiger deux signatures pour chaque
modification.

1. Identifiez les points de défaillance uniques et les risques de fautes
   corrélées.
2. Qu’est-ce qui compte le plus ici : éviter les pannes, ou éviter la
   perte/corruption permanente de données ? Justifiez.
3. Critiquez la réponse de la direction à l’incident de configuration et
   proposez-en une meilleure.
4. Proposez un plan priorisé (5 actions principales) avec justifications.
```

```
CORRECT_ANSWER:
1. SPOF et risques corrélés :
   - Le broker de messages unique est un SPOF : s’il tombe, les
     résultats n’atteignent plus les médecins.
   - Primaire et réplique dans la même baie : une faute corrélée
     (alimentation de la baie, switch) fait tomber les deux. La
     redondance fonctionne le mieux quand les fautes sont indépendantes ;
     répartir sur plusieurs baies/zones de disponibilité.
   - Sauvegardes dans le même datacenter : une faute au niveau du
     datacenter (incendie, inondation, courant) peut détruire à la fois
     les données de production et les sauvegardes.
   - Déployer les 6 serveurs applicatifs à la fois : une mauvaise version
     est une faute logicielle corrélée qui frappe tous les nœuds
     simultanément.
   - Restauration non testée : des sauvegardes impossibles à restaurer
     n’existent peut-être pas.

2. Les deux comptent, mais la perte ou corruption permanente des
   résultats d’analyses est la catastrophe : des résultats faux ou
   manquants peuvent directement nuire aux patients et ne peuvent pas
   être annulés. Une courte panne est grave dans un hôpital, mais
   récupérable (avec des procédures de repli comme téléphoner au
   laboratoire). L’exactitude compte aussi énormément (cf. Post Office
   Horizon : un logiciel non fiable peut nuire aux personnes).

3. Deux signatures traite l’« erreur humaine » comme la cause et tente
   de contrôler les comportements par des procédures plus strictes.
   Le livre : l’« erreur humaine » est un symptôme du système
   sociotechnique. Mieux : postmortem sans reproche pour comprendre ce
   qui s’est passé ; config sous contrôle de version, validée et testée ;
   déploiement progressif des modifications de config ; retour arrière
   rapide ; monitoring/alertes sur la livraison des résultats ; aucune
   modification manuelle sur les serveurs de production.

4. Exemple de plan priorisé :
   1. Tester les restaurations et stocker les sauvegardes hors site /
      dans une autre région (la perte de données est le pire scénario).
   2. Rendre le broker de messages redondant (supprimer le SPOF).
   3. Déplacer la réplique dans une autre baie ou zone ; s’entraîner à
      la bascule.
   4. Déploiements progressifs (rolling/canary) du code et de la config,
      avec retour arrière ; config gérée comme du code.
   5. Monitoring de bout en bout de la livraison des résultats (côté
      client), plus postmortems sans reproche ; plus tard, injection de
      fautes pour vérifier que la tolérance aux fautes fonctionne
      réellement.

GRADING_RUBRIC:
- Doit identifier comme risques le SPOF du broker, la réplique dans la
  même baie et les sauvegardes dans le même datacenter
- Doit identifier les déploiements simultanés comme risque de faute
  logicielle corrélée
- Doit prioriser l’évitement de la perte/corruption de données, avec
  justification
- Doit critiquer la règle des deux signatures comme une façon de blâmer
  les individus et proposer des corrections systémiques (déploiement
  progressif, retour arrière, validation, postmortem sans reproche)
- Doit produire un plan priorisé avec justifications
- Bonus : tester les restaurations ; injection de fautes une fois la
  redondance en place
- Bonus : évoquer le scandale Horizon de la Poste britannique
```

---

## Scénario 5 : la proposition de mise à l’échelle
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
Une entreprise SaaS d’analytique tourne sur une seule instance
PostgreSQL (32 cœurs, 256 Go de RAM). Chiffres :

- Aujourd’hui : 1 200 req/s au pic, 60 % de CPU au pic, 2 To de données
- Croissance : la charge et les données doublent tous les 12 mois
- Le temps de réponse p99 est de 400 ms aujourd’hui ; le SLO est
  p99 < 800 ms
- 10 ingénieurs, pas d’équipe d’exploitation dédiée

L’ingénieur principal propose de migrer vers un cluster sans partage de
30 nœuds avec autoscaling, « conçu pour supporter 100 fois la charge
actuelle ».

1. Avec les principes du livre, évaluez l’objectif « 100× ».
2. Estimez approximativement quand le dispositif actuel atteindra ses
   limites.
3. Comparez scalabilité verticale et horizontale pour cette équipe, y
   compris les coûts d’exploitation et de maintenabilité.
4. Faites une recommandation avec un calendrier.
```

```
CORRECT_ANSWER:
1. Planifier pour 100×, c’est planifier deux ordres de grandeur à
   l’avance. Le livre : une architecture adaptée à un niveau de charge a
   peu de chances de supporter 10×, donc on la repensera probablement à
   chaque ordre de grandeur ; il vaut rarement la peine de planifier à
   plus d’un ordre de grandeur, car les besoins évolueront. Viser 100×
   risque un effort gaspillé et une conception rigide.

2. À 60 % de CPU au pic avec une charge qui double chaque année, le CPU
   dépasserait 100 % en moins d’un an (60 % → 120 % au bout de 12 mois).
   Comme le temps de réponse augmente brutalement près de la capacité
   (attente en file), le SLO p99 sera probablement violé bien avant
   100 %, peut-être dans 6 à 9 mois. Les données (2 To → 4 To → 8 To)
   sont moins urgentes mais à surveiller.

3. Scalabilité verticale : passer à une instance plus grosse (par ex.
   64 à 96 cœurs). Simple, pas de sharding, pas de complexité de système
   distribué ; adaptée à une équipe de 10 personnes sans exploitation
   dédiée. Mais le coût croît plus vite que linéairement, les goulots
   font qu’un matériel 2× ne donne pas forcément un débit 2×, et il y a
   un plafond. Elle fait gagner peut-être 1 à 2 ans.
   Scalabilité horizontale (sans partage) : potentiel de scalabilité
   linéaire, capacité flexible, tolérance aux fautes entre zones. Mais
   elle exige un sharding explicite et apporte la complexité des
   systèmes distribués ; l’autoscaling ajoute des surprises
   opérationnelles si la charge est prévisible (ici, une croissance
   régulière, assez prévisible). Pour une équipe sans exploitation,
   c’est un coût important en maintenabilité et en exploitabilité.
   À envisager aussi : des répliques en lecture pour une analytique très
   orientée lecture, l’optimisation des requêtes, une base cloud native
   qui sépare stockage et calcul.

4. Recommandation : scalabilité verticale maintenant (gagner du temps à
   moindre coût), optimiser les requêtes les plus lourdes, et ajouter des
   répliques en lecture si les lectures dominent. En parallèle, concevoir
   pour ~10× (un ordre de grandeur) : identifier une clé de sharding
   naturelle (par ex. l’ID du client/locataire, puisque c’est du SaaS
   multi-tenant) et la prototyper, pour que le passage au sans partage
   se fasse dans 12 à 18 mois sur la base de goulots mesurés, pas de
   spéculations. Réévaluer chaque trimestre avec des mesures de charge
   récentes.

GRADING_RUBRIC:
- Doit critiquer le 100× avec le principe « un ordre de grandeur »
- Doit estimer que les limites arrivent en un an environ (et que le SLO
  casse avant 100 % de CPU à cause de l’attente en file)
- Doit comparer verticale et horizontale, complexité et charge
  opérationnelle comprises
- Doit faire une recommandation concrète avec calendrier
- Bonus : l’ID de locataire comme clé de sharding naturelle ; remarquer
  qu’une charge prévisible n’exige pas forcément d’autoscaling
- Pénalité : « ne jamais distribuer » ou « distribuer 100× maintenant »
  sans nuance
```

---

## Scénario 6 : le débat sur la réécriture de la plateforme
**Difficulté : ⭐⭐⭐⭐⭐**

```
QUESTION:
Vous êtes le nouveau responsable de l’ingénierie d’une entreprise de
logistique de 15 ans. Situation :

- Un monolithe (2 M de lignes de Java) adossé à une base Oracle ; les
  fonctionnalités mettent 3 à 4 mois à sortir
- 3 pannes le trimestre dernier : une panne matérielle dans l’unique
  datacenter (6 heures), une mauvaise modification de config (2 heures),
  un bug d’année bissextile dans une bibliothèque de dates (tous les
  serveurs ont planté à minuit, 3 heures)
- Un outil maison d’automatisation des déploiements auquel « personne
  n’ose toucher »
- Le p50 de l’API de suivi est de 150 ms, mais le p99 est de 12 s, et les
  20 plus gros chargeurs (55 % du chiffre d’affaires) se plaignent sans
  cesse
- La charge croît de 25 % par an
- Le conseil d’administration vous propose un choix : (A) une réécriture
  « big bang » de 18 mois en 60 microservices sur une nouvelle
  plateforme cloud, ou (B) une amélioration incrémentale

Rédigez une recommandation au conseil couvrant la performance, la
fiabilité (matérielle, logicielle, humaine), la scalabilité et la
maintenabilité. Soyez explicite sur les compromis, et expliquez ce que
vous mesureriez pour savoir si vous réussissez.
```

```
CORRECT_ANSWER:
Une bonne réponse recommande (B) l’amélioration incrémentale (en
incluant éventuellement l’extraction progressive de composants), et
traite chaque domaine :

PERFORMANCE
- p99 de 12 s avec un p50 de 150 ms → une queue énorme. Les plus gros
  chargeurs ont probablement le plus de données (comme les clients les
  plus précieux d’Amazon), donc la queue frappe les comptes les plus
  importants. Enquêter sur ces chemins de code (gros comptes, attente en
  file, blocage en tête de file).
- Définir des SLO en percentiles (par ex. p99 < 1,5 s pour le suivi),
  mesurés côté client, agrégés par fusion d’histogrammes.

FIABILITÉ
- Matériel : l’unique datacenter est un SPOF ; ajouter une deuxième zone
  de disponibilité/datacenter pour la bascule (et permettre les mises à
  jour progressives).
- Logiciel : le bug d’année bissextile est une faute logicielle corrélée
  classique (le même bug sur chaque nœud, dormant jusqu’à une
  circonstance inhabituelle, comme la seconde intercalaire de 2012).
  Atténuer par des tests des cas limites de date/heure, des déploiements
  progressifs, l’isolation des processus et le monitoring.
- Humain : la panne de config est un symptôme du système, pas une
  « erreur humaine ». Déploiement progressif de la config, validation,
  retour arrière rapide, postmortems sans reproche.

SCALABILITÉ
- 25 % de croissance par an, c’est modéré et prévisible. Inutile de
  planifier pour 100× ; concevoir pour ~10× au plus. La scalabilité
  verticale et des répliques en lecture peuvent suffire pendant des
  années ; n’extraire des composants que là où des goulots mesurés
  l’exigent.

MAINTENABILITÉ
- Exploitabilité : l’outil de déploiement intouchable est un problème
  d’automatisation : le rendre observable, documenté, avec reprise
  manuelle, ou le remplacer par un outil standard bien connu.
- Simplicité : le monolithe de 2 M de lignes est peut-être une grosse
  boule de boue, mais 60 microservices ajouteraient la complexité des
  systèmes distribués (un système de 5 services est plus simple qu’un
  système de 50). Introduire d’abord de bonnes abstractions et des
  frontières modulaires dans le monolithe ; extraire des services là où
  les frontières sont claires.
- Évolutivité : la réécriture big bang est très irréversible : 18 mois
  sans retour possible, pendant que l’ancien système doit toujours être
  maintenu et que les besoins business continuent de changer. Préférer
  des étapes incrémentales et réversibles (pattern strangler, faire
  tourner l’ancien et le nouveau côte à côte, revenir en arrière si
  besoin).

COMPROMIS DE (B)
- Plus lent pour atteindre une architecture « propre » ; vivre plus
  longtemps avec le legacy ; exige la discipline de continuer à améliorer
  plutôt que de seulement livrer des fonctionnalités (priorités de
  l’organisation, cf. le livre sur fonctionnalités vs tests).

MESURES DU SUCCÈS
- p50/p99 du suivi par segment de clients vs SLO
- Nombre et durée des incidents, % causés par des changements
- Délai de livraison des fonctionnalités (3–4 mois → cible)
- Fréquence de déploiement et temps de retour arrière
- Marge par rapport à la croissance de charge projetée

GRADING_RUBRIC:
- Doit recommander l’amélioration incrémentale (ou une alternative
  solidement justifiée) et expliquer pourquoi la réécriture big bang est
  risquée (irréversibilité, complexité inutile de 60 services)
- Performance : doit interpréter l’écart p50/p99 et le relier aux gros
  clients précieux ; doit proposer des SLO en percentiles
- Fiabilité : doit classer les trois pannes (SPOF matériel, faute
  logicielle corrélée, humain/config) et proposer une correction pour
  chacune
- Doit refuser de blâmer des individus pour la panne de config
- Scalabilité : doit affirmer que 25 %/an ne justifie pas une refonte
  massive ; planification à un ordre de grandeur
- Maintenabilité : doit traiter l’exploitabilité (outil de déploiement),
  la simplicité et l’évolutivité (irréversibilité)
- Doit proposer des métriques de succès concrètes
- Idée clé : les exigences non fonctionnelles interagissent ; la
  réécriture échangerait des problèmes connus contre des problèmes
  nouveaux, plus gros et irréversibles
```

---

## 🏆 Chapitre 2 terminé !

Si vous avez parcouru les 10 modules, vous comprenez maintenant :

- ✅ Le fan-out, la matérialisation et le compromis entre travail à la lecture et à l’écriture
- ✅ Débit vs temps de réponse, l’attente en file et les défaillances métastables
- ✅ Les percentiles, la latence de queue et pourquoi la moyenne trompe
- ✅ L’amplification de la latence de queue, les SLO et SLA, et comment agréger les percentiles
- ✅ Fautes vs défaillances, points de défaillance uniques et injection de fautes
- ✅ Fautes matérielles indépendantes vs fautes logicielles corrélées
- ✅ L’humain dans la fiabilité et les postmortems sans reproche
- ✅ Décrire la charge, et la scalabilité verticale vs disque partagé vs sans partage
- ✅ Exploitabilité, simplicité et évolutivité

**La méta-leçon du chapitre 2 :** « rapide », « fiable », « scalable » et « maintenable » ne veulent rien dire tant qu’on ne les a pas précisés : quel percentile, quelles fautes, quelle croissance, quels changements. La compétence d’un ingénieur senior consiste à transformer des souhaits vagues en exigences mesurables, et à savoir quels compromis accepter pour les satisfaire.

---

## 📝 Retour sur soi

Avant de passer au chapitre 3, demandez-vous :

1. Laquelle des quatre exigences non fonctionnelles est la plus faible dans un système que je connais ?
2. Est-ce que je connais le temps de réponse p99 des services sur lesquels je travaille, et est-il mesuré correctement ?
3. Quand ai-je vu pour la dernière fois un incident attribué à une « erreur humaine » ? Quelle était la vraie cause systémique ?
4. Quelle décision de mon projet actuel est la moins réversible ?

---

→ Retour à la [vue d’ensemble du chapitre](./00-chapter-overview.md)
