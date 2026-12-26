---
book_pages: "132-134"
pdf_pages: "156-158"
---

# Module 6 : Index secondaires, clusterisés et couvrants, et bases en mémoire

## 🎯 Objectif d’apprentissage
Comprendre comment les index secondaires gèrent les valeurs non uniques, où la ligne elle-même est stockée (index clusterisé, fichier heap ou index couvrant), et pourquoi les bases en mémoire sont rapides, pour une raison que la plupart des gens comprennent mal.

---

## 🎭 Situation : la page d’historique des commandes

Votre site e-commerce a une table `orders` de **900 millions de lignes** et 40 colonnes. La page « Mes commandes » exécute :

```sql
SELECT order_id, status, total
FROM orders
WHERE customer_id = 8812
ORDER BY created_at DESC
LIMIT 20;
```

Il existe un index sur `customer_id`, mais la requête prend tout de même 300 ms, car chaque entrée trouvée entraîne une lecture séparée de la ligne complète de 40 colonnes. L’équipe migre de PostgreSQL vers MySQL (InnoDB) pour d’autres raisons, et un ingénieur senior prévient :

> *« Dans InnoDB, la table **est** l’index de clé primaire. Nos index secondaires vont se comporter différemment. »*

Pendant ce temps, l’équipe produit demande si tout mettre dans Redis rendrait la page rapide.

---

## 🤔 À VOUS — Où vit la ligne ?

```
QUESTION_1:
1. Une clé primaire est unique, mais beaucoup de commandes partagent le
   même customer_id. Citez les deux façons décrites par le livre pour
   construire un index secondaire sur des valeurs non uniques.
2. Expliquez la différence entre un index clusterisé et un fichier heap.
   Lequel InnoDB utilise-t-il pour la clé primaire, et vers quoi pointent
   ses index secondaires ? Quelle approche PostgreSQL utilise-t-il ?
3. Comment un index couvrant pourrait-il accélérer la requête « Mes
   commandes » ? Que coûte-t-il ?
4. Avec un fichier heap, une ligne est mise à jour et sa nouvelle valeur
   est plus grande que l’ancienne. Quel problème cela pose-t-il ?
```

```
CORRECT_ANSWER_1:
1. Soit faire de chaque valeur de l’index une liste d’identifiants de
   lignes correspondantes (comme une liste de postings dans un index plein
   texte), soit rendre chaque entrée unique en ajoutant un identifiant de
   ligne à la clé. Les B-trees comme le stockage structuré en log peuvent
   implémenter l’une ou l’autre.

2. Index clusterisé : les données de la ligne sont stockées directement
   dans la structure de l’index. Fichier heap : l’index stocke une
   référence vers un emplacement sur disque, et les lignes vivent dans un
   fichier heap sans ordre particulier. InnoDB utilise toujours un index
   clusterisé pour la clé primaire, et ses index secondaires stockent la
   clé primaire de la ligne (une recherche passe donc par index
   secondaire → clé primaire → index clusterisé). PostgreSQL utilise
   l’approche du fichier heap.

3. Un index couvrant (index avec colonnes incluses) stocke certaines
   colonnes de la table dans l’index lui-même, par exemple un index sur
   (customer_id, created_at) qui inclut aussi order_id, status et total.
   La requête peut alors être servie par l’index seul, sans résoudre la
   clé primaire ni consulter le heap : l’index « couvre » la requête. Le
   coût est la duplication des données : plus d’espace disque et des
   écritures plus lentes.

4. Si la nouvelle valeur est plus grande, elle doit probablement être
   déplacée à un nouvel emplacement du heap. Il faut alors soit mettre à
   jour tous les index pour pointer vers ce nouvel emplacement, soit
   laisser un pointeur de redirection à l’ancien emplacement. (Si elle
   n’est pas plus grande, elle peut être écrasée sur place.)

GRADING_RUBRIC:
- Doit citer les deux techniques : une liste d’IDs de lignes par valeur,
  ou l’ajout d’un ID de ligne pour rendre les clés uniques
- Doit définir clusterisé vs fichier heap et situer correctement InnoDB
  (clé primaire clusterisée ; secondaire → clé primaire) et PostgreSQL
  (heap)
- Doit expliquer les index couvrants et leur coût en disque et en
  écriture
- Doit expliquer la mise à jour des index ou les pointeurs de redirection
  quand une ligne se déplace
- Bonus : noter que SQL Server permet un index clusterisé par table
```

---

## 📖 La révélation : index secondaires et valeurs stockées

Une **clé primaire** identifie de façon unique une ligne, un document ou un sommet, et les autres enregistrements y font référence par cette clé. Les **index secondaires** (`CREATE INDEX`) permettent de chercher par d’autres colonnes, par exemple `user_id` pour trouver toutes les lignes d’un utilisateur. La différence : **les valeurs indexées ne sont pas uniques**. Deux solutions :

- Chaque valeur de l’index est une **liste d’IDs de lignes correspondantes** (comme une liste de postings)
- Rendre chaque entrée unique en **ajoutant un ID de ligne** à la clé

La clé est ce que les requêtes recherchent. Ce que l’index stocke *à côté* de la clé varie :

| Approche | Contenu de l’index | Exemple |
|---|---|---|
| **Index clusterisé** | La ligne complète | Clé primaire InnoDB (toujours) ; SQL Server (un par table) |
| **Référence vers la clé primaire** | La clé primaire de la ligne | Index secondaires InnoDB |
| **Référence vers un emplacement du heap** | Un emplacement disque dans un **fichier heap** non ordonné | PostgreSQL |
| **Index couvrant** (colonnes incluses) | Certaines colonnes, la ligne complète étant ailleurs | Sert certaines requêtes avec l’index seul |

Les index couvrants sont un compromis : certaines requêtes sont plus rapides, mais les données dupliquées occupent plus de disque et ralentissent les écritures, le même compromis qu’au module 1.

Quand une ligne du heap grossit et doit être déplacée, **tous les index doivent être mis à jour**, ou un **pointeur de redirection** est laissé derrière elle.

Les index portant sur plusieurs colonnes à la fois viendront au module 9.

---

## 🤔 À VOUS — La RAM est-elle le secret ?

```
QUESTION_2:
L’équipe produit affirme : « Redis est rapide parce qu’il ne touche
jamais au disque. Mettons les commandes dedans. »

1. Selon le livre, d’où vient réellement l’avantage de performance des
   bases en mémoire ? Pourquoi « pas de lecture disque » n’est-il pas la
   raison ?
2. Memcached et Redis sont tous deux en mémoire. En quoi diffèrent-ils
   pour la durabilité ? Citez les moyens par lesquels les bases en mémoire
   peuvent être durables.
3. Outre la vitesse, quel autre avantage offrent les bases en mémoire ?
   Donnez l’exemple de Redis cité par le livre.
4. Pourquoi les structures sur disque existent-elles ? Quels sont les
   deux avantages des disques sur la RAM, et lequel s’érode ?
```

```
CORRECT_ANSWER_2:
1. Même un moteur sur disque peut ne jamais avoir besoin de lire le disque
   s’il y a assez de mémoire, car le système d’exploitation garde en
   cache les blocs disque récemment utilisés. Les bases en mémoire sont
   plus rapides parce qu’elles évitent le coût d’encodage des structures
   en mémoire dans un format qui peut être écrit sur disque.

2. Memcached sert uniquement de cache ; perdre les données au redémarrage
   est acceptable. Redis (et Couchbase) offrent une durabilité faible en
   écrivant sur disque de façon asynchrone. Moyens de durabilité :
   matériel spécial comme de la RAM sur batterie, écriture d’un log des
   modifications sur disque, snapshots périodiques sur disque, ou
   réplication de l’état en mémoire vers d’autres machines. Ce sont
   toujours des bases en mémoire, car le disque ne sert que de log en
   ajout seul pour la durabilité et les lectures sont entièrement servies
   depuis la mémoire.

3. Elles peuvent proposer des modèles de données difficiles à implémenter
   avec des index sur disque. Redis offre une interface de type base de
   données vers des structures comme les files de priorité et les
   ensembles, et comme tout est en mémoire, l’implémentation est
   relativement simple.

4. Les disques sont durables (leur contenu survit à une coupure de
   courant) et moins chers par gigaoctet que la RAM. Comme la RAM devient
   moins chère, l’argument du coût s’érode : beaucoup de jeux de données
   ne sont pas si gros et peuvent tenir en mémoire, éventuellement
   répartis sur plusieurs machines.

GRADING_RUBRIC:
- Doit indiquer que le cache de pages de l’OS peut de toute façon éviter
  les lectures disque, et que le vrai gain est d’éviter l’encodage pour
  le disque
- Doit distinguer cache seul (Memcached) et durabilité faible (Redis) et
  lister les mécanismes de durabilité
- Doit donner l’avantage des structures de données avec l’exemple Redis
- Doit citer la durabilité et le coût par Go, avec le coût qui s’érode
- Idée fausse courante : « la mémoire est plus rapide parce qu’on ne lit
  pas le disque »
```

---

## 📖 La révélation : tout garder en mémoire

Toutes les structures vues jusqu’ici sont *des réponses aux limites des disques*. On supporte les disques parce qu’ils sont **durables** et **moins chers par gigaoctet**. Comme la RAM devient moins chère, beaucoup de jeux de données peuvent rester entièrement en mémoire, d’où les **bases de données en mémoire**.

| Système | Durabilité |
|---|---|
| Memcached | Aucune : cache seulement |
| Redis, Couchbase | Faible : écritures asynchrones sur disque |
| VoltDB, SingleStore, Oracle TimesTen | Bases *relationnelles* en mémoire |
| RAMCloud | Stockage clé-valeur durable, structuré en log en mémoire comme sur disque |

Options de durabilité : RAM sur batterie, **log des modifications** sur disque, **snapshots périodiques**, ou **réplication** vers d’autres machines. Au redémarrage, l’état est rechargé depuis le disque ou depuis une réplique. Les fichiers sur disque facilitent aussi les sauvegardes et l’inspection.

> **Contre toute attente, l’avantage de performance des bases en mémoire ne vient pas du fait qu’elles n’ont pas besoin de lire le disque.**

Avec assez de RAM, l’OS met de toute façon en cache les blocs disque d’un moteur sur disque. Le vrai gain est **d’éviter le coût d’encodage des structures en mémoire dans un format écrivable sur disque**. Un second avantage : des **modèles de données plus riches**. Les files de priorité et les ensembles de Redis sont simples à construire quand tout vit en mémoire.

---

## 🧪 Quiz de contrôle

### Q1 : Comptez les recherches
```
QUESTION:
Dans InnoDB, une requête trouve une ligne via un index secondaire sur
email. Décrivez les recherches. En quoi le chemin diffère-t-il dans
PostgreSQL ?
```
```
CORRECT_ANSWER:
InnoDB : chercher dans l’index secondaire sur email, qui donne la clé
primaire de la ligne ; puis chercher dans l’index clusterisé de clé
primaire, où la ligne complète est stockée. Deux parcours d’index.
PostgreSQL : chercher dans l’index sur email, qui donne une référence
directe vers l’emplacement de la ligne dans le fichier heap ; puis lire
la ligne dans le heap.

GRADING_RUBRIC:
- Doit décrire secondaire → clé primaire → index clusterisé pour InnoDB
- Doit décrire index → emplacement dans le heap pour PostgreSQL
- Bonus : noter qu’un index couvrant pourrait éviter la seconde étape
```

### Q2 : Couvrant ou pas ?
```
QUESTION:
Une table reçoit 20 000 écritures/s. Une requête de lecture, exécutée
50 fois par seconde, deviendrait 10 fois plus rapide avec un index
couvrant incluant 6 colonnes supplémentaires. Faut-il l’ajouter ? Quels
facteurs décident ?
```
```
CORRECT_ANSWER:
Ça dépend. L’index couvrant duplique 6 colonnes : il occupe plus de
disque et rend chacune des 20 000 écritures par seconde plus coûteuse.
Une accélération de 10× sur 50 requêtes par seconde peut en valoir la
peine si la requête est visible par l’utilisateur, sensible à la latence,
et si la capacité d’écriture a de la marge ; pas si les écritures sont le
goulot d’étranglement. Mesurer la latence et le débit d’écriture avant et
après, et envisager d’inclure moins de colonnes.

GRADING_RUBRIC:
- Doit mettre en balance le gain en lecture, le coût en écriture et
  l’espace disque
- Doit dire « ça dépend » et citer les facteurs décisifs
- Bonus : suggérer un index couvrant plus étroit ou une mesure
```

### Q3 : Démontez les mythes
```
QUESTION:
Vrai ou faux, avec justification :
a) Une base PostgreSQL avec 512 Go de RAM et un jeu de données de 200 Go
   lira le disque pour la plupart des requêtes.
b) Écrire un log sur disque empêche de qualifier une base « en mémoire ».
c) Memcached est un bon système de référence pour les comptes
   utilisateurs.
```
```
CORRECT_ANSWER:
a) Faux : l’OS garde en cache les blocs disque récemment utilisés, donc
   avec assez de RAM un moteur sur disque lit rarement le disque.
b) Faux : les bases en mémoire n’utilisent le disque que comme log en
   ajout seul (ou pour des snapshots) pour la durabilité ; les lectures
   sont entièrement servies depuis la mémoire.
c) Faux : Memcached sert uniquement de cache, et les données peuvent être
   perdues au redémarrage.

GRADING_RUBRIC:
- Les trois faux, avec des justifications correctes
```

---

## 💡 À retenir

> **Un index secondaire associe des valeurs non uniques à des lignes, et la ligne elle-même peut vivre dans l’index (clusterisé), dans un fichier heap, ou en partie dans un index couvrant, chaque option échangeant de la vitesse de lecture contre un coût en écriture ; les bases en mémoire ne gagnent pas en évitant les lectures disque, mais en évitant d’encoder les données pour le disque.**

---

## 🔗 Et ensuite

Tout ce qui précède visait l’OLTP : beaucoup de petites lectures et écritures. L’analytique inverse la charge : peu de requêtes, chacune parcourant des milliards de lignes. Cela demande une organisation complètement différente.

→ [Module 7 : Stockage orienté colonnes pour l’analytique](./07-module-column-storage.md)
