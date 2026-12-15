---
book_pages: "47-49"
pdf_pages: "71-73"
---

# Module 7 : L’humain et la fiabilité

## 🎯 Objectif d’apprentissage
Comprendre pourquoi l’« erreur humaine » est un symptôme plutôt qu’une cause, quelles mesures techniques réduisent l’impact des erreurs, comment fonctionnent les postmortems sans reproche, et comment juger du niveau de fiabilité dont une application a réellement besoin.

---

## 🎭 Situation : la modification de configuration

Vous dirigez l’équipe plateforme d’une startup de paiement de 60 ingénieurs. Hier à 17:05, Sam, membre de l’équipe, a modifié un paramètre de limitation de débit dans un fichier de configuration partagé et l’a déployé dans toutes les régions à la fois. Une faute de frappe a fixé la limite à **10 requêtes par seconde au lieu de 10 000**. Les paiements par carte ont échoué pendant **38 minutes** dans toutes les régions.

Ce matin, le COO écrit dans le canal d’incident :

> *« C’est une erreur humaine, ni plus ni moins. Sam aurait dû faire plus attention. Je veux une nouvelle règle : chaque modification de config doit être validée par deux directeurs. Et franchement, Sam doit-il rester dans la rotation d’astreinte ? »*

Le CTO répond :

> *« De toute façon, notre système de config est un vrai bazar. On devrait le réécrire de zéro en Rust. »*

---

## 🤔 À VOUS — Qu’est-ce qui a vraiment mal tourné ?

```
QUESTION_1:
1. « Sam aurait dû faire plus attention » est-elle une conclusion utile ?
   Que dit le livre du fait d’étiqueter les incidents comme « erreur
   humaine » ?
2. Et le « réécrivons-le en Rust » du CTO ?
3. Proposez au moins quatre mesures TECHNIQUES qui auraient empêché ou
   raccourci cette panne.
4. Comment mèneriez-vous la revue de cet incident ?
```

```
CORRECT_ANSWER_1:
1. Non. Blâmer les gens est contre-productif. Ce que nous appelons
   « erreur humaine » n’est pas la cause d’un incident mais le symptôme
   d’un problème dans le système sociotechnique au sein duquel les gens
   font de leur mieux. Les vraies questions : pourquoi une simple faute
   de frappe a-t-elle pu atteindre toutes les régions à la fois ?
   Pourquoi n’y avait-il aucune validation ? Pourquoi a-t-elle été
   déployée à 17:05 sans déploiement progressif ? Ajouter des
   validations de directeurs ajoute surtout du délai et ne règle rien
   de tout cela.

2. C’est aussi une réponse simpliste. Le livre avertit explicitement que
   « Nous devons réécrire le backend en Haskell » n’est pas plus
   productif que « Bob aurait dû faire plus attention ». Il faut se
   méfier des réponses simplistes et apprendre comment le système
   fonctionne réellement auprès de ceux qui l’exploitent au quotidien.

3. Mesures techniques (livre + ajouts raisonnables) :
   - Déploiement progressif des modifications de configuration (une
     région ou un petit pourcentage d’abord)
   - Mécanismes de retour arrière pour annuler rapidement une
     modification de configuration
   - Tests approfondis / validation des valeurs de config (par ex.
     rejeter une limite 1 000 fois plus basse que la valeur actuelle)
   - Monitoring détaillé et clair, avec alertes sur le taux de succès
     des paiements
   - Outils d’observabilité pour diagnostiquer rapidement
   - Des interfaces bien conçues qui encouragent la bonne action (par
     ex. une UI de config typée qui affiche « ceci réduit la limite de
     99,9 % »)

4. Un postmortem sans reproche : les personnes impliquées partagent tous
   les détails de ce qui s’est passé sans crainte de sanction, pour que
   l’organisation apprenne. La revue peut révéler le besoin de changer
   les priorités, d’investir dans des domaines négligés ou de changer
   les incitations.

GRADING_RUBRIC:
- Doit rejeter le reproche et décrire l’« erreur humaine » comme un
  symptôme du système sociotechnique
- Doit aussi rejeter la réécriture comme réponse simpliste
- Doit lister au moins quatre mesures techniques ; au moins deux doivent
  venir du livre (déploiement progressif, retour arrière, tests,
  monitoring, observabilité, bonnes interfaces)
- Doit décrire un postmortem sans reproche
- Bonus : remarquer que sanctionner Sam pousserait les gens à cacher des
  détails lors des prochains incidents
- Bonus : remarquer que la config a été déployée dans toutes les régions
  à la fois (faute corrélée, module 6)
```

---

## 📖 La révélation : les humains font partie du système

Les humains conçoivent, construisent et exploitent les logiciels. Contrairement aux machines, ils ne se contentent pas de suivre des règles : ils sont **créatifs et adaptables**, ce qui est une force, mais les rend aussi imprévisibles et conduit parfois à des erreurs malgré de bonnes intentions.

Le livre cite une étude de grands services internet selon laquelle **les modifications de configuration par les opérateurs étaient la première cause de pannes**, tandis que les fautes matérielles (serveurs ou réseau) ne jouaient un rôle que dans **10 à 25 %** des cas.

L’argument central de Kleppmann :

> Blâmer les gens pour leurs erreurs est contre-productif. Ce que nous appelons « erreur humaine » n’est pas vraiment la cause d’un incident, mais plutôt le symptôme d’un problème du système sociotechnique dans lequel les gens font de leur mieux pour accomplir leur travail.

### Les mesures techniques qui aident

D’après le livre :
- **Des tests approfondis** : tests écrits à la main *et* tests de propriétés sur de nombreuses entrées aléatoires
- **Des mécanismes de retour arrière** pour annuler rapidement les modifications de configuration
- **Des déploiements progressifs** du nouveau code
- **Un monitoring détaillé et clair**
- **Des outils d’observabilité** pour diagnostiquer les problèmes en production
- **Des interfaces bien conçues** qui encouragent « la bonne action » et découragent « la mauvaise »

---

## 🔑 Concept critique : le problème, ce sont souvent les priorités

Toutes ces mesures coûtent du temps et de l’argent. Entre plus de fonctionnalités et plus de tests, beaucoup d’organisations choisissent, on peut le comprendre, les fonctionnalités. Puis, quand une erreur évitable survient, le livre dit :

> Blâmer la personne qui a commis l’erreur n’a pas de sens ; le problème, ce sont les priorités de l’organisation.

C’est pourquoi les organisations adoptent les **postmortems sans reproche** (blameless postmortems) : les gens partagent tous les détails de ce qui s’est passé sans crainte de sanction, pour que d’autres apprennent à éviter des problèmes similaires. Il peut en résulter un changement de priorités business, un investissement dans des domaines négligés, des incitations différentes, ou la remontée d’un problème systémique à la direction.

Et la règle générale des enquêtes d’incident : **méfiez-vous des réponses simplistes.**

| Réponse simpliste | Pourquoi elle échoue |
|---|---|
| « Bob aurait dû faire plus attention. » | Ne change pas le système ; le remplaçant de Bob fera la même erreur |
| « Nous devons réécrire le backend en Haskell. » | Coût énorme, ne traite pas la façon dont l’erreur s’est produite |
| ✅ Apprendre comment fonctionne le système sociotechnique auprès de ceux qui y travaillent chaque jour | Mène à des améliorations ciblées |

---

## 🤔 À VOUS — Quel niveau de fiabilité faut-il ?

```
QUESTION_2:
Pour chaque application ci-dessous, décidez ce qui compte le plus :
éviter les PANNES temporaires, ou éviter la PERTE/CORRUPTION permanente
de données. Justifiez, et dites où vous pourriez consciemment accepter
une fiabilité moindre.

a) Une application familiale de stockage de photos
b) Un système comptable dont les chiffres servent de preuves au tribunal
c) Un prototype pour un marché non éprouvé, construit en 6 semaines
d) Une carte de suivi de livraison de repas
```

```
CORRECT_ANSWER_2:
a) La perte de données est la catastrophe. Une panne temporaire de
   quelques minutes ou heures est tolérable, mais un parent qui perd
   toutes les photos de ses enfants, non (l’exemple du livre). Investir
   dans des sauvegardes durables et testées et des procédures de
   restauration.

b) L’exactitude avant tout. Le scandale Horizon de la Poste britannique :
   de 1999 à 2019, des centaines de gérants de bureaux de poste au
   Royaume-Uni ont été condamnés pour vol ou fraude parce qu’un logiciel
   comptable bogué affichait des déficits, probablement la plus grande
   erreur judiciaire de l’histoire britannique, rendue possible par la
   présomption juridique que les ordinateurs fonctionnent correctement.
   Des chiffres faux peuvent briser des vies.

c) Une fiabilité moindre peut être acceptable pour réduire le coût de
   développement, comme le livre l’admet, mais il faut être conscient
   que l’on prend des raccourcis et garder les conséquences en tête (par
   ex. ne pas stocker de données utilisateur irremplaçables sans
   sauvegarde).

d) Les pannes comptent davantage sur le moment (livreurs et clients s’y
   fient en direct), mais les données elles-mêmes sont éphémères. Perdre
   quelques mises à jour de position est acceptable ; être en panne à
   l’heure du dîner ne l’est pas.

GRADING_RUBRIC:
- (a) doit privilégier l’absence de perte de données sur les courtes
  pannes
- (b) doit insister sur l’exactitude et devrait évoquer le scandale
  Horizon ou un raisonnement équivalent
- (c) doit accepter une fiabilité moindre en étant conscient des
  raccourcis pris
- (d) priorisation raisonnable de la disponibilité sur la durabilité
- Idée clé : les exigences de fiabilité dépendent de l’application ; une
  perte/corruption permanente de données est généralement pire qu’une
  panne temporaire
```

---

## 🧪 Quiz de contrôle

### Q1 : Les causes des pannes
```
QUESTION:
D’après l’étude citée dans le livre, quelle était la première cause de
pannes dans les grands services internet, et quelle part impliquait des
fautes matérielles ? Qu’est-ce que cela implique pour vos
investissements en fiabilité ?
```
```
CORRECT_ANSWER:
Les modifications de configuration par les opérateurs étaient la
première cause ; les fautes matérielles (serveurs ou réseau) ne jouaient
un rôle que dans 10 à 25 % des cas.

Implication : investir seulement dans la redondance matérielle passe à
côté de la plupart des pannes. Il faut investir fortement dans une
gestion sûre des changements : validation de la config, déploiements
progressifs, retour arrière rapide, monitoring, observabilité, et des
interfaces qui rendent la bonne action facile.

GRADING_RUBRIC:
- Doit nommer les modifications de configuration par les opérateurs
- Doit donner le chiffre de 10 à 25 % pour le matériel (approximativement)
- Doit conclure que l’outillage de gestion des changements mérite
  l’investissement
```

### Q2 : Sans reproche ne veut pas dire sans responsabilité
```
QUESTION:
Un manager objecte : « Les postmortems sans reproche signifient que
personne n’est jamais responsable de rien. » Que lui répondriez-vous ?
```
```
CORRECT_ANSWER:
Sans reproche signifie que les gens ne sont pas sanctionnés pour avoir
raconté ce qui s’est passé, donc ils partagent TOUS les détails. Sans
cela, ils cachent des informations et l’organisation ne peut pas
apprendre. La responsabilité se déplace vers l’organisation : le
postmortem produit des actions concrètes (avec responsables et
échéances) pour corriger le système, et peut révéler que le vrai
problème, ce sont les priorités (par ex. les fonctionnalités choisies au
détriment des tests), ce qui relève de la direction. C’est une
responsabilité d’amélioration du système, pas une sanction de
l’individu.

GRADING_RUBRIC:
- Doit expliquer que la peur de la sanction pousse à cacher des détails
- Doit expliquer que les postmortems produisent des actions et un
  apprentissage organisationnel
- Doit relier cela aux priorités de l’organisation / à la responsabilité
  de la direction
```

### Q3 : Le scandale Horizon
```
QUESTION:
Que s’est-il passé dans le scandale Horizon de la Poste britannique, et
quelle leçon en tirer pour les ingénieurs qui construisent des logiciels
de gestion « ordinaires » ?
```
```
CORRECT_ANSWER:
Entre 1999 et 2019, des centaines de personnes gérant des bureaux de
poste au Royaume-Uni ont été condamnées pour vol ou fraude parce que le
logiciel comptable Horizon affichait des déficits dans leurs comptes. On
a fini par montrer que beaucoup de ces déficits étaient dus à des bugs
logiciels, et de nombreuses condamnations ont été annulées. Cela a été
rendu possible par une présomption du droit anglais selon laquelle les
ordinateurs fonctionnent correctement sauf preuve du contraire. Des
personnes ont été emprisonnées à tort, ont fait faillite, et certaines
se sont suicidées.

Leçon : la fiabilité n’est pas réservée aux centrales nucléaires ou au
contrôle aérien. Les bugs des logiciels de gestion peuvent causer de
graves préjudices aux personnes. Les ingénieurs ne devraient jamais
supposer que leur logiciel est sans bug, devraient rendre les erreurs
détectables et auditables, et prendre l’exactitude au sérieux même dans
les applications « banales ».

GRADING_RUBRIC:
- Doit décrire le scandale avec exactitude (bugs du logiciel comptable,
  condamnations injustes, 1999–2019)
- Doit mentionner la présomption juridique de fiabilité des ordinateurs
- Doit en tirer une leçon sur la fiabilité des logiciels de gestion
  ordinaires
```

---

## 💡 À retenir

> **L’« erreur humaine » est un symptôme du système sociotechnique, pas une cause racine : réduisez son impact par les tests, les déploiements progressifs, le retour arrière rapide, le monitoring et de bonnes interfaces, apprenez grâce aux postmortems sans reproche, et rappelez-vous que même un logiciel « banal » peut faire de vrais dégâts quand il n’est pas fiable.**

---

## 🔗 Et ensuite

Un système fiable aujourd’hui peut ne plus l’être demain, quand la charge sera dix fois plus élevée.

→ [Module 8 : Scalabilité](./08-module-scalability.md)
