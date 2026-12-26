# Module 10 : Chapitre 6 — Évaluation finale

## 🎯 Objectif
Voici un examen complet par scénarios couvrant TOUT le chapitre 6 : réplication à leader unique, followers synchrones et asynchrones, basculement, journaux de réplication, anomalies du retard de réplication, réplication multi-leader, moteurs de synchronisation, résolution de conflits, réplication sans leader, quorums et vecteurs de versions. Pas d’indices ici, seulement des situations réalistes qui demandent votre jugement. Chaque scénario teste plusieurs concepts à la fois.

---

## 📋 Structure de l’évaluation

- **6 scénarios**, de complexité croissante
- **Durée estimée :** 30 à 45 minutes
- **Notation :** chaque scénario a une grille d’évaluation pour le LLM
- **Critère de réussite :** montrer que vous comprenez les compromis (pas seulement les « bonnes réponses »)

---

## Scénario 1 : la base des paiements
**Difficulté : ⭐⭐**

```
QUESTION:
Une fintech stocke les soldes des comptes dans PostgreSQL avec un leader
et deux followers, tous dans une région répartie sur trois zones de
disponibilité. La réplication est entièrement asynchrone. L’équipe
conformité exige qu’aucun paiement confirmé ne puisse jamais être perdu,
même si une machine est détruite.

1. La configuration actuelle respecte-t-elle l’exigence ? Expliquez ce
   qui peut se passer lors d’une panne du leader.
2. Proposez une configuration de réplication qui la respecte, et
   expliquez ce que deviennent les écritures si un follower devient
   indisponible.
3. L’équipe veut aussi arrêter les sauvegardes nocturnes « puisqu’on a
   maintenant trois copies ». Répondez.
4. Lors d’un basculement, quel follower faut-il promouvoir, et pourquoi ?
```

```
CORRECT_ANSWER:
1. Non. En réplication asynchrone, le leader confirme les écritures avant
   qu’un follower ne les ait. S’il tombe définitivement, le nouveau leader
   n’a pas ces écritures, qui sont généralement jetées : des paiements
   confirmés sont perdus.

2. Réplication semi-synchrone : un follower est synchrone, donc une
   écriture n’est confirmée qu’une fois présente sur le leader et ce
   follower. Si le follower synchrone devient indisponible ou lent, un
   follower asynchrone devient synchrone, et les écritures continuent sans
   perdre la garantie. (Un quorum majoritaire est aussi acceptable.)
   Rendre les deux followers synchrones bloquerait les écritures dès que
   l’un d’eux tombe.

3. Garder les sauvegardes. Les réplicas copient fidèlement les erreurs :
   une suppression accidentelle ou une mauvaise mise à jour est répliquée
   partout en quelques secondes. Les sauvegardes (instantanés, plus
   journaux archivés pour une restauration à un instant donné) permettent
   de revenir en arrière.

4. Le follower synchrone (celui que le leader attendait), car il a toutes
   les écritures confirmées. En asynchrone, celui dont le numéro de
   séquence de journal est le plus élevé. Promouvoir un follower en retard
   perd des données et peut causer des problèmes comme des clés primaires
   réutilisées.

GRADING_RUBRIC:
- Doit expliquer que l’asynchrone peut perdre des écritures confirmées en
  cas de panne du leader
- Doit proposer le semi-synchrone (ou un quorum majoritaire) et expliquer
  la promotion d’un follower asynchrone quand le synchrone tombe
- Doit refuser l’arrêt des sauvegardes avec l’argument des erreurs
  répliquées
- Doit choisir le follower le plus à jour
- Pénalité : proposer tous les followers synchrones sans noter que les
  écritures se bloquent à la moindre panne
```

---

## Scénario 2 : le fil social avec réplicas
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Un réseau social sert les pages de profil et les fils depuis 20 réplicas
de lecture MySQL asynchrones répartis sur deux régions ; les écritures
vont à un leader dans la région 1. Les utilisateurs alternent entre
l’application web et l’application mobile. Le retard habituel est de
200 ms ; sous charge, il atteint 45 secondes.

Rapports de bug :
a) « J’ai modifié ma bio sur mon ordinateur, ouvert l’appli sur mon
   téléphone, et l’ancienne bio était là. »
b) « Un compteur de likes est passé de 120 à 118 puis à 121 pendant que
   je rafraîchissais. »
c) « J’ai reçu une notification de réponse à un commentaire qui n’existe
   pas encore. »

1. Nommez la garantie violée pour chaque rapport et expliquez la cause.
2. Pour (a), concevez une solution qui fonctionne entre appareils et
   entre régions.
3. Pour (b), proposez une correction et dites ce qui se passe quand un
   réplica tombe en panne.
4. Pour (c), suggérez une correction.
5. Le CTO demande s’il faut passer à une base offrant des garanties plus
   fortes. Que dit le livre de ce compromis ?
```

```
CORRECT_ANSWER:
1. (a) Cohérence read-after-write, entre appareils : l’écriture est allée
   au leader, le téléphone a lu un réplica en retard. (b) Lectures
   monotones : des rafraîchissements successifs ont touché des réplicas
   aux retards différents, donc les valeurs ont reculé. (c) Lectures à
   préfixe cohérent : la réponse et le commentaire ont été répliqués avec
   des retards différents (par ex. des shards différents), donc l’effet a
   été vu avant la cause.

2. Suivre la dernière écriture de l’utilisateur (un horodatage logique
   comme la position dans le journal) dans des métadonnées centralisées
   accessibles depuis tous les appareils ; servir les lectures de
   l’utilisateur depuis un réplica qui a rattrapé cette position, ou
   depuis le leader (par ex. pendant une minute après une mise à jour, ou
   toujours pour son propre profil). Router tous les appareils d’un
   utilisateur vers la même région (celle du leader) quand les lectures
   doivent aller au leader, car des appareils sur des réseaux différents
   peuvent atteindre des régions différentes.

3. Associer chaque utilisateur à un réplica, par ex. par hachage de l’ID
   utilisateur. Si ce réplica tombe, réacheminer les requêtes de
   l’utilisateur vers un autre réplica (idéalement au moins aussi à jour).

4. Stocker les écritures causalement liées sur le même shard (un
   commentaire avec ses réponses), ou utiliser une approche qui suit les
   dépendances causales ; on peut aussi ne générer la notification
   qu’une fois le commentaire visible.

5. Gérer le retard dans le code applicatif est complexe et facile à
   rater ; faire comme si la réplication asynchrone était synchrone cause
   des problèmes. Le modèle le plus simple est une base à cohérence forte
   (linéarisabilité) avec transactions ; les systèmes NewSQL l’offrent
   avec la tolérance aux pannes d’un système distribué. Les modèles plus
   faibles restent valables quand on a besoin de plus de résilience aux
   coupures réseau et de moins de surcoût.

GRADING_RUBRIC:
- Doit associer a → read-after-write (multi-appareils), b → lectures
  monotones, c → préfixe cohérent
- Doit traiter les métadonnées centralisées et le routage par région pour
  (a)
- Doit proposer l’affinité réplica par ID utilisateur avec réacheminement
  en cas de panne
- Doit proposer le placement sur un même shard ou le suivi causal pour (c)
- Doit présenter le compromis de la cohérence forte, pas juste « oui »
```

---

## Scénario 3 : la mise à niveau et l’entrepôt
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Une entreprise exploite un grand cluster MySQL. Sa réplication est par
instructions (configuration héritée). Elle a trois objectifs :
- les réplicas ne doivent jamais diverger
- des mises à niveau majeures avec un minimum d’interruption
- un flux en temps réel de chaque modification vers l’entrepôt de données

Récemment, des réplicas ont divergé après l’exécution de :
UPDATE coupons SET code = UUID() WHERE campaign_id = 7;

1. Expliquez la divergence, et deux autres façons dont la réplication par
   instructions échoue.
2. Comparez réplication par instructions, envoi du WAL et réplication
   logique (par ligne) au regard des trois objectifs.
3. Décrivez étape par étape comment réaliser une mise à niveau majeure
   sans interruption avec la méthode recommandée, précautions de
   basculement comprises.
```

```
CORRECT_ANSWER:
1. UUID() est non déterministe, donc chaque réplica a généré des codes
   différents. Autres échecs : les instructions qui dépendent des données
   existantes ou de l’auto-incrément doivent s’exécuter partout dans le
   même ordre (difficile avec des transactions concurrentes) ; triggers,
   procédures stockées et UDF peuvent avoir des effets de bord différents
   sur chaque réplica.

2. Par instructions : compacte mais peut diverger, et ne constitue pas un
   flux d’intégration propre. Envoi du WAL : copie exacte, mais liée au
   format de stockage, donc leader et followers ne peuvent généralement
   pas avoir des versions différentes (les mises à niveau exigent une
   interruption), et trop bas niveau pour être lue par un entrepôt.
   Logique (par ligne) : enregistre les valeurs résultantes (pas de
   divergence due au non-déterminisme), peut rester rétrocompatible donc
   les versions peuvent différer, et se lit facilement par des systèmes
   externes (capture des changements). La réplication logique remplit les
   trois objectifs ; le binlog MySQL en mode ligne.

3. Mettre à niveau les followers un par un vers la nouvelle version (ils
   peuvent consommer le journal logique du leader plus ancien) ; les
   laisser rattraper leur retard ; puis effectuer un basculement contrôlé
   vers un follower mis à niveau et entièrement à jour (passation planifiée
   : le leader passe la main proprement au lieu de compter sur un délai
   d’expiration, ce qui évite les écritures perdues et le split brain) ;
   faire de l’ancien leader un follower et le mettre à niveau. Surveiller
   le retard tout du long.

GRADING_RUBRIC:
- Doit identifier le non-déterminisme et citer les problèmes d’ordre et
  d’effets de bord
- Doit comparer les trois méthodes aux trois objectifs et choisir la
  réplication logique
- Doit décrire mise à niveau des followers puis basculement, et mentionner
  la passation planifiée / le choix d’un follower à jour
- Bonus : nommer la capture des changements (CDC)
```

---

## Scénario 4 : l’application collaborative de voyage
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
Vous concevez une application de planification de voyage. Des groupes
d’amis modifient un itinéraire partagé : un titre, une liste ordonnée
d’activités, des notes en texte libre par activité, et un compteur de
« votes » par activité. Les utilisateurs modifient souvent en voyage,
sans réseau. L’équipe veut aussi que l’application continue de
fonctionner si la startup ferme.

1. De quel modèle de réplication s’agit-il, et pourquoi ? Quelle
   architecture utiliseriez-vous côté client ?
2. Pour chaque type de données (titre, liste d’activités, notes, compteur
   de votes), choisissez une approche de résolution des conflits et
   justifiez-la. Expliquez pourquoi une fusion naïve par union de la liste
   d’activités serait fausse.
3. Expliquez comment l’OT et un CRDT fusionneraient deux modifications
   concurrentes des notes d’une activité ("museum" → "art museum" sur un
   téléphone et "museum" → "museum!" sur un autre).
4. Nouvelle exigence : « chaque activité a au plus 10 participants ».
   Votre conception peut-elle la garantir ? Que dit le livre ?
5. Quels moteurs de synchronisation envisageriez-vous, compte tenu de
   l’exigence « fonctionner même si nous fermons » ?
```

```
CORRECT_ANSWER:
1. De la réplication multi-leader poussée à l’extrême : chaque appareil
   détient un réplica local qui accepte des écritures, synchronisé de
   façon asynchrone, avec un retard de plusieurs heures ou jours. Utiliser
   un moteur de synchronisation : lectures/écritures locales,
   synchronisation en arrière-plan, offline-first. L’exigence de
   fermeture le rend local-first.

2. Titre : LWW avec horloge logique (perdre un renommage concurrent peut
   être acceptable) ou garder les siblings et laisser choisir. Liste
   d’activités : un CRDT de liste (ou l’OT) qui suit insertions,
   suppressions et ordre. Notes : un CRDT/OT de texte qui préserve toutes
   les insertions et suppressions. Votes : un CRDT compteur qui additionne
   les incréments par réplica sans double comptage. Une fusion par union
   ferait réapparaître les activités supprimées (l’anomalie du panier
   d’Amazon), car elle ne garde pas la trace des suppressions.

3. OT : les opérations sont exprimées par indice, par ex. insérer "art " à
   0 et insérer "!" à 6 ; quand la seconde est appliquée après la
   première, son indice est transformé (en 10) pour tenir compte de
   l’insertion antérieure, ce qui donne "art museum!". CRDT : chaque
   caractère a un ID unique ; "!" est inséré après l’ID du dernier
   caractère (le "m" final), et "art " au début (après nil) ; les
   positions étant définies par ID, les deux s’appliquent dans n’importe
   quel ordre sans transformation et convergent vers "art museum!".

4. Non, pas strictement. Des ajouts concurrents hors ligne peuvent faire
   dépasser 10, et la fusion ne peut que retirer quelqu’un après coup. Le
   livre note que de telles contraintes ne peuvent pas être préservées
   par la résolution de conflits ; les garantir exige un point de décision
   unique (par ex. une vérification côté serveur, incompatible avec les
   écritures hors ligne).

5. Des moteurs à backend open source, adaptés au local-first : Automerge,
   Yjs, PouchDB/CouchDB (plutôt que des backends propriétaires comme
   Firestore, Realm ou Ditto), idéalement avec un protocole de
   synchronisation ouvert proposé par plusieurs fournisseurs.

GRADING_RUBRIC:
- Doit identifier multi-leader / moteur de synchronisation / local-first
- Doit choisir des stratégies adaptées par type et expliquer l’anomalie
  de l’union
- Doit expliquer la transformation d’indice de l’OT et l’insertion par ID
  des CRDT
- Doit dire que la limite de participants ne peut pas être garantie par
  fusion
- Doit préférer des backends de synchronisation open source pour le
  local-first
- Pénalité : recommander le LWW partout sans mentionner la perte de
  données
```

---

## Scénario 5 : régler un cluster sans leader
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
Une entreprise de VTC stocke les positions des chauffeurs et l’état des
courses dans un cluster Cassandra réparti sur deux régions, n = 3 par
région. Réglages actuels : écritures en cohérence ANY, lectures en ONE.
Problèmes :
- Des passagers voient parfois une course « demandée » après que le
  chauffeur l’a acceptée.
- Pendant une partition réseau, des écritures ont « réussi » puis ont
  disparu.
- Personne ne sait dire quel est le retard des réplicas.

1. Expliquez chaque problème avec les concepts du livre.
2. Proposez de nouveaux réglages pour l’état des courses (où la fraîcheur
   compte) et pour les positions des chauffeurs (mises à jour toutes les
   4 secondes, données périmées acceptables). Justifiez chacun par
   l’arithmétique des quorums et le compromis quorum local/global.
3. Même avec w + r > n, citez trois raisons pour lesquelles un passager
   pourrait encore voir un état de course périmé.
4. Cassandra utilise le LWW avec des horloges temps réel. Quel risque cela
   ajoute-t-il pour les transitions d’état des courses, et qu’est-ce qui
   détecterait correctement les mises à jour concurrentes ?
5. Comment surveilleriez-vous la santé de la réplication ?
```

```
CORRECT_ANSWER:
1. « Demandée » périmé : des lectures en ONE avec des écritures faibles
   donnent w + r ≤ n, donc les lectures ratent souvent le réplica qui a la
   dernière valeur. Écritures disparues : la cohérence ANY est un sloppy
   quorum, n’importe quel nœud joignable peut accepter l’écriture, sans
   garantie que les lectures suivantes la voient ; des données acceptées
   hors des réplicas habituels peuvent rester introuvables. Retard
   inconnu : les systèmes sans leader appliquent les écritures sans ordre
   fixe, donc pas de métrique simple de retard par position de journal.

2. État des courses : w = 2, r = 2 par région, façon LOCAL_QUORUM
   (2 + 2 > 3), tolérant un réplica en panne par région ; les quorums
   locaux évitent d’attendre la latence inter-régions mais les lectures
   depuis l’autre région peuvent être périmées, donc router les lectures
   d’une course vers la région qui traite ses écritures, ou utiliser un
   quorum global pour les transitions critiques au prix de la latence.
   Positions des chauffeurs : w = 1, r = 1 (w + r ≤ n) pour la latence la
   plus faible et la disponibilité la plus haute ; une position un peu
   périmée est écrasée 4 secondes plus tard de toute façon.

3. Trois parmi : une lecture concurrente de l’écriture ; un nœud portant
   la nouvelle valeur qui tombe et est restauré depuis un réplica
   périmé ; un rééquilibrage qui change les nœuds détenant les réplicas ;
   une écriture partiellement échouée non annulée ; un LWW à horloge
   décalée qui jette une écriture ; des écritures concurrentes appliquées
   dans des ordres différents.

4. Avec des horodatages d’horloge murale, un nœud à l’horloge en avance
   peut faire gagner une transition antérieure et jeter en silence une
   transition ultérieure (par ex. « acceptée » écrasée par « demandée »).
   Le LWW ne distingue pas non plus les écritures concurrentes des
   écritures séquentielles. Les vecteurs de versions (ou un autre suivi
   causal) détectent la concurrence pour résoudre explicitement les
   siblings ; pour des machines à états strictes, une base à leader
   unique/consensus peut être préférable.

5. Surveiller le nombre d’indices (difficile à interpréter), les taux de
   réparation à la lecture, l’avancement des réparations (anti-entropie)
   et la santé des nœuds ; alerter quand ils augmentent. L’objectif est
   de quantifier le « à terme » même sans métrique de retard propre.

GRADING_RUBRIC:
- Doit expliquer les lectures périmées de w + r ≤ n, la sémantique du
  sloppy quorum, et l’absence d’ordre pour les métriques de retard
- Doit choisir des réglages de quorum par type de données avec une
  arithmétique correcte
- Doit discuter le compromis quorum local/global
- Doit citer trois cas limites des quorums
- Doit expliquer le risque du LWW à horloge décalée et les vecteurs de
  versions
- Bonus : suggérer un leader unique/consensus pour les transitions d’état
  strictes
```

---

## Scénario 6 : revue d’architecture — choisir le modèle de réplication
**Difficulté : ⭐⭐⭐⭐⭐**

```
QUESTION:
Une entreprise internationale vous demande de choisir une approche de
réplication pour quatre systèmes. Pour chacun, choisissez leader unique,
multi-leader (moteurs de synchronisation compris) ou sans leader ;
décrivez la configuration ; nommez le risque principal et comment vous
l’atténueriez.

A) Gestion des commandes et des stocks : le stock ne doit jamais passer
   sous zéro ; clients sur trois continents ; ~2 000 écritures/s.
B) Un site d’avis produits et de questions-réponses : 95 % de lectures,
   audience mondiale, les utilisateurs doivent voir leurs propres
   messages immédiatement.
C) Une application de prise de notes utilisable hors ligne, sur
   téléphones et ordinateurs portables.
D) Une base de métriques qui ingère 1 million de points par seconde
   depuis des objets connectés ; pertes ou retards occasionnels
   acceptables ; doit encaisser les nœuds lents ou en panne sans à-coups.

Puis répondez : quel principe unique relie ces choix ?
```

```
CORRECT_ANSWER:
A) Leader unique (ou une base NewSQL à cohérence forte fondée sur le
   consensus) : la contrainte de stock non négatif exige un point de
   décision unique ; le multi-leader ne peut pas la garantir.
   Configuration : leader avec un follower synchrone dans une autre zone
   (semi-synchrone) plus des followers asynchrones dans d’autres régions.
   Risque : latence d’écriture pour les continents éloignés et pièges du
   basculement (écritures perdues, split brain). Atténuation :
   semi-synchrone, promotion du follower le plus à jour, fencing, délais
   bien réglés ; éventuellement évitement des conflits en donnant au stock
   de chaque entrepôt une région domicile.

B) Leader unique avec de nombreux réplicas de lecture asynchrones
   (répartition des lectures) dans plusieurs régions. Risque : anomalies
   du retard de réplication. Atténuation : techniques read-after-write
   (ses propres messages depuis le leader ou un réplica ayant rattrapé le
   LSN de sa dernière écriture), lectures monotones par affinité de
   réplica, surveillance du retard.

C) Multi-leader via un moteur de synchronisation : chaque appareil est un
   leader ; être hors ligne est un long délai réseau. Risque :
   modifications concurrentes conflictuelles. Atténuation : CRDT/OT pour
   le texte et les listes, avec suivi des suppressions ; idéalement un
   backend open source pour le local-first.

D) Sans leader (type Dynamo, par ex. Cassandra/ScyllaDB) avec w et r
   faibles (w + r ≤ n acceptable) pour la disponibilité et la latence ; le
   request hedging masque les nœuds lents et les défaillances grises ; pas
   de basculement. Risque : données périmées ou perdues et retard
   difficile à mesurer. Atténuation : hinted handoff, anti-entropie,
   surveillance des indices, et quorums plus élevés pour les données qui
   exigent de la fraîcheur.

Principe : chaque modèle de réplication arbitre entre cohérence d’un côté
et disponibilité, latence et résilience aux pannes de l’autre. Le leader
unique est simple et fortement cohérent ; le multi-leader et le sans-leader
résistent mieux aux nœuds défaillants, aux coupures réseau et aux pics de
latence, au prix de la résolution de conflits et de garanties plus
faibles. On choisit selon les contraintes des données et le comportement
attendu de l’application quand la réplication prend du retard ou que des
nœuds tombent.

GRADING_RUBRIC:
- A : doit choisir un leader unique / un système fortement cohérent à
  cause de la contrainte, et traiter les risques du basculement
- B : doit choisir la répartition des lectures avec une gestion explicite
  du read-after-write
- C : doit choisir moteur de synchronisation / multi-leader avec une
  fusion de type CRDT
- D : doit choisir le sans-leader avec des quorums relâchés et justifier
  par la résilience aux nœuds lents
- Doit formuler le compromis cohérence contre robustesse comme principe
  unificateur
- Pénalité : choisir le même modèle pour les quatre sans justification
```

---

## 🏆 Chapitre 6 terminé !

Si vous avez suivi les 10 modules, vous comprenez maintenant :

- ✅ Pourquoi répliquer, et pourquoi les réplicas ne remplacent pas les sauvegardes
- ✅ La réplication à leader unique et les followers synchrones ou asynchrones
- ✅ La création de followers, le rattrapage et les pièges du basculement
- ✅ Les journaux par instructions, l’envoi du WAL et les journaux logiques
- ✅ Read-after-write, lectures monotones et lectures à préfixe cohérent
- ✅ La réplication multi-leader entre régions et ses topologies
- ✅ Les moteurs de synchronisation, l’offline-first et le local-first
- ✅ L’évitement des conflits, le LWW, les siblings, les CRDT et l’OT
- ✅ La réplication sans leader, les quorums et leurs limites
- ✅ La relation happens-before et les vecteurs de versions

**La leçon de fond du chapitre 6 :** garder une copie des mêmes données sur plusieurs machines semble simple, mais la réplication s’avère remarquablement délicate. La réplication à leader unique est populaire car facile à comprendre et fortement cohérente ; le multi-leader et le sans-leader résistent mieux aux nœuds défaillants, aux coupures réseau et aux pics de latence, au prix de la résolution de conflits et de garanties de cohérence plus faibles. Quel que soit votre choix, prévoyez ce qui se passe quand le retard de réplication augmente et que des nœuds tombent.

---

## 📝 Retour sur soi

Avant de passer au chapitre 7, demandez-vous :

1. La réplication de mon système actuel est-elle synchrone ou asynchrone, et que perdrait-on si le leader mourait maintenant ?
2. Où mon application lit-elle depuis des réplicas, et quelle anomalie de retard les utilisateurs remarqueraient-ils en premier ?
3. Une partie de mon système résout-elle silencieusement les conflits par last write wins ?
4. Si je devais quantifier le « à terme » de ma base, quelle métrique utiliserais-je ?

---

→ Retour à la [vue d’ensemble du chapitre](./00-chapter-overview.md)
