---
book_pages: "229-235"
pdf_pages: "253-259"
---

# Module 8 : Réplication sans leader et quorums

## 🎯 Objectif d’apprentissage
Comprendre la réplication sans leader de type Dynamo : écrire quand un nœud est en panne, comment les réplicas rattrapent leur retard (réparation à la lecture, hinted handoff, anti-entropie), comment fonctionnent les paramètres de quorum n, w et r, pourquoi w + r > n n’est pas une garantie absolue, et comment surveiller le retard.

---

## 🎭 Situation : le stockage des capteurs IoT

Une entreprise de bâtiments intelligents stocke les relevés de **2 millions de capteurs** dans Cassandra, chaque valeur étant répliquée sur **n = 3** nœuds. L’équipe utilise `w = 1, r = 1` parce que « c’est le plus rapide ». Ces derniers temps, les tableaux de bord affichent parfois un réglage de thermostat modifié il y a plusieurs minutes, et après la reconstruction d’un nœud à partir d’un réplica, quelques réglages sont « revenus en arrière » tout seuls.

Un nouvel architecte propose `n = 3, w = 2, r = 2` et affirme :

> *« Avec w + r > n, chaque lecture est garantie de voir la dernière écriture. Problème réglé pour toujours. »*

La responsable SRE n’est pas convaincue :

> *« Et quand un nœud redémarre, les écritures échouent ? Comment rattrape-t-il son retard ensuite ? Et comment saurait-on seulement que des réplicas prennent du retard ? »*

---

## 🤔 À VOUS — Comment fonctionnent les écritures sans leader

```
QUESTION_1:
1. Dans un système sans leader à trois réplicas, l’un redémarre. Comment
   une écriture est-elle traitée, et pourquoi n’y a-t-il pas de
   basculement ?
2. Quand ce réplica revient, un client le lit et obtient une ancienne
   valeur. Comment les lectures sans leader évitent-elles de renvoyer des
   données périmées ?
3. Décrivez les trois mécanismes par lesquels un réplica rattrape les
   écritures manquées. Lequel couvre les valeurs jamais lues ?
4. Pourquoi parle-t-on de bases « de type Dynamo » ? Amazon DynamoDB
   est-elle une base sans leader ?
```

```
CORRECT_ANSWER_1:
1. Le client (ou un nœud coordinateur pour son compte) envoie l’écriture
   aux trois réplicas en parallèle. Les deux réplicas disponibles
   l’acceptent ; dès que le nombre d’acquittements requis (disons 2 sur 3)
   arrive, l’écriture est considérée réussie et le réplica manquant est
   ignoré. Tous les réplicas sont égaux, il n’y a donc pas de leader à
   remplacer. Contrairement à un leader, un coordinateur n’impose pas
   d’ordre aux écritures.

2. Les lectures sont aussi envoyées à plusieurs réplicas en parallèle.
   Chaque valeur porte un numéro de version ou un horodatage ; le client
   utilise la valeur dont le numéro est le plus grand, même si un seul
   réplica l’a renvoyée.

3. Réparation à la lecture (read repair) : un client qui lit plusieurs
   nœuds détecte une réponse périmée et réécrit la valeur plus récente sur
   ce réplica (marche bien pour les valeurs souvent lues). Hinted
   handoff : un autre réplica stocke les écritures destinées au réplica
   indisponible sous forme d’indices (hints) et les lui envoie à son
   retour, puis les supprime ; cela couvre les valeurs jamais lues.
   Anti-entropie : un processus d’arrière-plan cherche les différences
   entre réplicas et copie les données manquantes, sans ordre particulier
   et parfois avec un délai important.

4. Le système interne Dynamo d’Amazon (2007) a remis la réplication sans
   leader au goût du jour, et Riak, Cassandra et ScyllaDB s’en sont
   inspirés. DynamoDB n’est pas sans leader : malgré son nom, elle a une
   architecture complètement différente, avec une réplication à leader
   unique fondée sur Multi-Paxos.

GRADING_RUBRIC:
- Doit décrire les écritures parallèles, le seuil d’acquittements, pas de
  basculement
- Doit décrire les lectures parallèles avec numéros de version et le
  choix de la plus récente
- Doit expliquer réparation à la lecture, hinted handoff et anti-entropie,
  et que le hinted handoff couvre les valeurs rarement lues
- Doit dire que DynamoDB est à leader unique (Multi-Paxos), pas de type
  Dynamo
```

---

## 📖 La révélation : pas de leader, pas de basculement

Certains des tout premiers systèmes répliqués étaient sans leader. L’idée est revenue à la mode après l’article sur **Dynamo** d’Amazon (2007). **Riak, Cassandra et ScyllaDB** sont des bases open source de type Dynamo. (Amazon **DynamoDB** ne l’est *pas* : elle utilise une réplication à leader unique fondée sur Multi-Paxos.)

```
write v7 ─┬─► replica 1  ✓ ok
user 1234 ├─► replica 2  ✓ ok        2 of 3 acks → success
          └─► replica 3  ✗ down

read     ─┬─► replica 1  → v7
user 2345 ├─► replica 2  → v7        newest = v7
          └─► replica 3  → v6 (stale) ──► read repair: write v7 back
```

**Rattraper les écritures manquées**

| Mécanisme | Comment | Idéal pour |
|---|---|---|
| **Réparation à la lecture** | Le lecteur réécrit la valeur plus récente sur les réplicas périmés | Valeurs souvent lues |
| **Hinted handoff** | Un autre réplica stocke des *indices* pour le réplica en panne et les lui remet plus tard | Valeurs jamais lues |
| **Anti-entropie** | Un processus d’arrière-plan compare les réplicas et copie les données manquantes, sans ordre, parfois lentement | Tout le reste |

---

## 🔑 Concept critique : les quorums, w + r > n

Avec **n** réplicas, chaque écriture doit être confirmée par **w** nœuds et chaque lecture doit interroger au moins **r** nœuds. Si **w + r > n**, l’ensemble des nœuds écrits et celui des nœuds lus **se recouvrent forcément**, donc au moins un des r nœuds a la dernière valeur. Ce sont des **lectures et écritures en quorum** : voyez w et r comme le nombre minimal de votes requis.

```
n = 5, w = 3, r = 3:      written: [1][2][3] [4] [5]
                          read:            [3][4][5]
                                            ▲ overlap guarantees ≥ 1 fresh copy
```

- Les requêtes vont normalement aux **n** réplicas en parallèle ; w et r indiquent combien de réponses on **attend**.
- Si moins de w ou r nœuds répondent, l’opération **renvoie une erreur**. Peu importe au client la raison de la défaillance d’un nœud.
- Choix courant : **n impair (3 ou 5), w = r = (n + 1) / 2** arrondi au supérieur. n = 3 tolère 1 nœud indisponible ; n = 5 en tolère 2.
- Les charges dominées par la lecture peuvent utiliser **w = n, r = 1** : lectures rapides, mais un seul nœud en panne fait échouer toutes les écritures.
- Les quorums ne sont pas forcément des majorités ; seul le **recouvrement** compte.
- Un cluster peut compter plus de n nœuds ; chaque valeur vit sur n d’entre eux (sharding, chapitre 7).

---

## 🤔 À VOUS — w + r > n est-il une garantie ?

```
QUESTION_2:
1. L’équipe utilise actuellement n = 3, w = 1, r = 1. Qu’apporte
   w + r ≤ n, et à quel prix ?
2. L’architecte affirme que w + r > n garantit que chaque lecture voit la
   dernière écriture. Donnez au moins quatre cas limites du livre où ce
   n’est pas vrai. Lequel explique les réglages « revenus en arrière » ?
3. Comment le livre caractérise-t-il ce que w et r apportent vraiment ?
4. Comment surveilleriez-vous la santé de la réplication dans ce système
   sans leader, et pourquoi est-ce plus difficile qu’avec un leader ?
```

```
CORRECT_ANSWER_2:
1. Lectures et écritures vont toujours aux n nœuds, mais moins de
   réponses réussies sont exigées. Avantages : latence plus faible et
   disponibilité plus élevée : le système fonctionne tant qu’au moins w
   (ou r) réplicas sont joignables. Coût : plus de risque de lire des
   valeurs périmées, car la lecture peut ne pas inclure le nœud qui a la
   dernière valeur.

2. (a) Un nœud qui porte une nouvelle valeur tombe et est restauré depuis
   un réplica portant une ancienne valeur : le nombre de réplicas ayant la
   nouvelle valeur peut descendre sous w. C’est ce qui explique les
   réglages revenus en arrière après la reconstruction. (b) Pendant un
   rééquilibrage, les nœuds peuvent ne pas être d’accord sur les nœuds qui
   détiennent les n réplicas, et les quorums peuvent ne plus se
   recouvrir. (c) Une lecture concurrente d’une écriture peut voir ou non
   la nouvelle valeur ; une lecture peut la voir et une lecture suivante
   l’ancienne. (d) Une écriture réussie sur moins de w réplicas est
   signalée comme échouée mais n’est pas annulée là où elle a réussi, donc
   des lectures ultérieures peuvent la renvoyer ou non. (e) Avec des
   horodatages d’horloge temps réel (Cassandra, ScyllaDB), des écritures
   peuvent être jetées en silence si un nœud à l’horloge plus rapide a
   écrit la même clé. (f) Des écritures concurrentes peuvent être
   appliquées dans des ordres différents selon les réplicas, provoquant un
   conflit.

3. Les bases de type Dynamo sont généralement optimisées pour des cas
   d’usage qui tolèrent la cohérence à terme. w et r permettent d’ajuster
   la probabilité de lire des valeurs périmées, mais il est sage de ne pas
   les prendre pour des garanties absolues.

4. Les systèmes à leader exposent des métriques de retard de réplication :
   les écritures sont appliquées partout dans le même ordre, donc retard =
   position du leader dans le journal moins position du follower. Les
   systèmes sans leader n’ont pas d’ordre fixe des écritures, donc c’est
   impossible. Le nombre d’indices stockés pour le handoff est une mesure,
   mais difficile à interpréter. Il faut pourtant quantifier le « à terme »
   et être alerté quand la réplication prend du retard (problèmes réseau,
   nœuds surchargés).

GRADING_RUBRIC:
- Doit expliquer le compromis latence/disponibilité contre données
  périmées pour w + r ≤ n
- Doit lister au moins quatre cas limites, et relier la restauration
  depuis un réplica périmé au bug observé
- Doit présenter les quorums comme un réglage probabiliste, pas une
  garantie absolue, pour des usages tolérant la cohérence à terme
- Doit opposer la surveillance du retard par position de journal à la
  difficulté sans leader (nombre d’indices)
```

---

## 📖 La révélation : les limites de la cohérence par quorum

| Configuration | Effet |
|---|---|
| **w + r > n** | Ensembles lus et écrits qui se recouvrent → on lit *généralement* la dernière valeur |
| **w + r ≤ n** | Latence plus faible, disponibilité plus haute, lectures périmées plus probables |
| **Majorités** (w, r > n/2) | Recouvrement et tolérance de ⌊n/2⌋ pannes |

Même avec w + r > n, des cas limites contredisent l’attente :

1. **Restauration depuis un réplica périmé** : le nombre de nouvelles copies peut tomber sous w.
2. **Rééquilibrage** en cours : les nœuds ne s’accordent pas sur les n nœuds qui détiennent la valeur.
3. **Lecture concurrente d’une écriture** : une lecture voit la nouvelle valeur, une suivante l’ancienne.
4. **Écriture partiellement échouée** : réussie sur moins de w réplicas, signalée comme échouée, **pas annulée**.
5. **Horodatages d’horloge** (Cassandra, ScyllaDB) : écritures jetées en silence à cause du décalage des horloges.
6. **Écritures concurrentes** appliquées dans des ordres différents : un conflit (module 9).

> Les quorums *semblent* garantir la lecture de la dernière valeur, mais en pratique ce n’est pas si simple. Voyez w et r comme un réglage de la **probabilité** de lectures périmées, pas comme des garanties absolues.

**Surveiller le retard.** Les bases à leader exposent le retard de réplication (position du leader moins position du follower) car chaque nœud applique les écritures dans le même ordre. Les systèmes sans leader n’ont pas d’ordre fixe, donc la surveillance est plus difficile ; le nombre d’indices aide mais s’interprète mal. Même si votre application tolère des lectures périmées, vous devez **quantifier le « à terme »** et être alerté quand la réplication prend du retard.

---

## 🧪 Quiz de contrôle

### Q1 : Arithmétique des quorums
```
QUESTION:
Pour chaque configuration, dites si les lectures devraient être à jour
(w + r > n), et combien de nœuds indisponibles lectures et écritures
tolèrent chacune :
a) n = 3, w = 2, r = 2
b) n = 5, w = 3, r = 3
c) n = 3, w = 3, r = 1
d) n = 5, w = 2, r = 2
```
```
CORRECT_ANSWER:
a) 4 > 3, le quorum tient. Les écritures tolèrent 1 nœud en panne, les
   lectures 1.
b) 6 > 5, le quorum tient. Écritures : 2, lectures : 2.
c) 4 > 3, le quorum tient. Écritures : 0 (toute panne bloque les
   écritures), lectures : 2. Lectures rapides.
d) 4 ≤ 5, quorum non satisfait : lectures périmées probables, mais
   lectures et écritures tolèrent chacune 3 nœuds indisponibles.

GRADING_RUBRIC:
- Vérification correcte du quorum pour chacune
- Tolérance correcte : n − w pour les écritures, n − r pour les lectures
```

### Q2 : Quel mécanisme de rattrapage ?
```
QUESTION:
La clé de configuration d’un capteur est écrite une fois et presque
jamais lue. Son réplica était en panne pendant l’écriture. Quels
mécanismes de rattrapage corrigeront le réplica périmé, et lesquels non ?
```
```
CORRECT_ANSWER:
La réparation à la lecture n’aidera guère, car elle ne corrige les valeurs
qu’au moment où elles sont lues. Le hinted handoff, si : un autre réplica a
stocké l’écriture sous forme d’indice et la remet au réplica à son retour.
L’anti-entropie copiera aussi à terme la donnée manquante, sans ordre
particulier et parfois avec un délai important.

GRADING_RUBRIC:
- Réparation à la lecture : non (il faut des lectures)
- Hinted handoff et anti-entropie : oui
```

### Q3 : L’écriture échouée qui ne l’était pas
```
QUESTION:
Avec n = 3 et w = 2, l’écriture d’un client réussit sur un réplica mais
échoue sur les deux autres (disque plein). Le client reçoit une erreur et
affiche « échec de l’enregistrement ». Que pourront renvoyer les lectures
ultérieures, et pourquoi ?
```
```
CORRECT_ANSWER:
Les lectures ultérieures pourront renvoyer ou non la valeur « échouée ».
L’écriture n’a pas été annulée sur le réplica où elle a réussi, donc une
lecture qui inclut ce réplica (et choisit la version la plus récente)
peut la renvoyer, tandis que d’autres renvoient l’ancienne valeur. Une
écriture signalée comme échouée peut quand même apparaître.

GRADING_RUBRIC:
- Doit dire que la valeur peut apparaître plus tard
- Doit expliquer qu’il n’y a pas d’annulation sur le réplica où elle a
  réussi
```

---

## 💡 À retenir

> **Les bases sans leader écrivent et lisent sur plusieurs réplicas en parallèle, réparent les réplicas périmés par réparation à la lecture, hinted handoff et anti-entropie, et utilisent des quorums w + r > n pour rendre les lectures fraîches probables, mais des cas limites font que les quorums règlent la probabilité de données périmées sans garantir la fraîcheur.**

---

## 🔗 Et ensuite

Pourquoi choisir le sans-leader ? Et quand deux clients écrivent la même clé en même temps, comment la base sait-elle qu’il s’agit d’un conflit et non d’un écrasement ?

→ [Module 9 : Performances sans leader et détection des écritures concurrentes](./09-module-concurrent-writes.md)
