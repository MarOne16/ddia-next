---
book_pages: "215-220"
pdf_pages: "239-244"
---

# Module 5 : La réplication multi-leader entre régions

## 🎯 Objectif d’apprentissage
Comprendre la réplication multi-leader (actif/actif), la comparer à la réplication à leader unique dans un déploiement multi-régions, et voir les pièges des topologies de réplication, dont les écritures qui arrivent dans le désordre.

---

## 🎭 Situation : passer à l’international

Un SaaS de gestion de projet a des clients en Europe, aux États-Unis et à Singapour. L’unique leader MySQL est en Irlande. À Singapour, chaque sauvegarde prend **~250 ms** de plus, car chaque écriture traverse le globe. Le trimestre dernier, un problème de **40 minutes** sur le lien transatlantique a empêché les utilisateurs américains d’enregistrer quoi que ce soit.

Un architecte propose un leader par région (Irlande, Virginie, Singapour), chacun répliquant de façon asynchrone vers les autres. L’équipe facturation s’inquiète : chaque espace de travail a une **limite de sièges** et les noms d’utilisateur doivent être **uniques au niveau mondial**.

Le CTO demande :

> *« Trois leaders nous rendront-ils plus rapides et plus résilients ? Que perdons-nous ? Et quelle est la meilleure façon de relier trois leaders entre eux ? »*

---

## 🤔 À VOUS — Un leader ou trois ?

```
QUESTION_1:
1. Pourquoi le livre dit-il que la réplication multi-leader synchrone est
   essentiellement équivalente à la réplication à leader unique ?
2. Comparez les configurations à leader unique et multi-leader entre
   régions sur : les performances, la tolérance aux pannes régionales, la
   tolérance aux problèmes réseau et la cohérence.
3. Une configuration multi-leader peut-elle faire respecter la limite de
   sièges et l’unicité mondiale des noms d’utilisateur ? Pourquoi ?
4. Pourquoi la réplication multi-leader est-elle souvent qualifiée de
   « terrain dangereux », même dans les bases qui la proposent ?
```

```
CORRECT_ANSWER_1:
1. Si les écritures sur le leader A sont répliquées de façon synchrone
   vers B et que le réseau entre eux se coupe, on ne peut plus écrire sur
   A tant qu’il n’est pas rétabli. Cela revient à faire de B le leader
   unique, A lui transmettant les écritures. Le cas intéressant est donc
   le multi-leader asynchrone, où chaque leader continue d’accepter des
   écritures même coupé des autres.

2. Performances : en leader unique, chaque écriture traverse internet
   jusqu’à la région du leader (les 250 ms de Singapour) ; en
   multi-leader, les écritures sont traitées localement et répliquées de
   façon asynchrone, ce qui masque le délai inter-régions.
   Pannes régionales : le leader unique exige un basculement pour
   promouvoir un follower dans une autre région ; en multi-leader, chaque
   région continue de fonctionner et la réplication rattrape son retard au
   retour de la région hors ligne.
   Problèmes réseau : le leader unique est très sensible au lien
   inter-régions (les clients attendent le leader distant) ; le
   multi-leader asynchrone continue de traiter les écritures pendant les
   coupures.
   Cohérence : le leader unique peut offrir des garanties fortes comme les
   transactions sérialisables ; la cohérence du multi-leader est bien plus
   faible. C’est son plus grand inconvénient.

3. Non. Deux leaders peuvent accepter chacun des écritures correctes
   isolément (ajouter un siège, enregistrer un nom d’utilisateur) mais qui
   violent la contrainte une fois combinées avec une écriture sur un autre
   leader. C’est une limite fondamentale des systèmes distribués ; si l’on
   a besoin de telles contraintes, il faut un leader unique (au moins pour
   ces données).

4. Elle est souvent greffée après coup sur les bases de données : il y a
   des pièges de configuration subtils et des interactions surprenantes
   avec d’autres fonctions : clés auto-incrémentées, triggers et
   contraintes d’intégrité peuvent poser problème.

GRADING_RUBRIC:
- Doit expliquer l’argument multi-leader synchrone ≈ leader unique
- Doit comparer correctement les quatre dimensions
- Doit dire que des contraintes comme l’unicité ou les limites ne peuvent
  pas être garanties, avec la raison
- Doit mentionner la fonction greffée après coup : auto-incrément,
  triggers, contraintes
- Bonus : suggérer un leader unique pour les données de facturation et le
  multi-leader pour le reste
```

---

## 📖 La révélation : des leaders partout

Dans une configuration **multi-leader** (aussi dite *actif/actif* ou réplication *bidirectionnelle*), plusieurs nœuds acceptent les écritures, et chaque leader est aussi follower des autres. Dans chaque région, on utilise la réplication leader–follower classique ; entre régions, le leader de chaque région réplique ses modifications vers les autres leaders.

| | Leader unique entre régions | Multi-leader entre régions |
|---|---|---|
| **Performances** | Chaque écriture traverse internet jusqu’à la région du leader | Écritures traitées localement ; délai inter-régions masqué |
| **Panne régionale** | Le basculement promeut un follower dans une autre région | Chaque région continue ; rattrapage ensuite |
| **Problèmes réseau** | Très sensible au lien inter-régions | Les leaders continuent d’écrire indépendamment |
| **Cohérence** | Garanties fortes possibles (par ex. transactions sérialisables) | **Bien plus faible** ; impossible de garantir l’unicité ou « solde ≥ 0 » |

Cela a rarement du sens **au sein d’une seule région** : les bénéfices compensent rarement la complexité ajoutée. Proposé par MySQL, Oracle, SQL Server et YugabyteDB ; parfois en module complémentaire (Redis Enterprise, EDB Postgres Distributed, pglogical).

---

## 🔑 Concept critique : une contrainte exige un point de décision unique

Une vérification d’unicité, un solde jamais négatif ou une limite de sièges exigent **un endroit unique** qui voit toutes les écritures concurrentes. Deux leaders qui acceptent chacun une écriture *localement et de façon asynchrone* ne peuvent pas connaître à temps les écritures de l’autre. Le livre parle d’une *« simple limite fondamentale des systèmes distribués »*. Si vous avez besoin de telles contraintes, mieux vaut un système à leader unique. Les systèmes multi-leader peuvent tout de même offrir des propriétés de cohérence utiles aux applications sans ce genre de contraintes (module 7).

---

## 🤔 À VOUS — Relier les leaders

```
QUESTION_2:
Avec trois leaders ou plus, il faut une topologie de réplication.

1. Décrivez les topologies circulaire, en étoile et tous-vers-tous.
2. Dans les topologies circulaire et en étoile, les écritures traversent
   plusieurs nœuds. Comment évite-t-on les boucles de réplication
   infinies ?
3. Quelle est la principale faiblesse des topologies circulaire et en
   étoile ?
4. Le tous-vers-tous évite ce problème, mais en a un autre. Le client A
   insère une tâche sur le leader 1 ; le client B met ensuite cette tâche
   à jour sur le leader 3. Que peut voir le leader 2, et pourquoi
   attacher un horodatage à chaque écriture ne règle-t-il pas le problème ?
```

```
CORRECT_ANSWER_2:
1. Circulaire : chaque nœud reçoit les écritures d’un nœud et les
   transmet (avec les siennes) à un autre nœud. Étoile : un nœud racine
   désigné transmet les écritures à tous les autres (se généralise en
   arbre). Tous-vers-tous : chaque leader envoie ses écritures à tous les
   autres leaders.

2. Chaque nœud a un identifiant unique, et chaque écriture du journal de
   réplication est étiquetée avec les identifiants de tous les nœuds
   traversés. Un nœud qui reçoit une modification étiquetée avec son
   propre identifiant l’ignore, car il l’a déjà traitée.

3. La panne d’un seul nœud peut interrompre le flux de messages de
   réplication entre les autres nœuds jusqu’à sa réparation.
   Reconfigurer la topologie pour contourner le nœud en panne se fait
   généralement à la main.

4. Certains liens sont plus rapides que d’autres, donc des messages
   peuvent en doubler d’autres : le leader 2 peut recevoir la mise à jour
   avant l’insertion, c’est-à-dire la mise à jour d’une ligne qui n’existe
   pas encore. C’est un problème de causalité, comme pour les lectures à
   préfixe cohérent. Les horodatages ne suffisent pas, car on ne peut pas
   compter sur des horloges assez synchronisées pour ordonner ces
   événements. Les vecteurs de versions permettent de les ordonner
   correctement, mais beaucoup de systèmes multi-leader n’utilisent pas de
   bonnes techniques d’ordonnancement.

GRADING_RUBRIC:
- Doit décrire les trois topologies
- Doit expliquer les identifiants de nœuds attachés aux écritures pour
  éviter les boucles
- Doit identifier le point de défaillance unique du circulaire et de
  l’étoile
- Doit expliquer les messages qui se doublent en tous-vers-tous et
  pourquoi les horodatages d’horloge ne règlent rien
- Bonus : nommer les vecteurs de versions, et le conseil de tester les
  garanties réelles de la base
```

---

## 📖 La révélation : les topologies et leurs problèmes

```
 (a) circular            (b) star                  (c) all-to-all

   L1 ──► L2               L2   L3                  L1 ◄──► L2
   ▲       │                 ╲ ╱                     ▲ ╲   ╱ ▲
   │       ▼                 root                    │  ╳    │
   L4 ◄── L3                 ╱ ╲                     ▼ ╱   ╲ ▼
                           L4   L5                  L4 ◄──► L3
```

| Topologie | Force | Faiblesse |
|---|---|---|
| Circulaire / étoile (arbre) | Moins de liens | Un nœud en panne peut bloquer la réplication des autres ; reconfiguration manuelle |
| Tous-vers-tous | Chemins multiples, pas de point de défaillance unique | Les messages peuvent **se doubler** et arriver hors de l’ordre causal |

> 💬 Une topologie en étoile n’a aucun rapport avec un *schéma en étoile* (chapitre 3), qui décrit un modèle de données.

On évite les boucles en étiquetant chaque écriture avec les identifiants des nœuds traversés. Pour l’ordre, il faut des **vecteurs de versions** (module 9), pas des horodatages d’horloge. Le conseil du livre : si vous utilisez la réplication multi-leader, connaissez ces problèmes, lisez attentivement la documentation et **testez** que votre base offre vraiment les garanties que vous lui prêtez.

---

## 🧪 Quiz de contrôle

### Q1 : Quand est-ce pertinent ?
```
QUESTION:
Une équipe veut une réplication multi-leader entre deux serveurs du même
datacenter « pour plus de disponibilité ». Que dit le livre, et que
recommanderiez-vous à la place ?
```
```
CORRECT_ANSWER:
Cela a rarement du sens au sein d’une seule région : les bénéfices
compensent rarement la complexité ajoutée (conflits, cohérence plus
faible, pièges avec l’auto-incrément, les triggers, les contraintes). Dans
une région, une réplication à leader unique avec des followers dans
différentes zones de disponibilité et un basculement apporte la
disponibilité sans conflits d’écriture.

GRADING_RUBRIC:
- Doit dire que c’est rarement pertinent dans une seule région
- Doit recommander un leader unique avec des followers (éventuellement
  multi-zone)
```

### Q2 : Éviter les boucles
```
QUESTION:
Dans une topologie circulaire L1 → L2 → L3 → L1, une écriture part de L1.
Décrivez sa propagation et comment L1 sait qu’il faut l’arrêter.
```
```
CORRECT_ANSWER:
L1 applique l’écriture, l’étiquette [L1] et l’envoie à L2. L2 l’applique,
ajoute son ID ([L1, L2]) et la transmet à L3. L3 l’applique, étiquette
[L1, L2, L3] et la transmet à L1. L1 voit son propre ID dans la liste et
ignore la modification, car il l’a déjà traitée.

GRADING_RUBRIC:
- Doit montrer la liste d’étiquettes qui s’allonge à chaque saut
- Doit dire que L1 ignore la modification car son ID y figure
```

### Q3 : Choisir une topologie
```
QUESTION:
Vous hésitez entre une topologie en étoile et une topologie tous-vers-tous
pour cinq leaders régionaux. Donnez un argument pour chacune.
```
```
CORRECT_ANSWER:
Étoile : moins de liens à exploiter, la racine transmet chaque écriture,
mais la racine (ou tout nœud intermédiaire) est un point de défaillance
unique pour la réplication. Tous-vers-tous : meilleure tolérance aux
pannes car les messages peuvent emprunter différents chemins, mais des
écritures peuvent arriver dans le désordre chez certains leaders, donc le
système a besoin d’un vrai mécanisme d’ordonnancement comme les vecteurs
de versions.

GRADING_RUBRIC:
- Étoile : simplicité contre point de défaillance unique
- Tous-vers-tous : tolérance aux pannes contre arrivées dans le désordre
```

---

## 💡 À retenir

> **La réplication multi-leader permet à chaque région d’écrire localement et de survivre aux pannes et aux problèmes réseau, au prix d’une cohérence bien plus faible (ni unicité mondiale ni limites), de conflits d’écriture et de pièges de topologie comme la livraison dans le désordre : elle vaut le coup entre régions, rarement au sein d’une seule.**

---

## 🔗 Et ensuite

Poussez la réplication multi-leader à l’extrême : chaque téléphone, chaque ordinateur portable et chaque onglet de navigateur devient une « région » au réseau très peu fiable. C’est ainsi que fonctionnent les applications hors ligne et collaboratives.

→ [Module 6 : Moteurs de synchronisation et logiciels local-first](./06-module-sync-engines.md)
