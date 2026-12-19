---
book_pages: "92-101"
pdf_pages: "116-125"
---

# Module 7 : Triple stores, SPARQL, Datalog et GraphQL

## 🎯 Objectif d’apprentissage
Comprendre le modèle des triple stores et de RDF, comparer SPARQL et Datalog à Cypher pour les requêtes de graphe récursives, et expliquer pourquoi GraphQL est volontairement limité et quels compromis font ses réponses.

---

## 🎭 Situation : trois équipes, trois projets « graphe »

Dans une entreprise de médias, trois équipes disent chacune « faire du graphe » :

- **Équipe connaissance** : construit un graphe de connaissances des personnes, lieux et organisations cités dans les articles, et veut le fusionner avec les données publiques de **Wikidata** sans conflits de noms.
- **Équipe conformité** : a besoin de règles comme « un utilisateur peut voir un document s’il appartient à un groupe qui, directement ou via des groupes imbriqués, a reçu l’accès à un dossier qui le contient », et veut construire ces règles étape par étape.
- **Équipe mobile** : veut que l’appli récupère exactement les champs dont chaque écran a besoin (canaux, 50 derniers messages, nom et photo de l’expéditeur) en une seule requête, sans demander à l’équipe backend un nouvel endpoint à chaque fois.

Le CTO veut une seule « technologie de graphe » pour les trois :

> *« Ils ont tous “graphe” dans le nom. On ne peut pas en choisir une seule ? »*

---

## 🤔 À VOUS — Associez l’outil

```
QUESTION_1:
Pour chaque équipe, quel modèle ou langage de ce chapitre convient le
mieux : triple store/RDF avec SPARQL, Datalog ou GraphQL ? Justifiez
chaque choix, et expliquez pourquoi GraphQL serait un mauvais choix pour
la règle de l’équipe conformité.
```

```
CORRECT_ANSWER_1:
- Équipe connaissance → triple store / RDF + SPARQL. RDF a été conçu
  pour l’échange de données à l’échelle d’internet : sujets, prédicats et
  objets sont souvent des URI, donc votre « within » et celui de
  quelqu’un d’autre n’entrent pas en conflit quand on combine les
  données. Wikidata publie des données de graphe sous forme structurée,
  et SPARQL permet des requêtes de chemin récursives.

- Équipe conformité → Datalog. Les requêtes complexes se construisent
  règle par règle, chaque règle dérivant une table virtuelle à partir de
  faits ou d’autres règles, et les règles peuvent être récursives (idéal
  pour des groupes et dossiers imbriqués). (Cypher ou SPARQL pourraient
  aussi l’exprimer, mais le style règle par règle de Datalog correspond à
  « construire les règles étape par étape ».)

- Équipe mobile → GraphQL. Il permet au logiciel client de demander un
  document JSON avec exactement la structure et les champs nécessaires à
  l’affichage, et les développeurs peuvent modifier les requêtes côté
  client sans changer les API côté serveur.

GraphQL est mal adapté à la règle de conformité car il n’autorise
volontairement ni les requêtes récursives ni les conditions de recherche
arbitraires (sauf si les responsables du service les proposent
explicitement), puisque les requêtes viennent de clients non fiables et
ne doivent pas être coûteuses à exécuter.

GRADING_RUBRIC:
- Doit associer graphe de connaissances → RDF/SPARQL avec l’argument des
  URI/espaces de noms
- Doit associer règles récursives → Datalog (accepter Cypher/SPARQL avec
  justification)
- Doit associer récupération façonnée par le client → GraphQL
- Doit expliquer que GraphQL interdit la récursion et les recherches
  arbitraires parce que les requêtes ne sont pas fiables
- Idée clé : « graphe » dans le nom ne désigne pas le même type d’outil ;
  GraphQL peut fonctionner sur n’importe quelle base
```

---

## 📖 La révélation : triple stores et RDF

Le modèle **triple store** est essentiellement équivalent aux graphes de propriétés, avec d’autres mots. Tout est un énoncé en trois parties : **(sujet, prédicat, objet)**, comme (Jim, aime, bananes).

- Le **sujet** est un sommet.
- L’**objet** est soit une **valeur primitive** (alors prédicat + objet forment une propriété : `(lucy, birthYear, 1989)`), soit **un autre sommet** (alors le prédicat est une arête : `(lucy, marriedTo, alain)`).

Au format **Turtle** :

```
@prefix : <urn:example:>.
_:lucy     a :Person;   :name "Lucy";          :bornIn _:idaho.
_:idaho    a :Location; :name "Idaho";         :type "state";   :within _:usa.
_:usa      a :Location; :name "United States"; :type "country"; :within _:namerica.
_:namerica a :Location; :name "North America"; :type "continent".
```

(Les systèmes réels ajoutent des métadonnées : Amazon Neptune utilise des quadruplets avec un ID de graphe ; Datomic des 5-uplets avec un ID de transaction et un indicateur de suppression.)

Turtle encode le **Resource Description Framework (RDF)**, conçu pour le **Web sémantique**. Le Web sémantique tel qu’imaginé à l’origine n’a pas réussi, mais son héritage perdure : JSON-LD, ontologies biomédicales, protocole Open Graph de Facebook (aperçus de liens), Wikidata, Schema.org. La particularité de RDF : les prédicats sont souvent des **URI** (`<http://my-company.com/namespace#within>`), pour pouvoir combiner des données de sources différentes sans conflit. L’URI n’a pas besoin de pointer vers quoi que ce soit ; c’est juste un espace de noms.

**SPARQL** interroge RDF. Il est antérieur à Cypher, qui lui a emprunté son filtrage par motifs :

```
PREFIX : <urn:example:>
SELECT ?personName WHERE {
  ?person :name ?personName.
  ?person :bornIn  / :within* / :name "United States".
  ?person :livesIn / :within* / :name "Europe".
}
```

Comme RDF utilise des prédicats pour les propriétés comme pour les arêtes, la même syntaxe sert pour les deux.

---

## 📖 La révélation : Datalog

**Datalog** est issu de la recherche académique des années 1980, un sous-ensemble de Prolog. Moins connu, mais « très expressif » et particulièrement puissant pour les requêtes complexes ; utilisé par Datomic, LogicBlox, CozoDB et LIquid de LinkedIn. Il est relationnel, pas fondé sur les graphes, mais les requêtes de graphe récursives sont son point fort.

Les données sont des **faits** (des lignes) : `location(2, "United States", "country").`, `within(3, 2).`, `born_in(100, 3).` Les requêtes sont des **règles** qui dérivent des tables virtuelles :

```
within_recursive(LocID, PlaceName) :- location(LocID, PlaceName, _).    /* Rule 1 */
within_recursive(LocID, PlaceName) :- within(LocID, ViaID),             /* Rule 2 */
                                      within_recursive(ViaID, PlaceName).
migrated(PName, BornIn, LivingIn)  :- person(PersonID, PName),          /* Rule 3 */
                                      born_in(PersonID, BornID),
                                      within_recursive(BornID, BornIn),
                                      lives_in(PersonID, LivingID),
                                      within_recursive(LivingID, LivingIn).
us_to_europe(Person) :- migrated(Person, "United States", "Europe").   /* Rule 4 */
```

Une règle s’applique quand tous les motifs à droite de `:-` trouvent une correspondance ; c’est alors comme si la partie gauche était ajoutée à la base. La règle 2 **s’appelle elle-même**, et c’est ainsi que Datalog parcourt les graphes : l’Idaho est aux États-Unis, les États-Unis en Amérique du Nord, donc l’Idaho est en Amérique du Nord. Cypher et SPARQL « se lancent directement avec SELECT » ; Datalog construit « un petit pas à la fois », comme on découpe du code en fonctions.

---

## 🔑 Concept critique : GraphQL est restrictif à dessein

**GraphQL** sert à l’**OLTP** : il permet au logiciel client (une appli mobile, un frontend web) de demander un document JSON avec exactement les champs dont son interface a besoin :

```graphql
query ChatApp {
  channels {
    name
    recentMessages(latest: 50) {
      timestamp
      content
      sender { fullName imageUrl }
      replyTo { content sender { fullName } }
    }
  }
}
```

| Choix de GraphQL | Pourquoi |
|---|---|
| **Pas de requêtes récursives, pas de conditions de recherche arbitraires** (sauf si proposées explicitement) | Les requêtes viennent de clients **non fiables** ; des requêtes coûteuses pourraient provoquer un déni de service |
| Les réponses **reflètent la requête** : exactement les champs demandés | Les clients changent leurs besoins d’interface sans changement côté serveur |
| Les données sont **dupliquées** dans les réponses (nom de l’expéditeur répété à chaque message ; contenu du message cité recopié) | Plus simple pour afficher l’interface, au prix de réponses plus volumineuses |
| Seules les jointures **déclarées dans le schéma GraphQL** peuvent être demandées | Le serveur contrôle ce qui est permis |

Coûts : les organisations ont souvent besoin d’outils pour traduire les requêtes en appels vers des services internes REST/gRPC, plus des enjeux d’autorisation, de limitation de débit et de performance. Et malgré son nom, **GraphQL peut fonctionner sur n’importe quelle base** : relationnelle, document ou graphe. Le serveur peut stocker les données normalisées et faire lui-même les jointures.

---

## 🧪 Quiz de contrôle

### Q1 : Des triplets au graphe
```
QUESTION:
Traduisez ces triplets en termes de graphe de propriétés (sommets,
arêtes, propriétés) :
(alain, name, "Alain")
(alain, bornIn, saintlo)
(saintlo, within, france)
(alain, birthYear, 1988)
```
```
CORRECT_ANSWER:
- Sommets : alain, saintlo, france.
- Propriétés : alain a name = "Alain" et birthYear = 1988 (les objets
  sont des valeurs primitives, donc prédicat + objet forment une
  propriété clé-valeur).
- Arêtes : alain -[bornIn]-> saintlo et saintlo -[within]-> france (les
  objets sont d’autres sommets, donc le prédicat est un label d’arête,
  le sujet la queue, l’objet la tête).

GRADING_RUBRIC:
- Doit distinguer les objets primitifs (propriétés) des objets sommets
  (arêtes)
- Doit respecter le sens queue/tête
```

### Q2 : Suivez le Datalog
```
QUESTION:
Étant donné les faits location(1, "North America", "continent"),
location(2, "United States", "country"), location(3, "Idaho", "state"),
within(2, 1), within(3, 2), et les règles 1 et 2 du module, listez les
faits within_recursive concernant « North America » qui peuvent être
dérivés, dans l’ordre où ils le seraient.
```
```
CORRECT_ANSWER:
1. Règle 1 sur location(1, "North America", ...) →
   within_recursive(1, "North America")
2. Règle 2 avec within(2, 1) et le fait précédent →
   within_recursive(2, "North America")
3. Règle 2 avec within(3, 2) et le fait précédent →
   within_recursive(3, "North America")
On dérive donc que l’Idaho (3) est en Amérique du Nord.

GRADING_RUBRIC:
- Doit lister les trois faits dans l’ordre
- Doit expliquer la règle 1 comme cas de base et la règle 2 comme étape
  récursive
```

### Q3 : La duplication dans GraphQL
```
QUESTION:
Dans une réponse GraphQL, le nom et l’URL de la photo d’un expéditeur
sont répétés dans chacun de ses messages, et le contenu du message cité
est recopié dans chaque réponse. Pourquoi GraphQL accepte-t-il cette
duplication, et cela signifie-t-il que le serveur stocke les données de
façon dénormalisée ?
```
```
CORRECT_ANSWER:
GraphQL fait le choix d’accepter des réponses plus volumineuses pour
simplifier l’affichage de l’interface à partir des données demandées :
le client reçoit exactement la structure imbriquée dont il a besoin, sans
requêtes supplémentaires (par ex. si le message cité ne fait pas partie
des 50 renvoyés, ne renvoyer que son ID obligerait à une nouvelle
requête).

Non : la base du serveur peut stocker les données normalisées (messages
avec l’ID de l’expéditeur et l’ID du message cité) et faire les
jointures en répondant à la requête. La duplication n’existe que dans la
réponse.

GRADING_RUBRIC:
- Doit citer la simplicité de l’interface / l’évitement de requêtes
  supplémentaires comme raison
- Doit dire que le serveur peut stocker les données normalisées et
  joindre au moment de la requête
```

---

## 💡 À retenir

> **Les triple stores (RDF + SPARQL) expriment les mêmes graphes que les graphes de propriétés avec des prédicats en espaces de noms conçus pour combiner des données, Datalog construit les requêtes récursives règle par règle, et GraphQL, malgré son nom, est un langage de requête côté client volontairement restreint, qui interdit la récursion et fonctionne sur n’importe quelle base.**

---

## 🔗 Et ensuite

Jusqu’ici, les données étaient interrogées sous la forme où elles étaient écrites. Et si l’on écrivait les données comme un journal d’événements, en dérivant ensuite toutes les formes adaptées aux requêtes ?

→ [Module 8 : Event sourcing et CQRS](./08-module-event-sourcing-cqrs.md)
