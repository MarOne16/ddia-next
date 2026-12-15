---
book_pages: "33-36"
pdf_pages: "57-60"
---

# Module 1 : Étude de cas : les fils d’actualité d’un réseau social

## 🎯 Objectif d’apprentissage
S’appuyer sur l’étude de cas du livre pour voir comment les chiffres de charge déterminent l’architecture, et comprendre le compromis derrière la **matérialisation** : faire plus de travail à l’écriture pour que les lectures deviennent peu coûteuses.

---

## 🎭 Situation : le fil d’actualité fond

Vous rejoignez l’équipe backend d’un réseau social dans le style de X (anciennement Twitter). Les utilisateurs publient de courts messages et se suivent les uns les autres. Voici les chiffres fournis par l’équipe data, ceux-là mêmes qu’utilise Kleppmann dans le livre :

- **500 millions de posts par jour**, soit environ **5 800 posts par seconde** en moyenne
- Des pics jusqu’à **150 000 posts par seconde** lors de grands événements
- L’utilisateur moyen **suit 200 personnes** et **a 200 abonnés**
- Mais l’écart est énorme : la plupart des gens n’ont qu’une poignée d’abonnés, et quelques célébrités en ont **plus de 100 millions**
- Au pic, **10 millions d’utilisateurs** sont connectés en même temps

Aujourd’hui, tout est stocké dans une base relationnelle avec trois tables : `users`, `posts` et `follows`. Le fil d’accueil est calculé avec cette requête :

```sql
SELECT posts.*, users.* FROM posts
  JOIN follows ON posts.sender_id = follows.followee_id
  JOIN users   ON posts.sender_id = users.id
  WHERE follows.follower_id = current_user
  ORDER BY posts.timestamp DESC
  LIMIT 1000
```

La product manager vous dit :

> *« Les posts doivent apparaître dans le fil des abonnés en moins de cinq secondes. Aujourd’hui, l’appli mobile relance simplement la requête du fil toutes les cinq secondes tant qu’elle est ouverte. L’équipe base de données dit que tout est en feu. Tu peux régler ça ? »*

---

## 🤔 À VOUS — Faites le calcul

```
QUESTION_1:
À partir des chiffres ci-dessus, estimez la charge créée par la
conception actuelle (chaque client connecté relance la requête du fil
toutes les 5 secondes).

1. Combien de requêtes de fil par seconde la base de données reçoit-elle ?
2. Chaque requête doit récupérer les posts récents de chaque compte suivi
   et les fusionner. Combien de recherches de posts par compte et par
   seconde cela représente-t-il ?
3. Quels utilisateurs rendent cette requête particulièrement coûteuse,
   et pourquoi ?

Montrez vos calculs.
```

```
CORRECT_ANSWER_1:
1. 10 000 000 utilisateurs connectés / 5 secondes = 2 000 000 requêtes de
   fil par seconde.

2. Chaque requête cherche les posts récents d’environ 200 comptes suivis :
   2 000 000 × 200 = 400 000 000 recherches par seconde. Et c’est le cas
   moyen.

3. Les utilisateurs qui suivent des dizaines de milliers de comptes. Pour
   eux, une seule requête doit récupérer et fusionner les posts de
   dizaines de milliers d’émetteurs, ce qui est très coûteux et difficile
   à rendre rapide.

Le problème de fond est que presque tout ce travail est gaspillé : la
plupart du temps, rien n’a changé depuis l’interrogation précédente, cinq
secondes plus tôt.

GRADING_RUBRIC:
- Doit arriver à ~2 millions de requêtes/seconde (10 M / 5 s)
- Doit arriver à ~400 millions de recherches/seconde (2 M × 200)
- Doit identifier les utilisateurs qui suivent beaucoup de comptes comme
  le cas coûteux
- Idée clé : l’interrogation périodique (polling) répète le même calcul
  coûteux même quand rien n’a changé
- Bonus : remarquer qu’interroger moins souvent réduit la charge mais
  casse l’exigence « visible en moins de 5 secondes »
- Erreur fréquente : utiliser les posts/seconde (5 800) au lieu des
  utilisateurs connectés pour calculer la charge de lecture
```

---

## 📖 La révélation : interroger en boucle une requête coûteuse ne passe pas à l’échelle

Kleppmann déroule exactement ce calcul. Avec 10 millions d’utilisateurs qui interrogent toutes les cinq secondes, la base doit exécuter **2 millions de requêtes de fil par seconde**, chacune fusionnant les posts d’environ 200 comptes : **400 millions de recherches par seconde**. Interroger moins souvent aide un peu, mais cela reste « beaucoup », et certains utilisateurs suivent des dizaines de milliers de comptes.

Le livre propose deux changements :

1. **Pousser au lieu d’interroger** : le serveur pousse activement les nouveaux posts vers les abonnés connectés.
2. **Précalculer la réponse** : stocker le fil d’accueil de chaque utilisateur pour qu’une requête puisse être servie depuis un cache.

---

## 🤔 À VOUS — Repensez la conception

```
QUESTION_2:
Vous décidez de précalculer le fil d’accueil de chaque utilisateur : une
structure de données par utilisateur contenant les posts récents des
comptes qu’il suit.

1. Décrivez ce qui doit se passer chaque fois qu’un utilisateur publie.
2. Avec 5 800 posts/seconde et 200 abonnés en moyenne par auteur, combien
   d’écritures de fil par seconde cela crée-t-il ? Comparez avec les
   400 millions de recherches/seconde de la conception par polling.
3. Que se passe-t-il lors d’un pic à 150 000 posts/seconde ? Cela
   casse-t-il l’exigence « les fils se chargent vite » ?
```

```
CORRECT_ANSWER_2:
1. Quand un utilisateur publie, on récupère tous ses abonnés et on
   insère le post dans le fil d’accueil de chacun, comme on dépose une
   lettre dans chaque boîte aux lettres. Les abonnés connectés peuvent
   être notifiés via le flux des posts ajoutés à leur fil.

2. 5 800 × 200 ≈ 1,16 million d’écritures de fil par seconde. C’est
   beaucoup, mais bien moins que 400 millions de recherches par seconde,
   environ 350 fois moins de travail.

3. Pendant un pic, on n’est pas obligé de livrer immédiatement. On peut
   mettre les livraisons de fil en file d’attente et accepter que les
   posts mettent un peu plus de temps à apparaître dans le fil des
   abonnés. La lecture des fils reste rapide, car elle est servie depuis
   le cache précalculé. Le pic retarde la fraîcheur ; il ne ralentit pas
   les lectures.

GRADING_RUBRIC:
- Doit décrire l’écriture du post dans le fil de chaque abonné
- Doit calculer ~1,16 million d’écritures/seconde (5 800 × 200), « un
  peu plus d’un million »
- Doit indiquer que c’est bien moins que 400 millions de
  recherches/seconde
- Doit expliquer que les pics peuvent être absorbés par une file
  d’attente, ce qui retarde la livraison au lieu de ralentir les lectures
- Idée clé : on a déplacé le travail du moment de la lecture vers celui
  de l’écriture
- Bonus : utiliser le terme « fan-out »
- Bonus : remarquer que l’objectif de fraîcheur de cinq secondes peut
  être temporairement manqué pendant les pics, et que c’est un compromis
  délibéré
```

---

## 📖 La révélation : fan-out et matérialisation

Quand une requête entrante provoque de nombreuses requêtes en aval, le facteur de multiplication des requêtes s’appelle le **fan-out**. Ici, un post se démultiplie en ~200 écritures de fil.

```
            ┌─────────────┐
 new post ─►│  fan-out    │──► timeline of follower 1
            │  service    │──► timeline of follower 2
            │             │──► ...
            └─────────────┘──► timeline of follower 200
                 (queue absorbs spikes)
```

Précalculer et mettre à jour en continu le résultat d’une requête s’appelle la **matérialisation**, et le cache des fils est une **vue matérialisée**. La formulation du compromis par Kleppmann est l’idée clé de ce module :

> La vue matérialisée accélère les lectures, mais en contrepartie nous devons faire plus de travail lors des écritures.

Le fil d’accueil est une **donnée dérivée** (vocabulaire du chapitre 1) : les tables posts et follows restent le système de référence, et les fils peuvent toujours être reconstruits à partir d’elles.

---

## 🔑 Concept critique : les cas extrêmes

Le coût des écritures est modeste *pour la plupart des utilisateurs*. Le livre pointe deux cas extrêmes qui dominent la conception :

| Cas extrême | Problème | Approche du livre |
|---|---|---|
| Un utilisateur suit un très grand nombre de comptes très actifs | Son fil reçoit un taux d’écritures très élevé | Il ne peut pas tout lire de toute façon, donc on peut **abandonner certaines écritures** et lui montrer un échantillon |
| Une célébrité avec des millions d’abonnés publie | Un post se démultiplie en millions de fils | Abandonner des écritures **n’est pas** acceptable. On stocke les posts des célébrités **à part** et on **les fusionne à la lecture** |

Le second cas est une approche **hybride** : fan-out à l’écriture pour les utilisateurs normaux, fan-out à la lecture pour les célébrités. Même avec ces optimisations, note Kleppmann, gérer les célébrités « peut demander beaucoup d’infrastructure ».

La leçon dépasse les réseaux sociaux : **les moyennes cachent les cas qui pilotent votre architecture.** « L’utilisateur moyen a 200 abonnés » est vrai, et presque inutile pour concevoir les posts des célébrités.

---

## 🤔 À VOUS — Tracez la limite

```
QUESTION_3:
Votre plateforme utilise l’approche hybride : les posts normaux sont
diffusés à l’écriture, les posts des célébrités sont stockés à part et
fusionnés à la lecture.

1. Comment décideriez-vous qui est une « célébrité » ? Proposez une règle
   concrète.
2. Quel nouveau coût la fusion ajoute-t-elle à la lecture d’un fil ?
3. Un utilisateur suit 40 célébrités. Quel effet cela a-t-il sur la
   lecture de son fil ?
```

```
CORRECT_ANSWER_3:
1. Un seuil sur le nombre d’abonnés (par ex. plus d’un million, ou un
   seuil réglé pour que le coût du fan-out par post reste sous une
   cible). Les bonnes réponses fondent le seuil sur un coût mesuré : le
   point où le fan-out à l’écriture devient plus cher que la fusion à la
   lecture pour les abonnés de ce compte. La règle peut aussi tenir
   compte de la fréquence de publication du compte.

2. Chaque lecture de fil doit désormais récupérer les posts récents de
   chaque célébrité suivie et les fusionner avec le fil précalculé. Les
   lectures redeviennent plus coûteuses et plus lentes, mais seulement
   pour la partie célébrités.

3. Les lectures de cet utilisateur nécessitent 40 recherches
   supplémentaires plus une fusion. C’est le même problème que la
   conception par polling, à plus petite échelle. Atténuations
   possibles : mettre en cache les posts récents de chaque célébrité
   (ils sont lus par des millions de personnes, donc le taux de succès
   du cache est excellent), ou plafonner le nombre de sources
   « célébrités » fusionnées par lecture.

GRADING_RUBRIC:
- Doit proposer un seuil concret et mesurable (nombre d’abonnés ou coût
  du fan-out)
- Doit reconnaître que la fusion ramène du travail au moment de la lecture
- Doit reconnaître que les utilisateurs suivant beaucoup de célébrités
  paient plus cher à la lecture
- Idée clé : l’approche hybride équilibre coût d’écriture et coût de
  lecture compte par compte ; rien n’est gratuit
- Bonus : mettre en cache les posts des célébrités, puisqu’ils sont lus
  par beaucoup d’utilisateurs
- Bonus : mentionner la fréquence de publication en plus du nombre
  d’abonnés
```

---

## 🧪 Quiz de contrôle

### Q1 : Le fan-out
```
QUESTION:
Définissez le « fan-out » avec vos propres mots et donnez un exemple tiré
d’un système autre qu’un réseau social.
```
```
CORRECT_ANSWER:
Le fan-out est le facteur de multiplication du nombre de requêtes
lorsqu’une requête initiale entraîne l’exécution de plusieurs requêtes
en aval. Dans l’étude de cas, un post entraîne ~200 écritures de fil.

Autres exemples :
- Une requête de recherche envoyée à 50 shards d’index (fan-out de 50)
- Un message de groupe livré dans les boîtes de réception de 500 membres
- Une page produit qui appelle 30 services backend (prix, stock, avis,
  recommandations…)

GRADING_RUBRIC:
- Doit définir le fan-out comme une requête provoquant plusieurs
  requêtes en aval (un facteur de multiplication)
- Doit donner un exemple valable hors réseaux sociaux
- Bonus : remarquer que le fan-out multiplie la charge et aussi
  l’exposition aux réponses lentes (aperçu de l’amplification de la
  latence de queue)
```

### Q2 : Quand la matérialisation est un mauvais choix
```
QUESTION:
Matérialiser les fils a fonctionné parce que les lectures sont bien plus
nombreuses que les écritures. Décrivez une charge de travail où
matérialiser le résultat d’une requête serait une MAUVAISE idée, et
expliquez pourquoi.
```
```
CORRECT_ANSWER:
La matérialisation est une mauvaise idée quand les écritures sont
fréquentes et que le résultat matérialisé est rarement lu. Exemples :
- Un journal d’audit qui reçoit des millions d’événements par seconde
  mais qu’un responsable conformité consulte une fois par mois :
  précalculer des vues à chaque écriture gaspille du travail ; calculer
  à la lecture suffit.
- Un rapport d’administration rarement utilisé dont les entrées changent
  sans cesse.
- Des requêtes analytiques ad hoc où l’on ne peut pas savoir à l’avance
  quels résultats précalculer.

Règle empirique : matérialiser quand taux de lecture × coût du calcul à
la lecture est bien supérieur à taux d’écriture × coût du fan-out de
mise à jour de la vue.

GRADING_RUBRIC:
- Doit identifier la condition « beaucoup d’écritures / peu de lectures »
- Doit donner un exemple concret
- Idée clé : la matérialisation déplace le coût des lectures vers les
  écritures, donc elle n’est rentable que si les lectures dominent
- Bonus : remarquer que les vues matérialisées demandent aussi du
  stockage et peuvent être périmées
```

### Q3 : Pics et files d’attente
```
QUESTION:
Pendant un grand événement sportif, les posts passent de 5 800/s à
150 000/s. Avec le fan-out à l’écriture et une file d’attente devant les
écrivains de fils, que vivent les utilisateurs ? Que vivraient-ils avec
la conception d’origine par polling ?
```
```
CORRECT_ANSWER:
Avec fan-out à l’écriture + file d’attente :
- La lecture des fils reste rapide, puisqu’elle est servie depuis le
  cache précalculé.
- Les nouveaux posts mettent plus de temps à apparaître (la file se
  remplit), donc la fraîcheur se dégrade temporairement.
- Le système rattrape son retard après le pic.

Avec la conception par polling :
- Chaque lecture de fil fait la fusion, et il y a beaucoup plus de posts
  récents à fusionner, donc chaque requête devient plus coûteuse, en
  plus des 2 millions de requêtes par seconde.
- La base est surchargée, les lectures ralentissent ou expirent, et les
  clients qui réessaient aggravent la situation.

GRADING_RUBRIC:
- Doit indiquer que les lectures restent rapides mais que la livraison
  est retardée dans la conception par fan-out
- Doit indiquer que la conception par polling dégrade les performances
  de lecture pour tout le monde
- Idée clé : une file d’attente permet d’échanger de la fraîcheur contre
  de la disponibilité pendant les pics
- Bonus : mentionner que les tentatives répétées des clients pourraient
  aggraver la surcharge de la conception par polling (aperçu du module 2)
```

---

## 💡 À retenir

> **La matérialisation déplace le travail du moment de la lecture vers celui de l’écriture : précalculer les fils d’accueil transforme 400 millions de recherches par seconde en environ 1 million d’écritures par seconde, mais les cas extrêmes (les utilisateurs aux millions d’abonnés) dominent la conception et demandent souvent une approche hybride.**

---

## 🔗 Et ensuite

L’étude de cas a employé des expressions comme « posts par seconde » et « temps de chargement du fil ». Rendons ces termes précis.

→ [Module 2 : Débit, temps de réponse et surcharge](./02-module-throughput-response-time.md)
