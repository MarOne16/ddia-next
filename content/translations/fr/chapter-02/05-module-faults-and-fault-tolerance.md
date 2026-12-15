---
book_pages: "43-44"
pdf_pages: "67-68"
---

# Module 5 : Fautes, défaillances et tolérance aux fautes

## 🎯 Objectif d’apprentissage
Définir la fiabilité, distinguer une **faute** (fault) d’une **défaillance** (failure), identifier les points de défaillance uniques, et comprendre pourquoi injecter volontairement des fautes peut rendre un système plus fiable.

---

## 🎭 Situation : la revue d’incident

Vous êtes SRE dans une entreprise de livraison de repas. Le rapport d’incident de la nuit dernière indique :

> *02:14 : Un des trois nœuds du cluster de la base des commandes a perdu son disque.*
> *02:14 : Le cluster a promu une réplique ; les commandes ont continué normalement.*
> *03:40 : L’instance Redis qui stocke les sessions des livreurs a planté. C’est une instance unique.*
> *03:40–04:25 : Les livreurs ne pouvaient pas se connecter. Aucune livraison n’a été dispatchée pendant 45 minutes.*

À la réunion du matin, le responsable des opérations déclare :

> *« Donc, on a eu deux défaillances cette nuit. »*

Le CTO ajoute :

> *« Et je veux qu’on commence à tuer volontairement des serveurs de production chaque semaine. Netflix le fait. »*

Un silence s’installe.

---

## 🤔 À VOUS — Fautes ou défaillances ?

```
QUESTION_1:
1. Avec une terminologie précise, y a-t-il eu « deux défaillances » cette
   nuit ? Classez chaque événement comme faute, défaillance, ou les deux,
   et expliquez.
2. Quel composant était un point de défaillance unique (SPOF) ? Pourquoi ?
3. L’idée du CTO de tuer volontairement des serveurs en production
   est-elle imprudente ou sensée ? Défendez votre position.
```

```
CORRECT_ANSWER_1:
1. Non. Kleppmann distingue :
   - Faute : une partie précise du système cesse de fonctionner
     correctement (un disque, une machine, une dépendance).
   - Défaillance : le système dans son ensemble cesse de fournir le
     service requis aux utilisateurs (il ne respecte pas le SLO).

   - 02:14, perte du disque : une FAUTE. Le cluster l’a tolérée en
     promouvant une réplique, donc les utilisateurs n’ont rien remarqué.
     Ce n’était pas une défaillance du système.
   - 03:40, plantage de Redis : une FAUTE qui a dégénéré en DÉFAILLANCE.
     Les livreurs ne pouvaient pas se connecter et aucune livraison n’a
     été dispatchée pendant 45 minutes.

2. L’instance Redis unique contenant les sessions des livreurs. Une
   faute dans cette seule partie a dégénéré en défaillance de tout le
   service, ce qui est la définition d’un point de défaillance unique.

3. Sensée, avec précaution. C’est de l’injection de fautes / du chaos
   engineering. Beaucoup de bugs critiques viennent d’une mauvaise
   gestion des erreurs. Provoquer délibérément des fautes garantit que
   les mécanismes de tolérance aux fautes sont exercés en permanence,
   et augmente la confiance qu’ils fonctionneront quand des fautes
   surviendront naturellement. Cela n’a de sens que dans un système
   conçu pour tolérer ces fautes, et il faut commencer petit, avec un
   rayon d’impact limité, pendant les heures ouvrées, avec des gens qui
   surveillent.

GRADING_RUBRIC:
- Doit définir correctement faute vs défaillance (composant vs système
  entier / SLO)
- Doit classer la perte du disque comme une faute tolérée (pas une
  défaillance)
- Doit classer le plantage de Redis comme une faute ayant causé une
  défaillance
- Doit identifier l’instance Redis unique comme le SPOF
- Doit défendre l’injection de fautes comme sensée pour les systèmes
  tolérants aux fautes, avec justification
- Bonus : nommer le « chaos engineering » ; mentionner que le code de
  gestion des erreurs est rarement exercé
- Bonus : précautions (commencer petit, périmètre limité, heures ouvrées)
```

---

## 📖 La révélation : fiabilité = fonctionner correctement, même quand les choses tournent mal

Le livre liste les attentes typiques derrière « fonctionner correctement » :

- L’application remplit la fonction attendue par l’utilisateur.
- Elle tolère que l’utilisateur fasse des erreurs ou l’utilise de manière inattendue.
- Ses performances sont suffisantes pour le cas d’usage, sous la charge et le volume de données prévus.
- Elle empêche les accès non autorisés et les abus.

La fiabilité signifie donc, grosso modo, **« continuer à fonctionner correctement, même quand les choses tournent mal »**.

### Faute vs défaillance

- **Faute** : une *partie* précise d’un système cesse de fonctionner correctement (un disque dysfonctionne, une machine plante, une dépendance subit une panne).
- **Défaillance** : le système *dans son ensemble* cesse de fournir le service requis, c’est-à-dire qu’il ne respecte pas le SLO.

La distinction prête à confusion parce que **c’est la même chose à des niveaux différents**. Si un disque dur cesse de fonctionner, le disque est *défaillant*. Si le système se résume à ce seul disque, le système est défaillant lui aussi. Mais si le système comporte plusieurs disques contenant des copies des données, le disque mort n’est qu’une *faute* du point de vue du système plus large, et elle peut être tolérée.

```
   component level            system level
   ───────────────            ────────────
   disk dies       ──fault──► replica takes over ──► ✅ no failure (fault tolerated)
   Redis crashes   ──fault──► nothing takes over ──► ❌ FAILURE (SPOF)
```

---

## 🔑 Concept critique : la tolérance aux fautes est toujours bornée

Un système est **tolérant aux fautes** s’il continue à fournir le service requis malgré certaines fautes. Une partie dont la faute dégénère en défaillance de tout le système est un **point de défaillance unique (SPOF)**.

Dans l’étude de cas des fils : si une machine qui met à jour les fils matérialisés plante pendant le fan-out, une autre machine doit prendre le relais **sans manquer aucun post et sans en dupliquer aucun** (sémantique exactly-once, traitée au chapitre 12).

Mais la tolérance est toujours limitée à **un certain nombre de certains types de fautes** : « deux disques en panne en même temps », « un nœud sur trois qui plante ». Tolérer *n’importe quelle* faute est impossible. Pour reprendre le livre, si la planète était engloutie par un trou noir, tolérer cette faute exigerait un hébergement web dans l’espace : « bonne chance pour faire approuver cette ligne budgétaire ».

Toute affirmation de tolérance aux fautes devrait donc s’énoncer ainsi : **quelles fautes, combien à la fois.**

---

## 🤔 À VOUS — Prévenir ou tolérer ?

```
QUESTION_2:
Le livre dit que nous préférons généralement TOLÉRER les fautes plutôt
que les PRÉVENIR, mais que la prévention est préférable dans certains
cas. Pour chacun des cas suivants, dites si vous miseriez sur la
tolérance ou la prévention, et pourquoi :

a) L’alimentation d’un serveur pourrait tomber en panne
b) Un attaquant pourrait voler la base de données clients
c) Un déploiement pourrait introduire un bug qui fait planter au démarrage
d) Une zone de disponibilité cloud entière pourrait tomber
```

```
CORRECT_ANSWER_2:
a) Tolérance : les fautes matérielles sont inévitables à grande échelle.
   Utiliser la redondance (doubles alimentations, d’autres machines qui
   prennent le relais).
b) Prévention : une fois qu’un attaquant a accédé à des données
   sensibles, c’est irréversible. Il n’y a pas de remède. C’est
   l’exemple du livre où prévenir vaut mieux que guérir.
c) Surtout la tolérance (avec un peu de prévention) : les tests et la
   revue de code réduisent le risque, mais certains bugs passeront,
   donc on les tolère avec des déploiements progressifs, des contrôles
   de santé et un retour arrière rapide.
d) Tolérance : déployer sur plusieurs zones de disponibilité pour qu’une
   autre zone puisse prendre le relais. Cela vaut-il la peine ? Cela
   dépend du coût d’une indisponibilité vs le coût de la redondance
   multi-zone.

GRADING_RUBRIC:
- (b) doit relever de la prévention, avec le raisonnement qu’une fuite
  ne peut pas être annulée
- (a) et (d) doivent relever de la tolérance par la redondance
- (c) accepter la tolérance ou un mélange, avec justification
- Idée clé : prévenir ce qui ne peut pas être guéri, tolérer ce qui
  peut l’être
```

---

## 🧪 Quiz de contrôle

### Q1 : La même chose, à des niveaux différents
```
QUESTION:
Expliquez, avec un exemple autre que les disques durs, comment un même
événement peut être une « défaillance » à un niveau et une « faute » à un
autre.
```
```
CORRECT_ANSWER:
Exemple : un processus de serveur web plante.
- Au niveau du processus/de la machine, il est défaillant : il ne sert
  plus de requêtes.
- Au niveau du site entier, derrière un répartiteur de charge avec 10
  serveurs, ce n’est qu’une faute : le répartiteur envoie le trafic vers
  les 9 autres et les utilisateurs ne remarquent rien.
Si le site n’avait que ce serveur, le même plantage serait aussi une
défaillance de tout le système.

Autres exemples valables : une zone de disponibilité qui tombe dans un
déploiement multi-zone ; une réplique de base de données en retard ou
plantée ; une instance de microservice parmi beaucoup d’autres.

GRADING_RUBRIC:
- Doit donner un exemple autre que les disques durs
- Doit montrer le même événement comme défaillance du composant et faute
  du système plus large
- Doit lier la « défaillance » au fait que le système ne fournit plus le
  service requis / ne respecte plus son SLO
```

### Q2 : Énoncer précisément la tolérance aux fautes
```
QUESTION:
Un fournisseur affirme que sa base de données est « totalement tolérante
aux fautes ». Quelles questions poseriez-vous pour transformer cela en
une affirmation précise et testable ?
```
```
CORRECT_ANSWER:
La tolérance aux fautes est toujours limitée à un certain nombre de
certains types de fautes, donc demandez :
- Quelles fautes ? Disque, plantage de nœud, partition réseau, panne de
  zone ou de région, données corrompues, bugs logiciels ?
- Combien en même temps ? (par ex. 1 nœud sur 3, 2 disques)
- Que se passe-t-il pendant et après la faute : y a-t-il une
  indisponibilité pendant la bascule ? Une perte de données (combien) ?
  Des doublons ?
- Comment est-ce testé ? Injectent-ils régulièrement des fautes ?
- Quels sont les modes de défaillance corrélés (même baie, même zone,
  même version logicielle) ?

GRADING_RUBRIC:
- Doit demander quels types de fautes et combien simultanément
- Doit interroger l’impact pendant la bascule (indisponibilité, perte de
  données)
- Bonus : demander comment c’est testé (injection de fautes)
- Bonus : interroger les fautes corrélées
- Idée clé : « totalement tolérant aux fautes » ne veut rien dire ;
  aucun système ne tolère toutes les fautes
```

### Q3 : Pourquoi injecter des fautes ?
```
QUESTION:
Pourquoi augmenter délibérément le taux de fautes rendrait-il un système
PLUS fiable ? Dans quelle condition serait-ce une mauvaise idée ?
```
```
CORRECT_ANSWER:
Beaucoup de bugs critiques sont causés par une mauvaise gestion des
erreurs, et les chemins de gestion d’erreur sont rarement exécutés en
fonctionnement normal. En injectant délibérément des fautes (par ex. en
tuant des processus au hasard), on s’assure que les mécanismes de
tolérance aux fautes sont exercés et testés en permanence : on découvre
une bascule cassée avant qu’une vraie faute ne le fasse, et on gagne la
confiance qu’elle fonctionnera quand les fautes surviendront
naturellement.

Mauvaise idée quand le système n’est pas conçu pour tolérer la faute
injectée (par ex. il a un SPOF connu). L’injection ne fait alors que
provoquer des pannes. Mauvaise idée aussi sans monitoring, sans rayon
d’impact limité ou sans possibilité d’arrêter l’expérience.

GRADING_RUBRIC:
- Doit expliquer que la gestion des erreurs est rarement exercée et
  souvent boguée
- Doit expliquer que l’injection teste la tolérance aux fautes en continu
- Doit donner une condition valable où c’est une mauvaise idée
- Bonus : utiliser les termes « injection de fautes » et « chaos
  engineering »
```

---

## 💡 À retenir

> **Une faute, c’est un composant qui dysfonctionne ; une défaillance, c’est le système entier qui manque son SLO. La tolérance aux fautes empêche la première de devenir la seconde, mais seulement pour des fautes précises en nombre précis : nommez-les, éliminez les points de défaillance uniques, et testez le tout en injectant des fautes.**

---

## 🔗 Et ensuite

Quelles fautes surviennent réellement en pratique, et à quelle fréquence ? Le matériel et le logiciel se comportent très différemment.

→ [Module 6 : Fautes matérielles et logicielles](./06-module-hardware-software-faults.md)
