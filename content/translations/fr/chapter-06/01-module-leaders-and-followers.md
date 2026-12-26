---
book_pages: "197-201"
pdf_pages: "221-225"
---

# Module 1 : Leaders, followers et réplication synchrone ou asynchrone

## 🎯 Objectif d’apprentissage
Comprendre pourquoi on réplique, pourquoi la réplication ne remplace pas les sauvegardes, comment fonctionne la réplication à leader unique, et le compromis durabilité/disponibilité entre followers synchrones et asynchrones.

---

## 🎭 Situation : la plateforme de photos de profil

Vous gérez la base de données d’une application sociale de **8 millions d’utilisateurs**. Aujourd’hui, tout tient sur un seul serveur PostgreSQL à Francfort. Le mois dernier, un contrôleur de disque a lâché, et l’application est restée indisponible **3 heures** le temps de restaurer la sauvegarde de la nuit. **14 heures d’écritures** ont été perdues.

Le CTO veut des réplicas : un dans une autre zone de disponibilité de Francfort et un en Virginie pour les utilisateurs américains. Deux propositions s’affrontent :

- **Alice :** *« Rendons les deux réplicas synchrones. Chaque écriture doit être sur les trois machines avant qu’on réponde OK. Plus jamais de perte de données. »*
- **Bob :** *« Rendons-les asynchrones. Les écritures restent rapides, et puisqu’on aura des réplicas, on peut supprimer les sauvegardes nocturnes. »*

Le CTO demande :

> *« Qui a raison ? Je veux zéro perte de données, zéro interruption et des écritures rapides. Choisissez une configuration et dites-moi ce que j’abandonne. »*

---

## 🤔 À VOUS — Choisir une configuration

```
QUESTION_1:
1. Donnez les trois raisons de répliquer les données citées par le livre.
   Lesquelles s’appliquent à cette application ?
2. Bob veut supprimer les sauvegardes « puisqu’on a des réplicas ».
   A-t-il raison ? Expliquez avec un exemple.
3. Avec le plan d’Alice, que deviennent les écritures si le réplica de
   Virginie est injoignable pendant dix minutes ?
4. Avec le plan de Bob, que peut-il arriver aux écritures récemment
   confirmées si le leader de Francfort meurt sans pouvoir être restauré ?
5. Proposez une configuration qui équilibre les deux, et dites ce
   qu’elle garantit.
```

```
CORRECT_ANSWER_1:
1. (a) Garder les données géographiquement proches des utilisateurs
   (latence plus faible) ; (b) continuer à fonctionner quand certaines
   parties tombent en panne (disponibilité et durabilité) ; (c) augmenter
   le nombre de machines qui servent les lectures (débit de lecture). La
   panne de disque relève de la disponibilité et de la durabilité ; le
   réplica de Virginie, de la latence pour les Américains ; la
   répartition des lectures peut aussi aider.

2. Non. Réplication et sauvegardes ont des objectifs différents. Les
   réplicas reflètent vite les écritures, y compris les erreurs : si
   quelqu’un supprime des données par accident (un DELETE malheureux), la
   suppression se propage à tous les réplicas. Les sauvegardes stockent
   d’anciens instantanés pour revenir en arrière. Les deux sont
   complémentaires (une sauvegarde peut initialiser un follower, et
   l’archivage des journaux de réplication peut faire partie d’une
   sauvegarde).

3. Si tous les followers sont synchrones, le leader doit attendre la
   confirmation de chacun pour chaque écriture. Si l’un est injoignable,
   les écritures ne peuvent plus être traitées : le leader bloque toutes
   les écritures jusqu’à son retour. La panne d’un seul nœud arrête les
   écritures de tout le système.

4. En réplication entièrement asynchrone, les écritures confirmées au
   client mais pas encore répliquées sont perdues si le leader tombe
   définitivement. Une écriture confirmée n’est pas garantie durable.

5. Semi-synchrone : un follower (par exemple celui de l’autre zone de
   Francfort) est synchrone et l’autre (Virginie) asynchrone. Si le
   follower synchrone devient lent ou indisponible, un follower
   asynchrone devient synchrone. On garantit ainsi une copie à jour sur
   au moins deux nœuds (leader + follower synchrone) sans qu’un nœud lent
   bloque les écritures. On garde les sauvegardes.

GRADING_RUBRIC:
- Doit citer les trois raisons (latence, disponibilité/durabilité, débit
  de lecture)
- Doit refuser la suppression des sauvegardes, avec l’exemple de la
  suppression accidentelle ou équivalent
- Doit indiquer qu’une réplication entièrement synchrone bloque les
  écritures dès qu’un follower est indisponible
- Doit indiquer que la réplication asynchrone peut perdre des écritures
  confirmées si le leader tombe
- Doit proposer le semi-synchrone (un follower synchrone) ou un quorum
  majoritaire
- Bonus : placer le follower synchrone dans la zone proche plutôt que de
  l’autre côté de l’Atlantique, à cause de la latence
```

---

## 📖 La révélation : pourquoi répliquer, et pourquoi garder les sauvegardes

Le livre donne trois raisons de répliquer :

| Raison | Ce qu’on y gagne |
|---|---|
| Garder les données **près des utilisateurs** | Latence d’accès plus faible |
| Continuer à fonctionner quand **des parties tombent** | Disponibilité et durabilité accrues |
| **Répartir** les lectures | Débit de lecture accru |

Ce chapitre suppose que chaque machine peut contenir tout le jeu de données (le sharding arrive au chapitre 7). Le difficile n’est pas de copier les données une fois, mais de **propager chaque modification**.

**Sauvegardes et réplication sont complémentaires, pas interchangeables.** Les réplicas reflètent rapidement les écritures d’un nœud sur les autres, y compris vos erreurs : une suppression accidentelle est répliquée elle aussi. Les sauvegardes stockent d’**anciens instantanés** pour revenir dans le temps. En pratique, les deux coopèrent : une sauvegarde sert souvent de point de départ à un nouveau follower, et les journaux de réplication archivés peuvent faire partie d’une sauvegarde.

---

## 🔑 Concept critique : la réplication à leader unique

On parle aussi de réplication *à leader*, *primaire-secours* (primary-backup) ou *actif/passif* :

```
              writes
  client ───────────────► LEADER ──► local storage
                             │
               replication log / change stream
                 ┌───────────┴───────────┐
                 ▼                       ▼
            FOLLOWER 1              FOLLOWER 2      ◄── reads OK here
         (applies writes         (applies writes
          in leader order)        in leader order)
```

1. Un réplica est désigné **leader** (ou *primaire*, *source*). Toutes les écritures lui sont envoyées, et il les écrit d’abord sur son stockage local.
2. Les autres réplicas sont des **followers** (*réplicas de lecture*, *secondaires*, *hot standbys*). Le leader leur envoie chaque modification via un **journal de réplication**, et chaque follower applique les écritures **dans le même ordre** que le leader.
3. Les lectures peuvent aller au leader ou à n’importe quel follower ; **seul le leader accepte les écritures**.

On la trouve partout : PostgreSQL, MySQL, Oracle Data Guard, SQL Server Always On, MongoDB, DynamoDB, Kafka, DRBD, ainsi que des algorithmes de consensus comme Raft (utilisé par CockroachDB, TiDB, etcd et les quorum queues de RabbitMQ), qui ajoutent l’élection automatique du leader. Dans une base shardée, chaque shard a son propre leader.

---

## 🤔 À VOUS — Le moment de l’acquittement

```
QUESTION_2:
Un utilisateur change sa photo de profil. Le leader a deux followers :
le follower 1 est synchrone, le follower 2 asynchrone.

1. À quel moment le leader répond-il « succès » à l’utilisateur ?
2. Le follower 2 a d’habitude moins d’une seconde de retard. Citez trois
   situations où il pourrait prendre plusieurs minutes de retard.
3. Pourquoi le livre juge-t-il impraticable que tous les followers soient
   synchrones ? Que font les bases de données à la place ?
4. Un collègue affirme : « La réplication asynchrone affaiblit la
   durabilité, donc aucun système sérieux ne l’utilise. » Que répond le
   livre ?
```

```
CORRECT_ANSWER_2:
1. Après que le follower 1 a confirmé avoir reçu l’écriture (et c’est
   seulement alors que l’écriture devient visible des autres clients). Le
   leader n’attend pas le follower 2 : il envoie la modification et
   continue.

2. Quand le follower se remet d’une panne, quand le système tourne près
   de sa capacité maximale, ou quand il y a des problèmes réseau entre
   les nœuds. Il n’y a aucune limite au retard possible.

3. La panne d’un seul nœud bloquerait toutes les écritures, car le
   leader doit attendre chaque follower synchrone. En pratique,
   « synchrone » signifie souvent un follower synchrone et les autres
   asynchrones (semi-synchrone), un follower asynchrone devenant
   synchrone si le synchrone tombe ou ralentit. Certains systèmes mettent
   à jour une majorité (par ex. 3 sur 5, leader compris) de façon
   synchrone : un quorum.

4. La réplication asynchrone est pourtant très utilisée, surtout avec de
   nombreux followers ou des followers répartis géographiquement. Son
   avantage : le leader continue de traiter les écritures même si tous
   ses followers ont pris du retard.

GRADING_RUBRIC:
- Doit dire que le leader n’attend que le follower synchrone
- Doit donner trois causes de gros retard (rétablissement, proximité de
  la capacité maximale, réseau)
- Doit expliquer le problème « une panne bloque tout » et le
  semi-synchrone
- Doit corriger le collègue : l’asynchrone est très utilisé et laisse
  les écritures continuer
- Bonus : mentionner les quorums majoritaires comme autre option
```

---

## 📖 La révélation : synchrone ou asynchrone

```
client      leader          follower 1 (sync)     follower 2 (async)
  │ update ──►│                    │                       │
  │           │── change ─────────►│                       │
  │           │◄──────── ok ───────│                       │
  │◄── ok ────│── change ──────────────────────────────────►  (some time later…)
```

| Mode | Avantage | Inconvénient |
|---|---|---|
| Follower **synchrone** | Copie à jour garantie ; les données survivent à la panne du leader | S’il ne répond pas, le leader **bloque toutes les écritures** |
| **Semi-synchrone** (un synchrone, les autres asynchrones) | Données à jour sur au moins deux nœuds | Latence d’écriture un peu plus élevée |
| **Quorum majoritaire** (par ex. 3 sur 5) | Tolère les pannes minoritaires | Attend plusieurs nœuds (voir chapitre 10) |
| **Entièrement asynchrone** | Le leader n’attend jamais ; il écrit même si tous les followers sont en retard | Des écritures confirmées **peuvent être perdues** si le leader tombe définitivement |

Normalement, les followers appliquent les modifications en moins d’une seconde, mais rien ne le garantit. Affaiblir la durabilité semble un mauvais compromis, et pourtant la réplication entièrement asynchrone est très utilisée, surtout avec de nombreux followers ou des followers répartis entre régions. Vous verrez ses conséquences pour les lecteurs au module 4.

> 💬 **Terminologie :** d’anciens documents parlent de réplication *master–slave*. Le livre recommande d’éviter ce terme, largement considéré comme offensant.

---

## 🧪 Quiz de contrôle

### Q1 : Qui accepte les écritures ?
```
QUESTION:
En réplication à leader unique, quels réplicas acceptent les écritures
des clients, lesquels servent les lectures, et dans quel ordre les
followers appliquent-ils les modifications ? Qu’est-ce qui change si la
base est shardée ?
```
```
CORRECT_ANSWER:
Seul le leader accepte les écritures ; les lectures peuvent être servies
par le leader ou par n’importe quel follower (les followers sont en
lecture seule du point de vue du client). Les followers appliquent les
écritures du journal de réplication dans l’ordre où le leader les a
traitées. Dans une base shardée, chaque shard a exactement un leader,
mais les leaders des différents shards peuvent être sur des nœuds
différents.

GRADING_RUBRIC:
- Écritures uniquement sur le leader ; lectures partout
- Les followers appliquent les modifications dans l’ordre du leader
- Un leader par shard, répartis sur plusieurs nœuds
```

### Q2 : Test de durabilité
```
QUESTION:
Un leader avec deux followers asynchrones confirme une écriture à un
client, puis son disque est détruit 50 ms plus tard. L’écriture est-elle
en sécurité ? Que changerait une réplication semi-synchrone ?
```
```
CORRECT_ANSWER:
Pas forcément. En réplication entièrement asynchrone, l’écriture n’a
peut-être encore atteint aucun follower : elle peut être perdue bien
qu’ayant été confirmée. En semi-synchrone, le leader ne confirme qu’après
réception par le follower synchrone : l’écriture existe sur au moins deux
nœuds et survit à la perte du leader.

GRADING_RUBRIC:
- Doit dire que l’écriture peut être perdue en asynchrone
- Doit expliquer que le semi-synchrone garantit une deuxième copie avant
  le OK
```

### Q3 : Les réplicas ne sont pas des sauvegardes
```
QUESTION:
Un ingénieur exécute `DELETE FROM orders;` sans clause WHERE sur le
leader. La base a cinq réplicas. Que se passe-t-il, et qu’est-ce qui
aurait sauvé les données ?
```
```
CORRECT_ANSWER:
La suppression est une écriture comme une autre : elle est répliquée sur
les cinq followers en quelques secondes, et tous les réplicas perdent les
commandes. Seule une sauvegarde (un ancien instantané, éventuellement
combiné aux journaux de réplication archivés pour une restauration à un
instant donné juste avant le DELETE) peut restaurer les données.

GRADING_RUBRIC:
- Doit dire que la suppression se propage à tous les réplicas
- Doit citer les sauvegardes / instantanés comme remède
- Bonus : restauration à un instant donné à partir des journaux archivés
```

---

## 💡 À retenir

> **En réplication à leader unique, toutes les écritures passent par un leader qui diffuse les modifications aux followers ; des followers synchrones protègent la durabilité mais un seul nœud lent peut bloquer les écritures, d’où le choix courant d’un seul follower synchrone, voire aucun, et on garde les sauvegardes, car les réplicas copient fidèlement les erreurs aussi.**

---

## 🔗 Et ensuite

Les réplicas ne servent que si l’on peut en ajouter de nouveaux et survivre à la perte des anciens, y compris du leader. C’est là que les choses se compliquent.

→ [Module 2 : Nouveaux followers, pannes de nœuds et basculement](./02-module-failover.md)
