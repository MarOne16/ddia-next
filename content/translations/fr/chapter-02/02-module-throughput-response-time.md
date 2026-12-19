---
book_pages: "37-39"
pdf_pages: "61-63"
---

# Module 2 : Débit, temps de réponse et surcharge

## 🎯 Objectif d’apprentissage
Distinguer le débit du temps de réponse, expliquer pourquoi le temps de réponse explose quand un système approche de sa capacité, et reconnaître les tempêtes de tentatives (retry storms) qui peuvent empêcher un système surchargé de se rétablir.

---

## 🎭 Situation : Black Friday sur le service de paiement

Vous gérez l’API de passage de commande d’un e-commerçant. Les tests de charge ont montré qu’un cluster peut traiter environ **2 000 commandes par seconde**. Un jour normal, le trafic tourne autour de **800 requêtes/seconde** et le temps de réponse médian est de **90 ms**.

Le matin du Black Friday, le trafic grimpe :

| Heure | Requêtes/s | Temps de réponse médian |
|---|---|---|
| 08:00 | 800 | 90 ms |
| 09:00 | 1 400 | 140 ms |
| 10:00 | 1 800 | 450 ms |
| 10:15 | 1 950 | 3 200 ms |
| 10:20 | 2 600 (?!) | timeouts |

Le VP Engineering vous écrit :

> *« Le trafic a été multiplié par 2,4 mais la latence par 35. Et pourquoi recevons-nous soudain 2 600 requêtes par seconde alors que le marketing dit que les vrais acheteurs ont plafonné à 1 950 ? »*

---

## 🤔 À VOUS — Expliquez la courbe

```
QUESTION_1:
1. Pourquoi le temps de réponse a-t-il augmenté bien plus vite que le
   trafic, surtout entre 1 800 et 1 950 requêtes/seconde ?
2. D’où pourraient venir les 650 requêtes/seconde « en trop » à 10:20,
   si le trafic réel des acheteurs n’a pas augmenté ?
3. Le trafic redescend à 800 req/s à 11:00, mais le service continue de
   tomber en timeout. Comment est-ce possible ?
```

```
CORRECT_ANSWER_1:
1. L’attente en file (queueing). Quand une requête arrive sur un système
   très chargé, le CPU est probablement encore occupé par des requêtes
   précédentes, donc la nouvelle requête attend. Quand le débit approche
   du maximum que le matériel peut traiter (~2 000/s), les délais
   d’attente augmentent brutalement, pas linéairement. L’essentiel des
   3,2 secondes est du temps passé à attendre dans des files, pas à
   traiter.

2. Les nouvelles tentatives (retries). Les réponses sont devenues si
   lentes que les clients ont expiré et renvoyé leurs requêtes. Chaque
   nouvelle tentative ajoute de la charge à un service déjà saturé, ce
   qui le ralentit encore et provoque d’autres timeouts : une tempête de
   tentatives (retry storm).

3. Le système est en défaillance métastable : un cercle vicieux où la
   surcharge le rend moins efficace, ce qui le maintient surchargé. Même
   après la disparition du déclencheur initial (le fort trafic réel),
   l’arriéré et les tentatives répétées le maintiennent saturé. Un tel
   système peut rester surchargé jusqu’à ce qu’on le redémarre ou qu’on
   le réinitialise d’une autre manière.

GRADING_RUBRIC:
- Doit identifier l’attente en file comme raison de l’augmentation non
  linéaire
- Doit identifier les timeouts clients + nouvelles tentatives comme
  source de la charge supplémentaire
- Doit expliquer le cycle auto-entretenu (surcharge → timeouts →
  tentatives → plus de surcharge)
- Bonus : utiliser les termes « retry storm » et « défaillance
  métastable »
- Idée fausse fréquente : « les serveurs sont devenus plus lents ». Non :
  le temps de service par requête a à peine changé ; c’est le temps
  d’attente qui a explosé
```

---

## 📖 La révélation : deux métriques, une relation

Kleppmann définit les deux principales métriques de performance :

- **Temps de réponse** : le temps écoulé entre le moment où un utilisateur fait une requête et celui où il reçoit la réponse. Mesuré en secondes (ou ms, ou µs).
- **Débit** (throughput) : le nombre de requêtes par seconde, ou le volume de données par seconde, que le système traite. Mesuré en « quelque chose par seconde ». Pour une allocation matérielle donnée, il existe un **débit maximal**.

Dans l’étude de cas des fils, « posts par seconde » et « écritures de fil par seconde » sont des métriques de débit ; « temps de chargement du fil » et « délai avant qu’un post atteigne les abonnés » sont des métriques de temps de réponse.

Elles sont liées par **l’attente en file** :

```
response
  time
   │                                   │
   │                                  ╱
   │                                 ╱
   │                               ╱
   │                           _.-'
   │                    __..--'
   │___________....----'
   └───────────────────────────────────┴──► throughput
                                   max capacity
```

À faible débit, les requêtes sont servies presque immédiatement. Quand le débit approche de la capacité, chaque nouvelle requête a plus de chances de trouver le CPU occupé, et **les délais d’attente augmentent brutalement**.

Le livre précise aussi à quoi *sert* chaque métrique :

> Le temps de réponse est généralement ce qui importe le plus aux utilisateurs, alors que le débit détermine les ressources de calcul nécessaires (par ex. combien de serveurs il vous faut) et donc le coût.

---

## 📖 La révélation : quand un système surchargé ne se rétablit pas

Le livre décrit exactement ce qui s’est passé à 10:20. Un système proche de la surcharge peut entrer dans un cercle vicieux : longues files → les clients expirent et **renvoient** → encore plus de charge. C’est une **tempête de tentatives** (retry storm), et l’état qui en résulte, où le système reste surchargé même après la baisse de la charge, est une **défaillance métastable**. Elle a causé de graves pannes en production.

Défenses mentionnées dans le livre :

| Où | Technique | Ce qu’elle fait |
|---|---|---|
| Client | **Backoff exponentiel** | Augmenter *et rendre aléatoire* l’attente entre deux tentatives |
| Client | **Disjoncteur** (circuit breaker) / **seau à jetons** (token bucket) | Cesser temporairement d’envoyer des requêtes à un service qui a récemment renvoyé des erreurs ou expiré |
| Serveur | **Délestage** (load shedding) | Détecter l’approche de la surcharge et rejeter proactivement certaines requêtes |
| Serveur | **Contre-pression** (backpressure) | Demander aux clients de ralentir |
| Les deux | Algorithmes de file d’attente et de répartition de charge | Le choix de l’algorithme influe sur le déroulement de la surcharge |

---

## 🤔 À VOUS — Le temps de réponse n’est pas une seule chose

```
QUESTION_2:
Les logs de votre service de paiement indiquent que chaque requête prend
40 ms de traitement. Les utilisateurs mesurent 900 ms entre l’appui sur
« Payer » et l’affichage de la confirmation.

Avec des termes précis, expliquez où ont pu passer les 860 ms restantes.
Pourquoi le livre dit-il qu’il faut mesurer les temps de réponse côté
CLIENT ?
```

```
CORRECT_ANSWER_2:
Termes (tels que le livre les emploie) :
- Temps de réponse = ce que voit le client, y compris tous les délais
  où qu’ils se produisent.
- Temps de service = le temps pendant lequel le service traite
  activement la requête (40 ms).
- Délai d’attente en file = attendre un CPU/thread avant que le
  traitement commence, ou attendre un tampon réseau avant l’envoi
  d’une réponse.
- Latence = le temps pendant lequel la requête n’est pas activement
  traitée, par ex. la latence réseau (temps de transit sur le réseau).

Les 860 ms sont de la latence réseau dans les deux sens + des délais
d’attente (avant le traitement sur le serveur, dans les répartiteurs de
charge, dans les tampons réseau sortants) + des délais dus à des
événements aléatoires (pauses du GC, retransmission TCP après une perte
de paquet, changements de contexte, défauts de page).

On mesure côté client parce que le délai d’attente ne fait pas partie du
temps de service. Un chronomètre côté serveur qui démarre au début de
votre handler ne verra jamais le temps passé par la requête dans une
file. Quelques requêtes lentes peuvent bloquer des requêtes rapides
derrière elles (blocage en tête de file), et seul le client le voit.

GRADING_RUBRIC:
- Doit distinguer temps de réponse et temps de service
- Doit mentionner la latence réseau et les délais d’attente en file
- Doit expliquer que les mesures côté serveur manquent le temps d’attente
- Bonus : nommer le blocage en tête de file (head-of-line blocking)
- Bonus : lister des sources de délais aléatoires (pause du GC, perte de
  paquet + retransmission TCP, changement de contexte, défaut de page)
- Idée fausse fréquente : utiliser « latence » et « temps de réponse »
  comme des synonymes exacts (le livre les sépare)
```

---

## 🔑 Concept critique : latence vs temps de réponse

Le livre emploie ces termes avec précision (figure 2-4) :

```
client ──request──►  [ queue ]  [ service time ]  [ queue ] ──response──► client
        └─ network ─┘                                       └─ network ─┘
        latency                                               latency
|<──────────────────────── response time (what the client sees) ──────────────────────>|
```

- **Temps de réponse** : tout ce que voit le client.
- **Temps de service** : uniquement le traitement actif.
- **Délai d’attente en file** : attendre un CPU, un thread ou un tampon réseau.
- **Latence** : terme générique pour le temps pendant lequel la requête est *latente*, non activement traitée. La **latence réseau** est le temps passé à transiter sur le réseau.

**Blocage en tête de file** (head-of-line blocking) : un serveur ne peut traiter que peu de choses en parallèle (limité par exemple par ses cœurs CPU), donc un petit nombre de requêtes lentes peut retenir celles qui suivent. Ces requêtes ont des temps de service courts mais des temps de réponse longs.

---

## 🧪 Quiz de contrôle

### Q1 : Quelle métrique ?
```
QUESTION:
Classez chaque élément comme métrique de DÉBIT ou de TEMPS DE RÉPONSE :
a) Kafka ingère 300 Mo/s d’événements
b) La page de recherche s’affiche en 450 ms
c) Le batch de nuit traite 2 To par heure
d) Une confirmation de paiement arrive chez le commerçant 3 secondes
   après que le client a payé
e) La passerelle d’API traite 50 000 requêtes par seconde
```
```
CORRECT_ANSWER:
a) Débit (volume de données par seconde)
b) Temps de réponse
c) Débit (volume de données par unité de temps)
d) Temps de réponse (délai de bout en bout d’une opération, comme le
   « délai avant qu’un post soit livré aux abonnés » du livre)
e) Débit

GRADING_RUBRIC:
- Les cinq doivent être corrects pour la note maximale
- Idée clé : le débit, c’est « quelque chose par seconde » ; le temps de
  réponse, c’est le temps écoulé pour une requête
- (d) est le plus piégeux : c’est un délai pour un événement, donc un
  temps de réponse
```

### Q2 : Casser une tempête de tentatives
```
QUESTION:
Votre application mobile relance immédiatement un appel d’API échoué,
jusqu’à 5 fois. Expliquez pourquoi c’est dangereux pendant une
surcharge, et décrivez deux changements (un côté client, un côté
serveur) qui aideraient.
```
```
CORRECT_ANSWER:
Danger : pendant une surcharge, chaque requête expirée devient jusqu’à
6 requêtes. La charge se multiplie précisément au moment où le serveur a
le moins de capacité, ce qui provoque une tempête de tentatives et
éventuellement une défaillance métastable qui persiste après le pic
d’origine.

Côté client (un au choix) :
- Backoff exponentiel avec aléa (jitter), pour que les tentatives
  s’étalent au lieu d’arriver par vagues synchronisées
- Un disjoncteur ou un seau à jetons qui cesse d’envoyer des requêtes à
  un service qui a récemment échoué
- Moins de tentatives

Côté serveur (un au choix) :
- Délestage : rejeter tôt et à moindre coût les requêtes en excès (par
  ex. HTTP 503) au lieu de les mettre en file jusqu’à leur expiration
- Contre-pression : demander aux clients de ralentir

GRADING_RUBRIC:
- Doit expliquer comment les tentatives multiplient la charge pendant
  une surcharge
- Doit donner une technique valable côté client
- Doit donner une technique valable côté serveur
- Bonus : expliquer pourquoi l’aléa compte (éviter les tentatives
  synchronisées)
- Bonus : mentionner que rejeter vite coûte moins cher qu’expirer
  lentement
```

### Q3 : Coût vs expérience
```
QUESTION:
Votre directeur financier veut réduire les coûts d’infrastructure en
faisant tourner les serveurs à 90 % d’utilisation moyenne au lieu de
50 %. Avec les concepts de ce module, que lui diriez-vous ?
```
```
CORRECT_ANSWER:
Le débit détermine le coût, mais les utilisateurs vivent le temps de
réponse. Près de la capacité, les délais d’attente augmentent
brutalement : à 90 % d’utilisation, les temps de réponse seront bien plus
élevés et bien plus variables qu’à 50 %. Le moindre pic ferait dépasser
la capacité, avec un risque de timeouts, de tempêtes de tentatives et de
défaillance métastable.

Réponse raisonnable : on peut augmenter un peu l’utilisation, mais
seulement avec une marge mesurée pour les pics, de l’autoscaling ou du
délestage en place, et un objectif explicite de temps de réponse (SLO)
dont on vérifie qu’il tient toujours.

GRADING_RUBRIC:
- Doit relier le débit au coût et le temps de réponse à l’expérience
  utilisateur
- Doit expliquer que le temps de réponse croît de façon non linéaire
  près de la capacité
- Doit mentionner le risque lié aux pics / au manque de marge
- Bonus : proposer de décider à partir d’un objectif de temps de réponse
  plutôt que d’un chiffre d’utilisation
- Pénalité : affirmer que le temps de réponse reste constant jusqu’à
  100 %
```

---

## 💡 À retenir

> **Le débit décide de ce que vous payez ; le temps de réponse décide de ce que ressentent les utilisateurs. Près de la capacité, l’attente en file fait exploser les temps de réponse, et des tentatives naïves peuvent transformer une surcharge temporaire en défaillance métastable qui survit au pic.**

---

## 🔗 Et ensuite

Le temps de réponse n’est pas un chiffre unique. C’est une distribution. Voyons comment la décrire.

→ [Module 3 : Percentiles et latence de queue](./03-module-percentiles-tail-latency.md)
