---
book_pages: "206-208"
pdf_pages: "230-232"
---

# Module 3 : L’implémentation des journaux de réplication

## 🎯 Objectif d’apprentissage
Comparer les trois façons dont un leader peut décrire ses écritures aux followers (réplication par instructions, envoi du journal d’écriture anticipée et journaux logiques par ligne), et comprendre l’effet de ce choix sur la justesse, les mises à niveau et la capture des changements.

---

## 🎭 Situation : la mise à niveau qui exige une interruption

Une entreprise de logistique fait tourner un cluster PostgreSQL 15 de 2 To avec réplication physique en streaming. Elle veut passer à PostgreSQL 17. Le DBA explique que les followers ne peuvent pas tourner sur une version majeure plus récente que le leader : la mise à niveau demande une fenêtre de maintenance d’environ **2 heures**. L’entreprise n’autorise que **5 minutes** d’interruption par trimestre.

Pendant ce temps, un développeur d’une autre équipe écrit :

> *« Pourquoi ne pas simplement envoyer les instructions SQL aux followers ? N’importe quelle version pourrait les exécuter. Notre vieux MySQL 5.0 faisait comme ça. »*

Et l’équipe analytique veut que chaque modification de la table `shipments` soit envoyée en continu vers son entrepôt de données.

Le responsable de l’infrastructure demande :

> *« Existe-t-il une méthode de réplication qui règle les trois : des réplicas justes, des mises à niveau sans interruption et un flux pour l’analytique ? »*

---

## 🤔 À VOUS — Que mettre dans le journal ?

```
QUESTION_1:
1. Donnez trois façons dont la réplication par instructions peut faire
   diverger les réplicas. Utilisez cette instruction comme exemple :
   UPDATE shipments SET eta = NOW() + INTERVAL '2 days', tracking_id = RAND()
   WHERE status = 'pending';
2. Comment rendre la réplication par instructions sûre ? Citez un système
   qui le fait.
3. Qu’est-ce que l’envoi du journal d’écriture anticipée (WAL shipping),
   et pourquoi rend-il la mise à niveau majeure de PostgreSQL impossible
   sans interruption ?
4. Qu’est-ce qu’un journal logique (par ligne) ? Que contient-il pour une
   insertion, une suppression et une mise à jour ?
5. Quelle méthode répond aux trois besoins du responsable, et pourquoi ?
```

```
CORRECT_ANSWER_1:
1. (a) Les fonctions non déterministes comme NOW() et RAND() produisent
   des valeurs différentes sur chaque réplica. (b) Les instructions qui
   dépendent des données existantes (UPDATE ... WHERE status = 'pending')
   ou qui utilisent des colonnes auto-incrémentées doivent s’exécuter
   exactement dans le même ordre sur chaque réplica, ce qui est limitant
   avec des transactions concurrentes. (c) Les instructions à effets de
   bord (triggers, procédures stockées, fonctions définies par
   l’utilisateur) peuvent produire des effets différents sur chaque
   réplica, sauf si elles sont parfaitement déterministes.

2. Le leader peut remplacer les appels non déterministes par des valeurs
   fixes au moment de journaliser l’instruction. Plus généralement,
   exiger que toutes les transactions soient déterministes et les
   exécuter dans un ordre fixe (réplication de machine à états, proche de
   l’event sourcing). VoltDB le fait. MySQL (qui utilisait la réplication
   par instructions avant la 5.1) bascule désormais en réplication par
   ligne quand une instruction est non déterministe.

3. Le leader envoie aux followers son journal d’écriture anticipée, le
   journal bas niveau indiquant quels octets ont changé dans quels blocs
   disque ; les followers construisent une copie exacte des fichiers du
   leader (PostgreSQL, Oracle). Comme il est étroitement couplé au format
   de stockage, leader et followers ne peuvent généralement pas tourner
   sur des versions différentes : impossible de mettre à niveau les
   followers d’abord puis de basculer, d’où l’interruption.

4. Un journal de réplication découplé du moteur de stockage, qui décrit
   les écritures à la granularité de la ligne. Insertion : les nouvelles
   valeurs de toutes les colonnes. Suppression : de quoi identifier la
   ligne (clé primaire, ou toutes les anciennes valeurs s’il n’y a pas de
   clé primaire). Mise à jour : de quoi identifier la ligne et les
   nouvelles valeurs de toutes les colonnes (ou des colonnes modifiées).
   Une transaction sur plusieurs lignes produit plusieurs enregistrements
   suivis d’un enregistrement de commit.

5. La réplication logique (par ligne). Elle est déterministe (elle
   enregistre les valeurs résultantes, pas les instructions) ; elle peut
   rester rétrocompatible, donc leader et followers peuvent avoir des
   versions différentes, ce qui permet des mises à niveau avec un minimum
   d’interruption (mettre à niveau les followers, puis basculer) ; et les
   systèmes externes peuvent la lire : c’est la capture des changements
   (change data capture) pour l’entrepôt. PostgreSQL l’implémente en
   décodant le WAL en événements par ligne ; le binlog de MySQL est un
   journal logique séparé.

GRADING_RUBRIC:
- Doit citer le non-déterminisme, la dépendance à l’ordre et les effets
  de bord
- Doit mentionner le remplacement des valeurs non déterministes / les
  transactions déterministes (VoltDB)
- Doit expliquer le couplage du WAL au format de stockage et la
  conséquence sur les versions
- Doit décrire le contenu par ligne des insertions, suppressions et mises
  à jour
- Doit choisir la réplication logique et la relier aux mises à niveau
  sans interruption et à la capture des changements
```

---

## 📖 La révélation : trois types de journal de réplication

| Méthode | Ce qui est envoyé | Avantages | Inconvénients | Utilisé par |
|---|---|---|---|---|
| **Par instructions** | Chaque instruction `INSERT`/`UPDATE`/`DELETE`, réexécutée sur les followers | Compact | Non-déterminisme (`NOW`, `RAND`), dépendance à l’ordre, effets de bord | MySQL avant la 5.1 ; VoltDB (avec transactions déterministes) |
| **Envoi du WAL** | Le journal d’écriture anticipée du moteur : quels octets ont changé dans quels blocs | Copie exacte des fichiers du leader | Étroitement couplé au moteur de stockage ; versions généralement identiques obligatoires | PostgreSQL, Oracle |
| **Logique (par ligne)** | Enregistrements par ligne : nouvelles valeurs, clés d’identification, marqueurs de commit | Découplé du stockage ; rétrocompatible ; lisible par des systèmes externes | Distinct du format physique (MySQL garde un binlog *en plus* du WAL) | binlog MySQL, décodage logique PostgreSQL |

La **réplication par instructions** est une forme de **réplication de machine à états** : exécuter des opérations déterministes dans un ordre fixe pour que chaque réplica aboutisse au même état, comme l’event sourcing (chapitre 3). Le hic : le déterminisme est difficile à garantir en pratique.

L’**envoi du WAL** réutilise le journal qu’un moteur B-tree écrit déjà pour se remettre d’un crash (chapitre 4) : le leader l’écrit sur disque et l’envoie aussi sur le réseau.

---

## 🔑 Concept critique : le format du journal décide de la façon de mettre à niveau

```
If followers can run a NEWER version than the leader:

  1. upgrade follower A ──► 2. upgrade follower B ──► 3. fail over to A
  4. upgrade old leader (now a follower)          =  zero-downtime upgrade

If the protocol forbids a version mismatch (often the case with WAL shipping):

  stop everything ──► upgrade all ──► restart       =  downtime
```

Cela ressemble à un détail d’implémentation, mais l’impact opérationnel est majeur. Un journal logique peut rester **rétrocompatible**, et c’est ce qui rend le premier chemin possible.

---

## 🤔 À VOUS — La capture des changements

```
QUESTION_2:
L’équipe analytique prévoit d’alimenter l’entrepôt en interrogeant
régulièrement :
SELECT * FROM shipments WHERE updated_at > :last_poll toutes les minutes.

1. Qu’offre un journal de réplication logique que cette interrogation
   périodique n’offre pas ? Pensez aux suppressions et aux états
   intermédiaires.
2. Comment le livre appelle-t-il cette technique, et quels autres usages
   mentionne-t-il ?
3. Une transaction met à jour trois lignes. Quels enregistrements
   apparaissent dans le journal logique ?
```

```
CORRECT_ANSWER_2:
1. Le journal logique enregistre chaque insertion, mise à jour et
   suppression au moment où elle se produit, dans l’ordre des commits.
   L’interrogation rate complètement les suppressions (les lignes
   supprimées ne correspondent plus à la requête), rate les mises à jour
   intermédiaires entre deux interrogations, dépend de chaque écrivain
   qui doit maintenir correctement updated_at, et ajoute de la charge.

2. La capture des changements (change data capture, CDC), traitée au
   chapitre 12. Le livre mentionne l’envoi du contenu de la base vers un
   entrepôt de données pour l’analyse hors ligne, ou vers des systèmes
   spécialisés pour construire des index et des caches sur mesure.

3. Trois enregistrements par ligne (chacun identifiant sa ligne et
   donnant les nouvelles valeurs des colonnes), suivis d’un enregistrement
   indiquant que la transaction a été validée.

GRADING_RUBRIC:
- Doit dire que l’interrogation rate les suppressions et les changements
  intermédiaires ; le journal capture chaque changement dans l’ordre
- Doit nommer la capture des changements et au moins un usage (entrepôt,
  index, caches)
- Doit décrire un enregistrement par ligne plus un enregistrement de
  commit
```

---

## 📖 La révélation : le journal est aussi un point d’intégration

Comme un journal logique est découplé des détails internes du stockage, il est aussi **facile à lire pour des applications externes**. C’est le fondement de la **capture des changements** : diffuser chaque modification de la base vers un entrepôt de données, un index de recherche ou un cache. Le chapitre 12 y revient en détail.

---

## 🧪 Quiz de contrôle

### Q1 : Sûr ou pas ?
```
QUESTION:
Pour chaque instruction, dites si une réplication par instructions
classique garderait les réplicas identiques, et pourquoi :
a) INSERT INTO events (id, created_at) VALUES (42, '2026-01-01 10:00');
b) INSERT INTO events (created_at) VALUES (CURRENT_TIMESTAMP);
c) UPDATE accounts SET balance = balance * 1.01 WHERE balance > 1000;
   (avec d’autres transactions concurrentes)
```
```
CORRECT_ANSWER:
a) Sûr : valeurs littérales entièrement déterministes (en l’absence de
   triggers).
b) Pas sûr : CURRENT_TIMESTAMP est non déterministe et différerait sur
   chaque réplica (sauf si le leader le remplace par une valeur fixe) ;
   si created_at est la seule valeur, un id auto-incrémenté dépend aussi
   de l’ordre d’exécution.
c) Pas sûr, sauf exécution exactement dans le même ordre par rapport aux
   transactions concurrentes : son effet dépend des données existantes,
   donc un autre entrelacement donne un autre résultat.

GRADING_RUBRIC:
- a sûr ; b pas sûr (non-déterminisme) ; c pas sûr (dépendance à
  l’ordre)
```

### Q2 : Le couplage
```
QUESTION:
En une ou deux phrases : pourquoi l’envoi du WAL est-il « étroitement
couplé au moteur de stockage », et quelle en est la conséquence pratique ?
```
```
CORRECT_ANSWER:
Le WAL décrit les données à très bas niveau (quels octets ont changé dans
quels blocs disque), donc les followers doivent utiliser exactement le
même format de stockage que le leader. Si le format change d’une version
à l’autre, leader et followers ne peuvent pas tourner sur des versions
différentes : les mises à niveau exigent généralement une interruption.

GRADING_RUBRIC:
- Description bas niveau octets/blocs
- Versions différentes impossibles → interruption pour les mises à niveau
```

### Q3 : MySQL aujourd’hui
```
QUESTION:
MySQL prend en charge la réplication par instructions et par ligne. Que
fait-il par défaut quand une instruction contient du non-déterminisme, et
pourquoi ?
```
```
CORRECT_ANSWER:
Il bascule en réplication par ligne (logique) pour cette instruction, car
une instruction non déterministe pourrait produire des résultats
différents sur chaque réplica, alors que les enregistrements par ligne
capturent les valeurs effectivement obtenues. La réplication par
instructions reste parfois utilisée parce qu’elle est compacte.

GRADING_RUBRIC:
- Bascule en réplication par ligne pour les instructions non
  déterministes
- Explique pourquoi (divergence des réplicas) et cite la compacité comme
  raison d’utiliser encore les instructions
```

---

## 💡 À retenir

> **Un journal de réplication peut transporter des instructions (compact mais fragile face au non-déterminisme), des enregistrements WAL physiques (exacts mais liés à une version du stockage) ou des changements logiques par ligne (découplés, rétrocompatibles et lisibles), et c’est pourquoi les journaux logiques permettent les mises à niveau sans interruption et la capture des changements.**

---

## 🔗 Et ensuite

Nous savons maintenant comment les followers reçoivent leurs données. Mais que voit un utilisateur qui lit depuis un follower en retard de quelques secondes, voire de quelques minutes ?

→ [Module 4 : Les problèmes du retard de réplication](./04-module-replication-lag.md)
