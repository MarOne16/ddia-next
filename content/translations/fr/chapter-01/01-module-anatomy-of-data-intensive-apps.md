---
book_pages: "25-27"
pdf_pages: "25-27"
---

# Module 1 : L’anatomie des applications à forte intensité de données

## 🎯 Objectif d’apprentissage
Comprendre les 5 briques fondamentales de toute application à forte intensité de données, et savoir quelle brique résout quel problème.

---

## 🎭 Situation : votre premier jour en tant que CTO

Vous venez de rejoindre une startup e-commerce en pleine croissance comme nouveau CTO. Le CEO vous prend à part :

> *« Nous avons 50 000 utilisateurs actifs par jour. Ils parcourent les produits, passent des commandes, recherchent des articles, et nous leur envoyons chaque matin des e-mails de recommandation basés sur leur historique de navigation. Notre système est un vrai chantier — tout tourne sur une seule base PostgreSQL et ça s’effondre. J’ai besoin que vous repensiez l’architecture. De quels systèmes avons-nous besoin ? »*

---

## 🤔 À VOUS — Avant de lire la suite

```
QUESTION_1:
Réfléchissez à cette application e-commerce. Listez tous les types
d’opérations sur les données qui ont lieu :
- Parcourir les produits (quel type d’accès aux données ?)
- Passer des commandes (quel type d’accès aux données ?)
- Rechercher des articles (quel type d’accès aux données ?)
- E-mails de recommandation du matin (quel type d’accès aux données ?)
- Vitesse de chargement des pages produit (quel problème cela résout-il ?)

Pour chacun, quel type de système serait le plus adapté ?
Écrivez vos réponses avant de faire défiler.
```

```
CORRECT_ANSWER_1:
- Parcourir les produits → BASE DE DONNÉES (lecture des fiches produit par ID/catégorie)
- Passer des commandes → BASE DE DONNÉES (écriture des commandes, mise à jour du stock)
- Rechercher des articles → INDEX DE RECHERCHE (recherche plein texte, filtres, facettes)
- E-mails de recommandation du matin → TRAITEMENT PAR LOTS (analyse périodique
  de l’historique de navigation pour générer des recommandations)
- Vitesse de chargement des pages produit → CACHE (stockage en mémoire des données
  produit fréquemment consultées pour un accès rapide)

De plus, si l’on veut des fonctionnalités temps réel (par ex. « 3 personnes
regardent cet article en ce moment »), il faudrait du TRAITEMENT DE FLUX.

GRADING_RUBRIC:
- Attribuer des points pour l’identification d’au moins 3 types de systèmes distincts
- Idée clé : une seule base de données NE PEUT PAS servir efficacement tous ces usages
- Bonus : mentionner que la recherche nécessite des index inversés, pas des B-trees
- Bonus : reconnaître la distinction lots vs flux
- Idée fausse fréquente : « PostgreSQL sait faire de la recherche plein texte » — oui, mais
  les moteurs dédiés comme Elasticsearch gèrent bien mieux les facettes, le classement
  et la tolérance aux fautes de frappe à grande échelle
```

---

## 📖 La révélation : cinq briques de base

Kleppmann identifie **cinq briques standard** dont sont composées les applications à forte intensité de données :

![Les cinq briques de base des applications à forte intensité de données](./assets/data_system_building_blocks.png)

### 1. 🗄️ Bases de données
**Rôle :** stocker des données pour que vous (ou une autre application) puissiez les retrouver plus tard.

*Dans notre exemple e-commerce :* le catalogue produits, les comptes utilisateurs, l’historique des commandes — la « source de vérité » de toutes les données métier.

### 2. ⚡ Caches
**Rôle :** mémoriser le résultat d’une opération coûteuse pour accélérer les lectures.

*Dans notre exemple e-commerce :* quand 10 000 utilisateurs arrivent simultanément sur la page d’accueil, vous ne voulez pas interroger la base de données pour la liste « Top 10 des produits » à chaque fois. Un cache (comme Redis) stocke le résultat et le sert en quelques microsecondes.

### 3. 🔍 Index de recherche
**Rôle :** permettre aux utilisateurs de rechercher des données par mot-clé ou de les filtrer de diverses façons.

*Dans notre exemple e-commerce :* quand un utilisateur tape « chaussures de running bleues taille 42 », il vous faut un index inversé capable de gérer la recherche plein texte, les facettes (couleur, taille, marque) et la correspondance approximative.

### 4. 📡 Traitement de flux
**Rôle :** traiter les événements et les changements de données dès qu’ils se produisent.

*Dans notre exemple e-commerce :* quand un utilisateur ajoute un article à son panier, vous pourriez vouloir mettre à jour immédiatement ses recommandations, déclencher un e-mail de panier abandonné s’il part, ou actualiser en temps réel le fil des « produits tendance ».

### 5. ⏰ Traitement par lots
**Rôle :** analyser périodiquement une grande quantité de données accumulées.

*Dans notre exemple e-commerce :* chaque matin à 3 h, traiter toutes les données de navigation de la veille pour générer des e-mails de recommandation personnalisés pour chaque utilisateur.

---

## 🤔 À VOUS — Réflexion approfondie

```
QUESTION_2:
Vous construisez une plateforme de réseau social (pensez à Twitter/X). Associez
chacune de ces fonctionnalités à la ou aux briques nécessaires :

a) Un utilisateur publie un tweet → quelle(s) brique(s) ?

b) Un utilisateur recherche des tweets sur « IA » → quelle(s) brique(s) ?

c) Un utilisateur voit sa timeline (tweets des personnes qu’il suit) → quelle(s) brique(s) ?

d) La barre latérale « Tendances » → quelle(s) brique(s) ?

e) Les recommandations « Vous aimeriez peut-être suivre… » → quelle(s) brique(s) ?

Expliquez votre raisonnement pour chacune.
```

```
CORRECT_ANSWER_2:
a) Un utilisateur publie un tweet → BASE DE DONNÉES (stocker le tweet) + TRAITEMENT DE FLUX
   (diffuser le tweet dans les timelines des abonnés en temps réel, mettre à jour
   l’index de recherche, mettre à jour les compteurs de tendances)

b) Un utilisateur recherche des tweets sur « IA » → INDEX DE RECHERCHE (recherche plein
   texte avec classement par fraîcheur et engagement)

c) Un utilisateur voit sa timeline → CACHE (timeline pré-calculée stockée en mémoire
   pour des lectures rapides) + BASE DE DONNÉES (repli en cas d’absence dans le cache)

d) Barre « Tendances » → TRAITEMENT DE FLUX (comptage en temps réel de la fréquence
   des hashtags sur des fenêtres temporelles glissantes) + CACHE (stocker la liste
   des tendances actuelles)

e) « Vous aimeriez peut-être suivre… » → TRAITEMENT PAR LOTS (tâche nocturne analysant
   le graphe social et les schémas d’engagement) OU TRAITEMENT DE FLUX (mise à jour
   des recommandations à mesure que le comportement de l’utilisateur change)

GRADING_RUBRIC:
- Idée clé : la plupart des fonctionnalités nécessitent PLUSIEURS briques travaillant ensemble
- La timeline est l’exemple classique : elle utilise base de données + cache + traitement de flux
- Les tendances nécessitent du traitement de flux car elles évoluent en temps réel
- Les recommandations peuvent être en lots OU en flux selon les exigences de latence
- Idée fausse fréquente : penser qu’une seule base de données gère tout
- Bonus : mentionner le « fan-out » pour la diffusion des tweets
```

---

## 🔑 Concept critique : le problème de la colle

Voici ce sur quoi Kleppmann insiste et que beaucoup d’ingénieurs ratent :

> Le vrai défi n’est pas de choisir chaque brique individuellement — c’est de **les coller ensemble** avec du code applicatif.

Quand vous avez une base de données ET un cache ET un index de recherche, vous devez les garder tous synchronisés. Quand le prix d’un produit change dans la base de données :
- Le cache doit être invalidé ou mis à jour
- L’index de recherche doit être réindexé
- Tous les rapports calculés par lots deviennent obsolètes

**C’est le problème de « l’intégration des données », et c’est le thème central de tout ce livre.**

---

## 🤔 À VOUS — Le défi de l’intégration

```
QUESTION_3:
Un utilisateur change son nom d’utilisateur sur votre réseau social. Listez chaque
système qui doit être mis à jour et ce qui pourrait mal tourner si l’un d’eux
est oublié ou mis à jour en retard.

Pensez-y : que se passe-t-il si le cache affiche encore l’ancien nom ?
Et si l’index de recherche n’a pas été mis à jour ? Et si la recommandation
calculée hier par lots a été générée avec l’ancien nom ?
```

```
CORRECT_ANSWER_3:
Systèmes à mettre à jour :
1. BASE DE DONNÉES : mettre à jour la table users (c’est la source de vérité)
2. CACHE : invalider/mettre à jour les profils utilisateur en cache, les timelines
   affichant les publications de cet utilisateur, les listes d’abonnés
3. INDEX DE RECHERCHE : réindexer toutes les publications de cet utilisateur pour que
   les recherches affichent le nouveau nom
4. TRAITEMENT DE FLUX : émettre un événement « username_changed » pour que les
   systèmes en aval puissent réagir
5. Toutes les données DÉRIVÉES/DÉNORMALISÉES : si les tweets stockent le nom de
   l’auteur (dénormalisé), il faut aussi les mettre à jour

Ce qui pourrait mal tourner :
- Le cache affiche l’ancien nom → l’utilisateur voit son ancien nom sur certaines
  pages et le nouveau sur d’autres (incohérence)
- Index de recherche non mis à jour → chercher le nouveau nom ne renvoie aucun
  résultat ; l’ancien nom renvoie encore des résultats
- La tâche par lots a utilisé l’ancien nom → les e-mails de recommandation
  s’adressent à l’utilisateur avec son ancien nom (gênant mais pas critique)
- Données dénormalisées non mises à jour → les autres utilisateurs voient l’ancien
  nom sur les interactions passées

La tension fondamentale : on veut de la cohérence (tout mis à jour d’un coup),
mais dans un système distribué, les mises à jour se propagent à des vitesses différentes.

GRADING_RUBRIC:
- Doit identifier au moins 3 systèmes à mettre à jour
- Doit décrire au moins 2 scénarios d’échec concrets
- Idée clé : c’est un problème de COHÉRENCE DES DONNÉES entre plusieurs systèmes
- Bonus : mentionner la cohérence à terme (eventual consistency) comme réalité pratique
- Bonus : mentionner l’approche événementielle (émettre un événement, laisser chaque
  système le consommer)
```

---

## 🧪 Quiz de contrôle

### Q1 : Intensif en données vs intensif en calcul
```
QUESTION:
Quelle est la différence clé entre une application « à forte intensité de données »
et une application « à forte intensité de calcul » ? Donnez un exemple de chacune.
```
```
CORRECT_ANSWER:
- FORTE INTENSITÉ DE DONNÉES : le défi principal est le volume, la complexité et la
  vitesse de changement des données (stockage, récupération, cohérence).
  Exemple : Netflix (servir des millions d’utilisateurs, personnalisation, gestion
  du catalogue, historique de visionnage).

- FORTE INTENSITÉ DE CALCUL : le défi principal est la puissance brute du processeur
  (calcul parallèle). Exemple : les prévisions météo (résoudre des équations
  mathématiques complexes sur une grille de points de données atmosphériques).

La distinction compte car les applications à forte intensité de données se préoccupent
du stockage, du cache, de la cohérence et de la disponibilité, tandis que les
applications à forte intensité de calcul cherchent à paralléliser un unique gros calcul.

GRADING_RUBRIC:
- Doit définir correctement les deux termes
- Doit donner un exemple raisonnable pour chacun
- Idée fausse fréquente : « Big data = intensif en calcul » — Non ! Le big data
  est généralement intensif en données
```

### Q2 : Frontend vs backend
```
QUESTION:
Kleppmann affirme que « les plus grands défis d’infrastructure de données se situent
généralement dans le backend ». Pourquoi ? Qu’est-ce qui rend le backend
fondamentalement plus difficile que le frontend du point de vue des données ?
```
```
CORRECT_ANSWER:
Le frontend n’a besoin de gérer les données que d’UN SEUL utilisateur à la fois. Le
backend gère les données pour le compte de TOUS les utilisateurs simultanément. Le
backend doit donc gérer :
- La concurrence (plusieurs utilisateurs lisent/écrivent en même temps)
- La cohérence (garantir que tous les utilisateurs voient des données cohérentes)
- La disponibilité (le service doit être accessible à tous les utilisateurs)
- L’échelle (les données croissent avec le nombre d’utilisateurs)
- La durabilité (les données ne doivent pas être perdues)

Un frontend peut se permettre d’être sans état (il oublie tout après chaque
chargement de page), mais le backend doit conserver l’état à travers toutes les requêtes.

GRADING_RUBRIC:
- Doit identifier la distinction « un utilisateur vs tous les utilisateurs »
- Doit mentionner au moins 2 éléments parmi : concurrence, cohérence, disponibilité, échelle
- Bonus : mentionner que le backend est généralement sans état (code applicatif),
  l’état étant poussé dans l’infrastructure de données
```

### Q3 : Exercice d’association
```
QUESTION:
Associez chaque fonctionnalité réelle à sa brique principale :

1. Les suggestions d’autocomplétion de Google pendant la saisie
2. Votre banque qui affiche le solde de votre compte
3. Le « Wrapped » de Spotify (bilan annuel d’écoute)
4. Amazon qui affiche « Plus que 3 en stock ! »
5. Le filtre anti-spam de Gmail

Options : Base de données, Cache, Index de recherche, Traitement de flux, Traitement par lots
```
```
CORRECT_ANSWER:
1. Autocomplétion Google → INDEX DE RECHERCHE (correspondance par préfixe sur un index
   pré-construit) + CACHE (les requêtes fréquentes sont mises en cache)
2. Solde bancaire → BASE DE DONNÉES (requête ponctuelle : lire le solde par ID de compte)
3. Spotify Wrapped → TRAITEMENT PAR LOTS (agrégation annuelle de toutes les données d’écoute)
4. « Plus que 3 en stock ! » → BASE DE DONNÉES (quantité en stock actuelle)
   OU TRAITEMENT DE FLUX (si mis à jour en temps réel au fil des commandes)
   + CACHE (pour éviter d’interroger la base à chaque affichage de page)
5. Filtre anti-spam Gmail → TRAITEMENT PAR LOTS (entraînement du modèle de ML sur des
   données étiquetées) + TRAITEMENT DE FLUX (application du modèle en temps réel
   aux e-mails entrants)

GRADING_RUBRIC:
- Accepter toute association raisonnable avec une bonne justification
- Les éléments 4 et 5 impliquent légitimement plusieurs briques — accorder
  un bonus si c’est reconnu
- Idée clé : les fonctionnalités réelles combinent presque toujours plusieurs briques
- Idée fausse fréquente : penser que les caches ne servent qu’aux pages web
```

---

## 💡 À retenir

> **Toute application à forte intensité de données, aussi complexe soit-elle, peut être décomposée en cinq briques : bases de données, caches, index de recherche, traitement de flux et traitement par lots. Le vrai défi d’ingénierie n’est pas de choisir ces briques — c’est de les intégrer et de les garder cohérentes.**

---

## 🔗 Et ensuite

Maintenant que vous connaissez les briques de base, explorons le premier grand compromis : pourquoi ne pas utiliser un seul système pour tout ?

→ [Module 2 : Systèmes opérationnels vs analytiques](./02-module-operational-vs-analytical.md)
