---
book_pages: "134-141"
pdf_pages: "158-165"
---

# Module 7 : Stockage orienté colonnes pour l’analytique

## 🎯 Objectif d’apprentissage
Comprendre comment les entrepôts de données cloud sont construits à partir de composants séparés, pourquoi le stockage orienté colonnes accélère les requêtes analytiques, comment l’encodage bitmap et le run-length encoding compressent les colonnes, comment choisir un ordre de tri, et comment un stockage en colonnes accepte malgré tout des écritures.

---

## 🎭 Situation : la requête de la chaîne de supermarchés

Vous êtes data engineer dans une chaîne de supermarchés. La table `fact_sales` contient **40 milliards de lignes** et **120 colonnes**, stockées dans une réplique PostgreSQL orientée lignes. Un analyste lance cette requête (l’exemple 4-1 du livre) :

```sql
SELECT
  dim_date.weekday, dim_product.category,
  SUM(fact_sales.quantity) AS quantity_sold
FROM fact_sales
  JOIN dim_date    ON fact_sales.date_key   = dim_date.date_key
  JOIN dim_product ON fact_sales.product_sk = dim_product.product_sk
WHERE
  dim_date.year = 2024 AND
  dim_product.category IN ('Fresh fruit', 'Candy')
GROUP BY
  dim_date.weekday, dim_product.category;
```

Elle tourne pendant **47 minutes**. Le directeur financier demande :

> *« Nous avons des index sur date_key et product_sk. Pourquoi une simple somme prend-elle presque une heure ? Et pourquoi les éditeurs nous poussent-ils tous vers un entrepôt “en colonnes” ? »*

---

## 🤔 À VOUS — Pourquoi est-ce lent ?

```
QUESTION_1:
1. Combien des 120 colonnes de fact_sales cette requête utilise-t-elle
   réellement ? Nommez-les.
2. En stockage orienté lignes, pourquoi les index sur date_key et
   product_sk ne sauvent-ils pas la requête ?
3. Expliquez le stockage orienté colonnes. Comment un stockage en colonnes
   reconstruit-il une ligne complète quand il en a besoin ?
4. Les stockages en colonnes conservent-ils vraiment une colonne entière
   (40 milliards de valeurs) d’un seul tenant ? Comment sont-ils organisés
   en pratique, et en quoi cela aide-t-il les requêtes sur une période ?
```

```
CORRECT_ANSWER_1:
1. Trois : date_key, product_sk et quantity. Une requête d’entrepôt
   typique n’accède qu’à quatre ou cinq colonnes d’une table de faits ;
   SELECT * est rarement nécessaire en analytique.

2. Les index indiquent au moteur où se trouvent les lignes
   correspondantes, mais un moteur orienté lignes stocke toutes les
   valeurs d’une ligne ensemble : il doit donc quand même charger chaque
   ligne correspondante (les 120 attributs) du disque vers la mémoire, la
   décoder et écarter ce qui ne correspond pas. La requête touche un
   nombre énorme de lignes (toutes les ventes de fruits et de confiseries
   de 2024), donc cela prend très longtemps.

3. Au lieu de stocker ensemble toutes les valeurs d’une ligne, on stocke
   ensemble toutes les valeurs de chaque colonne. Une requête ne lit et
   ne décode alors que les colonnes qu’elle utilise. Chaque colonne stocke
   les lignes dans le même ordre, donc pour reconstruire la ligne 23, on
   prend la 23e entrée de chaque colonne.

4. Non. La table est découpée en blocs de milliers ou de millions de
   lignes, et dans chaque bloc, les valeurs de chaque colonne sont
   stockées séparément. Les blocs couvrent souvent une plage de temps
   donnée, donc une requête ne charge que les colonnes utiles, dans les
   blocs qui recouvrent sa période.

GRADING_RUBRIC:
- Doit identifier les 3 colonnes
- Doit expliquer que le stockage en lignes charge des lignes entières de
  120 colonnes malgré les index
- Doit définir le stockage en colonnes et la reconstruction des lignes
  par position
- Doit décrire les blocs de lignes avec stockage par colonne et
  l’élagage par période
- Bonus : noter que le stockage en colonnes s’applique aussi aux données
  non relationnelles (Parquet, shredding à la Dremel)
```

---

## 📖 La révélation : l’entrepôt moderne et le stockage en colonnes

### Les entrepôts de données cloud

Un entrepôt de données et une base OLTP parlent tous deux SQL, mais leurs mécanismes internes diffèrent parce qu’ils servent des requêtes très différentes. Les entrepôts nés dans le cloud (**BigQuery, Redshift, Snowflake**) **découplent calcul et stockage** : les données vivent dans un **stockage objet**, donc stockage et capacité de calcul évoluent indépendamment. Les entrepôts open source (Hive, Trino, Spark) se décomposent en composants séparés :

| Composant | Rôle | Exemples |
|---|---|---|
| **Moteur de requêtes** | Analyser, optimiser et exécuter le SQL en parallèle | Trino, Presto, Apache DataFusion |
| **Format de stockage** | Encoder les lignes d’une table en octets dans des fichiers | Parquet, ORC, Lance, Nimble |
| **Format de table** | Quels fichiers composent une table ; insertions et suppressions sur des fichiers immuables, time travel, transactions | Apache Iceberg, Delta |
| **Catalogue de données** | Quelles tables contient une base ; créer, renommer, supprimer | Polaris, Unity Catalog, catalogue Iceberg |

Certains produits (SQL Server, SAP HANA, SingleStore) gèrent à la fois l’OLTP et l’analytique (**HTAP**), mais ce sont de plus en plus deux moteurs distincts derrière une interface SQL commune.

### Lignes contre colonnes

```
Row-oriented (one row stored contiguously)
  [date=140102, product=69, store=4, ..., quantity=1] [date=140102, product=69, ...] ...

Column-oriented (one file or segment per column, same row order)
  date_key:    140102 140102 140102 140102 140103 140103 ...
  product_sk:      69     69     69     74     31     31 ...
  quantity:         1      3      1      1      2      1 ...
```

Le stockage en colonnes est utilisé dans presque toutes les bases analytiques actuelles : **Snowflake, DuckDB, Pinot, Druid**, les formats de fichiers **Parquet, ORC, Lance, Nimble**, les formats en mémoire **Apache Arrow** et **Pandas/NumPy**, et des bases de séries temporelles comme InfluxDB IOx et TimescaleDB.

⚠️ Ne le confondez pas avec le modèle **wide-column (column-family)** de Bigtable, Accumulo et HBase : malgré leur nom, ces systèmes sont **orientés lignes**.

---

## 🤔 À VOUS — Compresser et trier

```
QUESTION_2:
fact_sales compte 40 milliards de lignes, mais seulement 100 000 valeurs
distinctes de product_sk et 300 valeurs distinctes de store_sk.

1. Expliquez l’encodage bitmap de la colonne product_sk. Pourquoi ces
   bitmaps sont-ils généralement compressibles, et comment ? Qu’apportent
   les roaring bitmaps ?
2. Montrez comment les bitmaps répondent à :
   a) WHERE product_sk IN (31, 68, 69)
   b) WHERE product_sk = 30 AND store_sk = 3
   Pourquoi (b) fonctionne-t-il sur deux colonnes différentes ?
3. Vous pouvez trier la table. Pourquoi ne peut-on pas trier chaque
   colonne indépendamment ? La plupart des requêtes visent des périodes
   récentes, souvent groupées par produit. Quelles clés de tri
   choisissez-vous, dans quel ordre, et quel effet sur la compression ?
4. Insérer une seule ligne au milieu d’un stockage en colonnes trié et
   compressé coûte très cher. Comment des entrepôts comme Snowflake et
   Druid gèrent-ils les écritures, et comment les requêtes voient-elles
   quand même les données les plus récentes ?
```

```
CORRECT_ANSWER_2:
1. Pour une colonne à n valeurs distinctes, on crée n bitmaps, une par
   valeur, avec un bit par ligne (1 si la ligne a cette valeur). Avec
   100 000 produits distincts, chaque bitmap contient surtout des 0
   (creuse), donc on peut l’encoder en run-length : stocker le nombre de
   0 et de 1 consécutifs. Les roaring bitmaps alternent entre la
   représentation brute et la représentation run-length, en prenant la
   plus compacte.

2. a) Charger les bitmaps de 31, 68 et 69 et calculer leur OU bit à bit.
   b) Charger la bitmap de product_sk = 30 et celle de store_sk = 3 et
      calculer leur ET bit à bit. Cela fonctionne parce que toutes les
      colonnes stockent les lignes dans le même ordre : le k-ième bit de
      la bitmap d’une colonne correspond à la même ligne que le k-ième
      bit d’une autre.

3. Trier les colonnes indépendamment casserait le lien entre les valeurs
   d’une même ligne (le k-ième élément de chaque colonne doit appartenir
   à la même ligne). Les données doivent être triées une ligne entière à
   la fois, même si elles sont stockées par colonne. Choisir date_key
   comme première clé de tri (les requêtes ne parcourent que la période
   récente) et product_sk comme seconde (les ventes d’un même produit le
   même jour sont regroupées). La première clé de tri forme de longues
   séries de valeurs répétées, que le run-length encoding compresse à
   quelques kilo-octets même pour des milliards de lignes ; la seconde se
   compresse moins bien, et les colonnes suivantes sont presque dans un
   ordre aléatoire.

4. Une approche structurée en log : les écritures vont d’abord dans un
   stockage en mémoire, orienté lignes et trié. Quand il y en a assez,
   elles sont fusionnées avec les fichiers en colonnes sur disque et
   écrites en bloc dans de nouveaux fichiers (les anciens restent
   immuables, ce qui convient au stockage objet). Les requêtes combinent
   les données en colonnes sur disque et les écritures récentes en
   mémoire ; le moteur masque cette distinction, donc les insertions,
   mises à jour et suppressions sont visibles immédiatement.

GRADING_RUBRIC:
- Doit décrire une bitmap par valeur distincte, les bitmaps creuses, le
  run-length encoding et les roaring bitmaps
- Doit utiliser OU pour IN et ET pour les conditions multicolonnes, en
  expliquant l’ordre commun des lignes
- Doit expliquer que le tri se fait par lignes entières et choisir
  date_key puis product_sk, avec une compression maximale sur la première
  clé
- Doit décrire le stockage en lignes en mémoire, fusionné en bloc dans
  des fichiers en colonnes immuables
- Bonus : noter que les écritures en bloc amortissent le coût de
  réécriture des colonnes compressées
```

---

## 📖 La révélation : compression, ordre de tri et écritures

### Encodage bitmap
```
product_sk column:  69  69  69  69  74  31  31  31  31  29  30  30  31  31  31  68  69  69

product_sk = 31:     0   0   0   0   0   1   1   1   1   0   0   0   1   1   1   0   0   0
run-length:          5 zeros, 4 ones, 3 zeros, 3 ones, (rest zeros)
```
Les colonnes ont généralement **bien moins de valeurs distinctes que de lignes**, donc les bitmaps sont creuses et se compressent extrêmement bien. Le **OU** bit à bit traite `IN (...)`, et le **ET** bit à bit combine des conditions sur des colonnes différentes. Les bitmaps peuvent même répondre à des requêtes de graphe, comme les utilisateurs suivis par X qui suivent aussi Y.

### Ordre de tri
- Trier des **lignes entières**, pas des colonnes isolées.
- Choisir les clés de tri d’après les requêtes courantes : **première clé** = ce sur quoi les requêtes filtrent le plus (souvent la date), **seconde clé** = ce qui regroupe les lignes à l’intérieur.
- **La compression est maximale sur la première clé de tri** (longues séries), plus faible sur la deuxième et la troisième, et les colonnes suivantes sont presque dans un ordre aléatoire.

### Écritures
Les écritures dans un entrepôt sont généralement des **imports en masse (ETL)**. Les écritures en bloc amortissent le coût de réécriture des colonnes compressées. Les écritures récentes sont placées dans un **stockage en mémoire, orienté lignes et trié**, fusionnées en bloc dans de **nouveaux fichiers en colonnes immuables** (bien adaptés au stockage objet), et les requêtes **combinent les deux**. Snowflake, Vertica, Pinot et Druid fonctionnent tous ainsi. C’est l’idée LSM appliquée à l’analytique.

---

## 🧪 Quiz de contrôle

### Q1 : Lignes ou colonnes ?
```
QUESTION:
Pour chaque requête, un stockage orienté lignes ou orienté colonnes la
servirait-il mieux, et pourquoi ?
a) Récupérer le profil complet de l’utilisateur 8812 (60 colonnes)
b) Panier moyen par pays sur les 3 dernières années
c) Nombre d’événements par heure pour un tableau de bord sur 10 milliards
   d’événements
```
```
CORRECT_ANSWER:
a) Orienté lignes : les 60 valeurs sont côte à côte, c’est une seule
   petite lecture. Un stockage en colonnes devrait lire dans 60 colonnes.
b) Orienté colonnes : seules quelques colonnes sont nécessaires sur un
   très grand nombre de lignes, donc on ne lit que ces colonnes,
   compressées.
c) Orienté colonnes : on ne parcourt que la colonne d’horodatage (triée
   par temps, ce qui se compresse très bien) sur des milliards de lignes.

GRADING_RUBRIC:
- a lignes, b colonnes, c colonnes
- Doit justifier par le nombre de colonnes par rapport au nombre de
  lignes touchées
```

### Q2 : La confusion wide-column
```
QUESTION:
Un collègue affirme : « HBase est une base en colonnes, donc elle est
idéale pour nos agrégats analytiques. » Qu’est-ce qui cloche dans ce
raisonnement ?
```
```
CORRECT_ANSWER:
HBase (comme Bigtable et Accumulo) utilise le modèle wide-column
(column-family), où une ligne peut avoir des milliers de colonnes et où
toutes les lignes n’ont pas besoin des mêmes colonnes. Malgré leur nom,
les bases wide-column sont orientées lignes : elles stockent ensemble
toutes les valeurs d’une ligne. Elles n’ont pas les avantages du stockage
orienté colonnes (lire seulement les colonnes utiles, compression par
colonne, parcours vectorisés).

GRADING_RUBRIC:
- Doit indiquer que les bases wide-column sont orientées lignes
- Doit expliquer les avantages du stockage en colonnes qui leur manquent
```

### Q3 : Ordonnez les clés
```
QUESTION:
Une table de clickstream est surtout interrogée ainsi : « événements du
client X sur les 7 derniers jours », pour 50 millions de clients.
Comparez les ordres de tri (date, customer_id) et (customer_id, date) :
lequel aide le plus la requête, et quelle colonne se compresse le mieux
dans chaque cas ?
```
```
CORRECT_ANSWER:
(customer_id, date) regroupe les événements de chaque client, donc la
requête pour un client lit une petite plage contiguë, puis affine par
date. Avec (date, customer_id), les 7 derniers jours sont contigus mais
les événements d’un client sont dispersés dans cette plage, donc on lit
plus de données. La compression est maximale sur la première clé de tri :
customer_id dans le premier ordre, date dans le second. La date a bien
moins de valeurs distinctes que customer_id, donc elle donne de plus
longues séries en première clé. Le choix arbitre entre compression et
localité de la requête, et dépend des requêtes dominantes.

GRADING_RUBRIC:
- Doit raisonner sur l’ordre de tri qui rend contiguës les données de la
  requête
- Doit indiquer que la première clé de tri se compresse le mieux
- Doit reconnaître le compromis (« ça dépend » des requêtes dominantes)
```

---

## 💡 À retenir

> **Les requêtes analytiques touchent peu de colonnes mais des milliards de lignes : le stockage orienté colonnes ne lit que les colonnes utiles, les compresse par bitmaps et run-length encoding (au mieux sur la première clé de tri), et accepte les écritures en les tamponnant en mémoire puis en les fusionnant en bloc dans des fichiers en colonnes immuables.**

---

## 🔗 Et ensuite

Lire moins de données, c’est la moitié du chemin. L’autre moitié, c’est le temps CPU passé à traiter des milliards de valeurs, et éviter carrément ce travail en précalculant.

→ [Module 8 : Exécution des requêtes, vues matérialisées et cubes de données](./08-module-query-execution-and-cubes.md)
