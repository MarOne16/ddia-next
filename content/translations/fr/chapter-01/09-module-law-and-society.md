---
book_pages: "48-49"
pdf_pages: "48-49"
---

# Module 9 : Systèmes de données, droit et société

## 🎯 Objectif d’apprentissage
Comprendre comment les réglementations sur la vie privée (RGPD, CCPA) imposent de vraies contraintes d’ingénierie à l’architecture des systèmes de données, et pourquoi la minimisation des données n’est pas seulement une obligation légale mais aussi une bonne pratique d’ingénierie.

---

## 🎭 Situation : la demande d’effacement RGPD

C’est lundi matin. Votre équipe juridique vous transfère un e-mail :

> *« Madame, Monsieur, en application de l’article 17 du RGPD (droit à l’effacement), je demande la suppression complète de toutes les données personnelles que vous détenez à mon sujet. L’e-mail de mon compte est alice@example.com. Merci de me confirmer l’exécution dans un délai de 30 jours. »*

Vous ouvrez votre schéma d’architecture et réalisez que ces données existent dans :

1. **PostgreSQL** (table users) — les informations du compte d’Alice
2. **Cache Redis** — le profil utilisateur en cache
3. **Elasticsearch** — le contenu indexé créé par Alice
4. **Lac de données S3** — des logs d’événements bruts contenant le clickstream d’Alice
5. **Snowflake** — des tables analytiques transformées avec son historique d’achats
6. **Kafka** — un journal d’événements avec les activités d’Alice (en ajout seul, immuable)
7. **Un modèle de ML entraîné** — un modèle de recommandation entraîné sur des données incluant le comportement d’Alice
8. **Des bandes de sauvegarde** — des sauvegardes complètes hebdomadaires remontant à 2 ans

---

## 🤔 À VOUS — Pouvez-vous effacer Alice ?

```
QUESTION_1:
Pour chacun des 8 systèmes ci-dessus, répondez :
1. POUVEZ-vous supprimer les données d’Alice de ce système ?
2. COMMENT le feriez-vous ?
3. Quels sont les défis techniques ?

Portez une attention particulière aux systèmes 6, 7 et 8 — ce sont les plus difficiles.
```

```
CORRECT_ANSWER_1:
1. PostgreSQL — FACILE
   DELETE FROM users WHERE email = 'alice@example.com';
   Et propager aux tables liées (commandes, avis, etc.)
   Défi : les contraintes de clés étrangères peuvent empêcher la suppression → il faut
   du CASCADE ou de l’anonymisation.

2. Cache Redis — FACILE
   DEL user:alice@example.com
   Ou simplement laisser expirer le TTL.
   Défi : il faut connaître TOUTES les clés de cache associées à Alice.

3. Elasticsearch — MODÉRÉ
   Suppression par requête : DELETE /index/_doc?q=user:alice@example.com
   Puis forcer une fusion pour récupérer l’espace disque.
   Défi : Elasticsearch stocke les données dans des segments immuables.
   La suppression marque les documents comme supprimés, mais leur retrait physique
   n’a lieu que lors de la fusion des segments.

4. Lac de données S3 (logs bruts) — DIFFICILE
   Les logs d’événements bruts contiennent les événements d’Alice entremêlés avec ceux
   d’autres utilisateurs dans les mêmes fichiers (par ex. un fichier Parquet d’1 million
   d’événements, dont 50 appartiennent à Alice).

   Options :

   a) Réécrire des fichiers entiers sans les événements d’Alice (coûteux, lent)

   b) Utiliser un format respectueux de la vie privée avec un chiffrement par utilisateur → supprimer
      la clé de chiffrement d’Alice (crypto-shredding)

   c) Tenir un « manifeste de suppression » et filtrer au moment de la requête

   Défi : cela peut nécessiter de réécrire des TÉRAOCTETS de données.

5. Snowflake — MODÉRÉ
   DELETE FROM tables WHERE user_id = (ID d’Alice)
   Mais : si les données d’Alice font partie de tables agrégées (par ex.
   « revenue_by_region »), sa contribution individuelle est mathématiquement
   intégrée à l’agrégat. Peut-on la « dé-agréger » ?

   Défi : les données agrégées/dérivées ne sont pas forcément supprimables de
   façon significative.

6. Kafka (journal en ajout seul) — TRÈS DIFFICILE ⚠️
   Kafka est conçu pour être EN AJOUT SEUL et IMMUABLE. On ne peut pas
   supprimer un message précis au milieu d’un topic.

   Options :

   a) Attendre l’expiration de la rétention (mais cela peut prendre des mois/années)

   b) Utiliser la compaction de log avec des enregistrements tombstone

   c) Chiffrer par utilisateur et supprimer la clé (crypto-shredding)

   d) Réécrire tout le topic sans les événements d’Alice (extrêmement
      coûteux et risqué en exploitation)

   C’est le point clé de Kleppmann : « Comment garantir la suppression de certaines
   données au milieu d’un fichier censé être immuable ? »

7. Modèle de ML entraîné — EXTRÊMEMENT DIFFICILE ⚠️
   Les données d’Alice ont influencé les poids du modèle. Peut-on « désapprendre » sa
   contribution sans tout ré-entraîner depuis zéro ?

   Options :

   a) Ré-entraîner le modèle sans les données d’Alice (coûteux mais complet)

   b) Utiliser des techniques de « machine unlearning » (domaine de recherche, pas prêt pour la production)

   c) Soutenir que les poids du modèle ne constituent pas des « données personnelles »
      (juridiquement incertain)

   C’est un sujet de débat actif, à la fois juridique et technique.

8. Bandes de sauvegarde — MODÉRÉ À DIFFICILE
   Options :

   a) Tenir un « manifeste de suppression » — lors d’une restauration,
      appliquer les suppressions avant que les données ne deviennent accessibles

   b) Chiffrer par utilisateur et détruire les clés (crypto-shredding)

   c) Accepter que la suppression dans les sauvegardes n’est pas faisable et s’appuyer sur
      les politiques de rétention (les sauvegardes expirent après 2 ans)

   Défi : on ne peut pas facilement modifier un enregistrement précis sur une bande de sauvegarde.

GRADING_RUBRIC:
- Doit traiter les 8 systèmes
- Doit identifier Kafka (journal immuable) comme le défi le plus difficile
- Doit mentionner le crypto-shredding pour au moins un système
- Doit reconnaître que la suppression dans un modèle de ML est un problème ouvert
- Idée clé : l’effacement RGPD crée des DÉFIS D’INGÉNIERIE pour les
  architectures construites autour de l’immuabilité
- Bonus : mentionner le « machine unlearning »
- Bonus : mentionner la tension entre journaux en ajout seul et suppression
```

---

## 📖 La révélation : quand les systèmes de données rencontrent le droit

![Vie privée et conformité juridique](./assets/data_privacy_compliance.png)

### Les réglementations clés

**RGPD (UE) :**
- Droit à l’effacement (droit à l’oubli)
- Les données ne peuvent être collectées que pour une finalité déterminée et explicite
- Elles ne peuvent pas être utilisées à d’autres fins que celle initialement annoncée
- Elles ne doivent pas être conservées plus longtemps que nécessaire

**CCPA (Californie) :**
- Des droits similaires pour les résidents de Californie
- Droit de savoir quelles données sont collectées
- Droit de faire supprimer ses données personnelles
- Droit de s’opposer à la vente de ses données

**Règlement européen sur l’IA (AI Act) :**
- Des restrictions sur l’utilisation des données personnelles dans les systèmes d’IA
- Des exigences de transparence et d’explicabilité

---

## 🤔 À VOUS — Le débat sur la minimisation des données

```
QUESTION_2:
Kleppmann présente le principe de « minimisation des données » (en allemand :
Datensparsamkeit — littéralement « économie de données ») :

« Ne collectez pas de données dont vous n’avez pas besoin. Ne conservez pas de données
plus longtemps que nécessaire. »

Cela CONTREDIT la philosophie du « big data » : « Stockez tout !
Ça pourrait servir un jour ! »

1. Argumentez EN FAVEUR de la minimisation des données (3 raisons)
2. Argumentez CONTRE la minimisation des données (3 raisons)
3. Quelle approche vous semble juste ? Existe-t-il un juste milieu ?
```

```
CORRECT_ANSWER_2:
ARGUMENTS EN FAVEUR DE LA MINIMISATION :

1. CONFORMITÉ LÉGALE : le RGPD l’impose. Collecter des données sans
   finalité déterminée est illégal dans l’UE. Les amendes peuvent atteindre 4 %
   du chiffre d’affaires mondial.

2. RISQUE DE SÉCURITÉ : des données que vous n’avez pas NE PEUVENT PAS fuiter. Chaque
   donnée supplémentaire stockée est un passif. Si des pirates volent
   votre base, les dégâts sont proportionnels à ce que vous stockiez.
   « Le calcul coûts-bénéfices doit aussi tenir compte des
   risques de responsabilité et d’atteinte à la réputation si les données venaient
   à fuiter. »

3. SIMPLICITÉ D’INGÉNIERIE : moins de données = des systèmes plus simples, un stockage
   moins cher, des requêtes plus rapides, des migrations plus faciles, des audits de conformité
   plus simples. Chaque champ que vous NE stockez PAS est un champ que vous n’avez pas
   à maintenir, migrer, indexer ou justifier.

ARGUMENTS CONTRE LA MINIMISATION :

1. OPPORTUNITÉS MANQUÉES : ces données de clickstream « inutiles » pourraient révéler
   une idée produit qui multiplie la croissance par 10. On ne peut pas collecter
   rétroactivement des données qu’on n’a pas stockées.

2. LE ML A BESOIN DE DONNÉES : les modèles de ML s’améliorent avec plus de données. Jeter
   les données d’entraînement limite votre capacité à améliorer les modèles dans le temps.

3. DÉBOGAGE ET INVESTIGATION : quand quelque chose tourne mal, des logs détaillés
   sont inestimables. Si vous avez minimisé la journalisation, vous risquez de ne pas pouvoir
   diagnostiquer les problèmes de production.

JUSTE MILIEU :
- ANONYMISER plutôt que supprimer : retirer les données personnelles mais garder les données
  comportementales
- UTILISER DES POLITIQUES DE RÉTENTION : garder les données détaillées 30 jours, les données
  agrégées 2 ans, supprimer le reste
- CHIFFRER PAR UTILISATEUR : stocker des données chiffrées. Pour « supprimer » un utilisateur,
  supprimer sa clé de chiffrement (crypto-shredding)
- SÉPARER LES DONNÉES PERSONNELLES DE L’ANALYTIQUE : stocker les profils utilisateur dans un système
  (avec capacité de suppression), les événements analytiques dans un autre (avec des
  identifiants pseudonymisés)
- COLLECTER AVEC UNE FINALITÉ : ne pas tout collecter « au cas où ».
  Définir des cas d’usage précis à l’avance, ne collecter que ce qui est nécessaire à
  ces cas d’usage.

GRADING_RUBRIC:
- Doit donner au moins 2 arguments pour chaque camp
- Doit proposer un juste milieu
- Idée clé : c’est un VÉRITABLE COMPROMIS, pas une réponse tranchée
- Doit mentionner le risque de sécurité comme argument en faveur de la minimisation
- Bonus : mentionner l’anonymisation et le crypto-shredding
- Bonus : mentionner les politiques de rétention
```

---

## 🤔 À VOUS — Le scénario éthique

```
QUESTION_3:
Kleppmann soulève un point grave que beaucoup d’ingénieurs négligent :

« Quand des données peuvent révéler des comportements criminalisés (par ex.
l’homosexualité dans plusieurs pays du Moyen-Orient et d’Afrique, ou le recours à
l’avortement dans plusieurs États des États-Unis), stocker ces données
crée de réels risques pour la sécurité des utilisateurs. »

Vous construisez une application de suivi du cycle menstruel. Vos données incluent :
- Les dates du cycle menstruel de l’utilisatrice
- Les résultats de tests de grossesse
- Des données de localisation (GPS du téléphone)

Un gouvernement émet une injonction exigeant toutes les données d’une utilisatrice
précise, soupçonnée d’avoir cherché à avorter illégalement.

1. Quelles données détenez-vous qui pourraient être incriminantes ?
2. Si vous aviez pratiqué la minimisation des données, en quoi la situation
   serait-elle différente ?
3. Quelles décisions d’architecture auriez-vous pu prendre pour protéger les utilisatrices ?
```

```
CORRECT_ANSWER_3:
1. Données incriminantes :
   - Des règles absentes puis un retour soudain à un cycle normal → indice
     indirect d’une interruption de grossesse
   - Résultats de tests de grossesse → preuve directe d’une grossesse
   - Données de localisation à proximité de cliniques pratiquant l’avortement → preuve de déplacement
   - Logs d’adresses IP → localisation approximative dans le temps
   - Même les recherches dans l’application pourraient être révélatrices

2. Avec la minimisation des données :
   - Ne pas stocker de données de localisation (une app de suivi du cycle n’a PAS BESOIN du GPS)
   - Ne pas journaliser les adresses IP (ou les hacher immédiatement)
   - Stocker les données du cycle uniquement sur l’appareil (pas sur vos serveurs) — local-first
   - Ne pas stocker les résultats de tests de grossesse (l’utilisatrice peut les suivre localement)
   - Avec ces pratiques, vous n’auriez AUCUNE donnée à remettre au
     gouvernement, parce que vous ne l’auriez jamais collectée.
   - « Des données que vous n’avez pas ne peuvent pas faire l’objet d’une réquisition. »

3. Décisions d’architecture pour protéger les utilisatrices :

   a) ARCHITECTURE LOCAL-FIRST : stocker les données sensibles uniquement sur l’appareil de
      l’utilisatrice. Ne synchroniser vers le cloud que des données chiffrées, pour la sauvegarde, avec
      des clés détenues uniquement par l’utilisatrice.

   b) CHIFFREMENT DE BOUT EN BOUT : même si vous stockez des données sur vos serveurs,
      chiffrez-les de sorte que seule l’utilisatrice puisse les déchiffrer. Vous ne pouvez littéralement
      pas répondre à une réquisition, car vous ne pouvez pas lire les données.

   c) MINIMISATION DES DONNÉES PAR DÉFAUT : ne pas collecter de données inutiles
      aux fonctionnalités essentielles du produit.

   d) PSEUDONYMISATION : utiliser des identifiants aléatoires plutôt que des adresses e-mail.
      Même si les données sont réquisitionnées, elles ne peuvent pas être reliées à une personne.

   e) PAS D’ANALYTIQUE CÔTÉ SERVEUR : si vous devez faire de l’analytique, faites-la sur
      des données agrégées et anonymisées qui ne peuvent pas être reliées à des individus.

IDÉE CLÉ : les décisions d’architecture ont des CONSÉQUENCES HUMAINES. Le
choix technique « devons-nous stocker ces données sur nos serveurs ? » peut
littéralement affecter la sécurité et la liberté de quelqu’un.

GRADING_RUBRIC:
- Doit identifier au moins 3 types de données incriminantes
- Doit expliquer en quoi la minimisation des données aurait aidé
- Doit proposer au moins 2 décisions d’architecture protectrices
- Doit montrer qu’il ne s’agit PAS d’un cas hypothétique —
  de vrais cas se sont produits
- Idée clé : l’éthique de l’ingénierie compte autant que la compétence technique
- Bonus : mentionner le local-first ou le chiffrement de bout en bout
- Bonus : mentionner que « des données que vous n’avez pas ne peuvent pas être réquisitionnées »
```

---

## 📖 Le coût des données au-delà de la facture S3

Kleppmann formule un point fort que beaucoup d’ingénieurs ratent :

> « Les coûts du stockage dépassent la facture que vous payez pour S3. Le calcul coûts-bénéfices doit aussi tenir compte des risques de responsabilité, de l’atteinte à la réputation si les données venaient à fuiter, et du risque de frais juridiques et d’amendes. »

```
QUESTION_4:
Vous êtes data engineer et vous évaluez s’il faut stocker l’historique de navigation
des utilisateurs pour un éventuel usage futur. Calculez le coût RÉEL, pas seulement
le coût de stockage :

Coût de stockage : ~1 000 $/an pour 50 To sur S3

Quels autres coûts devez-vous prendre en compte ? Listez au moins 5 catégories de
coûts supplémentaires au-delà de la facture S3.
```

```
CORRECT_ANSWER_4:
Le coût RÉEL du stockage de 50 To d’historique de navigation :

1. STOCKAGE : 1 000 $/an (S3) ← C’est la partie FACILE

2. COÛTS DE SÉCURITÉ :
   - Chiffrement au repos et en transit
   - Contrôle d’accès et journalisation d’audit
   - Temps de l’équipe sécurité pour la surveillance
   - Tests d’intrusion
   - Planification de la réponse aux incidents
   Estimation : 10 000 à 50 000 $/an de surcoût sécurité

3. COÛTS DE CONFORMITÉ :
   - Revue juridique des accords de traitement des données
   - Ingénierie de conformité RGPD/CCPA (capacité de suppression, gestion
     du consentement, demandes d’accès des personnes concernées)
   - Coûts d’audit SOC 2 / PCI le cas échéant
   - Analyses d’impact relatives à la protection des données
   Estimation : 20 000 à 100 000 $/an en temps juridique + ingénierie

4. RESPONSABILITÉ EN CAS DE FUITE :
   - En cas de fuite : amendes RGPD jusqu’à 4 % du chiffre d’affaires mondial
   - Coûts de notification (obligatoire légalement dans de nombreuses juridictions)
   - Atteinte à la réputation (clients perdus, impact sur le cours de bourse)
   - Frais de défense juridique
   Espérance : probabilité × impact = significatif même à faible probabilité

5. SURCOÛT D’INGÉNIERIE :
   - Construire et maintenir des pipelines de suppression (conformité RGPD)
   - Catalogue de données et gouvernance
   - Gestion des contrôles d’accès
   - Surveillance de la qualité des données
   - Migration quand le format de stockage change
   Estimation : 0,5 à 1 ETP/an = 75 000 à 150 000 $

6. COÛT D’OPPORTUNITÉ :
   - Le temps d’ingénierie passé à gérer ces données n’est pas passé à développer
     des fonctionnalités produit
   - Si les données s’avèrent inutiles (fréquent !), tous ces coûts ont été gaspillés

7. RISQUE GOUVERNEMENTAL/JURIDIQUE :
   - Les données peuvent faire l’objet d’une réquisition
   - Les lois peuvent changer et rendre illégal un stockage auparavant légal
   - Risques politiques (sanctions, changements de règles de localisation des données)

COÛT RÉEL TOTAL : 100 000 à 300 000 $+/an, et non 1 000 $.
La facture S3 représente MOINS DE 1 % du coût réel.

GRADING_RUBRIC:
- Doit lister au moins 5 catégories de coûts au-delà du stockage
- Doit inclure la responsabilité en cas de fuite
- Doit inclure les coûts de conformité/d’ingénierie
- Idée clé : la facture S3 est le coût le MOINS significatif
- Bonus : estimer des montants en dollars
- Bonus : mentionner le coût d’opportunité
```

---

## 🧪 Quiz de contrôle

### Q1 : Le défi d’ingénierie du RGPD
```
QUESTION:
Votre système utilise un journal d’événements en ajout seul (comme Kafka) comme colonne
vertébrale de son architecture événementielle. Un utilisateur demande un effacement RGPD.

Proposez DEUX approches techniques différentes pour y répondre, en expliquant
les avantages et inconvénients de chacune.
```

```
CORRECT_ANSWER:
APPROCHE 1 : CRYPTO-SHREDDING
Comment : les événements de chaque utilisateur sont chiffrés avec une clé propre à cet utilisateur.
Quand un utilisateur demande l’effacement, on supprime sa clé de chiffrement. Les événements restent
dans le journal mais deviennent un charabia illisible.

Avantages :
- Pas besoin de réécrire le journal immuable
- « Suppression » instantanée (il suffit de supprimer la clé)
- Simple à mettre en place si le chiffrement existe déjà

Inconvénients :
- Ajoute un surcoût de chiffrement/déchiffrement à chaque lecture/écriture
- La gestion des clés devient une infrastructure critique
- Interprétation réglementaire : certaines autorités peuvent ne pas considérer des données
  chiffrées mais présentes comme « supprimées »

APPROCHE 2 : RÉÉCRITURE DU TOPIC
Comment : créer une nouvelle version du topic en copiant tous les événements SAUF ceux
de l’utilisateur supprimé. Puis basculer vers le nouveau topic et supprimer
l’ancien.

Avantages :
- Les données sont physiquement supprimées — aucune ambiguïté
- Aucun surcoût permanent (pas de chiffrement)

Inconvénients :
- Extrêmement coûteux pour de gros topics (réécrire des téraoctets)
- Nécessite une interruption ou une double lecture complexe pendant la bascule
- Il faut mettre à jour tous les consommateurs en aval pour lire le nouveau topic
- Risqué en exploitation

GRADING_RUBRIC:
- Doit proposer 2 approches distinctes
- Doit inclure avantages ET inconvénients pour chacune
- Doit inclure le crypto-shredding comme l’une des approches
- Idée clé : il n’existe pas de solution parfaite pour concilier RGPD et journaux immuables
```

### Q2 : Cadre éthique
```
QUESTION:
Vous concevez une nouvelle fonctionnalité qui suit le comportement des utilisateurs pour améliorer
les recommandations de produits. Avant de la construire, quelles 5 questions devriez-vous
vous poser pour garantir des pratiques éthiques en matière de données ?
```

```
CORRECT_ANSWER:
La check-list éthique des données :

1. « CES DONNÉES SONT-ELLES NÉCESSAIRES à la finalité annoncée ? »
   (Minimisation des données — ne collecter que le nécessaire)

2. « L’UTILISATEUR SAIT-IL que nous collectons ces données, et a-t-il DONNÉ SON CONSENTEMENT ? »
   (Transparence et consentement éclairé)

3. « QUE SE PASSE-T-IL SI CES DONNÉES FUITENT ? »
   (Évaluer l’impact : gêne ? perte financière ? sécurité physique ?)

4. « POUVONS-NOUS ATTEINDRE LE MÊME OBJECTIF avec moins de données ou des données anonymisées ? »
   (Protection de la vie privée dès la conception — utiliser l’approche la moins intrusive)

5. « COMBIEN DE TEMPS DEVONS-NOUS CONSERVER CES DONNÉES, et quand les supprimerons-nous ? »
   (Politique de rétention — ne pas garder les données indéfiniment « au cas où »)

Questions bonus :
6. « Ces données pourraient-elles servir à discriminer des utilisateurs ? »
   (Biais et équité dans les modèles de ML)
7. « Un gouvernement pourrait-il nous contraindre à les lui remettre ? »
   (Évaluation des risques juridiques et politiques)
8. « Serais-je à l’aise si mes propres données étaient traitées ainsi ? »
   (Le test de l’empathie)

GRADING_RUBRIC:
- Doit inclure au moins 4 des 5 questions principales
- Doit inclure la minimisation des données
- Doit inclure le consentement/la transparence
- Doit inclure l’évaluation de l’impact d’une fuite
- Idée clé : l’éthique est une contrainte de CONCEPTION, pas une réflexion après coup
```

---

## 💡 À retenir

> **Les réglementations sur la vie privée comme le RGPD ne sont pas de simples cases juridiques à cocher — elles créent des défis d’ingénierie fondamentaux, en particulier pour les architectures construites autour de structures de données immuables (journaux en ajout seul, données d’entraînement de ML, sauvegardes). Le coût réel du stockage de données personnelles représente 100 fois la facture S3 quand on tient compte de la sécurité, de la conformité, de la responsabilité en cas de fuite et du surcoût d’ingénierie. Parfois, la meilleure décision d’architecture est de ne pas stocker les données du tout.**

---

→ [Module 10 : Évaluation finale du chapitre 1](./10-module-final-assessment.md)
