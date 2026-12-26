---
book_pages: "235-242"
pdf_pages: "259-266"
---

# Module 9 : Performances sans leader et détection des écritures concurrentes

## 🎯 Objectif d’apprentissage
Comparer les performances et la résilience de la réplication sans leader et à leader unique, voir comment les systèmes sans leader fonctionnent entre régions, et apprendre comment la relation happens-before, les numéros de version et les vecteurs de versions permettent à une base de distinguer les écrasements des écritures concurrentes.

---

## 🎭 Situation : le nœud lent et les articles perdus du panier

Une entreprise d’e-commerce hésite entre deux architectures pour son **service de panier** (40 000 requêtes par seconde au pic, déployé dans deux régions) :

- **Option A :** PostgreSQL avec un leader et des réplicas de lecture, basculement automatique.
- **Option B :** une base sans leader de type Dynamo (Riak) avec n = 3.

Deux incidents orientent le débat. Le mois dernier, un disque du leader PostgreSQL a commencé à défaillir lentement : il n’est jamais tombé, mais son temps de réponse est passé de **2 ms à 800 ms**, et l’outil de basculement ne s’est pas déclenché pendant 20 minutes. Par ailleurs, un prototype en LWW façon Cassandra a perdu des articles de panier : deux appareils du même client ont ajouté des articles en même temps, et **les ajouts d’un appareil ont disparu**.

L’architecte demande :

> *« Quelle option gère mieux les nœuds lents ? Et si on part sur du sans-leader, comment s’assurer que les mises à jour concurrentes du panier sont fusionnées au lieu d’être écrasées en silence ? »*

---

## 🤔 À VOUS — Leader ou sans leader ?

```
QUESTION_1:
1. Donnez trois problèmes de performances liés à la lecture (et à
   l’écriture) sur un leader unique, tels que les liste le livre.
2. Pourquoi une architecture sans leader résiste-t-elle mieux à
   l’incident du disque lent ? Qu’est-ce que le request hedging, et
   qu’est-ce qu’une défaillance grise ?
3. Donnez trois problèmes de performances que les systèmes sans leader
   ont encore.
4. Comment Cassandra/ScyllaDB et Riak gèrent-ils différemment le
   fonctionnement multi-régions ? Quel est le compromis d’un quorum local ?
```

```
CORRECT_ANSWER_1:
1. (a) Le débit de lecture est limité par la capacité du leader (sauf à
   lire des followers asynchrones en acceptant des données périmées).
   (b) Si le leader tombe, il faut attendre la détection et le
   basculement ; les utilisateurs remarquent les temps de réponse accrus,
   et le système est indisponible pendant un long basculement. (c) Le
   système est très sensible aux problèmes de performances du leader :
   s’il est lent (surcharge, contention de ressources), les utilisateurs
   le ressentent immédiatement.

2. Il n’y a pas de basculement, et les requêtes vont de toute façon à
   plusieurs réplicas en parallèle : un réplica lent ou indisponible
   affecte à peine les temps de réponse, le client utilise les réponses
   les plus rapides. Utiliser les réponses les plus rapides s’appelle le
   request hedging, qui peut réduire nettement la latence de queue. Un
   système sans leader ne distingue pas le cas normal du cas de panne, ce
   qui aide face aux défaillances grises (un nœud pas tout à fait en
   panne, mais dégradé et anormalement lent) et aux nœuds surchargés. Un
   système à leader doit décider si la situation justifie un basculement,
   lequel peut lui-même causer des perturbations.

3. (a) Les réplicas doivent quand même détecter les pairs indisponibles
   pour stocker des indices, et le handoff ajoute de la charge quand le
   système est déjà sous tension. (b) Plus de réplicas signifie de plus
   gros quorums et plus de réponses à attendre, donc plus de risque de
   tomber sur un réplica lent (les quorums dépassent rarement 4 sur 7 ou
   5 sur 9). (c) Une coupure réseau à grande échelle peut empêcher de
   former un quorum ; les sloppy quorums (Riak, Dynamo) ou le niveau de
   cohérence ANY (Cassandra, ScyllaDB) laissent n’importe quel réplica
   joignable accepter des écritures, sans garantie que les lectures
   suivantes les voient.

4. Cassandra/ScyllaDB : le client envoie une écriture multi-régions à un
   coordinateur de sa région, qui la transmet à tous les réplicas de sa
   région et à un réplica dans chaque autre région, qui la retransmet
   localement (évitant de répéter les requêtes inter-régions). Les niveaux
   de cohérence choisissent un quorum sur toutes les régions, par région,
   ou seulement local. Riak garde la communication client dans une seule
   région (n compte les réplicas de cette région) et réplique entre
   clusters de façon asynchrone, comme en multi-leader. Un quorum local
   évite d’attendre les requêtes lentes vers d’autres régions, mais
   renvoie plus souvent des résultats périmés.

GRADING_RUBRIC:
- Doit citer la limite de débit, l’attente du basculement, la sensibilité
  à un leader lent
- Doit expliquer les requêtes parallèles, le request hedging et les
  défaillances grises
- Doit citer la charge du handoff, la latence de queue des gros quorums,
  et la perte de quorum avec les sloppy quorums
- Doit décrire les deux approches multi-régions et le compromis du quorum
  local
- Bonus : noter que le multi-leader offre encore plus de résilience
  réseau mais des lectures arbitrairement périmées, les quorums étant un
  compromis
```

---

## 📖 La révélation : la résilience sans basculement

| | Leader unique | Sans leader |
|---|---|---|
| Cohérence | Garanties fortes possibles | Difficiles, voire impossibles, à égaler |
| Nœud lent/en panne | Un leader lent se ressent ; le basculement prend du temps et peut perturber | Les autres réplicas répondent ; le **request hedging** réduit la latence de queue |
| Défaillances grises | Doit décider s’il faut basculer | Même chemin de code pour le cas normal et le cas de panne |
| Points faibles | Débit de lecture limité par le leader | Charge du hinted handoff ; gros quorums exposés aux réplicas lents ; perte de quorum lors de grandes coupures |

> 💬 **Sloppy quorums :** quand un client ne peut pas joindre assez de réplicas habituels d’une clé, Riak et Dynamo peuvent laisser n’importe quel réplica joignable accepter l’écriture (Cassandra et ScyllaDB parlent de niveau de cohérence ANY). Les lectures suivantes peuvent ne pas la voir, mais cela peut valoir mieux qu’une écriture échouée.

La réplication multi-leader résiste encore mieux aux coupures réseau (un leader proche suffit), mais les lectures peuvent être arbitrairement périmées. **Les quorums sont un compromis** : bonne tolérance aux pannes et forte probabilité de lectures fraîches.

**Multi-régions :** Cassandra et ScyllaDB envoient les écritures à un **coordinateur** local, qui les transmet à chaque réplica de sa région et à un réplica par autre région. Les niveaux de cohérence choisissent un quorum sur toutes les régions, un par région, ou **seulement local** (plus rapide, plus souvent périmé). Riak garde n à l’intérieur d’une région et réplique entre régions de façon asynchrone, à la manière du multi-leader.

---

## 🔑 Concept critique : happens-before définit la concurrence

Les écritures peuvent arriver aux réplicas dans des ordres différents. Si chaque réplica écrasait simplement la valeur à chaque écriture, les réplicas deviendraient **définitivement incohérents** :

```
node 1:  A            (missed B)        → X = A
node 2:  A, then B                      → X = B
node 3:  B, then A                      → X = A
```

Une opération A **se produit avant** (happens before) B si B connaît A, en dépend ou s’appuie dessus. Deux opérations sont **concurrentes** si **aucune ne se produit avant l’autre**. Le temps physique n’a pas d’importance : deux écritures très espacées restent concurrentes si un problème réseau a empêché chacune de connaître l’autre. (On compare parfois cela à la relativité : l’information ne peut pas voyager plus vite que la lumière.)

Pour deux opérations, il y a trois possibilités : A avant B, B avant A, ou concurrentes. **Si l’une s’est produite avant l’autre, la plus tardive écrase la première ; si elles sont concurrentes, il y a un conflit à résoudre.** Le LWW ne sait pas faire la différence : un horodatage ne dit pas si deux valeurs sont en conflit.

---

## 🤔 À VOUS — Les numéros de version en action

```
QUESTION_2:
Utilisez l’algorithme à réplica unique du livre : le serveur garde un
numéro de version par clé ; une lecture renvoie tous les siblings et la
dernière version ; une écriture doit inclure la version de la lecture
précédente et fusionner toutes les valeurs reçues ; le serveur écrase les
valeurs de version inférieure ou égale et garde les valeurs de version
supérieure comme siblings.

Le panier est vide.
- Le client 1 écrit [milk] sans version.
- Le client 2, qui ne sait rien du lait, écrit [eggs] sans version.
- Le client 1 écrit [milk, flour] avec la version 1.

1. Après chaque étape, que stocke le serveur (valeurs et versions), et
   que renvoie-t-il au client ?
2. Le client 2 écrit maintenant [eggs, milk, ham] à partir de la
   version 2. Que reste-t-il sur le serveur ?
3. Que se passe-t-il pour une écriture envoyée sans aucun numéro de
   version ?
4. Le vrai système a trois réplicas et pas de leader. Pourquoi un seul
   numéro de version par clé ne suffit-il plus, et qu’est-ce qui le
   remplace ? Comment Riak l’appelle-t-il ?
```

```
CORRECT_ANSWER_2:
1. Étape 1 : stocke [milk] en version 1, renvoie [milk], v1.
   Étape 2 : l’écriture du client 2 n’a pas de version, elle est donc
   concurrente de tout ; le serveur stocke [eggs] en version 2 et garde
   [milk] comme sibling, et renvoie les deux valeurs avec v2.
   Étape 3 : la version 1 indique que l’écriture s’appuie sur [milk] ; le
   serveur écrase [milk] (v1) mais garde [eggs] (v2, concurrente). Il
   stocke [milk, flour] en version 3 et renvoie [milk, flour] et [eggs]
   avec v3.

2. L’écriture en version 2 écrase tout ce qui est en version ≤ 2 ([eggs] ;
   [milk] a déjà disparu) mais est concurrente de [milk, flour] (v3). Le
   serveur garde [milk, flour] (v3) et [eggs, milk, ham] (v4). Aucune
   écriture n’est perdue ; le prochain écrivain fusionne les siblings.

3. Elle est concurrente de toutes les autres écritures, donc elle
   n’écrase rien ; elle devient juste une valeur de plus renvoyée par les
   lectures suivantes.

4. Plusieurs réplicas acceptent des écritures en même temps, donc il faut
   un numéro de version par réplica en plus de par clé. Chaque réplica
   incrémente son propre compteur et suit les compteurs vus des autres
   réplicas. L’ensemble forme un vecteur de versions (version vector) ;
   le dotted version vector de Riak 2.0 en est une variante notable. Il
   est envoyé aux clients à la lecture et renvoyé avec les écritures ;
   Riak l’encode sous forme de chaîne appelée causal context. Il distingue
   les écrasements des écritures concurrentes et permet de lire sur un
   réplica puis d’écrire sur un autre en toute sécurité (des siblings
   peuvent apparaître, mais aucune donnée n’est perdue s’ils sont
   correctement fusionnés).

GRADING_RUBRIC:
- Doit retracer correctement les trois étapes (v1, v2 avec siblings, v3
  qui écrase v1 mais garde v2)
- Doit obtenir l’étape 4 : [milk, flour] v3 et [eggs, milk, ham] v4
- Doit dire qu’une écriture sans version n’écrase rien
- Doit expliquer les vecteurs de versions (compteurs par réplica), le
  causal context, et la lecture sur un réplica / écriture sur un autre
- Idée fausse courante : confondre vecteurs de versions et horloges
  vectorielles (proches mais pas identiques ; les vecteurs de versions
  sont adaptés à la comparaison de l’état des réplicas)
```

---

## 📖 La révélation : des numéros de version aux vecteurs de versions

L’exemple du panier du livre (figure 6-15) déroule cinq écritures de deux clients :

```
1. C1: [milk]                    → v1: [milk]
2. C2: [eggs]                    → v2: [milk] , [eggs]               (siblings)
3. C1: [milk, flour]   @v1       → v3: [eggs] , [milk, flour]
4. C2: [eggs, milk, ham] @v2     → v4: [milk, flour] , [eggs, milk, ham]
5. C1: [milk, flour, eggs, bacon] @v3
                                 → v5: [eggs, milk, ham] , [milk, flour, eggs, bacon]
```

Les clients ne sont jamais complètement à jour, car une autre opération est toujours en cours en parallèle. Mais les anciennes versions finissent par être écrasées et **aucune écriture n’est perdue**. Le serveur n’a jamais besoin d’interpréter les valeurs ; il compare seulement des numéros de version, donc la valeur peut être n’importe quelle structure de données. Les clients fusionnent les siblings, idéalement avec un CRDT.

| Réplica unique | Plusieurs réplicas sans leader |
|---|---|
| Un numéro de version par clé | **Vecteur de versions** : un compteur par réplica, par clé |
| Le serveur compare des numéros de version | Les réplicas comparent des vecteurs pour distinguer écrasements et écritures concurrentes |
| | Envoyé aux clients à la lecture, renvoyé à l’écriture (Riak : **causal context**) |

> 💬 **Vecteurs de versions et horloges vectorielles :** on appelle parfois un vecteur de versions une horloge vectorielle (vector clock), mais ce n’est pas tout à fait la même chose. Pour comparer l’état des réplicas, les vecteurs de versions sont la bonne structure de données.

**Résoudre ce qu’on a détecté :** une fois les valeurs concurrentes identifiées, on applique les stratégies du module 7 : LWW (Cassandra, ScyllaDB), résolution manuelle, ou CRDT (Riak).

---

## 🧪 Quiz de contrôle

### Q1 : Avant ou concurrentes ?
```
QUESTION:
Classez chaque paire :
a) Le client A insère une ligne ; le client B incrémente ensuite un
   compteur de cette ligne après l’avoir lue.
b) Les clients A et B écrivent chacun la clé X sans avoir lu la valeur de
   l’autre.
c) Deux écritures à 3 heures d’intervalle, le second client ayant été
   hors ligne et n’ayant jamais vu la première écriture.
```
```
CORRECT_ANSWER:
a) A se produit avant B : B s’appuie sur la valeur de A (dépendance
   causale).
b) Concurrentes : aucune ne connaissait l’autre.
c) Concurrentes : le temps physique ne compte pas ; la seconde écriture
   a été faite sans connaître la première.

GRADING_RUBRIC:
- a happens-before, b concurrentes, c concurrentes
- Doit justifier c par la connaissance, pas par le temps
```

### Q2 : Pourquoi pas simplement le LWW ?
```
QUESTION:
Cassandra résout les conflits par LWW. Pourquoi le LWW seul ne peut-il
pas dire si deux valeurs sont réellement en conflit, et qu’est-ce que
cela implique pour le prototype de panier qui perdait des articles ?
```
```
CORRECT_ANSWER:
Un horodatage ordonne toutes les écritures mais ne dit pas si deux
écritures étaient concurrentes ou si l’une a suivi l’autre. Le LWW traite
donc les écritures concurrentes comme séquentielles et les jette toutes
sauf une. Dans le panier, les ajouts concurrents d’un appareil ont été
écrasés. Pour garder les deux, le système doit détecter la concurrence
(numéros de version / vecteurs de versions) et fusionner les siblings
(par ex. avec un CRDT).

GRADING_RUBRIC:
- Les horodatages ne distinguent pas écritures concurrentes et
  séquentielles
- Les ajouts concurrents sont jetés
- Correction : vecteurs de versions + fusion
```

### Q3 : Le hedging
```
QUESTION:
Une lecture sans leader avec n = 3, r = 2 est envoyée aux trois réplicas.
Un réplica subit une défaillance grise et répond en 900 ms ; les autres
répondent en 3 ms et 4 ms. Combien de temps prend la lecture, et comment
s’appelle cet effet ?
```
```
CORRECT_ANSWER:
Environ 4 ms : le client n’attend que les deux réponses les plus rapides
(r = 2) et ignore le réplica lent. Utiliser les réponses les plus rapides
de requêtes envoyées en parallèle s’appelle le request hedging : il
réduit la latence de queue et rend les défaillances grises à peine
perceptibles.

GRADING_RUBRIC:
- ~4 ms, car seules r réponses sont nécessaires
- Nomme le request hedging (et/ou la résilience aux défaillances grises)
```

---

## 💡 À retenir

> **La réplication sans leader encaisse les nœuds lents ou en panne car chaque requête va à plusieurs réplicas et il n’y a pas de basculement, et en suivant la relation happens-before avec des numéros ou des vecteurs de versions, elle distingue les écrasements des écritures concurrentes, qu’elle garde comme siblings à fusionner au lieu de les jeter en silence.**

---

## 🔗 Et ensuite

Vous avez maintenant vu les trois familles de réplication. Il est temps de tout assembler dans des scénarios réalistes.

→ [Module 10 : Évaluation finale du chapitre 6](./10-module-final-assessment.md)
