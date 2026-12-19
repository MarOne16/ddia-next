# Module 10 : Chapitre 3 — Évaluation finale

## 🎯 Objectif
Voici un examen complet par scénarios couvrant TOUS les modèles de données et langages de requête du chapitre 3 : relationnel, document, graphe, event sourcing et DataFrames. Pas d’indices ici, seulement des situations réalistes qui demandent votre jugement. Chaque scénario teste plusieurs concepts à la fois.

---

## 📋 Structure de l’évaluation

- **6 scénarios**, de complexité croissante
- **Durée estimée :** 30 à 45 minutes
- **Notation :** chaque scénario dispose d’une grille pour l’évaluation par LLM
- **Critère de réussite :** démontrer votre compréhension des compromis (pas seulement des « bonnes réponses »)

---

## Scénario 1 : le site de recettes
**Difficulté : ⭐⭐**

```
QUESTION:
Vous construisez un site de recettes. Chaque recette a un titre, un
auteur, une liste de 5 à 20 ingrédients (avec quantités), une liste
ordonnée de 3 à 15 étapes, quelques photos, et des avis d’utilisateurs
(les recettes populaires en reçoivent plus de 10 000). Les auteurs
peuvent changer de nom d’affichage à tout moment, et ce nom apparaît sur
chaque page de recette.

1. Document ou relationnel pour les recettes ? Quelles parties
   intégreriez-vous dans le document recette, et lesquelles garderiez-
   vous à part ? Pourquoi ?
2. Chaque recette doit-elle stocker le nom d’affichage de l’auteur ou son
   ID ? Expliquez le compromis.
3. Les utilisateurs peuvent glisser les étapes pour les réordonner
   pendant l’édition. En quoi votre choix de modèle influe-t-il sur cela ?
```

```
CORRECT_ANSWER:
1. Un modèle document (ou une base relationnelle avec colonnes JSON)
   convient au cœur de la recette : ingrédients, étapes et photos forment
   un arbre un-à-quelques chargé en entier pour afficher la page (bonne
   localité, pas de découpage en nombreuses tables). Les avis doivent
   rester à part : une recette populaire peut en avoir plus de 10 000,
   trop pour les intégrer (le document serait ingérable et réécrit à
   chaque avis).

2. Stocker l’ID de l’auteur (normalisé). Les noms d’affichage changent,
   et les copier dans chaque recette obligerait à mettre à jour toutes
   les copies (plus de code, plus d’écritures, risque d’incohérence). Le
   coût est une recherche/jointure (ou l’hydratation de l’ID) à
   l’affichage, peu coûteuse. Dénormaliser le nom n’aurait de sens que si
   les changements étaient rares et le coût de lecture critique, avec un
   processus de mise à jour des copies.

3. Les listes ordonnées et réordonnables par l’utilisateur conviennent
   bien au modèle document : stocker les étapes dans un tableau JSON dont
   l’ordre est l’ordre d’affichage. Dans une table relationnelle, il
   faudrait des astuces : colonne de tri entière (renumérotation à
   l’insertion), liste chaînée d’ID, ou indexation fractionnaire.

GRADING_RUBRIC:
- Doit intégrer les données un-à-quelques toujours chargées et garder
  les avis à part, en citant l’argument de taille
- Doit choisir l’ID de l’auteur avec le compromis de normalisation
- Doit expliquer le réordonnancement : tableau JSON vs astuces
  relationnelles
- Pénalité : intégrer tous les avis dans le document recette
```

---

## Scénario 2 : la refonte de l’analytique retail
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Un distributeur de mode avec 300 magasins et une boutique en ligne veut
un entrepôt de données. Les analystes posent des questions comme
« Quelle a été la marge sur les manteaux femme vendus en ligne vs dans
les grands magasins pendant la semaine du Black Friday, par marque ? »

Les données opérationnelles vivent dans un schéma PostgreSQL normalisé
de 60 tables.

1. Concevez un schéma en étoile : la table de faits (que représente une
   ligne ? quelles colonnes d’attributs ?) et au moins cinq tables de
   dimensions.
2. La dimension produit actuelle est découpée en produit → marque →
   fournisseur → catégorie → rayon. Comment cela s’appelle-t-il, et le
   garderiez-vous ?
3. Un analyste senior propose une « one big table » à la place. De quoi
   s’agit-il, et quel est le compromis ?
4. Pourquoi toute cette dénormalisation est-elle acceptable dans
   l’entrepôt mais risquée dans la base opérationnelle ?
```

```
CORRECT_ANSWER:
1. Table de faits fact_sales : une ligne par produit vendu dans une
   transaction (un panier de plusieurs articles devient plusieurs lignes
   partageant le même client, canal/magasin et horodatage). Attributs :
   quantité, prix de vente, remise, coût (pour la marge). Clés étrangères
   vers les dimensions : dim_date (avec indicateurs de jours fériés et de
   semaine du Black Friday), dim_product (SKU, marque, catégorie comme
   manteaux femme, taille, couleur), dim_store (taille, région, date
   d’ouverture) ou dim_channel (en ligne/magasin), dim_customer,
   dim_promotion.

2. Un schéma en flocon : des dimensions découpées en sous-dimensions.
   Les schémas en étoile sont souvent préférés car plus simples pour les
   analystes, donc aplatir marque, fournisseur, catégorie et rayon en
   colonnes larges de dim_product (sauf raison forte de les séparer).

3. One big table (OBT) : les informations des dimensions intégrées dans
   la table de faits sous forme de colonnes dénormalisées, ce qui revient
   à précalculer les jointures. Plus de stockage, mais des requêtes
   parfois plus rapides.

4. Les données d’entrepôt sont typiquement un journal d’événements
   historiques qui ne changeront pas (sauf corrections occasionnelles),
   et les mises à jour se font en masse, donc les problèmes de cohérence
   et de coût d’écriture de la dénormalisation ne sont pas pressants. En
   OLTP, les données changent sans cesse et chaque copie redondante doit
   rester cohérente.

GRADING_RUBRIC:
- Doit définir le grain de la table de faits (un produit par
  transaction) avec colonnes d’attributs et clés étrangères
- Doit lister au moins cinq dimensions sensées, dont une dimension date
  avec les jours fériés
- Doit identifier le flocon et préférer une étoile pour la simplicité
- Doit expliquer l’OBT et son compromis stockage/vitesse
- Doit expliquer pourquoi la dénormalisation est sûre pour des données
  historiques
```

---

## Scénario 3 : l’enquête sur le réseau de fraude
**Difficulté : ⭐⭐⭐**

```
QUESTION:
Une société de paiement veut détecter des réseaux de fraude : des
groupes de comptes reliés par des appareils partagés, des numéros de
téléphone partagés, des adresses de livraison partagées et des
virements, parfois distants de 6 à 8 sauts. Aujourd’hui les données sont
dans des tables relationnelles : accounts, devices, account_devices,
phones, account_phones, addresses, account_addresses, transfers.

1. Pourquoi est-ce un bon cas pour un modèle de graphe ? Décrivez les
   sommets et les arêtes.
2. Écrivez (approximativement) une requête Cypher qui trouve tous les
   comptes reliés à un compte signalé (id 'A-123') en 1 à 8 sauts via
   n’importe laquelle de ces relations.
3. L’équipe veut rester sur PostgreSQL. Comment l’écrirait-elle, et à
   quelles difficultés doit-elle s’attendre ?
4. GraphQL pourrait-il servir à l’interface web des enquêteurs pour
   lancer ces recherches ? Expliquez.
```

```
CORRECT_ANSWER:
1. Des relations plusieurs-à-plusieurs partout (comptes–appareils,
   comptes–téléphones, comptes–adresses, comptes–comptes via les
   virements) et des requêtes qui parcourent un nombre variable de sauts.
   Sommets : Account, Device, Phone, Address. Arêtes : USES_DEVICE,
   HAS_PHONE, SHIPS_TO, TRANSFERRED_TO (avec des propriétés comme le
   montant et l’horodatage). Les tables de jointure relationnelles
   deviennent des arêtes.

2. Approximativement :
   MATCH (flagged:Account {id:'A-123'})
         -[:USES_DEVICE|HAS_PHONE|SHIPS_TO|TRANSFERRED_TO*1..8]-
         (other:Account)
   RETURN DISTINCT other.id
   (Motif non orienté, car les relations peuvent être parcourues dans
   les deux sens.)

3. Représenter le graphe par des tables de sommets/arêtes (ou garder les
   tables de jointure) et utiliser des expressions de table communes
   récursives (WITH RECURSIVE). Difficultés : le nombre de jointures
   n’est pas fixe, le SQL est bien plus long et maladroit que Cypher
   (l’exemple du livre : 4 lignes vs 31), et il faut gérer les cycles et
   choisir entre parcours en largeur et en profondeur. Des index aux deux
   extrémités de chaque arête sont nécessaires pour parcourir dans les
   deux sens.

4. Pas pour des recherches arbitraires. GraphQL interdit volontairement
   les requêtes récursives et les conditions de recherche arbitraires,
   car les requêtes viennent de clients non fiables et pourraient être
   coûteuses. Les responsables du service pourraient exposer un champ
   spécifique et contrôlé « comptes reliés », adossé à une requête de
   graphe côté serveur, mais GraphQL lui-même ne fera pas le parcours.

GRADING_RUBRIC:
- Doit justifier le modèle de graphe par les relations plusieurs-à-
  plusieurs et le parcours de longueur variable
- Doit proposer des sommets et arêtes sensés
- Doit écrire un motif Cypher de longueur variable plausible (*1..8)
- Doit mentionner les CTE récursives et leurs difficultés (maladroites,
  cycles, ordre de parcours)
- Doit expliquer les limites volontaires de GraphQL et l’option d’un
  champ explicite côté serveur
```

---

## Scénario 4 : l’évolution de schéma à grande échelle
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
Votre entreprise a deux systèmes :
- Une collection MongoDB de 200 millions de profils clients
- Une table PostgreSQL de 1,5 milliard de commandes

Le produit veut transformer « address » d’une chaîne unique en un objet/
des colonnes structurés (street, city, postal_code, country), car la
livraison internationale a besoin des codes postaux.

1. Décrivez comment chaque équipe aborderait le changement, avec les
   termes schema-on-read et schema-on-write.
2. Pour chacune, quels sont les risques opérationnels et les coûts à long
   terme ?
3. Proposez un plan concret côté PostgreSQL qui évite une longue
   migration bloquante.
4. Un collègue dit « ça prouve que MongoDB est meilleur parce qu’il est
   sans schéma ». Répondez.
```

```
CORRECT_ANSWER:
1. MongoDB (schema-on-read) : commencer à écrire les nouveaux documents
   avec l’adresse structurée ; le code applicatif gère à la lecture les
   anciens documents avec une chaîne brute (par ex. en les analysant ou
   en les signalant). Aucune migration au niveau de la base. PostgreSQL
   (schema-on-write) : le schéma est explicite et imposé ; ajouter des
   colonnes (ALTER TABLE) et les remplir (UPDATE) pour que toutes les
   lignes soient conformes.

2. MongoDB : pas d’interruption, mais chaque partie de l’application qui
   lit les profils doit gérer les deux formats indéfiniment ; l’analyse
   des anciennes adresses en texte libre peut échouer. PostgreSQL :
   ajouter des colonnes avec NULL par défaut est rapide, mais un UPDATE
   sur 1,5 milliard de lignes réécrit chaque ligne et est lent ; les
   changements de type copient souvent toute la table ; des outils de
   migration en arrière-plan existent mais cela reste difficile à
   opérer.

3. Ajouter les nouvelles colonnes avec NULL par défaut (rapide). Écrire
   les nouvelles commandes avec des champs structurés. Remplir les
   anciennes lignes paresseusement à la lecture (comme le ferait une base
   document) et/ou progressivement par petits lots en arrière-plan avec
   un outil de changement de schéma en ligne. Une fois le remplissage
   terminé et vérifié, rendre les nouvelles colonnes obligatoires.

4. « Sans schéma » est trompeur : le code qui lit les données suppose
   toujours une structure ; c’est un schéma implicite, non imposé par la
   base (schema-on-read). Le coût passe du moment de la migration à
   chaque chemin de lecture. Aucune approche n’est clairement gagnante :
   le schema-on-read convient aux données hétérogènes ; quand tous les
   enregistrements doivent partager une structure, un schéma imposé la
   documente et la garantit.

GRADING_RUBRIC:
- Doit nommer correctement schema-on-read vs schema-on-write
- Doit décrire le coût à long terme de la gestion des anciens formats vs
  le coût opérationnel de la réécriture de grandes tables
- Doit proposer des colonnes à NULL par défaut + remplissage paresseux/
  progressif
- Doit réfuter « sans schéma » avec l’argument du schéma implicite
- Bonus : l’analogie typage statique vs dynamique
```

---

## Scénario 5 : la refonte du registre bancaire
**Difficulté : ⭐⭐⭐⭐**

```
QUESTION:
Une banque en ligne stocke les soldes des comptes dans une table
`accounts` modifiable et met à jour les soldes sur place. Problèmes :
- Un bug le mois dernier a appliqué certains frais deux fois ; personne
  ne peut reconstituer les bons soldes
- Les régulateurs exigent une piste d’audit complète de chaque
  changement
- Le produit veut trois nouveaux écrans : un graphique des dépenses par
  catégorie, un relevé mensuel en PDF, et une vue pour les analystes
  fraude
- Les transactions par carte arrivent par pics (Black Friday)

1. Proposez une conception en event sourcing avec CQRS. Nommez au moins
   cinq types d’événements et trois vues matérialisées.
2. Comment corrigeriez-vous le bug des frais doublés dans votre
   conception ?
3. Certains paiements par carte sont en devises étrangères, et le relevé
   affiche les montants convertis en EUR. Comment garder les vues
   reproductibles ?
4. Un client clôture son compte et demande l’effacement au titre du
   RGPD, mais le droit bancaire impose de conserver les enregistrements
   de transactions. Quelles tensions rencontrez-vous et quelles
   techniques peuvent aider ?
5. Quelle exigence d’ordre votre stockage d’événements doit-il garantir ?
```

```
CORRECT_ANSWER:
1. Un journal en ajout seul d’événements immuables, au passé, comme
   source de vérité, par ex. : AccountOpened, MoneyDeposited,
   CardPaymentAuthorized, CardPaymentSettled, TransferSent, FeeCharged,
   FeeRefunded, AccountClosed. Les commandes (par ex. « payer 40 € ») sont
   d’abord validées (fonds suffisants ?), et seules les valides
   deviennent des événements. Vues matérialisées (modèles de lecture) :
   solde courant par compte, dépenses par catégorie, relevés mensuels,
   vue analystes fraude. Chacune utilise le modèle de données adapté à
   ses requêtes.

2. Corriger le code de la vue, puis supprimer et recalculer les vues
   concernées en rejouant les événements dans l’ordre. Si des
   événements FeeCharged en double ont réellement été écrits, ajouter
   des événements compensatoires (FeeRefunded / une correction) plutôt
   que de modifier l’historique ; les vues les intègrent
   automatiquement.

3. Ne pas récupérer de taux de change en direct pendant le traitement
   des événements. Inclure le taux (et le montant converti) dans
   l’événement lui-même, ou rechercher le taux historique à l’horodatage
   de l’événement auprès d’une source qui renvoie toujours le même
   résultat pour le même horodatage.

4. Les événements sont immuables, mais contiennent des données
   personnelles. L’effacement ne peut pas simplement supprimer des
   événements d’un journal partagé. Options : stocker les données
   personnelles hors des événements (référencées par ID) pour pouvoir
   les supprimer séparément ; crypto-shredding (chiffrer les données
   personnelles avec une clé par utilisateur et supprimer la clé). La
   conservation légale peut primer sur l’effacement pour les
   enregistrements de transactions (comme au chapitre 1), donc garder ce
   qui est légalement requis, minimiser/anonymiser le reste, et
   consulter le service juridique. Compromis : le crypto-shredding
   complique le recalcul de l’état dérivé.

5. Toutes les vues matérialisées doivent traiter les événements dans
   exactement le même ordre que celui du journal, ce qui n’est pas
   toujours facile dans un système distribué.

Points bonus : le journal sert de piste d’audit aux régulateurs ; les
ajouts séquentiels absorbent les pics du Black Friday pendant que les
vues rattrapent leur retard ; le rejeu ne doit pas renvoyer de
notifications (effets de bord).

GRADING_RUBRIC:
- Doit décrire un journal d’événements + des vues dérivées, avec des
  événements au passé et la validation des commandes
- Doit expliquer la correction des bugs par recalcul des vues et/ou
  événements compensatoires
- Doit traiter les taux de change de façon déterministe
- Doit aborder RGPD vs immuabilité avec un stockage externe ou le
  crypto-shredding, et mentionner la conservation légale
- Doit énoncer l’exigence d’ordre identique
- Bonus : piste d’audit, absorption des pics, effets de bord au rejeu
```

---

## Scénario 6 : la stratégie de données de la plateforme
**Difficulté : ⭐⭐⭐⭐⭐**

```
QUESTION:
Vous êtes l’architecte principal d’une marketplace de voyage. Les
systèmes :
- Les annonces (hôtels, chambres, équipements, photos, conditions
  d’annulation qui varient énormément d’un établissement à l’autre)
- Les réservations et paiements
- Une fonctionnalité de recommandation « les voyageurs qui ont séjourné
  ici ont aussi aimé… » entraînée sur 400 millions de réservations
  passées
- Un graphe de connaissances reliant destinations, monuments, événements
  et quartiers, enrichi de données ouvertes de Wikidata
- Une appli mobile dont les écrans changent à chaque sprint
- L’analytique financière sur le chiffre d’affaires et les marges

Le CTO demande : « Doit-on standardiser sur une seule base de données et
un seul modèle de données pour tout ? »

Rédigez une recommandation. Pour chaque système, choisissez un modèle de
données (et un langage de requête si pertinent), justifiez-le avec les
compromis de ce chapitre, et expliquez comment les données circulent
entre les systèmes. Terminez par votre réponse à la question du CTO.
```

```
CORRECT_ANSWER:
Une bonne réponse attribue les modèles selon leur adéquation et les
relie par des données dérivées :

- Annonces → modèle document (ou relationnel avec colonnes JSON) :
  chaque annonce est un arbre de données un-à-quelques (chambres,
  équipements, photos) chargé ensemble ; les conditions d’annulation sont
  hétérogènes, donc le schema-on-read aide. Référencer les entités
  partagées (destinations, propriétaires) par ID (normalisé).

- Réservations et paiements → relationnel : relations plusieurs-à-un
  (réservation → voyageur, chambre, annonce), fort besoin de jointures,
  de cohérence et de transactions ; normalisé pour l’OLTP.
  Éventuellement event sourcing pour les paiements/réservations (piste
  d’audit, vues reproductibles, erreurs réversibles), en prenant garde
  aux taux de change (les stocker dans les événements), au RGPD
  (crypto-shredding ou données personnelles externes) et aux effets de
  bord.

- Recommandations → DataFrames et matrices : transformer les
  réservations en matrice creuse utilisateurs × annonces, avec
  catégories encodées en one-hot et dates mises à l’échelle, et entraîner
  avec l’algèbre linéaire dans Spark/Pandas. Dérivé en batch des données
  de réservation.

- Graphe de connaissances → modèle de graphe : triple store avec
  RDF/SPARQL (les URI évitent les conflits lors de la fusion avec
  Wikidata) ou graphe de propriétés avec Cypher ; relations plusieurs-à-
  plusieurs et parcours de longueur variable (« monuments de ce quartier
  de cette ville »).

- Appli mobile → couche API GraphQL : les clients demandent exactement
  les champs de chaque écran et changent leurs requêtes sans changement
  côté serveur ; volontairement restreint (pas de récursion ni de
  recherches arbitraires), avec des outils pour l’autorisation, la
  limitation de débit et l’appel des services internes. Elle peut
  s’appuyer sur toutes les bases ci-dessus.

- Analytique financière → entrepôt relationnel avec schéma en étoile
  (fact_bookings avec dimensions date, annonce, destination, canal,
  client) ; la dénormalisation convient aux données historiques.
  Alimenté par ETL ou par des événements en flux.

Flux de données : réservations (système de référence) → événements/ETL →
entrepôt, données d’entraînement des recommandations et recherche ; les
données dérivées peuvent toujours être reconstruites depuis la source de
vérité.

Réponse au CTO : aucun modèle unique n’est le meilleur pour tout ; chacun
rend certaines données et requêtes faciles et d’autres maladroites (par
ex. les parcours de graphe en SQL sont maladroits ; le plusieurs-à-
plusieurs est maladroit en documents). Mais il faut éviter la
prolifération inutile : les modèles convergent (bases relationnelles
avec JSON, bases document avec jointures), donc un choix pragmatique
pourrait être par ex. PostgreSQL avec colonnes JSON pour les annonces et
réservations, plus un graphe spécialisé, un entrepôt et des outils
DataFrame là où ils sont clairement rentables. Chaque système
supplémentaire ajoute un coût opérationnel.

GRADING_RUBRIC:
- Doit attribuer un modèle justifié à chacun des six systèmes
- Annonces : document/JSON (arbre, hétérogène) ; réservations :
  relationnel (jointures, cohérence), event sourcing optionnel avec ses
  pièges ; recommandations : DataFrames/matrices creuses ; graphe de
  connaissances : graphe (RDF/SPARQL ou graphe de propriétés) ; mobile :
  GraphQL avec ses limites ; finance : entrepôt en schéma en étoile
- Doit décrire la circulation des données (système de référence →
  données dérivées)
- Doit répondre au CTO avec nuance : aucun modèle ne convient à tout,
  mais la convergence et le coût opérationnel plaident pour consolider
  quand c’est possible
- Idée clé : le bon modèle dépend de la forme des données et des
  requêtes, et les hybrides sont souvent les meilleurs
- Pénalité : tout forcer dans un seul modèle sans traiter les cas
  maladroits
```

---

## 🏆 Chapitre 3 terminé !

Si vous avez parcouru les 10 modules, vous comprenez maintenant :

- ✅ Les modèles de données en couches, et l’intérêt des requêtes déclaratives
- ✅ Le décalage objet-relationnel, les ORM et le problème N+1
- ✅ Les arbres un-à-plusieurs, la localité et le modèle document
- ✅ Normalisation vs dénormalisation, et l’hydratation des ID
- ✅ Les relations plusieurs-à-plusieurs, les schémas en étoile et en flocon, la one big table
- ✅ Schema-on-read vs schema-on-write, et la convergence des bases document et relationnelles
- ✅ Les graphes de propriétés et Cypher, les triple stores et SPARQL, Datalog
- ✅ Ce que GraphQL ne peut volontairement pas faire
- ✅ L’event sourcing, CQRS et leurs pièges
- ✅ Les DataFrames, les matrices creuses et l’encodage one-hot

**La méta-leçon du chapitre 3 :** un modèle de données façonne la manière dont vous pensez votre problème. Les arbres conviennent aux documents, les réseaux de relations aux graphes, les faits qui changent aux journaux d’événements, les nombres pour le ML aux matrices, et le modèle relationnel reste le choix polyvalent par défaut. La compétence consiste à reconnaître la forme de vos données et de vos requêtes, et à savoir quand un hybride vous sert le mieux.

---

## 📝 Retour sur soi

Avant de passer au chapitre 4, demandez-vous :

1. Quel modèle de données mon projet actuel utilise-t-il, et correspond-il à la forme des données ?
2. Où, dans mon code, est-ce que je fais des jointures dans le code applicatif (hydratation des ID), et est-ce un bon choix ?
3. Ai-je déjà vu un système « sans schéma » où le schéma implicite a causé des bugs ?
4. Quelle partie d’un système que je connais gagnerait à avoir un journal d’événements comme source de vérité ?

---

→ Retour à la [vue d’ensemble du chapitre](./00-chapter-overview.md)
