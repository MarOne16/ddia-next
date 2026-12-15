---
book_pages: "41-42"
pdf_pages: "65-66"
---

# Module 4 : SLO, SLA et mesure de la latence en pratique

## 🎯 Objectif d’apprentissage
Comprendre l’amplification de la latence de queue dans les requêtes en fan-out, rédiger un SLO concret, le distinguer d’un SLA, et calculer correctement les percentiles dans le monitoring (sans jamais les moyenner).

---

## 🎭 Situation : la page produit aux 40 appels backend

Vous travaillez pour un site de réservation de voyages. Afficher une page d’hôtel demande **40 appels backend en parallèle** : prix, disponibilités, avis, photos, cartes, points de fidélité, etc. Chaque équipe backend annonce fièrement :

> *« Notre service est rapide : seulement 1 % de nos appels prennent plus d’une seconde. »*

Pourtant, l’équipe front-end mesure qu’**environ un tiers des chargements de page d’hôtel** prennent plus d’une seconde. Pendant ce temps, l’équipe commerciale négocie avec un gros client entreprise qui veut des garanties contractuelles :

> *« Il nous faut un engagement que votre API de réservation est rapide et disponible. Que pouvez-vous nous promettre exactement, et que se passe-t-il si vous ne tenez pas votre promesse ? »*

---

## 🤔 À VOUS — D’où viennent les pages lentes ?

```
QUESTION_1:
Chacun des 40 appels backend a, indépendamment, 1 % de chances de
prendre plus d’une seconde. Les appels s’exécutent en parallèle.

1. Quelle est la probabilité qu’un chargement de page soit lent (> 1 s) ?
   Expliquez votre raisonnement.
2. Pourquoi exécuter les appels en parallèle ne résout-il pas le
   problème ?
3. Qu’est-ce que cela implique pour le percentile sur lequel chaque
   équipe backend devrait être évaluée ?
```

```
CORRECT_ANSWER_1:
1. La page n’est rapide que si les 40 appels sont TOUS rapides :
   P(tous rapides) = 0,99^40 ≈ 0,67
   P(page lente) = 1 − 0,67 ≈ 0,33, soit environ un chargement sur trois.

2. Avec des appels parallèles, la requête de l’utilisateur doit quand
   même attendre la fin de l’appel le PLUS LENT. Il suffit d’un seul
   appel lent pour rendre toute la page lente. Le parallélisme supprime
   la somme des latences, pas le maximum.

3. Les backends appelés de nombreuses fois par requête utilisateur
   doivent être évalués sur des percentiles bien plus élevés (p99,9 ou
   au-delà), car leur queue devient l’expérience typique de
   l’utilisateur. Cet effet s’appelle l’amplification de la latence de
   queue.

GRADING_RUBRIC:
- Doit calculer 1 − 0,99^40 ≈ 33 % (accepter 30–35 %)
- Doit expliquer que la requête attend l’appel parallèle le plus lent
- Doit conclure que les queues des backends demandent des objectifs plus
  stricts
- Bonus : nommer l’« amplification de la latence de queue » (tail latency
  amplification)
- Erreur fréquente : multiplier 40 × 1 % = 40 % (proche mais faux sur le
  principe ; les probabilités ne s’additionnent pas)
```

---

## 📖 La révélation : l’amplification de la latence de queue

Kleppmann explique que les hauts percentiles sont **particulièrement importants dans les services backend appelés plusieurs fois** pour servir une seule requête utilisateur. Même si les appels sont parallèles, la requête attend le plus lent :

```
user request ──┬──► backend A   ███ 20 ms
               ├──► backend B   ████ 25 ms
               ├──► backend C   ███████████████████████████ 1,200 ms  ◄── one slow call
               └──► backend D   ███ 18 ms
                                                        │
user waits ─────────────────────────────────────────────┘ 1,200 ms
```

Même si seul un faible pourcentage des appels backend est lent, la probabilité d’en rencontrer un augmente avec le nombre d’appels, si bien qu’une **proportion plus élevée de requêtes utilisateur finit par être lente**. C’est **l’amplification de la latence de queue**.

Le lien avec le module 1 est direct : le fan-out multiplie non seulement la charge, mais aussi *l’exposition à la queue*.

---

## 📖 La révélation : SLO et SLA

Les percentiles servent couramment à définir des **objectifs de niveau de service (SLO)** et des **accords de niveau de service (SLA)**. L’exemple de SLO du livre :

- temps de réponse médian **< 200 ms**
- 99e percentile **< 1 seconde**
- au moins **99,9 % des requêtes valides** donnent une réponse sans erreur

| | SLO | SLA |
|---|---|---|
| Quoi | Une **cible** de performance et de disponibilité | Un **contrat** qui précise ce qui se passe si le SLO n’est pas atteint |
| Exemple | « p99 < 1 s, 99,9 % sans erreur » | « Si la disponibilité mensuelle est < 99,9 %, le client reçoit un avoir de 10 % » |
| Qui s’en soucie | L’équipe d’ingénierie, les consommateurs internes | Les clients, le juridique, la finance |

Le livre ajoute une réserve : c’est l’idée de base, mais « en pratique, définir de bonnes métriques de disponibilité pour les SLO et les SLA n’est pas simple ». (Quelles requêtes comptent comme « valides » ? Sur quelle fenêtre de temps ? Mesurées où ?)

---

## 🤔 À VOUS — Rédigez le SLO

```
QUESTION_2:
Rédigez un SLO pour l’API de réservation demandée par le client
entreprise. Incluez :
- au moins un objectif de latence exprimé en percentiles
- un objectif de disponibilité
- la fenêtre de mesure et l’endroit où l’on mesure

Décrivez ensuite ce que le SLA ajouterait par-dessus. Enfin, nommez deux
ambiguïtés qu’il faudrait lever avant de signer.
```

```
CORRECT_ANSWER_2:
Exemple de SLO :
- Temps de réponse médian de POST /bookings < 300 ms ; p99 < 1,5 s
- Au moins 99,9 % des requêtes valides renvoient une réponse sans erreur
- Mesuré sur une fenêtre glissante de 30 jours, au niveau du répartiteur
  de charge / côté client (pour inclure le délai d’attente en file)

Le SLA par-dessus : un contrat qui énonce les conséquences d’un SLO
manqué, par ex. des avoirs (10 % de la facture mensuelle si la
disponibilité est < 99,9 %, 25 % si < 99 %), la façon dont le client les
réclame, et les exclusions (maintenance planifiée annoncée 7 jours à
l’avance, erreurs causées par le client).

Ambiguïtés à lever (deux au choix) :
- Qu’est-ce qu’une requête « valide » ? (Les erreurs client 4xx
  comptent-elles ? Les requêtes rejetées par la limitation de débit ?)
- Où la latence est-elle mesurée : serveur, répartiteur de charge,
  client ?
- Sur quelle fenêtre les percentiles sont-ils calculés (par minute, par
  jour, par mois) ?
- Une réponse lente mais réussie compte-t-elle comme « disponible » ?
- Comment compte-t-on une indisponibilité partielle (une région en
  panne) ?

GRADING_RUBRIC:
- Doit inclure un objectif de latence basé sur des percentiles (médiane
  et/ou p99)
- Doit inclure un objectif de disponibilité exprimé en pourcentage de
  requêtes valides
- Doit préciser la fenêtre et le point de mesure
- Doit décrire le SLA comme le contrat assorti de conséquences
  (remboursement/avoir)
- Doit nommer au moins deux vraies ambiguïtés
- Pénalité : n’utiliser qu’une moyenne pour la latence
- Bonus : fixer le SLO interne plus strict que le SLA externe pour garder
  une marge de sécurité
```

---

## 🔑 Concept critique : calculer correctement les percentiles

Pour afficher des percentiles sur un tableau de bord, on les calcule en continu, par ex. sur une fenêtre glissante de 10 minutes, recalculée chaque minute.

- **Approche la plus simple** : garder tous les temps de réponse de la fenêtre et les trier chaque minute.
- **Approche efficace** : des algorithmes d’approximation à coût CPU et mémoire minimal. Le livre cite des bibliothèques open source : **HdrHistogram**, **t-digest**, **OpenHistogram** et **DDSketch**.

Et le piège dans lequel tombent beaucoup d’équipes :

> Faire la moyenne de percentiles (par ex. pour réduire la résolution temporelle ou combiner les données de plusieurs machines) n’a aucun sens mathématique. La bonne façon d’agréger des données de temps de réponse est **d’additionner les histogrammes**.

---

## 🧪 Quiz de contrôle

### Q1 : Le bug du percentile moyenné
```
QUESTION:
Votre tableau de bord combine les p99 de 4 serveurs en en faisant la
moyenne :
Serveur A : 100 ms, B : 110 ms, C : 105 ms, D : 4 000 ms → « p99 = 1 079 ms ».

Le serveur D ne traite que 1 % du trafic. Expliquez pourquoi la valeur
moyennée n’a pas de sens et comment calculer le p99 de toute la flotte.
```
```
CORRECT_ANSWER:
Un percentile est une propriété de toute la distribution. Moyenner des
percentiles ignore combien de requêtes chaque serveur a traitées et la
forme de chaque distribution. Ici, le serveur D (1 % du trafic) a le
même poids que les autres, donc le « p99 de la flotte » est fortement
gonflé. Dans d’autres cas, la moyenne peut tout aussi bien masquer un
problème. Le résultat ne correspond à aucun vrai percentile des requêtes
des utilisateurs.

Méthode correcte : chaque serveur enregistre un histogramme (ou un
sketch) des temps de réponse ; on fusionne (additionne) les histogrammes
de tous les serveurs et de toutes les fenêtres de temps, puis on calcule
le p99 à partir de l’histogramme fusionné. Des outils comme HdrHistogram,
t-digest ou DDSketch permettent la fusion.

GRADING_RUBRIC:
- Doit affirmer que moyenner des percentiles n’a pas de sens
  mathématique
- Doit expliquer le problème de pondération / de forme de la distribution
- Doit proposer d’additionner/fusionner les histogrammes, puis de
  calculer le percentile
- Bonus : nommer une bibliothèque de sketch fusionnable
```

### Q2 : SLO ou SLA ?
```
QUESTION:
Classez chaque phrase comme SLO, SLA ou ni l’un ni l’autre :
a) « 99,95 % des requêtes réussiront chaque mois ; sinon le client
   reçoit un avoir de 15 %. »
b) « Notre objectif interne : p99 de l’API de recherche sous 400 ms. »
c) « Le service est vraiment rapide. »
d) « L’équipe sera alertée si le taux d’erreur dépasse 0,5 % sur 5 min. »
```
```
CORRECT_ANSWER:
a) SLA : un contrat qui précise ce qui se passe (avoir) si la cible
   n’est pas atteinte. (Il contient un SLO, la cible de 99,95 %.)
b) SLO : une cible mesurable, sans conséquence contractuelle.
c) Ni l’un ni l’autre : non mesurable.
d) Ni l’un ni l’autre, strictement : c’est une règle d’alerte. Elle peut
   être dérivée d’un SLO (alerter avant que le SLO ne soit violé) mais
   n’est pas en soi un objectif ou un accord.

GRADING_RUBRIC:
- a SLA, b SLO, c ni l’un ni l’autre
- Pour d, accepter « ni l’un ni l’autre / alerte dérivée d’un SLO » avec
  justification
- Idée clé : SLA = SLO + conséquences dans un contrat
```

### Q3 : L’amplification dans votre propre conception
```
QUESTION:
Une requête vers votre API appelle 3 backends en séquence puis 10
backends en parallèle. Nommez deux techniques de conception qui réduisent
l’impact de l’amplification de la latence de queue, et expliquez le
compromis de chacune.
```
```
CORRECT_ANSWER:
Deux au choix :
- Réduire le fan-out : combiner ou mettre en cache les résultats des
  backends (par ex. précalculer une partie de la réponse, comme pour les
  fils matérialisés). Compromis : plus de travail à l’écriture,
  possibles données périmées.
- Timeouts avec dégradation gracieuse : afficher la page sans le
  composant lent (par ex. la page sans les avis). Compromis : une
  réponse incomplète.
- Des objectifs de percentile plus stricts pour les backends très
  sollicités (p999 au lieu de p99). Compromis : plus d’effort
  d’ingénierie pour ces équipes.
- Requêtes de couverture (hedged requests) : envoyer une requête en
  double à une autre réplique si la première est lente, et prendre la
  première réponse. Compromis : charge supplémentaire sur les backends.

GRADING_RUBRIC:
- Deux techniques valables, chacune avec son compromis
- Idée clé : chaque atténuation coûte quelque chose (fraîcheur,
  complétude, charge, effort d’ingénierie)
- Bonus : remarquer que les 3 appels séquentiels s’additionnent, donc
  leurs médianes comptent aussi
```

---

## 💡 À retenir

> **Quand une requête se démultiplie vers de nombreux backends, la queue de ces backends devient l’expérience typique de l’utilisateur : définissez donc vos SLO en percentiles (le SLA est le contrat qui dit ce qui se passe quand ils ne sont pas tenus) et agrégez la latence en fusionnant des histogrammes, jamais en moyennant des percentiles.**

---

## 🔗 Et ensuite

Nous avons défini « fonctionner vite ». Maintenant : que signifie, pour un système, continuer à fonctionner tout court quand certaines de ses parties tombent en panne ?

→ [Module 5 : Fautes, défaillances et tolérance aux fautes](./05-module-faults-and-fault-tolerance.md)
