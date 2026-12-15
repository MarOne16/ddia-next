---
book_pages: "44-47"
pdf_pages: "68-71"
---

# Module 6 : Fautes matérielles et logicielles

## 🎯 Objectif d’apprentissage
Estimer la fréquence des fautes matérielles à grande échelle, expliquer pourquoi la redondance fonctionne le mieux pour des fautes indépendantes, et comprendre pourquoi les fautes logicielles corrélées provoquent plus de défaillances que le matériel.

---

## 🎭 Situation : le cluster de stockage et la seconde intercalaire

Vous êtes dans l’équipe infrastructure d’une plateforme d’hébergement vidéo. Votre cluster de stockage compte **10 000 disques durs magnétiques** répartis sur 400 serveurs dans un seul datacenter. Votre manager vous demande :

> *« La finance veut savoir combien de remplacements de disques budgéter, et si nous avons vraiment besoin de garder 3 copies de chaque vidéo. Et notre plan de migration vers le cloud prévoit d’arrêter d’acheter des serveurs avec double alimentation et RAID. C’est fou ? »*

De son côté, une personne senior de l’équipe raconte une vieille histoire de guerre :

> *« Le 30 juin 2012, une seconde intercalaire est tombée et beaucoup d’applications Java se sont figées en même temps, à cause d’un bug du noyau Linux. Tous les serveurs de notre parc tournaient avec le même noyau. La redondance n’a servi à rien. »*

---

## 🤔 À VOUS — Estimez et décidez

```
QUESTION_1:
1. Environ 2 à 5 % des disques durs magnétiques tombent en panne chaque
   année. Combien de pannes de disque faut-il attendre par an et par
   jour dans un cluster de 10 000 disques ?
2. Garder plusieurs copies de chaque vidéo est-il justifié ? Quelle
   hypothèse rend la redondance efficace, et quand cesse-t-elle de
   tenir ?
3. Pourquoi une architecture cloud pourrait-elle raisonnablement cesser
   d’investir dans la double alimentation et le RAID pour chaque machine ?
```

```
CORRECT_ANSWER_1:
1. 2 à 5 % de 10 000 = 200 à 500 pannes par an, soit environ 0,5 à 1,4
   par jour. La règle empirique du livre : environ une panne de disque
   par jour. À cette échelle, la panne de disque fait partie du
   fonctionnement normal, ce n’est pas un événement exceptionnel.

2. Oui. Avec un disque qui meurt chaque jour, une copie unique garantit
   la perte de données. La redondance est la plus efficace quand les
   fautes sont INDÉPENDANTES (une faute ne rend pas une autre plus
   probable). Elle ne tient plus avec des fautes corrélées : une baie ou
   un datacenter entier privé de courant, un lot de disques issus de la
   même série de fabrication, un bug de firmware. Les copies doivent
   donc être réparties sur plusieurs baies ou zones de disponibilité,
   pas seulement sur plusieurs disques d’une même machine.

3. Les systèmes cloud cherchent moins à rendre chaque machine fiable
   qu’à tolérer, au niveau logiciel, la perte de machines, de baies ou
   de zones de disponibilité entières (une autre machine prend le
   relais). Dès lors qu’on survit à la perte d’une machine entière,
   investir dans la redondance de chaque machine rapporte moins. Bonus :
   cela permet aussi les mises à jour progressives (patcher et
   redémarrer un nœud à la fois sans interruption).

GRADING_RUBRIC:
- Doit calculer 200 à 500/an et environ une par jour
- Doit affirmer qu’à grande échelle les fautes matérielles sont routinières
- Doit nommer l’indépendance comme condition d’efficacité de la redondance
- Doit donner au moins un exemple de fautes corrélées
- Doit expliquer le passage de la redondance par machine à la tolérance
  aux fautes logicielle dans le cloud
- Bonus : mentionner les zones de disponibilité ou les mises à jour
  progressives
```

---

## 📖 La révélation : à grande échelle, les fautes matérielles sont normales

Les chiffres du livre :

| Composant | Taux de fautes (livre) |
|---|---|
| Disques durs magnétiques | ~2 à 5 % de pannes par an, soit ~1 panne/jour dans un cluster de 10 000 disques |
| SSD | ~0,5 à 1 % de pannes par an, mais des erreurs non corrigibles surviennent environ **une fois par an et par disque**, même sur des disques assez récents ; un taux d’erreur plus élevé que les disques magnétiques |
| CPU | ~**1 machine sur 1 000** a un cœur qui calcule occasionnellement un **résultat faux**, parfois sans planter |
| RAM | Même avec ECC, **plus de 1 % des machines** subissent une erreur non corrigible par an ; certains schémas d’accès peuvent inverser des bits |
| Alimentations, contrôleurs RAID, barrettes mémoire | Tombent aussi en panne, moins souvent que les disques |
| Datacenter entier | Coupure de courant, erreur de configuration réseau, incendie, inondation, séisme, voire une tempête solaire endommageant les réseaux électriques et les câbles sous-marins |

Sur un petit système, on peut en grande partie les ignorer tant qu’on sait remplacer le matériel défectueux. **Dans un grand système, les fautes matérielles font partie du fonctionnement normal.**

### Tolérer les fautes matérielles par la redondance

La première réponse est la redondance par composant : RAID, double alimentation, CPU remplaçables à chaud, batteries et groupes électrogènes. Elle peut faire tourner une machine pendant des années.

Mais **la redondance est la plus efficace quand les fautes sont indépendantes**, et l’expérience montre des **corrélations importantes** : des baies et des datacenters entiers tombent plus souvent qu’on ne le voudrait.

C’est pourquoi les **systèmes cloud** cherchent moins à rendre chaque machine fiable et tolèrent plutôt les **nœuds** défaillants au niveau logiciel. Les fournisseurs cloud utilisent des **zones de disponibilité** pour indiquer quelles ressources sont physiquement co-localisées (et donc susceptibles de tomber ensemble).

Un bonus de la tolérance à la perte de machines entières : les **mises à jour progressives** (rolling upgrades). Un système à serveur unique a besoin d’une interruption planifiée pour appliquer les correctifs de l’OS ; un système multi-nœuds peut redémarrer un nœud à la fois sans affecter les utilisateurs.

---

## 🔑 Concept critique : les fautes logicielles sont corrélées

Les fautes matérielles sont *en grande partie* indépendantes : si un disque tombe en panne, les autres iront probablement bien pendant un moment. **Les fautes logicielles sont souvent fortement corrélées**, parce que de nombreux nœuds exécutent le même logiciel et ont donc les mêmes bugs. Elles sont plus difficiles à anticiper et **causent beaucoup plus de défaillances** que les fautes matérielles non corrélées.

Les exemples du livre :

- **Un bug qui fait tomber tous les nœuds en même temps** : le blocage de la seconde intercalaire de 2012 ; un bug de firmware qui fait tomber tous les SSD de certains modèles après exactement **32 768 heures** de fonctionnement (moins de quatre ans), avec des données irrécupérables.
- **Un processus incontrôlé** qui épuise une ressource partagée (CPU, mémoire, disque, bande passante, threads), ou un bug de bibliothèque cliente qui génère bien plus de requêtes que prévu.
- **Une dépendance** qui ralentit, ne répond plus, ou renvoie des réponses corrompues.
- **Un comportement émergent** né de l’interaction entre systèmes, qui n’apparaît pas quand chacun est testé isolément.
- **Les défaillances en cascade** : un composant surchargé en ralentit un autre, qui en fait tomber un troisième.

Ces bugs restent souvent **dormants** jusqu’à ce qu’une circonstance inhabituelle révèle que le logiciel faisait sur son environnement une hypothèse habituellement vraie, mais pas toujours.

```
Hardware faults:  ✗ . . . . ✗ . . . . . . ✗ . . .     (scattered, independent → redundancy helps)
Software faults:  ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗ ✗     (same bug, same trigger, everywhere at once)
```

---

## 🤔 À VOUS — Se défendre contre les fautes corrélées

```
QUESTION_2:
Votre équipe gère 300 nœuds identiques. Listez quatre pratiques concrètes
qui réduisent le risque ou l’impact des fautes logicielles corrélées.
Pour chacune, dites quel type de faute logicielle du livre elle traite.

Note : le livre dit qu’il n’y a « pas de solution rapide ». Qu’est-ce que
cela implique pour la manière de présenter votre plan à la direction ?
```

```
CORRECT_ANSWER_2:
Pratiques du livre (quatre au choix, avec le type de faute traité) :
- Réfléchir soigneusement aux hypothèses et aux interactions dans le
  système → bugs dormants déclenchés par des circonstances inhabituelles,
  comportement émergent
- Tester en profondeur → bugs avant qu’ils n’atteignent tous les nœuds
- Isoler les processus (limites de ressources par processus/conteneur)
  → processus incontrôlés qui épuisent des ressources partagées
- Laisser les processus planter et redémarrer → états transitoires
  incorrects
- Éviter les boucles de rétroaction comme les tempêtes de tentatives →
  défaillances en cascade
- Mesurer, surveiller et analyser le comportement en production →
  dépendances lentes ou défaillantes, comportement émergent

Autres pratiques raisonnables : déploiements progressifs/canary pour
qu’une mauvaise version n’atteigne pas les 300 nœuds d’un coup ;
timeouts et disjoncteurs pour les dépendances.

Implication : « beaucoup de petites choses peuvent aider », mais aucun
outil unique n’élimine les fautes logicielles systématiques. Le plan doit
être présenté comme une réduction continue du risque à travers de
nombreuses pratiques, pas comme une correction ponctuelle.

GRADING_RUBRIC:
- Au moins quatre pratiques valables, chacune associée à un type de
  faute logicielle
- Doit inclure au moins deux pratiques citées dans le livre
- Doit reconnaître qu’il n’y a pas de solution miracle
- Bonus : les déploiements progressifs comme moyen de casser la
  corrélation (tous les nœuds n’exécutent pas la nouvelle version en
  même temps)
- Bonus : relier les tempêtes de tentatives au module 2
```

---

## 🧪 Quiz de contrôle

### Q1 : Des réponses fausses silencieuses
```
QUESTION:
Le livre mentionne qu’environ 1 machine sur 1 000 a un cœur CPU qui
calcule occasionnellement un résultat faux, parfois sans planter.
Pourquoi ce type de faute est-il plus dangereux qu’un plantage, et que
peut faire un système de données ?
```
```
CORRECT_ANSWER:
Un plantage est visible : le monitoring le voit et la bascule se
déclenche. Un résultat faux silencieux est invisible : le programme
continue de tourner et renvoie des données corrompues, qui peuvent être
stockées, répliquées sur toutes les copies et propagées aux systèmes en
aval avant que quiconque ne s’en aperçoive. La redondance n’aide pas si
la valeur fausse est fidèlement répliquée.

Atténuations : sommes de contrôle de bout en bout sur les données,
vérification des résultats (recalcul ou comparaison entre machines pour
les calculs critiques), détection et mise en quarantaine des machines aux
cœurs défectueux, et sauvegardes ou historique immuable pour pouvoir
réparer les données corrompues.

GRADING_RUBRIC:
- Doit expliquer qu’une corruption silencieuse n’est pas détectée comme
  un plantage
- Doit mentionner que la corruption peut se propager (réplication,
  données dérivées)
- Doit proposer au moins une atténuation (sommes de contrôle,
  vérification, sauvegardes)
```

### Q2 : Corrélée ou indépendante ?
```
QUESTION:
Classez chaque faute comme plutôt INDÉPENDANTE ou probablement CORRÉLÉE,
et expliquez :
a) Un SSD d’un serveur signale une erreur de lecture non corrigible
b) Tous les SSD d’un modèle cessent de fonctionner après 32 768 heures
c) Une fuite mémoire dans la dernière version de votre service d’API
d) Une coupure de courant dans la zone de disponibilité us-east-1a
e) Une carte réseau tombe en panne dans un serveur
```
```
CORRECT_ANSWER:
a) Indépendante : une erreur matérielle aléatoire sur un disque.
b) Corrélée : un bug de firmware touche tous les disques de ce modèle au
   même moment (même âge, même logiciel).
c) Corrélée : chaque nœud qui exécute la version a la même fuite et
   manquera de mémoire à peu près au même moment.
d) Corrélée : tout ce qui est dans cette zone tombe ensemble (c’est
   pour cela que les zones de disponibilité existent).
e) Indépendante : la panne d’un seul composant.

GRADING_RUBRIC:
- a et e indépendantes ; b, c et d corrélées
- Doit justifier b et c par « le même logiciel/firmware partout »
- Doit justifier d par la co-localisation physique
```

### Q3 : Les mises à jour progressives
```
QUESTION:
Expliquez ce qu’est une mise à jour progressive (rolling upgrade) et
pourquoi un système à serveur unique ne peut pas en faire. Quel est le
lien avec la tolérance aux fautes ?
```
```
CORRECT_ANSWER:
Une mise à jour progressive patche ou met à niveau un système
multi-nœuds un nœud à la fois : on retire un nœud, on le met à jour/le
redémarre, on le remet en service, puis on passe au suivant. Le service
reste disponible parce que les autres nœuds continuent de servir.

Un système à serveur unique n’a rien pour prendre le relais pendant que
son unique machine redémarre, il lui faut donc une interruption
planifiée (par ex. pour les correctifs de sécurité de l’OS).

Lien : un système capable de tolérer la perte d’une machine entière (une
faute) peut aussi tolérer qu’on mette *volontairement* une machine hors
ligne. Les mêmes mécanismes qui gèrent les plantages permettent la
maintenance sans interruption. C’est un avantage opérationnel de la
tolérance aux fautes.

GRADING_RUBRIC:
- Doit définir la mise à jour progressive (un nœud à la fois, sans
  interruption)
- Doit expliquer pourquoi un serveur unique a besoin d’une interruption
  planifiée
- Doit relier cela à la tolérance à la perte d’une machine
```

---

## 💡 À retenir

> **À grande échelle, les fautes matérielles sont routinières mais en grande partie indépendantes, donc la redondance les gère ; les fautes logicielles sont corrélées parce que chaque nœud exécute les mêmes bugs, ce qui les rend plus difficiles à anticiper et bien plus susceptibles de faire tomber tout le système.**

---

## 🔗 Et ensuite

Les machines ne sont pas la seule source de fautes. Les personnes qui construisent et exploitent les systèmes le sont aussi, et la façon dont nous réagissons à leurs erreurs compte.

→ [Module 7 : L’humain et la fiabilité](./07-module-humans-and-reliability.md)
