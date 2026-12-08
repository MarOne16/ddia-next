---
book_pages: "38-41"
pdf_pages: "38-41"
---

# Module 6 : Plongée dans l’architecture cloud native

## 🎯 Objectif d’apprentissage
Comprendre l’architecture technique des systèmes cloud native : séparation du stockage et du calcul, stockage objet, multi-location (multitenancy) et empilement des services cloud.

---

## 🎭 Situation : la revue d’architecture

Vous examinez l’architecture d’une nouvelle base de données analytique cloud que votre équipe construit. L’architecte principal présente deux conceptions :

**Conception A (traditionnelle) :** chaque machine possède des SSD locaux qui stockent les données ET exécute le moteur de requêtes. Pour augmenter le stockage, on ajoute des machines. Pour augmenter le calcul, on ajoute des machines. Stockage et calcul évoluent toujours ensemble.

**Conception B (cloud native) :** les données sont stockées dans S3 (stockage objet). Les moteurs de requêtes tournent sur des instances de calcul séparées. Pour augmenter le stockage, on achète plus d’espace S3. Pour augmenter le calcul, on lance plus d’instances de requêtes. Stockage et calcul évoluent indépendamment.

---

## 🤔 À VOUS — Comparez les conceptions

```
QUESTION_1:
Avant de lire la suite :

1. Quel est le problème de l’approche de la conception A, qui couple stockage
   et calcul sur les mêmes machines ?
2. Quels sont les avantages de la séparation de la conception B ?
3. Voyez-vous des inconvénients à la conception B ?
4. Citez un système réel qui utilise chaque approche.
```

```
CORRECT_ANSWER_1:
1. Problèmes du couplage stockage + calcul (conception A) :
   - RESSOURCES GASPILLÉES : si vous avez besoin de plus de stockage mais pas de plus
     de calcul, vous devez quand même acheter des machines complètes (avec des CPU inutilisés).
     Et inversement.
   - FRICTION DE MISE À L’ÉCHELLE : impossible de faire évoluer séparément stockage et calcul
     pour coller à la demande réelle.
   - COUPLAGE DES PANNES : si une machine meurt, vous perdez à la fois le calcul ET
     les données qu’elle stocke. Il faut de la réplication pour éviter la perte de données.
   - RIGIDITÉ : des charges différentes nécessitent des ratios différents
     (analytique = beaucoup de stockage, peu de calcul ; traitement temps réel =
     beaucoup de calcul, peu de stockage).

2. Avantages de la séparation stockage + calcul (conception B) :
   - MISE À L’ÉCHELLE INDÉPENDANTE : faire évoluer stockage et calcul séparément. Stocker
     100 To mais ne faire tourner que 4 instances de requêtes ? Aucun problème.
   - ÉLASTICITÉ : lancer 100 instances de calcul pour une grosse requête, puis
     les arrêter. Ne payer que ce que l’on consomme.
   - DURABILITÉ : S3 offre automatiquement une durabilité de 11 neuf.
     Pas besoin de gérer soi-même la réplication des disques.
   - EFFICACITÉ ÉCONOMIQUE : les instances de calcul peuvent être éphémères (les instances
     spot/préemptibles sont bien moins chères).
   - SIMPLICITÉ : pas besoin de RAID ni de gestion des disques.

3. Inconvénients de la séparation :
   - DÉPENDANCE AU RÉSEAU : chaque requête doit récupérer les données sur le réseau
     depuis S3. La latence et la bande passante du réseau deviennent des goulots d’étranglement.
   - LATENCE DE DÉMARRAGE À FROID : si les instances de calcul n’ont pas de cache local,
     la première requête est lente (il faut télécharger les données depuis S3).
   - COÛTS RÉSEAU : le transfert de données entre S3 et les instances de calcul peut
     coûter cher (surtout entre régions).
   - COMPLEXITÉ : plus de complexité architecturale à gérer (couches de cache,
     optimisation du format des données, réglage du réseau).

4. Exemples réels :
   - Conception A : PostgreSQL et MySQL traditionnels, ClickHouse auto-hébergé
   - Conception B : Snowflake (S3 pour le stockage, entrepôts de calcul séparés),
     BigQuery, AWS Aurora (stockage basé sur EBS, calcul séparé)

GRADING_RUBRIC:
- Doit identifier le gaspillage de ressources comme problème clé du couplage
- Doit identifier la mise à l’échelle indépendante comme bénéfice clé de la séparation
- Doit identifier la dépendance au réseau comme inconvénient clé de la séparation
- Bonus : citer des systèmes réels (Snowflake est l’exemple de référence)
```

---

## 📖 La révélation : comment fonctionne le stockage cloud native

### Les trois couches du stockage cloud

Kleppmann décrit une **architecture en couches** où les services de plus haut niveau s’appuient sur ceux de plus bas niveau :

```
┌─────────────────────────────────────────────┐
│  NIVEAU SUPÉRIEUR : Snowflake, BigQuery     │  ← Base analytique complète
│  (Entrepôt de données en tant que service)  │
├─────────────────────────────────────────────┤
│  NIVEAU INTERMÉDIAIRE : disques virtuels    │  ← Émule un disque
│  (Amazon EBS, Azure Managed Disks)          │
├─────────────────────────────────────────────┤
│  NIVEAU DE BASE : stockage objet            │  ← Stockage brut de fichiers
│  (Amazon S3, Azure Blob, Cloudflare R2)     │
├─────────────────────────────────────────────┤
│  FONDATION : IaaS (VM/instances)            │  ← Calcul brut
│  (EC2, GCE, Azure VMs)                      │
└─────────────────────────────────────────────┘
```

### Stockage objet vs systèmes de fichiers

```
QUESTION_2:
Le stockage objet (comme S3) offre une API bien PLUS LIMITÉE qu’un
système de fichiers traditionnel. On peut essentiellement faire deux choses :
- PUT un fichier (téléversement)
- GET un fichier (téléchargement)

On NE PEUT PAS :
- Ajouter des données à la fin d’un fichier
- Modifier un octet au milieu d’un fichier
- Lister des fichiers avec des filtres complexes
- Définir des permissions fines sur les fichiers

Compte tenu de ces limites, pourquoi utiliser du stockage objet ? Qu’est-ce qui
le rend si populaire alors qu’il est moins capable qu’un système de fichiers classique ?
```

```
CORRECT_ANSWER_2:
Le stockage objet est populaire GRÂCE à sa simplicité, et non malgré elle :

1. DISTRIBUTION AUTOMATIQUE : S3 répartit automatiquement les données sur
   de nombreuses machines et centres de données. Vous ne vous souciez jamais de
   l’espace disque d’une machine particulière.

2. DURABILITÉ EXTRÊME : 99,999999999 % (11 neuf) de durabilité. Même si
   des machines ou des disques entiers tombent en panne, vos données sont en sécurité.
   C’est BIEN meilleur que des disques locaux (même avec du RAID).

3. SCALABILITÉ INFINIE : vous pouvez stocker des pétaoctets sans rien provisionner.
   Il suffit de téléverser des fichiers. Aucune planification de capacité.

4. FAIBLE COÛT : le stockage objet est la forme la moins chère de stockage cloud.
   S3 Standard coûte ~0,023 $/Go/mois (23 $/To/mois).

5. LA SIMPLICITÉ EST UNE FONCTIONNALITÉ : en offrant une API limitée, le service
   peut s’optimiser en interne sans exposer la complexité aux utilisateurs.
   La contrainte permet les bénéfices.

6. API HTTP : accessible de partout via des requêtes HTTP standard.
   Pas besoin de pilotes spéciaux, de points de montage ni de protocoles de
   système de fichiers réseau.

Le compromis : vous renoncez à modifier les fichiers sur place,
mais vous gagnez une fiabilité, une scalabilité et une rentabilité qu’aucun
système de fichiers local ne peut égaler.

IDÉE CLÉ : les bases de données cloud native (comme Snowflake) contournent ces
limites en stockant les données sous forme de gros fichiers immuables (par ex. des
fichiers Parquet de 100 Mo chacun). Elles ne modifient jamais un fichier — elles en
écrivent un nouveau et suppriment l’ancien. Cela correspond parfaitement à la façon
dont les données analytiques sont généralement utilisées.

GRADING_RUBRIC:
- Doit identifier au moins 3 avantages du stockage objet
- Doit reconnaître l’API limitée comme un compromis délibéré
- Idée clé : les limites rendent les bénéfices possibles
- Bonus : mentionner les patterns de fichiers immuables utilisés par les bases sur S3
- Bonus : mentionner des chiffres précis de durabilité (11 neuf)
```

---

## 🤔 À VOUS — Disques virtuels vs stockage objet

```
QUESTION_3:
Kleppmann décrit deux façons de stocker des données dans le cloud :

A) Les périphériques de blocs virtuels (EBS) : émulent un disque. On peut les monter
   sur une VM et les utiliser comme un système de fichiers normal. Mais chaque
   opération d’E/S est en réalité un appel réseau.

B) Le stockage objet (S3) : stocke des fichiers. API limitée. Mais conçu
   dès le départ pour le cloud.

Puisqu’un périphérique de blocs virtuel émule un disque normal, pourquoi les
bases de données cloud native n’utilisent-elles pas simplement EBS plutôt que S3 ?
Quels sont les problèmes spécifiques des disques virtuels ?
```

```
CORRECT_ANSWER_3:
Problèmes des périphériques de blocs virtuels (EBS) :

1. SENSIBILITÉ AU RÉSEAU : chaque opération d’E/S sur EBS est un appel réseau.
   Un bref incident réseau peut provoquer des erreurs d’E/S que les bases de
   données traditionnelles gèrent mal (elles sont conçues en supposant des disques
   locaux et fiables).

2. SURCOÛT DE L’ÉMULATION : EBS émule un périphérique de blocs (blocs de 4 Kio).
   Cette émulation ajoute une latence et une complexité absentes des
   systèmes conçus directement pour le stockage réseau.

3. COUPLAGE AUX INSTANCES : un volume EBS est attaché à UNE seule instance
   à la fois. Il est donc plus difficile de partager des données entre nœuds de calcul
   ou de monter rapidement en charge horizontalement.

4. PLANIFICATION DE CAPACITÉ : les volumes EBS ont une taille fixe (on provisionne
   100 Go ou 1 To). En cas de manque, il faut redimensionner — ce n’est pas
   réellement élastique comme la capacité illimitée de S3.

5. COÛT : EBS est nettement plus cher au Go que S3
   (~0,10 $/Go/mois pour EBS gp3 vs ~0,023 $/Go/mois pour S3 Standard).

Pourquoi les bases cloud native préfèrent S3 :
- Elles peuvent gérer leur propre format et organisation des données, optimisés pour
  leur charge
- Elles évitent le surcoût de l’émulation de périphérique de blocs
- Elles bénéficient automatiquement de la durabilité et de la scalabilité de S3
- Elles peuvent séparer proprement le stockage (S3) du calcul (instances)
- Elles gèrent les petites valeurs dans un service séparé et stockent les gros
  blocs de données dans S3

GRADING_RUBRIC:
- Doit identifier la sensibilité au réseau comme problème clé d’EBS
- Doit identifier le surcoût de l’émulation
- Doit expliquer pourquoi S3 est préféré par les systèmes cloud native
- Bonus : comparer les coûts
```

---

## 📖 La multi-location (multitenancy)

```
QUESTION_4:
Les systèmes cloud native sont souvent « multi-locataires » — les données et les
calculs de plusieurs clients sont traités sur le MÊME matériel partagé.

1. Quels sont les avantages de la multi-location pour le fournisseur cloud ?
2. Quels sont les risques pour les clients ?
3. Le problème du « voisin bruyant » : de quoi s’agit-il, et comment un fournisseur
   de base de données pourrait-il l’atténuer ?
```

```
CORRECT_ANSWER_4:
1. Avantages pour le fournisseur cloud :
   - MEILLEURE UTILISATION : quand le client A est inactif, le client B peut utiliser
     ces ressources. Aucun matériel ne reste inutilisé.
   - SCALABILITÉ PLUS SIMPLE : ajouter de la capacité pour tous les clients d’un coup
     au lieu de provisionner client par client.
   - GESTION PLUS SIMPLE : un seul système à superviser, corriger et mettre à jour
     au lieu d’un par client.
   - COÛTS PLUS FAIBLES : les économies d’échelle sont répercutées sur les clients.

2. Risques pour les clients :
   - INTERFÉRENCES DE PERFORMANCE : la charge lourde d’un autre client
     pourrait ralentir vos requêtes (voisin bruyant).
   - SÉCURITÉ : un bug d’isolation pourrait faire fuiter des données entre locataires.
   - CONFORMITÉ : vos données pourraient se trouver sur la même machine physique que
     celles d’un concurrent ou de données d’un pays sous sanctions.
   - PRÉVISIBILITÉ : les performances peuvent varier selon l’activité des autres
     locataires (SLA plus difficiles à garantir).

3. Le problème du « voisin bruyant » :
   Définition : quand la charge d’un locataire consomme une part disproportionnée
   des ressources partagées (CPU, mémoire, E/S), dégradant les performances
   des autres locataires sur le même matériel.

   Atténuations :
   - ISOLATION DES RESSOURCES : limites strictes de CPU/mémoire par locataire (cgroups,
     isolation au niveau des VM)
   - ORDONNANCEMENT ÉQUITABLE : des ordonnanceurs de requêtes qui garantissent qu’aucun
     locataire ne monopolise le temps de calcul
   - LIMITATION DE DÉBIT : brider les locataires qui dépassent leur allocation
   - POOLS SÉPARÉS : les locataires prioritaires obtiennent du matériel dédié
   - CLASSIFICATION DES CHARGES : identifier et dé-prioriser automatiquement les
     requêtes lourdes

GRADING_RUBRIC:
- Doit définir correctement le voisin bruyant
- Doit lister au moins 2 avantages ET 2 risques
- Doit proposer au moins 2 stratégies d’atténuation
- Bonus : mentionner des technologies d’isolation précises (cgroups, VM)
```

---

## 🧪 Quiz de contrôle

### Q1 : Associer les architectures
```
QUESTION:
Associez chaque système à son style d’architecture :

Systèmes : PostgreSQL sur serveur physique, Snowflake, AWS Aurora, DuckDB,
Google BigQuery, ClickHouse auto-hébergé

Catégories :
- Traditionnelle (stockage+calcul couplés, auto-hébergée)
- Cloud native (stockage+calcul séparés)
- Mono-nœud (s’exécute sur une seule machine)
```

```
CORRECT_ANSWER:
Traditionnelle : PostgreSQL sur serveur physique, ClickHouse auto-hébergé
Cloud native : Snowflake, AWS Aurora, Google BigQuery
Mono-nœud : DuckDB

Remarques :
- DuckDB est une base analytique en mémoire, dans un seul processus (comme
  SQLite pour l’analytique)
- Aurora est cloud native car elle utilise une couche de stockage distribuée
  séparée (pas EBS)
- ClickHouse PEUT être cloud native (ClickHouse Cloud), mais un ClickHouse
  auto-hébergé est traditionnel

GRADING_RUBRIC:
- Les 6 doivent être correctement catégorisés
- Accepter « ClickHouse » dans l’une ou l’autre catégorie avec justification
```

### Q2 : Conception de système
```
QUESTION:
Vous concevez une base de données analytique cloud native. Un utilisateur soumet une
requête qui doit parcourir 50 Go de données stockées dans S3. Décrivez étape par étape
ce qui se passe, y compris les optimisations de performance que vous mettriez en place.
```

```
CORRECT_ANSWER:
Exécution étape par étape :

1. ANALYSE DE LA REQUÊTE : le moteur analyse et optimise la requête SQL.
   Il détermine quelles colonnes et quelles lignes sont nécessaires.

2. CONSULTATION DES MÉTADONNÉES : consulter un catalogue de métadonnées pour savoir quels
   fichiers S3 contiennent les données pertinentes (par ex. quels fichiers Parquet couvrent
   la plage de temps et les colonnes demandées).

3. PREDICATE PUSHDOWN : grâce aux statistiques stockées dans les en-têtes de fichiers
   (valeurs min/max par colonne et par fichier), ignorer les fichiers qui ne contiennent
   assurément aucune donnée correspondante. Cela peut réduire 50 Go à 10 Go.

4. ÉLAGAGE DES COLONNES : les données étant stockées en colonnes (Parquet),
   ne télécharger que les colonnes utiles à la requête, pas des lignes entières.
   Cela peut réduire 10 Go à 2 Go.

5. VÉRIFICATION DU CACHE LOCAL : vérifier si certains fichiers nécessaires sont déjà
   en cache sur le SSD local de l’instance de calcul. Si oui, éviter
   le téléchargement depuis S3.

6. TÉLÉCHARGEMENT PARALLÈLE : répartir les téléchargements restants entre
   plusieurs instances de calcul. Chaque instance télécharge et traite
   un sous-ensemble des données en parallèle.

7. TRAITEMENT LOCAL : chaque instance de calcul traite localement sa portion
   (filtrage, agrégation).

8. SHUFFLE/FUSION : les résultats de toutes les instances de calcul sont combinés
   (par ex. fusion d’agrégats partiels).

9. RENVOI DU RÉSULTAT : le résultat final est envoyé à l’utilisateur.

Optimisations de performance :
- Format de fichier : Parquet avec row groups et column chunks pour une lecture sélective
- Partitionnement : données partitionnées par date pour que les requêtes sur une plage
  de temps ignorent des partitions entières
- Clustering/tri : données triées au sein des partitions selon les colonnes
  fréquemment filtrées
- Cache : données chaudes en cache sur les SSD locaux
- Compression : les données en colonnes se compressent très bien (×10 à ×100)

GRADING_RUBRIC:
- Doit décrire l’étape de téléchargement depuis S3
- Doit mentionner le parallélisme entre instances de calcul
- Doit mentionner au moins 2 optimisations (predicate pushdown, élagage
  des colonnes, cache, partitionnement)
- Idée clé : l’objectif est de minimiser la quantité de données transférées
  de S3 vers le calcul
```

---

## 💡 À retenir

> **L’architecture cloud native sépare le stockage (stockage objet bon marché, durable et scalable comme S3) du calcul (instances élastiques et éphémères). Cette séparation permet une mise à l’échelle indépendante, une efficacité économique et de l’élasticité — mais introduit une dépendance au réseau et exige une optimisation soignée pour minimiser les transferts de données. C’est le changement d’architecture le plus important des systèmes de données modernes.**

---

→ [Module 7 : Systèmes distribués vs mono-nœud](./07-module-distributed-vs-single-node.md)
