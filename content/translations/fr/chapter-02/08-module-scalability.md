---
book_pages: "49-52"
pdf_pages: "73-76"
---

# Module 8 : Scalabilité

## 🎯 Objectif d’apprentissage
Décrire précisément la charge, poser les bonnes questions de scalabilité au lieu de « est-ce scalable ? », comparer les architectures à mémoire partagée, à disque partagé et sans partage, et appliquer les principes du livre pour passer à l’échelle sans sur-ingénierie.

---

## 🎭 Situation : le débat d’architecture en phase d’amorçage

Vous êtes le deuxième ingénieur d’une startup B2B de prise de rendez-vous. Vous avez **40 clients payants**, environ **1 500 utilisateurs actifs par jour**, et **35 requêtes par seconde** au pic. Tout tourne sur une seule instance PostgreSQL (8 vCPU, 32 Go de RAM) à environ **15 % de CPU**.

Votre cofondateur revient d’une conférence :

> *« Il faut être prêts pour la montée en charge. Je veux Kubernetes, Cassandra, Kafka entre chaque service, et de l’autoscaling partout. Si on devient viraux, je ne veux pas être le prochain Friendster. »*

La CEO vous demande :

> *« Notre système actuel est-il scalable ou pas ? Réponds-moi juste par oui ou non. »*

---

## 🤔 À VOUS — Oui ou non ?

```
QUESTION_1:
1. Pourquoi « notre système est-il scalable, oui ou non ? » est-elle la
   mauvaise question ? Reformulez-la avec les questions que le livre
   suggère de poser.
2. La startup doit-elle adopter dès maintenant l’architecture du
   cofondateur ? Argumentez avec le raisonnement du livre sur les
   produits en phase de démarrage.
3. Que mesureriez-vous aujourd’hui pour savoir quand commencer à vous
   préoccuper de la montée en charge ?
```

```
CORRECT_ANSWER_1:
1. La scalabilité n’est pas une étiquette unidimensionnelle ; dire « X
   est scalable » ou « Y ne passe pas à l’échelle » n’a pas de sens.
   De meilleures questions :
   - Si le système croît d’une manière particulière, quelles sont nos
     options pour faire face à cette croissance ?
   - Comment ajouter des ressources de calcul pour absorber la charge
     supplémentaire ?
   - D’après les projections de croissance actuelles, quand
     atteindrons-nous les limites de notre architecture actuelle ?

2. Non. Pour un nouveau produit avec peu d’utilisateurs, l’objectif
   prioritaire est de garder le système simple et flexible pour pouvoir
   adapter les fonctionnalités à mesure qu’on comprend les besoins des
   clients. Se soucier d’une montée en charge hypothétique est
   contre-productif : au mieux c’est un effort gaspillé et une
   optimisation prématurée, au pire cela enferme dans une conception
   rigide plus difficile à faire évoluer. À 35 req/s et 15 % de CPU, une
   instance PostgreSQL a énormément de marge. Un système de 5 services
   est plus simple qu’un système de 50.

3. Décrire la charge actuelle : requêtes par seconde au pic, ratio
   lectures/écritures, croissance des données par jour, nombre
   d’éléments par client (par ex. rendez-vous par agenda), plus les
   temps de réponse p50/p99 et l’utilisation des ressources. Suivre la
   tendance de croissance pour projeter quand l’architecture actuelle
   atteindra ses limites. Si le produit réussit, on découvrira où sont
   les goulots d’étranglement et selon quelles dimensions il faut
   passer à l’échelle.

GRADING_RUBRIC:
- Doit rejeter « scalable oui/non » comme dénué de sens et donner au
  moins deux des trois questions du livre
- Doit argumenter contre la mise à l’échelle prématurée avec le
  raisonnement du livre (simplicité/flexibilité, effort gaspillé,
  enfermement dans une conception rigide)
- Doit proposer des métriques de charge concrètes et des percentiles de
  temps de réponse à surveiller
- Bonus : remarquer qu’on ne découvre les vrais goulots qu’une fois que
  la charge augmente réellement
- Pénalité : recommander la pile distribuée pour 35 req/s
```

---

## 📖 La révélation : la scalabilité concerne une croissance précise

La **scalabilité** est la capacité d’un système à faire face à une charge accrue. Kleppmann reconnaît le conseil courant « Vous n’êtes ni Google ni Amazon. Arrêtez de vous soucier de l’échelle et utilisez une base relationnelle », et dit que sa pertinence **dépend de l’application**.

### Étape 1 : comprendre la charge

Le plus souvent une mesure de débit : requêtes par seconde, Go de nouvelles données par jour, paniers validés par heure. Parfois un **pic** : le nombre d’utilisateurs connectés simultanément. Et souvent d’autres statistiques façonnent les schémas d’accès : **ratio lectures/écritures**, **taux de succès du cache**, **nombre d’éléments par utilisateur** (les abonnés dans l’étude de cas). Parfois c’est la moyenne qui compte, parfois quelques cas extrêmes dominent.

### Étape 2 : se demander ce qui se passe quand elle augmente

Deux façons de voir les choses :
- Augmenter la charge en gardant les ressources fixes : **comment les performances évoluent-elles ?**
- Augmenter la charge : **de combien faut-il augmenter les ressources pour garder les performances inchangées ?**

L’objectif est généralement de rester dans le SLA tout en minimisant le coût.

### Scalabilité linéaire

Si doubler les ressources permet de traiter deux fois plus de charge à performance égale, on parle de **scalabilité linéaire**, et c’est une bonne chose. Parfois on fait mieux que linéaire (économies d’échelle, meilleure répartition des pics). Bien plus souvent, **le coût croît plus vite que linéairement**, par exemple parce qu’une écriture peut demander plus de travail quand il y a plus de données, même si la requête a la même taille.

---

## 🔑 Concept critique : trois architectures pour ajouter des ressources

| Architecture | Ce que c’est | Forces | Limites |
|---|---|---|---|
| **Mémoire partagée** (scalabilité verticale, scaling up) | Une machine plus grosse : plus de cœurs, de RAM, de disque ; les threads partagent la RAM | Simple ; pas de problèmes de systèmes distribués | Le coût croît plus vite que linéairement (2× le matériel coûte bien plus que 2×), et à cause des goulots, elle ne traitera pas 2× la charge |
| **Disque partagé** | Plusieurs machines avec leurs propres CPU et RAM, partageant une baie de disques via un réseau rapide (NAS/SAN) | Traditionnel pour les entrepôts de données sur site | La contention et le coût du verrouillage limitent la scalabilité |
| **Sans partage** (shared-nothing, scalabilité horizontale, scaling out) | De nombreux nœuds, chacun avec ses CPU, RAM et disques ; coordination logicielle via un réseau classique | Potentiel de scalabilité linéaire, matériel au meilleur rapport prix/performance, capacité facile à ajuster, tolérance aux fautes entre datacenters et régions | Exige un **sharding** explicite (chapitre 7) et apporte toute la complexité des systèmes distribués (chapitre 9) |

Notez que les cœurs CPU individuels ne deviennent plus significativement plus rapides ; la scalabilité verticale signifie *plus* de cœurs, pas des cœurs plus rapides.

Certaines **bases de données cloud native** séparent le stockage et le calcul : plusieurs nœuds de calcul partagent un service de stockage. Cela ressemble au disque partagé mais en évite les problèmes de scalabilité, car le service de stockage expose une **API spécialisée conçue pour la base de données** au lieu d’un système de fichiers (NAS) ou d’un périphérique bloc (SAN) génériques.

---

## 🤔 À VOUS — Même débit, systèmes différents

```
QUESTION_2:
Deux équipes disent toutes deux devoir traiter « 100 Mo/seconde » :
- Équipe A : une API qui reçoit 100 000 requêtes par seconde, de 1 ko
  chacune
- Équipe B : un système d’ingestion vidéo qui reçoit 3 envois par minute,
  de 2 Go chacun

1. Pourquoi leurs architectures seraient-elles très différentes ?
2. Le livre dit qu’il faudra probablement repenser l’architecture à
   chaque ordre de grandeur de charge supplémentaire. Qu’est-ce que cela
   implique sur l’horizon de planification de l’équipe A ?
3. Énoncez les deux principes généraux de scalabilité du livre.
```

```
CORRECT_ANSWER_2:
1. Même débit de données (100 Mo/s), profils de charge totalement
   différents. L’équipe A est dominée par le coût par requête : gestion
   des connexions, analyse des requêtes, nombreuses petites
   lectures/écritures, percentiles de temps de réponse pour 100 000
   minuscules requêtes. Il lui faut beaucoup de gestionnaires de requêtes
   et des recherches rapides. L’équipe B est dominée par le transfert de
   gros volumes : grandes écritures séquentielles, envois reprenables,
   bande passante de stockage et stockage objet ; le coût par requête est
   négligeable. Il n’existe pas d’architecture scalable générique et
   universelle (la « sauce magique de la scalabilité »).

2. Une architecture adaptée à un niveau de charge a peu de chances de
   supporter 10 fois cette charge, et les besoins évoluent, donc il
   vaut rarement la peine de planifier les besoins de scalabilité à
   plus d’un ordre de grandeur. L’équipe A devrait concevoir pour
   ~1 000 000 req/s au maximum, pas 100×.

3. Principes :
   - Découper le système en composants plus petits pouvant fonctionner
     de manière largement indépendante (l’idée derrière les
     microservices, le sharding, le traitement de flux et le sans
     partage). La difficulté est de savoir où tracer la frontière entre
     ce qui doit rester ensemble et ce qui doit être séparé.
   - Ne pas rendre les choses plus compliquées que nécessaire. Si une
     base mono-machine fait l’affaire, elle est probablement préférable
     à un montage distribué compliqué. L’autoscaling, c’est séduisant,
     mais avec une charge prévisible, une mise à l’échelle manuelle peut
     réserver moins de surprises opérationnelles. Les bonnes
     architectures sont un mélange pragmatique.

GRADING_RUBRIC:
- Doit expliquer qu’un même débit peut cacher des caractéristiques de
  charge très différentes (nombre de requêtes vs taille des données)
- Doit mentionner qu’il n’existe pas d’architecture scalable générique
  (« sauce magique de la scalabilité »)
- Doit dire de ne pas planifier à plus d’environ un ordre de grandeur
- Doit énoncer les deux principes (composants indépendants ; éviter la
  complexité inutile)
- Bonus : souligner la difficulté de tracer les frontières des composants
```

---

## 🧪 Quiz de contrôle

### Q1 : Décrire la charge
```
QUESTION:
Pour l’étude de cas du réseau social (module 1), listez quatre
paramètres de charge qui comptent pour la scalabilité, dont au moins un
qui N’EST PAS un simple chiffre de débit.
```
```
CORRECT_ANSWER:
Exemples :
- Posts par seconde (moyenne 5 800, pics à 150 000) : débit
- Lectures de fils par seconde : débit
- Nombre d’utilisateurs connectés simultanément (10 millions) : une
  valeur de pic
- Distribution du nombre d’abonnés par utilisateur (moyenne 200, mais
  des célébrités à plus de 100 M) : éléments par utilisateur, où les cas
  extrêmes dominent
- Ratio lectures de fils / posts (ratio lectures/écritures)
- Taux de succès du cache des fils

GRADING_RUBRIC:
- Quatre paramètres valables
- Au moins une caractéristique qui n’est pas un débit (distribution des
  abonnés par utilisateur, ratio lectures/écritures, taux de succès,
  pic de simultanéité)
- Bonus : remarquer que les extrêmes de la distribution des abonnés (les
  célébrités) pilotent la conception plus que la moyenne
```

### Q2 : Monter en gamme ou ajouter des nœuds ?
```
QUESTION:
Votre primaire PostgreSQL est à 70 % de CPU sur une machine à 16 cœurs,
la charge croît d’environ 30 % par an, et les données tiennent
confortablement sur un disque. Commenceriez-vous par une scalabilité
verticale ou horizontale ? Justifiez avec les compromis du livre.
```
```
CORRECT_ANSWER:
D’abord la scalabilité verticale : passer à une instance plus grosse
(par ex. 32 ou 64 cœurs). Raisons :
- Le système reste simple : pas de sharding, pas de complexité de
  système distribué. Le principe du livre : si une base mono-machine
  fait l’affaire, elle est probablement préférable.
- Avec 30 % de croissance par an, une ou deux tailles de machine au-dessus
  donnent plusieurs années de marge, et il ne faut pas planifier à plus
  d’un ordre de grandeur.

Compromis à reconnaître :
- Le coût croît plus vite que linéairement pour les machines haut de
  gamme, et une machine 2× ne traitera pas forcément 2× la charge à
  cause des goulots.
- Il existe un plafond : la plus grosse machine disponible.
- La tolérance aux fautes exige quand même des répliques (une machine
  unique est un SPOF).

La scalabilité horizontale (sans partage) se justifierait si la
croissance était bien plus rapide, si les données dépassaient une
machine, ou s’il fallait une tolérance aux fautes inter-régions.

GRADING_RUBRIC:
- Les deux choix sont acceptés s’ils sont bien justifiés, mais la
  scalabilité verticale est la réponse attendue pour ce scénario
- Doit mentionner la simplicité d’une machine unique vs le sharding et la
  complexité distribuée
- Doit mentionner le coût super-linéaire / le plafond de la scalabilité
  verticale
- Bonus : séparer la tolérance aux fautes (répliques) de la scalabilité
```

### Q3 : Disque partagé vs stockage cloud native
```
QUESTION:
Certaines bases cloud native permettent à plusieurs nœuds de calcul de
partager un même service de stockage. En quoi est-ce différent d’une
architecture traditionnelle à disque partagé (NAS/SAN), et pourquoi
cela passe-t-il mieux à l’échelle ?
```
```
CORRECT_ANSWER:
Le disque partagé traditionnel expose à plusieurs machines une
abstraction générique de système de fichiers (NAS) ou de périphérique
bloc (SAN) ; la contention et le coût du verrouillage limitent sa
scalabilité.

La séparation cloud native du stockage et du calcul utilise un service
de stockage doté d’une API spécialisée, conçue pour les besoins
spécifiques de la base de données (et non une interface générique de
fichiers ou de blocs). Cela lui permet d’éviter les problèmes de
verrouillage et de contention des anciens systèmes à disque partagé tout
en laissant les nœuds de calcul partager les données.

GRADING_RUBRIC:
- Doit dire que le disque partagé traditionnel est limité par la
  contention et le verrouillage
- Doit dire que le stockage cloud native offre une API propre à la base
  de données plutôt qu’un système de fichiers/périphérique bloc
- Bonus : faire le lien avec la « séparation du stockage et du calcul »
  (chapitre 1)
```

---

## 💡 À retenir

> **La scalabilité n’est pas une propriété oui/non : décrivez précisément votre charge, demandez-vous comment ajouter des ressources quand elle croît d’une manière donnée, ne planifiez pas à plus d’un ordre de grandeur, et préférez l’architecture la plus simple (souvent une seule machine) tant qu’une croissance mesurée ne prouve pas que vous avez besoin du sharding et de la complexité du sans partage.**

---

## 🔗 Et ensuite

La montée en charge est un problème de croissance. La maintenabilité est le problème du long terme : l’essentiel du coût d’un système vient après sa mise en service.

→ [Module 9 : Maintenabilité : exploitabilité, simplicité, évolutivité](./09-module-maintainability.md)
