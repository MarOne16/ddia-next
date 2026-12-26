---
book_pages: "201-206"
pdf_pages: "225-230"
---

# Module 2 : Nouveaux followers, pannes de nœuds et basculement

## 🎯 Objectif d’apprentissage
Apprendre à ajouter un follower sans interruption de service, comprendre comment les followers se rétablissent après une panne, pourquoi le stockage objet transforme l’architecture des bases de données, et pourquoi basculer depuis un leader mort est semé d’embûches.

---

## 🎭 Situation : le basculement de 3 h du matin

Une marketplace en ligne utilise MySQL avec un leader et deux followers asynchrones. Les clés primaires viennent d’un compteur auto-incrémenté. Les mêmes identifiants servent de clés dans un cache Redis qui stocke les données de session privées de chaque utilisateur.

À 3 h 02, la supervision ne reçoit plus les battements de cœur du leader. L’outil de basculement automatique attend **5 secondes**, puis promeut le follower 2, qui s’avère avoir **40 secondes** de retard. À 3 h 09, l’ancien leader revient : il était bloqué dans une longue pause de ramasse-miettes et se croit toujours leader.

Au matin, des clients signalent qu’ils voient **les commandes d’autres personnes** dans leur compte.

Le VP Engineering demande :

> *« Expliquez-moi ce qui s’est passé, étape par étape. Faut-il tout simplement désactiver le basculement automatique ? »*

---

## 🤔 À VOUS — Post-mortem

```
QUESTION_1:
1. Quelles sont les trois étapes d’un basculement automatique selon le
   livre ?
2. Que sont devenues les 40 secondes d’écritures acceptées par l’ancien
   leader mais pas répliquées ? Quelle est la manière la plus courante
   de les traiter ?
3. Comment la promotion d’un follower en retard a-t-elle pu montrer aux
   clients les données d’autres personnes ? (Indice : pensez au compteur
   auto-incrémenté et à Redis.)
4. L’ancien leader est revenu en se croyant toujours leader. Comment
   appelle-t-on cette situation, et pourquoi est-elle dangereuse ?
5. Un délai de 5 secondes était-il un bon choix ? Quel est le compromis ?
6. Faut-il désactiver le basculement automatique ? Donnez l’avis du
   livre.
```

```
CORRECT_ANSWER_1:
1. (a) Déterminer que le leader est en panne, généralement par un délai
   d’expiration (pas de réponse pendant, disons, 30 secondes).
   (b) Choisir un nouveau leader, par élection parmi les réplicas
   restants ou par désignation par un nœud contrôleur ; le meilleur
   candidat est le réplica le plus à jour (un problème de consensus).
   (c) Reconfigurer le système : les clients envoient leurs écritures au
   nouveau leader, et l’ancien doit devenir follower s’il revient.

2. En réplication asynchrone, le nouveau leader ne les a jamais reçues.
   La solution la plus courante est de jeter les écritures non répliquées
   de l’ancien leader : des écritures que les clients croyaient validées
   n’étaient pas durables.

3. Le compteur auto-incrémenté du nouveau leader était en retard sur
   celui de l’ancien : il a réutilisé des clés primaires déjà attribuées
   par l’ancien leader. Ces clés servaient aussi dans Redis, donc de
   nouvelles lignes ont été associées à des entrées de cache appartenant
   à d’autres lignes : les données d’un utilisateur ont été montrées à un
   autre. C’est l’incident GitHub décrit par le livre. Jeter des
   écritures est particulièrement dangereux quand d’autres systèmes de
   stockage sont coordonnés avec la base.

4. Le split brain : deux nœuds se croient tous deux leader. Si les deux
   acceptent des écritures sans résolution de conflits, des données
   seront probablement perdues ou corrompues. Certains systèmes arrêtent
   l’un des deux quand deux leaders sont détectés (fencing), mais un
   mécanisme mal conçu peut arrêter les deux, et au moment où il agit,
   les données sont peut-être déjà corrompues.

5. Trop court, probablement. Un délai court accélère la reprise mais
   multiplie les basculements inutiles : un pic de charge ou un incident
   réseau peut retarder les réponses au-delà du délai, et basculer un
   système déjà sous tension aggrave la situation. Un délai long allonge
   la reprise quand le leader est vraiment mort.

6. Ces problèmes n’ont pas de solution simple, et certaines équipes
   d’exploitation préfèrent effectivement basculer manuellement même
   quand le logiciel sait le faire seul. Quel que soit le choix, le plus
   important est de choisir un follower à jour (le synchrone, ou celui
   dont le numéro de séquence de journal est le plus élevé).

GRADING_RUBRIC:
- Doit citer détecter / choisir / reconfigurer
- Doit dire que les écritures non répliquées sont généralement jetées
  (perdues)
- Doit expliquer la réutilisation des clés primaires et la fuite de
  données via Redis
- Doit nommer le split brain et expliquer son danger
- Doit décrire le compromis sur le délai dans les deux sens
- Doit mentionner que certaines équipes préfèrent le basculement manuel,
  et que l’essentiel est de choisir le follower le plus à jour
- Bonus : mentionner le fencing
```

---

## 📖 La révélation : le basculement est plein de pièges

Le **basculement** (failover), c’est promouvoir un follower en leader, rediriger les clients vers lui et faire consommer les autres followers depuis lui. Il peut être manuel ou automatique. Le basculement automatique compte trois étapes :

1. **Déterminer que le leader est en panne.** Il n’existe aucun moyen infaillible de savoir ce qui s’est passé, donc la plupart des systèmes utilisent un **délai d’expiration** (par ex. 30 secondes sans réponse). La maintenance planifiée est différente : le leader peut passer la main proprement avant de s’arrêter.
2. **Choisir un nouveau leader**, par élection à la majorité des réplicas restants ou par désignation par un nœud contrôleur. Le meilleur candidat est le réplica le plus à jour. Mettre tous les nœuds d’accord est un problème de **consensus** (chapitre 10).
3. **Reconfigurer le système** pour que les clients écrivent au nouveau leader et que l’ancien, s’il revient, se retire et devienne follower.

Ce qui peut mal tourner :

| Piège | Ce qui se passe |
|---|---|
| **Écritures perdues** | En asynchrone, le nouveau leader n’a pas les dernières écritures de l’ancien. Elles sont généralement **jetées** : des écritures « validées » n’étaient pas durables. |
| **Systèmes externes** | Jeter des écritures est particulièrement dangereux quand d’autres stockages dépendent de la base. Chez GitHub, un follower MySQL en retard a été promu, a **réutilisé des clés primaires auto-incrémentées** également utilisées dans Redis, et des données privées ont été divulguées aux mauvais utilisateurs. |
| **Split brain** | Deux nœuds se croient leader. Si les deux acceptent des écritures, les données sont perdues ou corrompues. En arrêter un (**fencing**) aide, mais un mécanisme négligé peut arrêter les deux, ou agir trop tard. |
| **Choix du délai** | Trop long → reprise lente. Trop court → basculements inutiles lors de pics de charge ou d’incidents réseau, qui aggravent un système déjà en difficulté. |

> Ces questions (pannes de nœuds, réseaux peu fiables, compromis entre cohérence, durabilité, disponibilité et latence) sont des problèmes fondamentaux des systèmes distribués, approfondis aux chapitres 9 et 10.

---

## 🔑 Concept critique : promouvoir le follower le plus à jour

Le livre en fait le point le plus important du basculement. En réplication synchrone ou semi-synchrone, choisissez le follower que l’ancien leader attendait. En asynchrone, choisissez le follower dont le **numéro de séquence de journal (log sequence number) est le plus élevé**. Perdre une fraction de seconde d’écritures peut être tolérable ; promouvoir un follower en retard de plusieurs jours peut être catastrophique.

---

## 🤔 À VOUS — Ajouter et rétablir des followers

```
QUESTION_2:
La marketplace veut maintenant un troisième follower. Un ingénieur junior
propose : « Je vais faire un rsync du répertoire de données du leader vers
la nouvelle machine pendant que la base tourne, puis démarrer MySQL
dessus. »

1. Pourquoi cela ne marchera-t-il pas ? Quelle est la solution naïve, et
   pourquoi est-elle inacceptable ?
2. Décrivez le processus en quatre étapes du livre pour créer un nouveau
   follower sans interruption. À quoi l’instantané doit-il être associé ?
3. Le follower 1 a été hors ligne 6 heures pendant une réparation du
   datacenter. Comment rattrape-t-il son retard à son retour, et quelle
   charge cela crée-t-il ?
4. Si un follower est hors ligne pendant des semaines, le leader doit
   faire un choix concernant son journal. Lequel ?
```

```
CORRECT_ANSWER_2:
1. La base reçoit des écritures en permanence : une simple copie de
   fichiers voit différentes parties de la base à différents instants, et
   le résultat peut n’avoir aucun sens. Verrouiller la base pendant la
   copie la rendrait cohérente mais indisponible en écriture, contraire à
   l’objectif de haute disponibilité.

2. (a) Prendre un instantané cohérent du leader, idéalement sans
   verrouiller toute la base (c’est aussi nécessaire aux sauvegardes ;
   parfois via un outil tiers comme Percona XtraBackup pour MySQL).
   (b) Copier l’instantané sur le nouveau follower. (c) Le follower se
   connecte au leader et demande toutes les modifications depuis
   l’instantané ; il faut que l’instantané soit associé à une position
   exacte dans le journal de réplication du leader (le log sequence
   number de PostgreSQL ; les binlog coordinates ou les GTID de MySQL).
   (d) Une fois l’arriéré traité, il a rattrapé son retard et continue de
   recevoir les modifications.

3. Rattrapage (catch-up recovery) : grâce à son journal local, le
   follower connaît la dernière transaction traitée ; il demande au leader
   toutes les modifications depuis et les applique. Avec 6 heures
   d’écritures, l’arriéré est important, ce qui charge fortement le
   follower qui se rétablit et le leader, qui doit les lui envoyer.

4. Soit conserver le journal jusqu’au retour du follower (au risque de
   saturer le disque du leader), soit supprimer la partie que le follower
   n’a pas acquittée, auquel cas le follower ne pourra pas se rétablir à
   partir du journal et devra être restauré depuis une sauvegarde.

GRADING_RUBRIC:
- Doit expliquer pourquoi une copie à chaud est incohérente et pourquoi
  le verrouillage est inacceptable
- Doit donner instantané → copie → demande des modifications depuis la
  position de l’instantané → rattrapé, et nommer une position de journal
  (LSN, binlog coordinates, GTID)
- Doit expliquer le rattrapage et la charge supplémentaire sur les deux
  nœuds
- Doit énoncer le choix conserver/supprimer le journal
- Bonus : mentionner les journaux et instantanés archivés dans un
  stockage objet (WAL-G, Litestream) pour initialiser des followers
```

---

## 📖 La révélation : les followers vont et viennent

**Créer un nouveau follower** (généralement sans interruption) :

```
1. consistent snapshot of leader  ──►  tied to log position (LSN / GTID)
2. copy snapshot to new follower
3. follower asks leader: "all changes since position X"
4. backlog applied  ──►  caught up, keeps streaming
```

On peut aussi archiver le journal de réplication et des instantanés périodiques dans un **stockage objet**. On obtient des sauvegardes et une reprise après sinistre, et les étapes 1–2 deviennent un simple téléchargement. WAL-G le fait pour PostgreSQL, MySQL et SQL Server ; Litestream pour SQLite.

**Panne d’un follower : le rattrapage.** Chaque follower garde sur son disque local un journal des modifications. Après un crash ou une coupure réseau, il demande au leader tout ce qui suit sa dernière transaction traitée. Simple dans le principe, mais une longue panne avec un fort débit d’écriture crée un gros arriéré et une forte charge des deux côtés. Si le follower reste absent trop longtemps, le leader doit choisir entre conserver le journal (le disque peut se remplir) et le supprimer (le follower devra être restauré depuis une sauvegarde).

### Les bases de données adossées au stockage objet

De nombreuses bases servent désormais des requêtes en direct depuis des stockages objet (Amazon S3, Google Cloud Storage, Azure Blob Storage) :

| Avantages | Coûts |
|---|---|
| Stockage bon marché pour les données peu consultées ; données chaudes servies depuis la mémoire et les SSD | Latence de lecture/écriture bien plus élevée que les disques locaux ou EBS |
| Réplication multi-zone ou multi-région intégrée, très haute durabilité, évite les frais réseau inter-zones | Les frais par appel d’API imposent le regroupement, ce qui ajoute de la latence |
| Les écritures conditionnelles (compare-and-set) permettent d’implémenter transactions et élection du leader | Les objets sont souvent immuables : les écritures aléatoires dans un gros objet coûtent très cher |
| Les formats ouverts (Parquet, Iceberg) simplifient l’intégration des données | Souvent pas d’interface de système de fichiers standard ; les montages FUSE peuvent manquer de fonctions POSIX |

Les réponses varient : **stockage hiérarchisé** (tiered storage : données froides dans le stockage objet, données chaudes sur SSD/NVMe), stockage objet comme niveau principal avec un stockage séparé à faible latence pour le WAL (Amazon EBS, les Safekeepers de Neon), ou une **architecture zéro disque (ZDA)**, où toutes les données vivent dans le stockage objet et où disques et mémoire ne sont que des caches. Les nœuds n’ont alors aucun état persistant. WarpStream, Confluent Freight, Bufstream et Redpanda Serverless (tous compatibles Kafka), Turbopuffer, SlateDB et presque tous les entrepôts de données cloud modernes adoptent cette approche.

---

## 🧪 Quiz de contrôle

### Q1 : La position de l’instantané
```
QUESTION:
Pourquoi un instantané servant à initialiser un nouveau follower doit-il
être associé à une position exacte dans le journal de réplication du
leader ? Que se passerait-il sans cela ?
```
```
CORRECT_ANSWER:
Le follower doit demander exactement les modifications survenues après
l’instantané. Sans position précise (LSN, binlog coordinates, GTID), il
manquerait des modifications faites entre l’instantané et le début du
flux, ou en appliquerait certaines deux fois, et deviendrait incohérent
avec le leader.

GRADING_RUBRIC:
- Doit expliquer que le follower doit savoir où reprendre
- Doit nommer le risque de modifications manquées ou dupliquées
```

### Q2 : Planifié ou non
```
QUESTION:
Vous devez redémarrer le leader pour installer un correctif de sécurité
du noyau. Pourquoi est-ce moins risqué qu’un crash imprévu du leader,
selon le livre ?
```
```
CORRECT_ANSWER:
Pour une maintenance planifiée, le système n’a pas besoin de détecter la
panne par un délai d’expiration : le leader peut passer la main
proprement à un follower avant de s’arrêter. Pas de doute sur sa mort,
pas d’attente de délai et pas de risque de perdre des écritures non
répliquées.

GRADING_RUBRIC:
- Doit mentionner que le leader peut passer la main proprement avant de
  s’arrêter
- Doit opposer cela à la détection par délai d’une panne imprévue
```

### Q3 : Le compromis zéro disque
```
QUESTION:
Une équipe hésite entre un système compatible Kafka à architecture zéro
disque et un Kafka classique sur disques locaux. Donnez un avantage
opérationnel de la conception zéro disque et un coût en performance.
```
```
CORRECT_ANSWER:
Avantage : les nœuds n’ont aucun état persistant (disques et mémoire ne
sont que des caches), ce qui simplifie énormément l’exploitation :
remplacer ou ajouter des nœuds ne demande pas de copier des données, et le
stockage objet assure réplication et durabilité. Coût : les stockages
objet ont une latence de lecture et d’écriture bien plus élevée que les
disques locaux, et les frais par requête poussent à regrouper les
écritures, ce qui augmente encore la latence.

GRADING_RUBRIC:
- Doit citer des nœuds sans état / une exploitation plus simple (ou la
  durabilité apportée par le stockage objet)
- Doit citer une latence plus élevée (et/ou le regroupement dû aux frais
  par appel)
```

---

## 💡 À retenir

> **Un nouveau follower part d’un instantané lié à une position du journal puis rattrape son retard ; un follower en panne rejoue ce qu’il a manqué ; mais un leader en panne exige un basculement, qui expose aux écritures perdues, au split brain et aux délais mal réglés : promouvez toujours le follower le plus à jour.**

---

## 🔗 Et ensuite

On répète que le leader « envoie son journal » aux followers. Mais que contient vraiment ce journal ? Ce choix a de grandes conséquences sur les mises à niveau.

→ [Module 3 : L’implémentation des journaux de réplication](./03-module-replication-logs.md)
