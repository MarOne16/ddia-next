---
book_pages: "119-123"
pdf_pages: "143-147"
---

# Module 2 : SSTables, LSM-trees et filtres de Bloom

## 🎯 Objectif d’apprentissage
Comprendre comment un moteur LSM garde les données triées alors que les écritures arrivent dans le désordre (memtable, segments SSTable, fusion, tombstones), comment il survit aux pannes, et comment les filtres de Bloom évitent aux lectures de consulter tous les segments.

---

## 🎭 Situation : le déluge IoT

Votre entreprise collecte les mesures de **2 millions de thermostats connectés**. Chacun envoie une mesure toutes les 30 secondes, soit environ **67 000 écritures par seconde**, avec la clé `device_id:timestamp`. Les identifiants d’appareils arrivent dans n’importe quel ordre. L’équipe évalue Cassandra et RocksDB, qui décrivent tous deux leur stockage comme un « LSM-tree ».

Pendant la revue de conception, le CTO demande :

> *« Nos ingénieurs disent que ces moteurs écrivent des “fichiers triés”. Si les données arrivent dans le désordre, comment peuvent-ils garder les fichiers triés sans réécrire des gigaoctets à chaque écriture ? »*

---

## 🤔 À VOUS — Rester trié, rester rapide

```
QUESTION_1:
Vous voulez des fichiers de données triés par clé (pour utiliser un index
clairsemé et faire des parcours par intervalle), mais vous ne pouvez pas
réécrire tout un fichier trié chaque fois qu’une clé arrive au milieu.

1. Concevez un chemin d’écriture qui garde les fichiers sur disque triés
   tout en acceptant les écritures dans n’importe quel ordre. Où vont
   d’abord les nouvelles écritures ? Quand et comment atteignent-elles le
   disque ?
2. Comment une lecture trouve-t-elle la dernière valeur d’une clé ?
3. Les anciennes valeurs s’accumulent dans les fichiers. Comment sont-
   elles nettoyées ?
4. Le serveur perd l’alimentation. Que pourrait-on perdre, et comment
   l’éviter ?
```

```
CORRECT_ANSWER_1:
1. Écrire dans une structure ordonnée en mémoire (arbre rouge-noir, skip
   list ou trie), appelée memtable, qui accepte les clés dans n’importe
   quel ordre et peut être relue dans l’ordre trié. Quand elle dépasse un
   seuil (typiquement quelques mégaoctets), l’écrire sur disque dans
   l’ordre trié sous forme d’un nouveau fichier SSTable (le segment le
   plus récent). Pendant ce temps, les nouvelles écritures vont dans une
   nouvelle memtable.

2. Chercher d’abord dans la memtable, puis dans le segment sur disque le
   plus récent, puis le précédent, et ainsi de suite jusqu’à trouver la
   clé ou avoir vérifié le plus ancien segment. Si elle n’est nulle part,
   elle n’existe pas.

3. Un processus de fusion et de compaction en arrière-plan combine les
   segments comme un tri fusion : lire les fichiers d’entrée côte à côte,
   copier la plus petite clé dans la sortie, et quand une clé apparaît
   dans plusieurs fichiers, ne garder que la valeur la plus récente. Les
   suppressions sont enregistrées sous forme de tombstones, qui indiquent
   à la fusion d’écarter les valeurs plus anciennes. Les lectures
   continuent d’utiliser les anciens segments jusqu’à ce que le segment
   fusionné soit prêt, puis basculent et suppriment les anciens fichiers.

4. La memtable est en mémoire et serait perdue. Pour l’éviter, chaque
   écriture est aussi ajoutée immédiatement à un log séparé sur disque
   (non trié), qui sert uniquement à reconstruire la memtable après une
   panne. Une fois la memtable écrite en SSTable, la partie
   correspondante du log peut être supprimée.

GRADING_RUBRIC:
- Doit décrire une memtable triée en mémoire, écrite en SSTable triée
  quand elle dépasse un seuil
- Doit décrire des lectures qui consultent la memtable puis les segments
  du plus récent au plus ancien
- Doit décrire la fusion en arrière-plan qui ne garde que la dernière
  valeur, et les tombstones pour les suppressions
- Doit décrire le log séparé en ajout seul pour restaurer la memtable
- Idée clé : les écritures aléatoires sont tamponnées en mémoire et
  transformées en écritures séquentielles de fichiers triés immuables
- Bonus : noter que les segments sont immuables une fois écrits
```

---

## 📖 La révélation : des SSTables aux LSM-trees

### Le format SSTable

Une **Sorted String Table (SSTable)** stocke des paires clé-valeur **triées par clé**, **chaque clé n’apparaissant qu’une fois** dans le fichier. Le tri rapporte gros : il n’est plus nécessaire de garder toutes les clés en mémoire.

```
 Sparse index (first key of each block)        Data file (blocks of a few KB)
 ┌──────────────┬────────┐                     ┌────────────────────────────┐
 │ handbag      │ 0      │ ──────────────────► │ handbag, handbook, handful │
 │ handsome     │ 4096   │ ──────────────────► │ handsome, handstand, ...   │
 │ hangar       │ 8192   │ ──────────────────► │ hangar, hangover, ...      │
 └──────────────┴────────┘                     └────────────────────────────┘
```

Vous cherchez `handiwork` ? Il n’est pas dans l’index, mais le tri vous dit qu’il se trouve forcément entre `handbag` et `handsome` : vous vous positionnez sur le bloc de `handbag` et parcourez quelques kilo-octets. Un index qui ne stocke qu’une partie des clés est dit **clairsemé** (sparse). Chaque bloc peut aussi être **compressé**, ce qui économise de l’espace disque et de la bande passante d’E/S pour un peu de CPU en plus.

### Le chemin d’écriture structuré en log

Les SSTables sont excellentes pour lire, mais on ne peut pas y ajouter à la fin, sinon le fichier ne serait plus trié. La solution est un hybride entre un log en ajout seul et un fichier trié :

1. **Écriture** → insertion dans une structure ordonnée en mémoire, la **memtable**
2. **La memtable dépasse quelques Mo** → elle est écrite dans l’ordre trié comme nouveau **segment SSTable** ; on continue avec une memtable neuve
3. **Lecture** → memtable, puis segment le plus récent, puis segments plus anciens
4. **Arrière-plan** → **fusion et compaction** des segments, en écartant les valeurs écrasées ou supprimées

La fusion fonctionne comme un **tri fusion**, une clé à la fois, et consomme donc peu de mémoire. Pour **supprimer** une clé, on ajoute une **tombstone**, et les fusions écartent alors les anciennes valeurs. Une fois la tombstone arrivée dans le plus ancien segment, elle peut à son tour disparaître.

C’est essentiellement ce que font **RocksDB, Cassandra, ScyllaDB et HBase**, tous inspirés de l’article **Bigtable** de Google (qui a introduit les termes *SSTable* et *memtable*). L’algorithme a été publié en 1996 sous le nom de **Log-Structured Merge-tree (LSM-tree)**. Les moteurs fondés sur la fusion et la compaction de fichiers triés sont appelés **moteurs de stockage LSM**.

---

## 🔑 Concept clé : des segments immuables

> Dans les moteurs LSM, un fichier segment est écrit en une seule passe et **devient ensuite immuable**.

Cette seule propriété explique beaucoup de choses :
- La **fusion en arrière-plan** ne bloque pas les lectures : les anciens segments servent jusqu’à leur remplacement.
- La **reprise après panne est simple** : en cas de panne pendant une écriture de memtable ou une fusion, on supprime la SSTable inachevée et on recommence. Le log qui protège la memtable utilise des **sommes de contrôle** pour détecter et écarter les enregistrements incomplets.
- Le **stockage objet convient** : des fichiers écrits une seule fois se prêtent bien aux stockages de type S3. **SlateDB** et **Delta Lake** adoptent cette approche.

---

## 🤔 À VOUS — Le problème de la clé absente

```
QUESTION_2:
Votre base de thermostats compte 40 segments SSTable. L’application
vérifie souvent « l’appareil X a-t-il une mesure à l’instant T ? », et la
réponse est généralement « non ».

1. Pourquoi les recherches de clés absentes (ou écrites il y a longtemps)
   sont-elles lentes dans un moteur LSM ?
2. Expliquez comment un filtre de Bloom les accélère. Décrivez ce qui se
   passe quand une clé est ajoutée au filtre et quand une clé est
   interrogée.
3. Un filtre de Bloom peut répondre « peut-être présente » pour une clé
   absente. Pourquoi cela ne compromet-il pas l’exactitude ?
4. Vous visez un taux de faux positifs d’environ 1 %. Avec la règle
   empirique du livre, combien de bits par clé faut-il ? Et pour 0,1 % ?
```

```
CORRECT_ANSWER_2:
1. Le moteur doit consulter la memtable puis chaque segment, du plus
   récent au plus ancien, avant de conclure qu’une clé est absente (ou de
   trouver une ancienne valeur). Cela peut représenter beaucoup de
   recherches dans les segments et d’E/S disque.

2. Chaque SSTable stocke un filtre de Bloom, un tableau de bits. Quand
   une clé est ajoutée, elle est hachée en un ensemble de positions de
   bits, mises à 1. Pour interroger, on hache la clé de la même façon et
   on vérifie ces bits avec des opérations bit à bit rapides. Si un bit
   vaut 0, la clé n’est certainement pas dans cette SSTable, qu’on peut
   ignorer. Si tous valent 1, elle y est probablement.

3. Un faux positif (tous les bits mis à 1 par d’autres clés) ne coûte
   que du travail en plus : le moteur consulte l’index clairsemé, décode
   le bloc, constate l’absence de la clé et passe au segment précédent.
   Une réponse « absente » est toujours correcte, donc le filtre ne
   produit jamais de résultat faux.

4. Environ 10 bits par clé donnent environ 1 % de faux positifs. Chaque
   tranche de 5 bits supplémentaires par clé divise la probabilité par
   dix, donc environ 15 bits par clé donnent environ 0,1 %.

GRADING_RUBRIC:
- Doit expliquer que les clés absentes obligent à consulter tous les
  segments
- Doit décrire le hachage en positions de bits, la mise à 1 à l’insertion
  et la vérification à l’interrogation
- Doit énoncer « un 0 → certainement absente ; tous à 1 → peut-être
  présente »
- Doit expliquer pourquoi les faux positifs ne coûtent que du travail,
  jamais une réponse fausse
- Doit donner ~10 bits pour 1 % et ~15 bits pour 0,1 %
- Idée fausse courante : croire qu’un filtre de Bloom peut produire des
  faux négatifs
```

---

## 📖 La révélation : les filtres de Bloom

Un **filtre de Bloom** donne une réponse *rapide mais approximative* à la question « cette clé est-elle dans cette SSTable ? ». L’exemple du livre utilise 16 bits : `handbag` est haché vers les positions (2, 9, 4), qui sont mises à 1. L’interrogation de `handheld` donne (6, 11, 2) : le bit 2 vaut 1, mais les bits 6 et 11 valent 0, donc `handheld` n’y est **certainement pas**.

| Réponse du filtre | Signification | Action du moteur |
|---|---|---|
| Au moins un bit vaut 0 | Clé **certainement absente** | Ignorer cette SSTable |
| Tous les bits valent 1 | Clé **probablement présente** | Consulter l’index clairsemé et le bloc ; si c’est un faux positif, continuer |

Le taux de faux positifs dépend du nombre de clés, du nombre de bits mis par clé et de la taille du filtre. Règle empirique du livre : **10 bits par clé → 1 % de faux positifs, et chaque tranche de 5 bits supplémentaires par clé le divise par dix.** Le filtre est petit comparé au reste de la SSTable.

---

## 🧪 Quiz de contrôle

### Q1 : Suivez l’écriture
```
QUESTION:
Retracez ce qui arrive à l’écriture « set thermostat:42 = 21.5°C » dans
un moteur LSM, de son arrivée jusqu’à sa présence dans une SSTable
compactée. Citez chaque endroit où la valeur est écrite.
```
```
CORRECT_ANSWER:
1. Ajoutée au log sur disque (pour restaurer la memtable après panne).
2. Insérée dans la memtable en mémoire (triée).
3. Quand la memtable dépasse son seuil, écrite dans l’ordre trié au sein
   d’un nouveau segment SSTable ; la partie correspondante du log est
   alors supprimée.
4. Plus tard, réécrite une ou plusieurs fois quand la compaction en
   arrière-plan fusionne des segments. S’il existe une valeur plus
   récente pour thermostat:42, l’ancienne est écartée pendant la fusion.

GRADING_RUBRIC:
- Doit inclure le log, la memtable, l’écriture en SSTable et la
  compaction
- Doit noter que les valeurs récentes remplacent les anciennes lors des
  fusions
- Bonus : noter que ces écritures répétées constituent l’amplification
  d’écriture (module 5)
```

### Q2 : Supprimer des données
```
QUESTION:
Un utilisateur vous demande de supprimer les données de son thermostat.
Dans un moteur LSM, on ne peut pas modifier les SSTables sur place.
Comment la suppression est-elle enregistrée, et quand les anciennes
données disparaissent-elles réellement du disque ?
```
```
CORRECT_ANSWER:
Le moteur ajoute un enregistrement spécial de suppression, une
tombstone, pour la clé. Les lectures voient d’abord la tombstone (plus
récente) et signalent la clé comme supprimée. Les anciennes valeurs
restent physiquement dans les segments plus anciens jusqu’à ce que la
compaction les fusionne avec la tombstone, qui indique à la fusion
d’écarter les valeurs précédentes. Une fois la tombstone fusionnée dans
le plus ancien segment, elle peut aussi être supprimée. D’ici là, les
données supprimées existent toujours sur le disque.

GRADING_RUBRIC:
- Doit nommer la tombstone
- Doit expliquer que les anciennes données persistent jusqu’à ce que la
  compaction les retire
- Bonus : faire le lien avec la protection des données (les données
  supprimées peuvent subsister)
```

### Q3 : Pourquoi clairsemé ?
```
QUESTION:
Pourquoi une SSTable peut-elle se contenter d’un index clairsemé (la
première clé de chaque bloc), alors que l’index de hachage du module 1
avait besoin de toutes les clés en mémoire ?
```
```
CORRECT_ANSWER:
Parce que la SSTable est triée. Pour n’importe quelle clé, l’index
clairsemé indique dans quel bloc elle doit se trouver (entre la première
clé de ce bloc et celle du suivant), et parcourir un bloc de quelques
kilo-octets est rapide. Un index de hachage n’a pas d’ordre : connaître
la position d’autres clés ne dit rien sur celle d’une clé donnée, donc
chaque clé a besoin de sa propre entrée.

GRADING_RUBRIC:
- Doit relier le caractère clairsemé à l’ordre de tri
- Doit expliquer le parcours du bloc entre deux entrées voisines de
  l’index
- Doit opposer cela à la table de hachage non ordonnée
```

---

## 💡 À retenir

> **Un moteur LSM tamponne les écritures dans une memtable triée en mémoire (protégée par un log contre les pannes), l’écrit sous forme de SSTables triées et immuables, les fusionne en arrière-plan, et utilise des filtres de Bloom pour que les lectures ignorent les segments qui ne contiennent certainement pas la clé.**

---

## 🔗 Et ensuite

La fusion en arrière-plan soulève une question : quelles SSTables fusionner, et quand ? La réponse dépend de votre charge de travail.

→ [Module 3 : Stratégies de compaction et moteurs embarqués](./03-module-compaction-and-embedded.md)
