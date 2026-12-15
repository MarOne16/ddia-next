---
book_pages: "52-56"
pdf_pages: "76-80"
---

# Module 9 : Maintenabilité : exploitabilité, simplicité, évolutivité

## 🎯 Objectif d’apprentissage
Expliquer pourquoi l’essentiel du coût d’un logiciel vient après son lancement, et évaluer un système selon les trois principes de maintenabilité du livre : **exploitabilité**, **simplicité** et **évolutivité**, y compris les compromis liés à l’automatisation, à l’abstraction et aux décisions irréversibles.

---

## 🎭 Situation : hériter du système de facturation

Vous venez de devenir tech lead de l’équipe facturation d’une compagnie d’assurance. Le système de facturation a 12 ans. Voici ce que vous découvrez :

- Les deux ingénieurs qui l’ont conçu sont partis il y a des années ; personne ne sait pourquoi les factures sont générées par une procédure stockée de 4 000 lignes.
- Un script maison d’« auto-guérison » redémarre les services quand les contrôles de santé échouent. Quand il se dérègle, personne ne peut dire ce qu’il a fait ni pourquoi. Le mois dernier, il a redémarré la base de données en boucle pendant 2 heures.
- Chacun des 23 microservices utilise un format de logs différent, et 4 d’entre eux utilisent une file de messages que personne d’autre n’utilise.
- La migration de l’ancienne base Oracle vers PostgreSQL est prévue comme une bascule unique sur un week-end, sans possibilité de revenir en arrière.

Votre directrice vous dit :

> *« Le système fonctionne, il coûte juste cher à modifier. Chaque fonctionnalité prend trois mois. On me dit que le problème, c’est la “maintenance”. Qu’est-ce que ça veut dire, et par où commencer ? »*

---

## 🤔 À VOUS — Posez le diagnostic

```
QUESTION_1:
Classez chacun des quatre problèmes ci-dessus sous l’un des trois
principes de maintenabilité du livre (exploitabilité, simplicité,
évolutivité), et expliquez pourquoi. Puis choisissez LE problème que vous
régleriez en premier et justifiez.
```

```
CORRECT_ANSWER_1:
- Procédure stockée de 4 000 lignes + perte de la connaissance de sa
  conception → SIMPLICITÉ (et le problème du « système legacy »). Elle
  est difficile à comprendre pour de nouveaux ingénieurs, donc les
  changements sont risqués ; la connaissance institutionnelle a été
  perdue quand les gens sont partis.

- L’« auto-guérisseur » que personne ne sait dépanner → EXPLOITABILITÉ.
  L’automatisation est une arme à double tranchant : un système
  automatisé qui déraille est souvent plus difficile à dépanner qu’un
  système où un opérateur agit manuellement. Une bonne exploitabilité
  demande un comportement prévisible, la possibilité pour les
  administrateurs de reprendre la main manuellement, et un modèle
  opérationnel clair (« si je fais X, Y se produira »).

- 23 services aux logs incohérents et une file exotique → SIMPLICITÉ
  (pas de patterns/structures cohérents, complexité accidentelle) et
  EXPLOITABILITÉ (monitoring et observabilité plus difficiles).

- Bascule sur un week-end sans retour possible → ÉVOLUTIVITÉ.
  L’irréversibilité est un facteur majeur qui rend le changement
  difficile ; si on ne peut pas revenir en arrière quand des problèmes
  apparaissent, l’enjeu est bien plus élevé. Minimiser l’irréversibilité
  améliore la flexibilité.

Quoi régler en premier : la migration irréversible est le risque le plus
urgent (la repenser pour faire tourner les deux bases et pouvoir revenir
en arrière), ou l’auto-guérisseur (il a déjà causé une panne de
2 heures). Les deux sont acceptables avec une bonne justification fondée
sur le risque et le coût.

GRADING_RUBRIC:
- Doit classer la procédure stockée sous la simplicité
- Doit classer l’auto-guérisseur sous l’exploitabilité, en mentionnant
  que l’automatisation peut rendre le dépannage plus difficile
- Doit classer la bascule sous l’évolutivité, en mentionnant
  l’irréversibilité
- Logs incohérents : accepter simplicité et/ou exploitabilité
- Doit choisir une première correction avec une justification fondée sur
  le risque
- Bonus : remarquer que la maintenance est autant un problème humain que
  technique
```

---

## 📖 La révélation : le coût est dans la maintenance

Un logiciel ne s’use pas, mais les besoins évoluent, l’environnement change (dépendances, plateformes), et des bugs doivent être corrigés. Il est largement reconnu que **la majeure partie du coût d’un logiciel réside dans sa maintenance continue**, pas dans son développement initial : corriger des bugs, maintenir les systèmes en fonctionnement, enquêter sur les pannes, s’adapter à de nouvelles plateformes, à de nouveaux cas d’usage, rembourser la dette technique, ajouter des fonctionnalités.

Les systèmes legacy sont particulièrement difficiles : technologies dépassées (mainframes, COBOL), connaissance institutionnelle perdue, erreurs d’autres personnes à corriger. Comme les systèmes sont imbriqués dans les organisations qu’ils servent, **la maintenance est autant un problème humain que technique**.

> Tout système que nous créons aujourd’hui deviendra un jour un système legacy s’il a assez de valeur pour survivre longtemps.

Il faut donc concevoir en pensant à la maintenance, selon trois principes :

| Principe | Objectif |
|---|---|
| **Exploitabilité** (operability) | Faciliter le bon fonctionnement du système pour l’organisation |
| **Simplicité** | Faciliter la compréhension du système par de nouveaux ingénieurs, avec des patterns bien connus et cohérents et sans complexité inutile |
| **Évolutivité** (evolvability) | Faciliter les modifications futures du système, pour l’adapter à des cas d’usage imprévus |

---

## 📖 La révélation : l’exploitabilité et le paradoxe de l’automatisation

Le livre cite l’idée selon laquelle *« de bonnes opérations peuvent souvent contourner les limites d’un logiciel mauvais (ou incomplet), mais un bon logiciel ne peut pas fonctionner de manière fiable avec de mauvaises opérations »*.

Avec des milliers de machines, l’automatisation est indispensable. Mais c’est **une arme à double tranchant** :
- Il y aura toujours des cas limites nécessitant une intervention manuelle, et comme ce sont les plus complexes, **plus d’automatisation exige une équipe d’exploitation plus compétente**.
- Un système automatisé qui déraille est souvent **plus difficile à dépanner** qu’un système qu’un opérateur pilote manuellement.

Plus d’automatisation n’est donc pas toujours mieux ; le bon dosage dépend de votre application et de votre organisation.

Les systèmes de données favorisent une bonne exploitabilité en :
- Permettant aux outils de **monitoring** de vérifier les métriques clés et en prenant en charge les outils d’**observabilité**
- **Évitant la dépendance à des machines individuelles** (en retirer une pour maintenance pendant que le système continue de tourner)
- Offrant une bonne **documentation** et un modèle opérationnel simple : « Si je fais X, Y se produira »
- Proposant de bons **comportements par défaut**, avec la liberté pour les administrateurs de les **surcharger**
- **S’auto-réparant** quand c’est approprié, tout en laissant le **contrôle manuel** de l’état du système quand il le faut
- Ayant un **comportement prévisible**, qui minimise les surprises

---

## 🔑 Concept critique : la simplicité par l’abstraction

Les gros projets tendent vers la **grosse boule de boue** (big ball of mud) : une complexité qui ralentit tout le monde, fait exploser budgets et calendriers, et rend les changements risqués parce que des hypothèses cachées et des interactions inattendues passent facilement inaperçues.

Mais « simple » est subjectif. Un système qui cache une implémentation complexe derrière une interface simple est-il plus simple qu’un système à l’implémentation simple qui expose plus de détails ? Il n’existe pas de norme objective.

Une tentative classique sépare la complexité en **essentielle** (inhérente au domaine du problème) et **accidentelle** (due aux limites de nos outils). Le livre note que cette distinction est **elle aussi imparfaite** : la frontière se déplace à mesure que les outils évoluent.

Le meilleur outil dont nous disposons est **l’abstraction** : cacher les détails d’implémentation derrière une façade propre, réutilisable dans de nombreuses applications, si bien que les améliorations du composant abstrait profitent à tous. Exemples du livre :
- Les langages de haut niveau cachent le code machine, les registres et les appels système.
- **SQL** cache les structures de données sur disque et en mémoire, les requêtes concurrentes d’autres clients, et les incohérences après un plantage.

Ce livre se concentre sur les **abstractions généralistes** (transactions, index, journaux d’événements) sur lesquelles on construit des applications, y compris avec des méthodes applicatives comme les design patterns ou le domain-driven design (DDD).

### Évolutivité et irréversibilité

Les besoins changent sans cesse : faits nouveaux, nouveaux cas d’usage, priorités qui changent, nouvelles plateformes, évolutions légales, croissance. Les pratiques agiles (TDD, refactoring) aident au niveau du code ; le livre emploie **évolutivité** pour l’agilité au niveau d’un système de données entier. Les systèmes simples et faiblement couplés sont plus faciles à modifier que les systèmes complexes et fortement couplés.

Un obstacle majeur est **l’irréversibilité**. Migrer de base de données sans possibilité de revenir en arrière augmente énormément l’enjeu. **Minimiser l’irréversibilité améliore la flexibilité.**

---

## 🤔 À VOUS — Rendez la migration réversible

```
QUESTION_2:
Repensez la migration Oracle → PostgreSQL pour qu’elle soit réversible à
chaque étape. Décrivez les phases, et expliquez ce que chaque phase vous
permet d’annuler. Que coûte la réversibilité ?
```

```
CORRECT_ANSWER_2:
Un plan raisonnable :
1. Répliquer en continu d’Oracle vers PostgreSQL (capture des changements
   ou doubles écritures) pendant qu’Oracle reste le système de
   référence. Annulation : il suffit d’arrêter la réplication ; rien n’a
   changé côté utilisateurs.
2. Lectures fantômes : envoyer une copie des requêtes de lecture à
   PostgreSQL et comparer les résultats avec Oracle, sans les montrer
   aux utilisateurs. Annulation : désactiver.
3. Basculer progressivement les lectures vers PostgreSQL (un service ou
   un petit pourcentage du trafic à la fois), derrière un feature flag.
   Annulation : remettre le flag sur Oracle.
4. Basculer les écritures vers PostgreSQL, tout en répliquant en retour
   vers Oracle pour qu’Oracle reste à jour. Annulation : rebasculer les
   écritures vers Oracle sans perte de données.
5. Seulement après une période de confiance, décommissionner Oracle.
   C’est la seule étape irréversible, faite en dernier et
   délibérément.

Coût de la réversibilité : plus de travail d’ingénierie (réplication
dans les deux sens, outils de comparaison), faire tourner et payer deux
bases plus longtemps, et de la complexité pendant la transition. On paie
ce coût pour réduire l’enjeu de chaque étape.

GRADING_RUBRIC:
- Doit proposer une migration incrémentale par phases plutôt qu’une
  bascule « big bang »
- Doit expliquer comment chaque phase peut être annulée
- Doit garder l’étape irréversible (décommissionnement) pour la fin
- Doit nommer les coûts de la réversibilité (temps, double
  infrastructure, complexité temporaire)
- Bonus : comparer les résultats entre ancien et nouveau système avant
  de basculer
- Idée clé : minimiser l’irréversibilité améliore la flexibilité
```

---

## 🧪 Quiz de contrôle

### Q1 : Le compromis de l’automatisation
```
QUESTION:
Une équipe propose d’automatiser entièrement la bascule de la base de
données, sans possibilité de reprise manuelle, « pour que les humains ne
puissent pas faire d’erreurs ». Selon la vision du livre sur
l’exploitabilité, quel est le risque, et que recommanderiez-vous ?
```
```
CORRECT_ANSWER:
Risques :
- L’automatisation a toujours des cas limites qu’elle ne sait pas gérer ;
  ce sont les situations les plus complexes, qui demandent alors un
  humain compétent, bloqué par la règle « pas de reprise manuelle ».
- Un système automatisé qui déraille est souvent plus difficile à
  dépanner qu’un système manuel (il faut comprendre ce que
  l’automatisation a fait et pourquoi).
- Supprimer le contrôle manuel contredit une bonne exploitabilité :
  auto-réparation quand c’est approprié, mais contrôle manuel de l’état
  du système quand il le faut.

Recommandation : automatiser la bascule pour le cas courant, mais la
rendre prévisible et observable (journaliser ce qu’elle fait et
pourquoi), documenter le modèle opérationnel, et donner aux
administrateurs la possibilité de la suspendre ou de la surcharger.

GRADING_RUBRIC:
- Doit mentionner les cas limites que l’automatisation ne gère pas
- Doit mentionner que les systèmes automatisés peuvent être plus
  difficiles à dépanner
- Doit recommander de conserver un contrôle/une reprise manuelle
- Bonus : « plus d’automatisation exige une équipe d’exploitation plus
  compétente »
```

### Q2 : Complexité essentielle vs accidentelle
```
QUESTION:
Définissez la complexité essentielle et la complexité accidentelle,
donnez un exemple de chacune dans un système de données, et expliquez
pourquoi le livre dit que cette distinction est imparfaite.
```
```
CORRECT_ANSWER:
- Complexité essentielle : inhérente au domaine du problème. Exemple :
  des règles de facturation d’assurance qui varient selon le pays, le
  produit et la réglementation ; le système doit les implémenter quelle
  que soit sa conception.
- Complexité accidentelle : due aux limites de nos outils. Exemple :
  écrire à la main une logique de nouvelle tentative et de
  déduplication parce que la file de messages ne la gère pas ; sharder
  manuellement parce que la base ne sait pas le faire.

Pourquoi elle est imparfaite : la frontière entre essentiel et
accidentel se déplace à mesure que les outils évoluent. Ce qui est
accidentel aujourd’hui (par ex. le sharding manuel) peut être absorbé par
de meilleurs outils demain, et ce qui semblait essentiel peut se révéler
accidentel une fois qu’une nouvelle abstraction existe.

GRADING_RUBRIC:
- Les deux définitions correctes
- Un exemple valable de chaque
- Doit expliquer que la frontière se déplace avec l’évolution des outils
```

### Q3 : Pourquoi les abstractions comptent
```
QUESTION:
En prenant SQL comme exemple, expliquez ce qu’une bonne abstraction cache
et pourquoi les bonnes abstractions améliorent la qualité du logiciel
au-delà du simple gain de temps.
```
```
CORRECT_ANSWER:
SQL cache les structures de données complexes sur disque et en mémoire,
les requêtes concurrentes d’autres clients, et les incohérences après un
plantage. On déclare quelles données on veut ; la base s’occupe du
comment.

Au-delà du gain de temps : une bonne abstraction est réutilisée dans de
nombreuses applications, donc les améliorations de qualité du composant
abstrait (par ex. un meilleur optimiseur de requêtes, une correction de
la reprise après plantage) profitent à toutes les applications qui
l’utilisent. Réimplémenter la même chose de nombreuses fois gaspille de
l’effort et multiplie les bugs.

GRADING_RUBRIC:
- Doit lister au moins deux choses que SQL cache (structures de données,
  concurrence, reprise après plantage)
- Doit expliquer réutilisation → améliorations profitant à tous
- Bonus : remarquer que la machinerie sous-jacente existe toujours ; on
  ne l’utilise simplement pas directement
```

---

## 💡 À retenir

> **L’essentiel du coût d’un système vient après son lancement : concevez donc pour les personnes qui le maintiendront, avec l’exploitabilité (facile à faire tourner, avec une automatisation qui reste observable et contournable), la simplicité (de bonnes abstractions plutôt qu’une grosse boule de boue) et l’évolutivité (couplage faible et irréversibilité minimale).**

---

## 🔗 Et ensuite

Vous avez couvert les quatre exigences non fonctionnelles. Place à la mise en pratique sous pression.

→ [Module 10 : Évaluation finale du chapitre 2](./10-module-final-assessment.md)
