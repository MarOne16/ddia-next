---
book_pages: "40-41"
pdf_pages: "64-65"
---

# Module 3 : Percentiles et latence de queue

## 🎯 Objectif d’apprentissage
Décrire le temps de réponse comme une distribution, utiliser la médiane et les hauts percentiles (p95, p99, p999) plutôt que la moyenne, et expliquer pourquoi les latences de queue comptent pour le business.

---

## 🎭 Situation : « Notre moyenne est excellente »

Vous êtes dans l’équipe plateforme d’une librairie en ligne. La revue mensuelle des opérations affiche le tableau de bord de l’API d’historique des commandes :

> **Temps de réponse moyen : 120 ms** ✅

Pendant la même réunion, la responsable du succès client lit des réclamations à voix haute :

> *« Nos plus gros clients B2B (bibliothèques et universités) disent que la page d’historique des commandes “met une éternité”, parfois 4 ou 5 secondes. Ces comptes ont des milliers de commandes. Ils représentent 3 % de nos clients et 40 % de notre chiffre d’affaires. »*

Voici les temps de réponse bruts de 20 requêtes échantillonnées (en ms), triés :

```
45 50 52 55 58 60 62 63 65 68 70 72 75 80 85 90 110 160 450 4,200
```

---

## 🤔 À VOUS — Lisez la distribution

```
QUESTION_1:
À partir des 20 valeurs échantillonnées ci-dessus :
1. Calculez la moyenne et la médiane.
2. Quel est approximativement le 95e percentile (p95) ? Que signifie-t-il
   en termes simples ?
3. Pourquoi la moyenne est-elle trompeuse pour répondre à la question
   « les clients ont-ils une bonne expérience ? »
4. Pourquoi les requêtes les plus lentes pourraient-elles appartenir aux
   clients les PLUS précieux ?
```

```
CORRECT_ANSWER_1:
1. Somme = 5 970 ms → moyenne ≈ 299 ms (et non 120 ms ; l’échantillon
   contient la valeur aberrante de 4,2 s). Médiane (p50) = moyenne des
   10e et 11e valeurs = (68 + 70) / 2 = 69 ms.

2. p95 ≈ 450 ms (19 des 20 requêtes prennent 450 ms ou moins ; 1 sur 20
   prend plus). En termes simples : 95 requêtes sur 100 sont plus rapides
   que cette valeur, et 5 sur 100 sont aussi lentes ou plus lentes.

3. La moyenne ne dit pas combien d’utilisateurs ont réellement subi ce
   délai. Une seule valeur aberrante de 4,2 s la tire vers le haut, tout
   en masquant que la plupart des requêtes prennent ~70 ms et que
   quelques-unes sont catastrophiques. Aucun utilisateur n’a réellement
   vécu « 299 ms ».

4. Les clients dont les requêtes sont les plus lentes ont souvent le plus
   de données sur leur compte (des milliers de commandes), et c’est
   souvent parce qu’ils ont le plus acheté. Amazon utilise exactement ce
   raisonnement pour fixer ses objectifs au 99,9e percentile.

GRADING_RUBRIC:
- Moyenne ≈ 299 ms et médiane ≈ 69 ms (accepter de petites différences
  d’arrondi)
- p95 autour de 450 ms avec une interprétation correcte en termes simples
- Doit expliquer que la moyenne ne décrit pas l’expérience d’un
  utilisateur typique
- Doit relier les requêtes lentes aux comptes ayant plus de données →
  clients plus précieux
- Bonus : mentionner l’exemple du p999 d’Amazon
- Erreur fréquente : décrire le p95 comme « 95 % du maximum »
```

---

## 📖 La révélation : penser en distributions

Comme la même requête peut prendre des durées très différentes, Kleppmann explique que le temps de réponse doit être traité **non comme un nombre unique, mais comme une distribution de valeurs**.

- **Moyenne** (arithmétique) : la somme divisée par le nombre. Utile pour estimer les limites de débit, mais « pas une très bonne métrique si vous voulez connaître votre temps de réponse “typique”, car elle ne dit pas combien d’utilisateurs ont réellement subi ce délai ».
- **Médiane (p50)** : on trie du plus rapide au plus lent ; c’est le point du milieu. Si la médiane est de 200 ms, la moitié des requêtes répondent en moins de 200 ms. Bonne métrique pour « combien de temps les utilisateurs attendent-ils typiquement ? »
- **Hauts percentiles (p95, p99, p999)** : à quel point vos valeurs aberrantes sont mauvaises. Si le p95 est de 1,5 s, alors 5 requêtes sur 100 prennent 1,5 s ou plus.

Les hauts percentiles sont aussi appelés **latences de queue** (tail latencies). La variation du délai réseau en particulier s’appelle la **gigue** (jitter).

```
 count
   │ ▇
   │ ▇▇
   │ ▇▇▇
   │ ▇▇▇▇▇
   │ ▇▇▇▇▇▇▇▇▁▁▁   ▁        ▁                    ▁
   └──┬───────────┬─────────┬────────────────────┬────► response time
     p50         p95       p99                  p999
     "typical"   └──────────── the tail ──────────┘
```

---

## 🔑 Concept critique : pourquoi la queue compte

> Amazon décrit les exigences de temps de réponse de ses services internes en termes de 99,9e percentile, même si cela ne concerne qu’une requête sur 1 000.

Pourquoi aller si loin ? Parce que **les clients dont les requêtes sont les plus lentes sont souvent ceux qui ont le plus de données sur leur compte** : ceux qui ont fait le plus d’achats, les clients les plus précieux.

Mais il y a une limite. Amazon a constaté qu’optimiser le **99,99e percentile** (1 sur 10 000) était trop coûteux pour le bénéfice obtenu. Les très hauts percentiles sont facilement affectés par des **événements aléatoires hors de votre contrôle** (pauses du GC, pertes de paquets, voisin bruyant), et les gains diminuent.

Choisir un percentile est donc en soi un **compromis** : assez haut pour protéger les utilisateurs importants, pas au point de dépenser votre budget à combattre le hasard.

---

## 🤔 À VOUS — La vitesse compte-t-elle vraiment ?

```
QUESTION_2:
Un product manager cite une statistique célèbre : « Akamai a montré
qu’un ralentissement de 100 ms réduit la conversion e-commerce de 7 % ! »
et s’en sert pour justifier un projet de performance de 6 mois.

Que dit le livre de cette étude et des statistiques de latence en
général ? Comment l’équipe devrait-elle réellement décider si le projet
en vaut la peine ?
```

```
CORRECT_ANSWER_2:
Le livre dit qu’il est étonnamment difficile de trouver des données
fiables sur l’effet de la latence sur le comportement des utilisateurs,
et que certaines statistiques souvent citées ne sont pas fiables :
- L’étude Akamai affirme qu’une hausse de 100 ms a réduit la conversion
  jusqu’à 7 %, mais la même étude montre que les pages très rapides
  sont aussi corrélées à une conversion PLUS FAIBLE, parce que les pages
  les plus rapides sont souvent vides, comme les erreurs 404. Elle ne
  sépare pas le contenu de la page du temps de chargement, donc ses
  résultats ne sont probablement pas significatifs.
- L’affirmation de Google en 2006 (400 → 900 ms associé à une baisse de
  20 % du trafic) contraste avec une étude Google de 2009 où une hausse
  de 400 ms n’entraînait que 0,6 % de recherches en moins par jour.
- Des études plus rigoureuses existent : Yahoo a comparé des résultats de
  recherche rapides et lents en contrôlant la qualité des résultats et a
  trouvé 20 à 30 % de clics en plus quand l’écart était de 1,25 s ou
  plus. Bing a constaté qu’un ralentissement de deux secondes réduisait
  les revenus publicitaires de 4,3 %.

Comment décider : mener sa propre expérience contrôlée (par ex. ajouter
volontairement de la latence pour un échantillon aléatoire
d’utilisateurs, ou faire un test A/B de l’amélioration) à contenu
constant, et mesurer ses propres indicateurs business. Regarder les
percentiles que vivent réellement les utilisateurs concernés.

GRADING_RUBRIC:
- Doit dire que les statistiques de latence couramment citées sont
  souvent peu fiables
- Doit expliquer le défaut de l’étude Akamai (les pages rapides sont
  souvent vides/des erreurs ; contenu non contrôlé)
- Doit proposer de mesurer par une expérience contrôlée dans son propre
  contexte
- Bonus : citer l’écart entre Google 2006 et 2009 ou l’étude Yahoo qui
  contrôle la qualité des résultats
- Idée clé : la corrélation entre vitesse et revenus est biaisée par le
  contenu
```

---

## 🧪 Quiz de contrôle

### Q1 : Interpréter les percentiles
```
QUESTION:
Un tableau de bord affiche : p50 = 80 ms, p99 = 2,1 s, p999 = 9 s, pour
un service qui traite 5 000 requêtes/seconde. Combien de requêtes par
seconde sont plus lentes que 2,1 s ? Combien par heure sont plus lentes
que 9 s ? Est-ce un problème ?
```
```
CORRECT_ANSWER:
- Plus lentes que le p99 (2,1 s) : 1 % de 5 000 = 50 requêtes par
  seconde.
- Plus lentes que le p999 (9 s) : 0,1 % de 5 000 = 5 par seconde =
  18 000 par heure.

Que ce soit un problème dépend de qui émet ces requêtes et de
l’objectif. 18 000 requêtes par heure qui prennent plus de 9 secondes,
cela fait beaucoup d’utilisateurs mécontents, et si elles sont corrélées
aux gros comptes (précieux), c’est probablement un problème business.
L’écart entre le p50 (80 ms) et le p99 (2,1 s) suggère aussi de
l’attente en file ou un chemin de code coûteux pour certains comptes.

GRADING_RUBRIC:
- 50 req/s au-dessus du p99 et ~18 000/heure au-dessus du p999
- Doit expliquer que « seulement 0,1 % » peut représenter un grand
  nombre absolu à grande échelle
- Doit dire que la gravité dépend de qui est concerné / du SLO
- Bonus : formuler des hypothèses sur l’écart p50–p99 (attente en file,
  gros comptes, GC)
```

### Q2 : Moyenne vs médiane
```
QUESTION:
Donnez une situation où le temps de réponse MOYEN est la bonne métrique,
et une où la MÉDIANE est meilleure.
```
```
CORRECT_ANSWER:
- Moyenne : estimer les limites de débit / la capacité. Si chaque requête
  consomme en moyenne 20 ms de CPU, un cœur peut traiter environ
  50 requêtes par seconde. Le livre note que la moyenne est utile pour
  estimer les limites de débit.
- Médiane : savoir combien de temps les utilisateurs attendent
  typiquement, par ex. pour rapporter le temps de chargement « typique »
  d’une page. La médiane indique que la moitié des requêtes ont été plus
  rapides que cette valeur.

GRADING_RUBRIC:
- Moyenne : estimation de capacité / de débit
- Médiane : expérience utilisateur typique
- Doit justifier chaque choix
```

### Q3 : Le 99,99e percentile
```
QUESTION:
Votre équipe veut fixer un objectif sur le 99,99e percentile d’une API
exposée aux utilisateurs. Donnez un argument pour et deux arguments
contre.
```
```
CORRECT_ANSWER:
Pour : si les requêtes les plus lentes viennent de vos clients les plus
précieux, ou si une requête se démultiplie vers de nombreux backends,
même de rares appels lents touchent beaucoup d’utilisateurs.

Contre :
1. Les très hauts percentiles sont dominés par des événements aléatoires
   hors de votre contrôle (pauses du GC, perte de paquets et
   retransmission TCP, changements de contexte, aléas matériels), donc
   ils sont difficiles et coûteux à améliorer.
2. Rendements décroissants : Amazon a jugé l’optimisation du p9999 trop
   coûteuse pour le bénéfice.
3. (également acceptable) Il faut beaucoup de données pour mesurer
   fiablement le p9999 ; avec peu de trafic, la mesure est bruitée.

GRADING_RUBRIC:
- Un argument pour valable
- Deux arguments contre valables, dont l’aléa/le coût
- Bonus : citer la décision d’Amazon de s’arrêter au p999
```

---

## 💡 À retenir

> **Le temps de réponse est une distribution, pas un nombre : utilisez la médiane pour l’expérience typique et les hauts percentiles (p95, p99, p999) pour la queue, car les requêtes les plus lentes appartiennent souvent à vos utilisateurs les plus précieux, même si viser le p9999 coûte généralement plus qu’il ne rapporte.**

---

## 🔗 Et ensuite

Les percentiles prennent toute leur importance quand on les combine : dans les requêtes en fan-out, et dans les objectifs que l’on promet à d’autres.

→ [Module 4 : SLO, SLA et mesure de la latence en pratique](./04-module-slos-slas.md)
