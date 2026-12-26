---
book_pages: "220-222"
pdf_pages: "244-246"
---

# Module 6 : Moteurs de synchronisation et logiciels local-first

## 🎯 Objectif d’apprentissage
Voir les applications utilisables hors ligne et collaboratives en temps réel comme de la réplication multi-leader poussée à l’extrême, définir les moteurs de synchronisation, l’offline-first et le local-first, et juger quand un moteur de synchronisation est la bonne architecture.

---

## 🎭 Situation : l’application des inspecteurs de terrain

Une entreprise développe une application pour **2 000 inspecteurs du bâtiment**. Ils passent des heures dans des sous-sols et des sites ruraux sans réseau, à remplir des listes de contrôle et à prendre des notes. Au bureau, des superviseurs modifient les mêmes rapports. Aujourd’hui, c’est une application web classique : chaque geste appelle une API REST, et hors ligne l’application affiche un indicateur de chargement puis une erreur.

L’équipe envisage une réécriture avec un moteur de synchronisation. Un développeur senior est sceptique :

> *« On aurait une base de données sur chaque téléphone qui accepte des écritures. Ce n’est pas juste de la réplication multi-leader avec des milliers de leaders ? Et notre catalogue produits fait 400 Go. On va le mettre sur chaque téléphone ? »*

La product owner demande :

> *« Un moteur de synchronisation est-il le bon choix pour nous, et qu’y gagne-t-on, qu’y risque-t-on ? »*

---

## 🤔 À VOUS — Un téléphone est-il un leader ?

```
QUESTION_1:
1. Le développeur senior a-t-il raison de dire qu’il s’agit de
   réplication multi-leader ? Expliquez avec l’exemple du calendrier du
   livre.
2. Pourquoi un éditeur collaboratif en temps réel (comme Google Docs ou
   Figma) est-il lui aussi multi-leader, même s’il ne fonctionne pas hors
   ligne ?
3. Définissez moteur de synchronisation, offline-first et logiciel
   local-first. Donnez l’exemple de système local-first cité par le livre.
4. Donnez quatre avantages d’un moteur de synchronisation par rapport au
   modèle « appeler le serveur à chaque action ».
5. Faut-il synchroniser le catalogue produits de 400 Go sur chaque
   téléphone ? Que conseille le livre ?
```

```
CORRECT_ANSWER_1:
1. Oui. Chaque appareil possède un réplica local qui accepte des
   écritures (il agit comme un leader), avec une réplication multi-leader
   asynchrone (la synchronisation) entre les appareils et le serveur.
   C’est comme le multi-leader entre régions poussé à l’extrême : chaque
   appareil est une « région » et le réseau entre eux est extrêmement peu
   fiable ; le retard de réplication peut atteindre des heures ou des
   jours. Les applications de calendrier de votre téléphone et de votre
   ordinateur fonctionnent exactement ainsi.

2. La saisie de l’utilisateur se reflète immédiatement dans l’interface,
   sans attendre d’aller-retour avec le serveur, et les modifications sont
   répliquées de façon asynchrone vers les appareils des autres
   utilisateurs. Chaque onglet de navigateur ouvert sur le fichier est un
   réplica, et plusieurs utilisateurs peuvent modifier sans attendre le
   serveur : c’est déjà du multi-leader.

3. Moteur de synchronisation (sync engine) : une bibliothèque qui capture
   les modifications de l’utilisateur et les envoie aux collaborateurs (ou
   les stocke pour plus tard hors ligne), reçoit les modifications des
   collaborateurs, les fusionne dans la copie locale et met à jour
   l’interface. Offline-first : une application qui permet de continuer à
   modifier hors ligne. Local-first : des applications collaboratives
   offline-first qui continuent aussi de fonctionner même si le
   développeur arrête tous ses services en ligne, par ex. grâce à un
   protocole de synchronisation ouvert proposé par plusieurs fournisseurs.
   Exemple : Git, puisqu’on peut synchroniser via GitHub, GitLab ou
   n’importe quel autre hébergeur (même s’il ne gère pas la collaboration
   en temps réel).

4. (a) Avec les données en local, l’interface répond bien plus vite
   (certaines applications visent la trame suivante, soit 16 ms à 60 Hz).
   (b) Les utilisateurs continuent de travailler hors ligne ; pas besoin
   de mode hors ligne séparé : être hors ligne, c’est juste un très grand
   délai réseau. (c) Un modèle de programmation plus simple et plus
   déclaratif : lectures et écritures locales n’échouent presque jamais,
   contrairement aux appels de service qui exigent chacun une gestion
   d’erreur. (d) Combiné à la programmation réactive, c’est un bon moyen
   d’afficher en temps réel les modifications des autres.

5. Non. Les moteurs de synchronisation fonctionnent mieux quand toutes
   les données dont l’utilisateur peut avoir besoin sont téléchargées à
   l’avance et stockées sur le client. C’est raisonnable pour les données
   qu’un utilisateur crée (il n’en produit pas tant que ça), mais pas pour
   un très gros jeu de données comme le catalogue entier d’un site
   d’e-commerce. Synchronisez les rapports et listes de l’inspecteur ;
   interrogez le catalogue sur le serveur.

GRADING_RUBRIC:
- Doit confirmer le multi-leader, avec les appareils comme leaders et un
  retard très long
- Doit expliquer pourquoi la collaboration en temps réel est
  multi-leader même en ligne
- Doit définir correctement les trois termes et donner Git comme exemple
  local-first
- Doit donner quatre avantages
- Doit refuser de synchroniser l’énorme catalogue, à cause du volume
- Bonus : mentionner que les modifications concurrentes exigent une
  résolution de conflits
```

---

## 📖 La révélation : chaque appareil est un leader

```
   phone (leader) ◄────┐                ┌────► laptop (leader)
      local DB         │   async sync   │        local DB
                       └──── server ────┘
                        (leader / relay)
       replication lag: milliseconds online … days offline
```

D’un point de vue architectural, c’est **la réplication multi-leader entre régions poussée à l’extrême** : chaque appareil est une « région », et la connexion entre eux est extrêmement peu fiable.

La même infrastructure sert à l’**édition hors ligne** et à la **collaboration en temps réel** (Google Docs et Sheets, Figma, Linear). L’application doit :

1. capturer les modifications de l’utilisateur et les envoyer aux collaborateurs tout de suite (en ligne) ou plus tard (hors ligne),
2. recevoir les modifications des collaborateurs et les fusionner dans la copie locale,
3. mettre à jour l’interface, en résolvant les conflits si des utilisateurs ont modifié en même temps.

| Terme | Signification |
|---|---|
| **Moteur de synchronisation** | Une bibliothèque qui fait le travail de capture/envoi/réception/fusion ci-dessus |
| **Offline-first** | L’utilisateur peut continuer à modifier hors ligne |
| **Local-first** | Collaboration offline-first qui **continue de fonctionner même si le développeur arrête tous ses services en ligne**, par ex. grâce à un protocole de synchronisation ouvert avec plusieurs fournisseurs. Git est local-first. |

---

## 🔑 Concept critique : être hors ligne, c’est juste un très long délai réseau

Avec un moteur de synchronisation, l’application n’a pas besoin de mode hors ligne séparé. Elle lit et écrit toujours des données locales, et un processus en arrière-plan synchronise quand il le peut. Être hors ligne revient à subir un très grand délai réseau. Cela supprime l’essentiel de la gestion d’erreurs qu’exigent les appels de service (les problèmes des appels de procédure à distance, chapitre 5), et mène à un style plus déclaratif.

---

## 🤔 À VOUS — Choisir un moteur de synchronisation

```
QUESTION_2:
1. Le livre classe les moteurs de synchronisation généralistes en deux
   catégories selon leur backend. Lesquelles, avec des exemples, et
   laquelle convient au logiciel local-first ?
2. Quel système a été le pionnier des moteurs de synchronisation, et
   quand ?
3. Un collègue propose de s’inspirer plutôt du netcode des jeux
   multijoueurs. Que dit le livre du netcode ?
4. Citez deux situations où vous ne choisiriez PAS un moteur de
   synchronisation.
```

```
CORRECT_ANSWER_2:
1. Les moteurs à backend propriétaire (Google Firestore, Realm, Ditto) et
   ceux à backend open source (PouchDB/CouchDB, Automerge, Yjs). Les
   backends open source conviennent au local-first, puisque l’application
   peut fonctionner sans le service de l’éditeur d’origine.

2. Lotus Notes, dans les années 1980 (sans employer le terme). La
   synchronisation propre à une application, comme celle des calendriers,
   existe aussi depuis longtemps.

3. Le netcode est l’équivalent d’un moteur de synchronisation dans le jeu
   vidéo : il répond immédiatement aux actions locales et les réconcilie
   avec celles des autres joueurs reçues de façon asynchrone. Mais ses
   techniques sont très spécifiques aux jeux et ne se transposent pas
   directement à d’autres types de logiciels.

4. Quand l’utilisateur a accès à une très grande quantité de données
   qu’on ne peut raisonnablement pas télécharger à l’avance (un catalogue
   entier) ; et quand l’application a besoin de contraintes exigeant un
   point de décision unique, puisque les modifications concurrentes hors
   ligne doivent être fusionnées après coup. (Acceptable aussi : des
   données qui doivent toujours être fraîches côté serveur.)

GRADING_RUBRIC:
- Doit nommer backends propriétaires et open source avec des exemples,
  et relier l’open source au local-first
- Doit nommer Lotus Notes (années 1980)
- Doit dire que le netcode est propre aux jeux et ne se transpose pas
- Doit donner au moins le cas des gros volumes de données
```

---

## 📖 La révélation : avantages, limites et paysage

| Avantages d’un moteur de synchronisation | Limites |
|---|---|
| L’interface répond instantanément depuis les données locales (trames de 16 ms à 60 Hz) | Toutes les données dont l’utilisateur peut avoir besoin doivent être **téléchargées à l’avance** |
| Fonctionne hors ligne sans mode hors ligne spécial | Inadapté quand l’utilisateur accède à un **très gros** jeu de données |
| Lectures et écritures n’échouent presque jamais → style déclaratif | Les modifications concurrentes exigent une **résolution de conflits** (module suivant) |
| Les mises à jour réactives montrent les modifications des collaborateurs en temps réel | |

**Historique et paysage :** pionnier : **Lotus Notes** dans les années 1980. Les moteurs généralistes actuels utilisent soit un backend propriétaire (Google Firestore, Realm, Ditto), soit un backend open source adapté au local-first (PouchDB/CouchDB, Automerge, Yjs). Les jeux multijoueurs résolvent un problème similaire avec le **netcode**, mais ses techniques sont propres aux jeux.

---

## 🧪 Quiz de contrôle

### Q1 : Repérer le système multi-leader
```
QUESTION:
Lesquels sont de la réplication multi-leader, selon le raisonnement du
livre ? Expliquez brièvement.
a) Une application de prise de notes qui stocke les notes sur l’appareil
   et synchronise plus tard
b) Un site bancaire où chaque virement est un POST vers le serveur et où
   la page attend la réponse
c) Un tableau blanc partagé où vos traits apparaissent instantanément et
   sont envoyés aux autres participants en arrière-plan
```
```
CORRECT_ANSWER:
a) Oui : le réplica local de chaque appareil accepte des écritures et se
   synchronise de façon asynchrone.
b) Non : toutes les écritures vont au serveur, seul point qui les
   accepte ; le client ne détient aucun réplica modifiable.
c) Oui : le réplica de chaque participant applique les modifications
   localement sans attendre le serveur et les réplique de façon
   asynchrone.

GRADING_RUBRIC:
- a oui, b non, c oui, chacun avec le raisonnement sur l’écriture locale
```

### Q2 : Local-first ou offline-first
```
QUESTION:
Une application fonctionne parfaitement hors ligne, mais si les serveurs
de synchronisation de l’entreprise sont arrêtés, les utilisateurs ne
pourront plus jamais synchroniser leurs appareils. Est-elle offline-first,
local-first, les deux ou aucun ?
```
```
CORRECT_ANSWER:
Offline-first mais pas local-first. Le local-first exige en plus que
l’application continue de fonctionner (synchronisation et collaboration
comprises) même si le développeur arrête tous ses services en ligne, par
ex. grâce à un protocole de synchronisation ouvert proposé par plusieurs
fournisseurs.

GRADING_RUBRIC:
- Offline-first oui, local-first non
- Doit expliquer l’exigence d’indépendance vis-à-vis du développeur
```

### Q3 : Pourquoi moins d’erreurs ?
```
QUESTION:
Pourquoi le livre dit-il qu’un moteur de synchronisation simplifie la
programmation frontend par rapport aux appels de service explicites ?
```
```
CORRECT_ANSWER:
Avec des appels de service explicites, chaque requête peut échouer et
exige une gestion d’erreur, et l’interface doit refléter chaque échec
d’une manière ou d’une autre. Avec un moteur de synchronisation,
l’application lit et écrit des données locales, des opérations qui
n’échouent presque jamais, tandis que la communication avec le serveur se
fait dans un processus en arrière-plan. Cela permet un style de
programmation plus déclaratif.

GRADING_RUBRIC:
- Les appels de service exigent une gestion d’erreur pour chaque requête
- Les lectures/écritures locales n’échouent presque jamais ; la
  synchronisation se fait en arrière-plan
```

---

## 💡 À retenir

> **Les applications utilisables hors ligne et collaboratives en temps réel sont de la réplication multi-leader poussée à l’extrême : un moteur de synchronisation rend les lectures et écritures locales instantanées et presque infaillibles, au prix du téléchargement préalable des données de l’utilisateur et de la résolution des modifications concurrentes.**

---

## 🔗 Et ensuite

Tout système multi-leader, des bases mondiales aux téléphones, finit par voir deux utilisateurs modifier la même chose en même temps. Comment résoudre ce conflit ?

→ [Module 7 : Gérer les écritures conflictuelles](./07-module-conflict-resolution.md)
