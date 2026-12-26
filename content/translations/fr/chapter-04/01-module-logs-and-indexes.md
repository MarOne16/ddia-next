---
book_pages: "115-119"
pdf_pages: "139-143"
---

# Module 1 : Logs, index et le coût des écritures

## 🎯 Objectif d’apprentissage
Comprendre pourquoi ajouter à la fin d’un log est l’écriture la plus rapide possible, pourquoi les lectures ont alors besoin d’un index, et pourquoi chaque index ajouté ralentit les écritures. Voir ensuite ce qu’un simple index de hachage en mémoire peut faire, et ce qu’il ne peut pas faire.

---

## 🎭 Situation : la proposition « tout indexer »

Vous gérez le backend d’une application de VTC. La table `trips` dans PostgreSQL reçoit **4 000 insertions par seconde** en pointe et compte 22 colonnes. La semaine dernière, une requête du tableau de bord du support a tourné 40 secondes, parce qu’elle filtrait sur une colonne sans index.

Un collègue ouvre une pull request :

> *« Mettons un index sur les 22 colonnes. Le disque ne coûte rien, et on n’aura plus jamais de requête lente. »*

Votre tech lead vous désigne comme relecteur et vous demande une réponse courte et argumentée.

---

## 🤔 À VOUS — Relisez la pull request

```
QUESTION_1:
1. Qu’est-ce qu’un index exactement, par rapport aux données primaires
   de la table ? Ajouter ou supprimer un index change-t-il le contenu de
   la table ?
2. Pourquoi 22 index vont-ils nuire à cette table en particulier ?
   Soyez précis sur ce qui se passe à chaque insertion.
3. Pourquoi les bases de données n’indexent-elles pas toutes les colonnes
   par défaut ? Qui est censé choisir les index, et sur quelle base ?
4. Que proposeriez-vous à la place ?
```

```
CORRECT_ANSWER_1:
1. Un index est une structure supplémentaire dérivée des données
   primaires, organisée (par exemple triée par clé) pour retrouver
   rapidement les données voulues. Ajouter ou supprimer un index ne
   change pas le contenu de la base ; cela change seulement les
   performances des requêtes.

2. Chaque index doit être mis à jour à chaque écriture. Avec 22 index,
   chacune des 4 000 insertions par seconde effectue aussi 22 mises à
   jour d’index : écritures disque, espace disque et latence en plus. Les
   écritures sont la charge principale de cette table, donc les ralentir
   est ici le compromis le plus coûteux. Ajouter la ligne seule est
   l’écriture la moins chère possible, difficile à battre.

3. À cause de ce compromis : des index bien choisis accélèrent les
   lectures, mais chacun consomme de l’espace disque et ralentit les
   écritures, parfois beaucoup. Les bases laissent donc le choix au
   développeur ou à l’administrateur, qui connaît les requêtes typiques
   de l’application et peut choisir les index offrant le plus de
   bénéfice pour le moins de surcoût en écriture.

4. Examiner les requêtes réellement lentes (par exemple le tableau de
   bord du support), indexer seulement les colonnes sur lesquelles elles
   filtrent ou trient (éventuellement avec un index multicolonne), et
   mesurer la latence d’écriture avant et après. Les tableaux de bord qui
   parcourent beaucoup de données ont peut-être leur place dans un
   système analytique plutôt que dans la base OLTP.

GRADING_RUBRIC:
- Doit définir un index comme une structure dérivée qui n’affecte que les
  performances, pas le contenu
- Doit expliquer que chaque index est mis à jour à chaque écriture, ce
  qui ralentit les écritures et augmente l’espace disque
- Doit indiquer que les index se choisissent manuellement selon les
  requêtes typiques
- Doit proposer d’indexer à partir des requêtes réelles
- Idée fausse courante : « les index ne coûtent que de l’espace disque »
  (ils coûtent aussi du débit d’écriture)
- Bonus : suggérer de déplacer les tableaux de bord analytiques vers un
  système séparé
```

---

## 📖 La révélation : la base de données la plus simple du monde

Le livre commence par un stockage clé-valeur composé de deux fonctions bash :

```bash
#!/bin/bash
db_set () {
    echo "$1,$2" >> database
}
db_get () {
    grep "^$1," database | sed -e "s/^$1,//" | tail -n 1
}
```

`db_set` **ajoute** une ligne à la fin d’un fichier. Mettre à jour une clé n’écrase rien : cela ajoute une nouvelle ligne, et c’est pourquoi `db_get` prend la *dernière* occurrence (`tail -n 1`) :

```
$ cat database
12,{"name":"London","attractions":["Big Ben","London Eye"]}
42,{"name":"San Francisco","attractions":["Golden Gate Bridge"]}
42,{"name":"San Francisco","attractions":["Exploratorium"]}
```

Les écritures sont performantes, car ajouter à la fin d’un fichier est très efficace. Beaucoup de vraies bases utilisent la même idée en interne : un **log**, c’est-à-dire une séquence d’enregistrements sur disque, en ajout seul. (Dans ce livre, « log » ne désigne pas les logs applicatifs lisibles par un humain. Il peut être binaire et réservé à la base elle-même.) Les vrais systèmes doivent aussi gérer les écritures concurrentes, récupérer l’espace pour que le log ne grossisse pas indéfiniment, et traiter les enregistrements à moitié écrits après une panne.

Ce sont les lectures qui posent problème. `db_get` parcourt tout le fichier, donc une recherche coûte **O(n)** : doublez le nombre d’enregistrements, et chaque recherche prend deux fois plus de temps.

---

## 🔑 Concept clé : le compromis des index

Pour trouver les données rapidement, il faut un **index** : une *structure supplémentaire dérivée des données primaires*, organisée (par exemple triée par clé) pour localiser vite les données voulues. Si vous cherchez dans les mêmes données de plusieurs façons, il vous faudra peut-être plusieurs index.

> **Des index bien choisis accélèrent les requêtes de lecture, mais chaque index consomme de l’espace disque et ralentit les écritures, parfois considérablement.**

Pour les écritures, rien ne bat un simple ajout en fin de fichier, et chaque index ajoute du travail à chaque écriture. C’est pourquoi les bases n’indexent pas tout par défaut. C’est *vous* qui choisissez les index, selon les requêtes typiques de votre application.

---

## 🤔 À VOUS — Un index de hachage pour le log

```
QUESTION_2:
Vous gardez le fichier en ajout seul mais voulez des lectures rapides.
Vous décidez de garder en mémoire une table de hachage qui associe chaque
clé à l’offset en octets de sa valeur la plus récente dans le fichier.

1. Décrivez ce qui se passe lors d’une écriture et lors d’une lecture.
2. Votre service stocke 2 milliards de clés et redémarre après un
   déploiement. Quel problème rencontrez-vous ?
3. Citez deux autres problèmes de cette conception.
4. Un product manager demande « tous les trajets dont l’ID est entre
   10000 et 19999 ». Comment l’index de hachage s’en sort-il ?
```

```
CORRECT_ANSWER_2:
1. Écriture : ajouter la paire clé-valeur au fichier et mettre à jour la
   table de hachage avec l’offset qui vient d’être écrit. Lecture :
   chercher l’offset de la clé dans la table, se positionner à cet
   endroit du fichier et lire la valeur. Si cette partie du fichier est
   dans le cache du système de fichiers, aucune E/S disque n’est
   nécessaire.

2. La table de hachage n’est pas persistée : au redémarrage, il faut la
   reconstruire, par exemple en parcourant tout le log pour trouver le
   dernier offset de chaque clé. Avec 2 milliards de clés, les
   redémarrages sont lents. De plus, toute la table doit tenir en
   mémoire, ce qui n’est peut-être pas possible avec 2 milliards de clés.

3. (Deux au choix) L’espace disque occupé par les anciennes entrées
   écrasées n’est jamais libéré, donc le disque peut se remplir. La table
   doit tenir en RAM ; une table de hachage sur disque est difficile à
   rendre rapide (beaucoup d’E/S aléatoires, coûteuse à agrandir quand
   elle est pleine, gestion délicate des collisions). Les requêtes par
   intervalle sont inefficaces.

4. Mal : une table de hachage n’a pas d’ordre, il faut donc chercher
   chacune des 10 000 clés une par une. Impossible de parcourir un
   intervalle de clés.

GRADING_RUBRIC:
- Doit décrire ajout + mise à jour de la table à l’écriture, et
  recherche + positionnement à la lecture
- Doit identifier les redémarrages lents dus à la table non persistée
- Doit citer deux autres problèmes parmi : espace disque non récupéré,
  limite de mémoire, difficulté des tables sur disque, requêtes par
  intervalle
- Doit expliquer pourquoi un intervalle exige une recherche par clé
- Bonus : noter que les lectures peuvent se passer d’E/S disque si la page
  est en cache
```

---

## 📖 La révélation : pourquoi les index de hachage ne sont pas la norme

L’index de hachage en mémoire est un grand progrès par rapport au parcours complet, mais le livre liste quatre problèmes :

| Problème | Pourquoi c’est gênant |
|---|---|
| **L’espace disque n’est jamais récupéré** | Les valeurs écrasées restent dans le log pour toujours |
| **Redémarrages lents** | La table n’existe qu’en mémoire et doit être reconstruite en parcourant le log |
| **Doit tenir en mémoire** | Une table de hachage sur disque fonctionne mal : E/S aléatoires, agrandissement coûteux, collisions délicates |
| **Pas de requêtes par intervalle** | Les clés 10000–19999 demandent 10 000 recherches séparées |

En pratique, les tables de hachage sont rarement utilisées comme index de base de données. Il est bien plus courant de garder les données **triées par clé**, et c’est là que commence le module suivant.

---

## 🧪 Quiz de contrôle

### Q1 : Coût en lecture ou en écriture ?
```
QUESTION:
Pour chaque changement, dites s’il accélère surtout les lectures, surtout
les écritures, ou s’il échange l’un contre l’autre :
a) Ajouter un index secondaire sur trips.driver_id
b) Passer de « écraser l’enregistrement sur place » à « ajouter chaque
   modification à un log » (sans index)
c) Supprimer trois index qu’aucune requête n’utilise
d) Garder en mémoire une table de hachage clé → offset dans le fichier
```
```
CORRECT_ANSWER:
a) Compromis : les recherches par chauffeur deviennent rapides, mais
   chaque insertion ou mise à jour doit aussi mettre à jour l’index
   (écritures plus lentes, plus de disque).
b) Écritures plus rapides : l’ajout en fin de fichier est l’écriture la
   plus simple possible. Sans index, les lectures deviennent des
   parcours complets (O(n)).
c) Écritures plus rapides et moins de disque, sans coût en lecture
   puisque aucune requête ne les utilisait.
d) Compromis : les lectures deviennent un seul positionnement, les
   écritures paient un petit surcoût pour mettre à jour la table, et la
   mémoire utilisée croît avec le nombre de clés.

GRADING_RUBRIC:
- a et d comme compromis, b optimisé pour l’écriture, c gain pur en
  écriture
- Doit relier chaque cas à « les index aident les lectures et coûtent
  aux écritures »
- Bonus : mentionner le parcours O(n) dans (b)
```

### Q2 : Qu’est-ce qu’un « log » ?
```
QUESTION:
Une nouvelle recrue pense que « le log de la base » est le fichier texte
où PostgreSQL écrit ses avertissements. Expliquez ce que le livre entend
par log, et donnez deux raisons pour lesquelles les bases en utilisent
un.
```
```
CORRECT_ANSWER:
Dans ce livre, un log est une séquence d’enregistrements sur disque, en
ajout seul. Il n’a pas besoin d’être lisible par un humain ; il peut être
binaire et réservé à l’usage interne de la base. Les logs applicatifs
(messages texte décrivant ce qui se passe) sont autre chose.

Raisons : l’ajout en fin de fichier est le type d’écriture le plus
efficace, donc les logs offrent de bonnes performances en écriture ; et
comme on ne fait qu’ajouter des enregistrements, un log est utile pour
restaurer l’état après une panne (comme vous le verrez avec les
memtables et les journaux d’écriture anticipée).

GRADING_RUBRIC:
- Doit définir un log comme une séquence d’enregistrements en ajout seul,
  pas forcément lisible par un humain
- Doit le distinguer des logs applicatifs
- Doit citer l’efficacité des écritures comme raison
- Bonus : mentionner la reprise après panne
```

### Q3 : Choisir les index
```
QUESTION:
Votre table `orders` est interrogée de trois façons : par order_id (à
chaque affichage de page), par customer_id (page « mes commandes ») et
par coupon_code (une fois par mois, par la finance). Quels index
créez-vous, et pourquoi pourriez-vous en écarter un ?
```
```
CORRECT_ANSWER:
Indexer order_id (la clé primaire, utilisée en permanence) et
customer_id (requêtes fréquentes côté utilisateur). coupon_code est
interrogé une fois par mois : un index ralentirait chaque insertion
pendant tout le mois pour accélérer un seul rapport. Il est raisonnable
de s’en passer et de laisser la requête mensuelle faire un parcours, ou
de l’exécuter sur une copie analytique des données. Le choix dépend des
requêtes et de la part d’écritures dans la charge de la table.

GRADING_RUBRIC:
- Doit indexer order_id et customer_id
- Doit justifier l’abandon (ou la remise en question) de coupon_code en
  comparant une lecture mensuelle au coût sur chaque écriture
- Bonus : suggérer le système analytique pour le rapport mensuel
```

---

## 💡 À retenir

> **Ajouter à la fin d’un log est l’écriture la plus rapide possible, et un index est une donnée dérivée supplémentaire qui accélère les lectures au prix de chaque écriture et d’espace disque ; c’est pourquoi on choisit les index d’après les requêtes réelles au lieu de tout indexer.**

---

## 🔗 Et ensuite

Les index de hachage butent sur la mémoire et les requêtes par intervalle. Garder les données triées par clé règle les deux problèmes, à condition de savoir maintenir le tri alors que les écritures arrivent dans le désordre.

→ [Module 2 : SSTables, LSM-trees et filtres de Bloom](./02-module-sstables-and-lsm-trees.md)
