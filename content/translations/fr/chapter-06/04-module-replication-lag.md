---
book_pages: "209-215"
pdf_pages: "233-239"
---

# Module 4 : Les problèmes du retard de réplication

## 🎯 Objectif d’apprentissage
Comprendre la cohérence à terme dans les architectures de répartition des lectures, reconnaître les trois anomalies causées par le retard de réplication (lire ses propres écritures, lectures monotones, lectures à préfixe cohérent) et connaître les techniques qui préviennent chacune.

---

## 🎭 Situation : les commentaires qui disparaissent

Un forum de questions-réponses sert **50 000 lectures par seconde** mais seulement **300 écritures par seconde**. Pour tenir la charge, il dispose d’un leader PostgreSQL et de **12 réplicas de lecture asynchrones** derrière un répartiteur de charge qui choisit un réplica au hasard à chaque requête. Le retard de réplication est d’ordinaire de 100 ms, mais au pic du soir il grimpe à **20–40 secondes**.

Trois rapports de bug arrivent la même semaine :

1. *« J’ai posté une réponse, la page s’est rechargée, et ma réponse avait disparu. Je l’ai repostée. Maintenant il y en a deux. »*
2. *« J’ai vu un nouveau commentaire d’un modérateur, j’ai rafraîchi, il a disparu. J’ai rafraîchi encore et il était revenu. »*
3. *« Dans un fil, j’ai vu la réponse "Oui, utilise un index !" apparaître avant la question à laquelle elle répondait. »* (Questions et réponses sont sur des shards différents.)

Le product manager demande :

> *« La base est censée être cohérente. Elle est cassée ? Faut-il jeter les réplicas ? »*

---

## 🤔 À VOUS — Nommer les anomalies

```
QUESTION_1:
1. Pourquoi la répartition des lectures (de nombreux followers) ne
   fonctionne-t-elle réalistement qu’avec une réplication asynchrone ?
2. La base est-elle cassée ? Expliquez le terme « cohérence à terme »
   (eventual consistency) et ce que signifie « à terme ».
3. Pour chacun des trois rapports, nommez la garantie violée et expliquez
   le mécanisme en cause.
```

```
CORRECT_ANSWER_1:
1. Avec une réplication synchrone vers tous les followers, la panne d’un
   seul nœud ou une coupure réseau rendrait tout le système indisponible
   en écriture, et plus il y a de nœuds, plus il est probable que l’un
   soit en panne. Ajouter beaucoup de followers ne marche donc que s’ils
   sont asynchrones.

2. Non. Avec des followers asynchrones, un follower en retard renvoie des
   données périmées. Cette incohérence est temporaire : si les écritures
   s’arrêtent, les followers finissent par rattraper le leader. C’est la
   cohérence à terme. « À terme » est volontairement vague : il n’y a
   aucune limite au retard d’un réplica ; il est normalement d’une
   fraction de seconde mais peut atteindre des secondes ou des minutes
   près de la capacité maximale ou en cas de problème réseau.

3. (1) La cohérence read-after-write (lire ses propres écritures) :
   l’utilisateur a écrit sur le leader, puis le rechargement a été servi
   par un follower qui n’avait pas encore reçu l’écriture, donc sa
   réponse semblait perdue.
   (2) Les lectures monotones : des requêtes successives ont touché des
   réplicas différents, d’abord un peu en retard (commentaire visible),
   puis un plus en retard (commentaire disparu) : le temps a semblé
   reculer.
   (3) Les lectures à préfixe cohérent : la question et la réponse
   étaient sur des shards répliqués avec des retards différents, donc
   l’observateur a vu la réponse avant la question, en violation de la
   causalité.

GRADING_RUBRIC:
- Doit expliquer pourquoi la réplication synchrone vers de nombreux
  followers échoue
- Doit définir la cohérence à terme et noter que « à terme » n’a pas de
  borne
- Doit associer correctement 1 → read-after-write, 2 → lectures
  monotones, 3 → préfixe cohérent, avec le mécanisme de chacun
- Idée fausse courante : croire que la cohérence à terme est propre au
  NoSQL (les followers relationnels asynchrones se comportent pareil)
```

---

## 📖 La révélation : trois anomalies du retard de réplication

Dans une **architecture de répartition des lectures**, on ajoute des followers pour servir plus de lectures. Cela marche pour les charges dominées par la lecture, mais uniquement en réplication **asynchrone**, et les followers asynchrones peuvent servir des données **périmées**. Exécutez la même requête sur le leader et sur un follower au même instant : les réponses peuvent différer. Attendez assez longtemps sans écriture et elles convergent : c’est la **cohérence à terme**.

> 💬 Le terme a été inventé par Douglas Terry et al. et popularisé par Werner Vogels, et il est devenu un cri de ralliement du NoSQL. Mais les bases relationnelles répliquées de manière asynchrone ont exactement les mêmes caractéristiques.

| Anomalie | Ce que voit l’utilisateur | Garantie qui la prévient |
|---|---|---|
| Écrire, puis lire un réplica en retard | *« Mon message a disparu ! »* | Cohérence **read-after-write** (lire ses propres écritures) |
| Lire un réplica à jour, puis un plus en retard | Les données apparaissent puis disparaissent | **Lectures monotones** |
| Écritures causalement liées répliquées à des vitesses différentes | La réponse avant la question | **Lectures à préfixe cohérent** |

```
Monotonic reads violation (Figure 6-4 in the book):

user 2345 ── read ──► follower 1 (lag 0.1 s) ──► "1234's comment"   ✓
user 2345 ── read ──► follower 2 (lag 30 s)  ──► (nothing)          ✗ time went backward
```

---

## 🔑 Concept critique : chaque garantie porte sur une seule chose

- **Read-after-write** : un utilisateur voit toujours les mises à jour qu’**il a lui-même** soumises. Aucune promesse sur celles des autres.
- **Lectures monotones** : vous pouvez voir des données anciennes, mais après avoir vu des données plus récentes, **vous ne verrez pas de données plus anciennes** ensuite. Plus faible que la cohérence forte, plus fort que la cohérence à terme.
- **Lectures à préfixe cohérent** : si des écritures se produisent dans un certain ordre, **quiconque les lit les voit dans cet ordre**. C’est surtout un problème des bases shardées, où les shards fonctionnent indépendamment, sans ordre global des écritures.

---

## 🤔 À VOUS — Les corriger

```
QUESTION_2:
Proposez des corrections concrètes pour le forum.

1. Donnez au moins trois techniques du livre pour la cohérence
   read-after-write. Pour chacune, dites quand elle marche bien et son
   coût.
2. Un utilisateur poste depuis son ordinateur portable puis vérifie sur
   son téléphone. Quels problèmes supplémentaires pose le read-after-write
   entre appareils ?
3. Comment garantiriez-vous des lectures monotones ? Que se passe-t-il
   quand un réplica tombe en panne ?
4. Comment empêcher l’anomalie de la réponse avant la question ?
```

```
CORRECT_ANSWER_2:
1. (a) Lire depuis le leader (ou un follower synchrone) tout ce que
   l’utilisateur a pu modifier, et le reste depuis les followers ; par
   ex. toujours lire son propre profil depuis le leader. Marche quand on
   peut savoir sans requête ce que l’utilisateur a pu modifier ; si
   presque tout est modifiable par l’utilisateur, la plupart des lectures
   vont au leader et la répartition des lectures est perdue.
   (b) D’autres critères : pendant une minute après la dernière mise à
   jour de l’utilisateur, lire depuis le leader ; ou ne plus envoyer de
   requêtes à un follower en retard de plus d’une minute.
   (c) Le client mémorise l’horodatage de sa dernière écriture (un
   horodatage logique comme un numéro de séquence de journal, ou l’horloge
   système, auquel cas la synchronisation des horloges compte) ; le
   réplica qui sert la lecture doit être à jour au moins jusqu’à cet
   horodatage, sinon un autre réplica la traite ou la requête attend.
   (d) Si les réplicas sont répartis entre régions, les requêtes qui ont
   besoin du leader doivent être routées vers sa région.

2. L’autre appareil ne connaît pas l’horodatage de la dernière écriture,
   donc ces métadonnées doivent être centralisées. Et les appareils
   peuvent être routés vers des régions différentes (box internet contre
   réseau mobile) : si les lectures doivent aller au leader, il faudra
   peut-être d’abord router tous les appareils d’un utilisateur vers la
   même région.

3. Faire lire chaque utilisateur toujours depuis le même réplica, par ex.
   en choisissant le réplica par hachage de l’ID utilisateur plutôt qu’au
   hasard (des utilisateurs différents peuvent lire des réplicas
   différents). Si ce réplica tombe, les requêtes de l’utilisateur doivent
   être réacheminées vers un autre réplica.

4. Faire en sorte que les écritures causalement liées aillent sur le même
   shard (par ex. stocker la question et les réponses d’un fil ensemble),
   car une base qui applique les écritures dans un seul ordre montre
   toujours un préfixe cohérent. Ce n’est pas toujours efficace ; sinon,
   utiliser des algorithmes qui suivent explicitement les dépendances
   causales.

GRADING_RUBRIC:
- Doit donner au moins trois techniques read-after-write avec leurs
  coûts, dont celle de l’horodatage de la dernière écriture
- Doit mentionner les métadonnées centralisées et le routage par région
  pour le multi-appareils
- Doit proposer l’affinité utilisateur–réplica (hachage de l’ID) et
  mentionner le réacheminement en cas de panne
- Doit proposer de garder les écritures causalement liées sur un même
  shard ou de suivre les dépendances causales
- Bonus : noter que les horodatages d’horloge système dépendent de la
  synchronisation des horloges
```

---

## 📖 La révélation : les solutions au retard de réplication

**Techniques read-after-write**

| Technique | Bon pour | Coût |
|---|---|---|
| Lire depuis le leader les données modifiables par l’utilisateur (par ex. son propre profil) | Données que seul leur propriétaire modifie | Ne tient plus si presque tout est modifiable |
| Lire depuis le leader pendant 1 minute après la dernière mise à jour ; éviter les followers en retard de plus d’1 minute | Charges mixtes | Il faut suivre l’heure de dernière mise à jour et le retard |
| Le client envoie l’horodatage de sa dernière écriture (par ex. un LSN) ; le réplica doit l’avoir rattrapé, sinon un autre réplica sert la lecture ou elle attend | Précis et général | Les horodatages d’horloge exigent des horloges synchronisées (chapitre 9) |
| Router les lectures du leader vers la région du leader | Déploiements multi-régions | Logique de routage et latence supplémentaires |

Le read-after-write **entre appareils** ajoute deux complications : les métadonnées de dernière écriture doivent être **centralisées**, et les appareils d’un utilisateur peuvent atteindre **des régions différentes**.

**Lectures monotones :** associer chaque utilisateur à un réplica (par ex. hachage de l’ID utilisateur), avec réacheminement si ce réplica tombe.

**Lectures à préfixe cohérent :** mettre les écritures causalement liées sur le même shard, ou suivre explicitement les dépendances causales (voir la relation happens-before au module 9).

### Régions et zones de disponibilité

Une **région** est un ou plusieurs datacenters situés au même endroit géographique. Chaque datacenter est une **zone de disponibilité** avec sa propre alimentation et son propre refroidissement. Les zones d’une région sont reliées par des liens très rapides, si bien qu’un système peut s’étendre sur plusieurs zones presque comme s’il n’y en avait qu’une. Un déploiement multi-zone survit à une panne **de zone** mais pas à une panne **régionale**. Pour cela, il faut plusieurs régions, ce qui entraîne une latence plus élevée, un débit plus faible et des factures réseau plus lourdes.

### L’option honnête

Le conseil du livre : réfléchissez au comportement de votre application si le retard atteint **des minutes ou des heures**. Si l’expérience devient mauvaise, concevez pour une garantie plus forte. *« Faire comme si la réplication était synchrone alors qu’elle est en réalité asynchrone, c’est s’exposer à des problèmes plus tard. »* Gérer cela dans le code applicatif est complexe et facile à rater. Le modèle le plus simple est une base offrant une cohérence forte (linéarisabilité, chapitre 10) et des transactions ACID (chapitre 8). Le discours NoSQL du début des années 2010 affirmait que ces fonctions ne passaient pas à l’échelle ; depuis, les bases **NewSQL** offrent cohérence forte et transactions avec la tolérance aux pannes d’un système distribué. Les modèles plus faibles gardent leur place : ils résistent mieux aux coupures réseau et coûtent moins cher, et c’est ce qu’explore la suite du chapitre.

---

## 🧪 Quiz de contrôle

### Q1 : Quelle garantie ?
```
QUESTION:
Nommez la garantie dont chaque situation a besoin :
a) Après avoir changé mon adresse de livraison, je dois voir la nouvelle
   adresse sur la page suivante.
b) Un score sportif en direct ne doit jamais passer de 2–1 à 1–1 sur mon
   écran pendant que je rafraîchis.
c) Dans un chat, une réponse ne doit jamais s’afficher avant le message
   auquel elle répond.
```
```
CORRECT_ANSWER:
a) Cohérence read-after-write (lire ses propres écritures).
b) Lectures monotones (ne jamais voir de données plus anciennes après
   des données plus récentes).
c) Lectures à préfixe cohérent (écritures vues dans l’ordre où elles se
   sont produites, en respectant la causalité).

GRADING_RUBRIC:
- a read-after-write, b lectures monotones, c préfixe cohérent
```

### Q2 : Le coût de « lire depuis le leader »
```
QUESTION:
Une équipe implémente le read-after-write en envoyant au leader toute
lecture de contenu modifiable par l’utilisateur. La plupart du contenu de
leur application est modifiable par l’utilisateur. Quel est le problème,
et quelle alternative proposeriez-vous ?
```
```
CORRECT_ANSWER:
La plupart des lectures vont au leader, ce qui annule l’intérêt de la
répartition des lectures et fait du leader un goulot d’étranglement.
Alternatives : lire depuis le leader seulement pendant une courte fenêtre
(par ex. une minute) après la dernière mise à jour de l’utilisateur, ou
faire mémoriser au client l’horodatage/LSN de sa dernière écriture et
router les lectures vers tout réplica qui l’a rattrapé (ou attendre).

GRADING_RUBRIC:
- Doit dire que la répartition des lectures est perdue / le leader
  surchargé
- Doit proposer une fenêtre de temps ou l’horodatage de dernière écriture
```

### Q3 : Monotone n’est pas fort
```
QUESTION:
Un utilisateur est associé à un réplica qui a 10 secondes de retard.
Cela satisfait-il les lectures monotones ? Le read-after-write ?
Expliquez.
```
```
CORRECT_ANSWER:
Lectures monotones : oui. Lire depuis un seul réplica garantit que
l’utilisateur ne voit jamais de données plus anciennes après des données
plus récentes, même si elles ont 10 secondes de retard. Read-after-write :
non. Si l’utilisateur écrit (sur le leader), sa lecture suivante sur le
réplica en retard peut ne pas montrer l’écriture pendant jusqu’à
10 secondes.

GRADING_RUBRIC:
- Monotone oui, avec la raison
- Read-after-write non, avec la raison
- Idée clé : les lectures monotones autorisent des données périmées ;
  elles interdisent seulement de reculer
```

---

## 💡 À retenir

> **Les followers asynchrones sont cohérents à terme sans borne sur le retard : il faut donc décider de quelles garanties les utilisateurs ont besoin (read-after-write, lectures monotones, préfixe cohérent) et les mettre en œuvre explicitement, au lieu de faire comme si la réplication était synchrone.**

---

## 🔗 Et ensuite

La réplication à leader unique a une grande faiblesse : si l’on ne peut pas joindre le leader, on ne peut pas écrire. Et si plusieurs nœuds pouvaient accepter des écritures ?

→ [Module 5 : La réplication multi-leader entre régions](./05-module-multi-leader.md)
