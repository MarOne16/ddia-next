---
book_pages: "72-75"
pdf_pages: "96-99"
---

# Module 3 : Normalisation, dénormalisation et jointures

## 🎯 Objectif d’apprentissage
Choisir entre stocker un ID (normalisé) et stocker la valeur lisible par un humain (dénormalisé), comprendre le compromis lecture/écriture derrière ce choix, et voir pourquoi les jointures à la lecture n’empêchent pas de construire des systèmes performants.

---

## 🎭 Situation : le changement de logo

Votre site d’emploi stocke 12 millions de profils de candidats sous forme de documents JSON. Chaque poste ressemble à ceci :

```json
{"job_title": "Data Engineer",
 "organization": "Acme Corp",
 "organization_logo_url": "https://cdn.example.com/logos/acme-2019.png"}
```

Acme Corp change d’identité visuelle et vous envoie un nouveau logo. Votre recherche montre que **340 000 profils** mentionnent Acme, écrit de 14 façons différentes (« Acme », « ACME Corp. », « Acme Corporation », « acme »…). Les mettre à jour demandera un batch de plusieurs heures, et certains profils seront oubliés.

Le product manager demande :

> *« Pourquoi changer un logo est-il un projet de plusieurs heures ? Et pourquoi les utilisateurs ne peuvent-ils pas chercher “tous ceux qui ont travaillé chez Acme” ? »*

---

## 🤔 À VOUS — ID ou texte ?

```
QUESTION_1:
1. Expliquez la cause profonde avec les termes « normalisé » et
   « dénormalisé ».
2. Proposez une conception normalisée. Que stocke exactement chaque
   profil, et où vivent le nom et le logo ?
3. Que vous coûte la conception normalisée à l’affichage d’un profil ?
4. Listez trois autres avantages d’utiliser des ID issus de listes
   standardisées (le livre prend l’exemple des régions).
```

```
CORRECT_ANSWER_1:
1. Le nom de l’organisation et l’URL du logo sont dupliqués dans chaque
   profil qui la mentionne : une représentation dénormalisée. Tout ce qui
   a un sens pour les humains peut devoir changer, et quand c’est
   dupliqué, chaque copie redondante doit être mise à jour, ce qui
   demande plus de code, plus d’écritures, plus d’espace disque, et
   risque l’incohérence (certaines copies mises à jour, d’autres non).
   Les noms en texte libre empêchent aussi de relier fiablement les
   profils à la même entreprise.

2. Créer une entité organisation (table ou collection) qui stocke une
   seule fois le nom, l’URL du logo et les autres attributs. Chaque poste
   du profil ne stocke que org_id. Changer le logo revient à une seule
   mise à jour.

3. À chaque affichage d’un profil, il faut une recherche supplémentaire
   pour résoudre chaque ID en quelque chose de lisible : une jointure (en
   SQL), un $lookup (dans MongoDB), ou une seconde requête dans le code
   applicatif.

4. D’après l’exemple des régions du livre (trois au choix) : style et
   orthographe cohérents ; éviter l’ambiguïté entre lieux du même nom ;
   facilité de mise à jour (stocké à un seul endroit) ; localisation (les
   listes peuvent être traduites) ; meilleure recherche (par ex. la liste
   peut encoder que Washington est sur la côte Est des États-Unis).

GRADING_RUBRIC:
- Doit identifier la duplication de données porteuses de sens comme une
  dénormalisation
- Doit expliquer le coût de mise à jour et le risque d’incohérence
- Doit proposer de référencer une organisation par ID
- Doit nommer la recherche/jointure supplémentaire à la lecture comme coût
- Doit lister trois avantages des listes standardisées
- Bonus : remarquer qu’un ID n’a pas de sens pour les humains, donc il
  n’a jamais besoin de changer
```

---

## 📖 La révélation : la normalisation en une phrase

> Quand vous utilisez un ID, vos données sont plus **normalisées** : l’information porteuse de sens pour les humains est stockée à un seul endroit, et tout le reste y fait référence par ID. Quand vous stockez directement le texte, vous le dupliquez dans chaque enregistrement : c’est **dénormalisé**.

L’avantage d’un ID est qu’il **n’a pas de sens pour les humains, donc il n’a jamais besoin de changer**. L’inconvénient est une recherche à chaque lecture. En SQL, c’est une jointure :

```sql
SELECT users.*, regions.region_name
FROM users
JOIN regions ON users.region_id = regions.id
WHERE users.id = 251;
```

Les bases document peuvent stocker les deux formes mais sont souvent associées à la dénormalisation, en partie parce que JSON facilite l’ajout de champs, en partie parce que beaucoup ont un **support des jointures limité**. Certaines n’en ont pas du tout (on les fait dans le code applicatif) ; MongoDB propose `$lookup` dans son pipeline d’agrégation.

---

## 🔑 Concept critique : le compromis

Le principe général du livre :

| | Normalisé | Dénormalisé |
|---|---|---|
| Écritures | Généralement **plus rapides** (une seule copie) | Plus **coûteuses** (plus de copies, plus de disque) |
| Lectures | Généralement **plus lentes** (jointures) | Généralement **plus rapides** (moins de jointures) |
| Cohérence | Simple : une seule copie | Il faut un processus pour synchroniser les copies ; risque s’il plante à mi-chemin |
| Usage typique | OLTP, échelle petite à moyenne | Analytique (mises à jour en masse, lecture dominante) ; certains cas à très grande échelle |

Kleppmann suggère de voir **la dénormalisation comme une forme de donnée dérivée** : il faut un processus qui met à jour les copies redondantes. Les transactions atomiques aident à les garder cohérentes, mais toutes les bases n’offrent pas l’atomicité sur plusieurs documents ; le traitement de flux est une autre option (chapitre 12).

À échelle petite ou moyenne, le normalisé est souvent le meilleur choix : pas de copies à synchroniser, et les jointures restent abordables. À très grande échelle, le coût des jointures peut devenir problématique.

---

## 🤔 À VOUS — Le fil d’actualité revisité

```
QUESTION_2:
Dans le réseau social du chapitre 2, les fils d’accueil étaient
matérialisés (dénormalisés). Mais le livre révèle que X (anciennement
Twitter) ne stocke que des ID dans chaque entrée du fil : l’ID du post,
l’ID de l’auteur et un peu d’information en plus, pas le texte du post,
ni le nombre de likes, ni le nom de l’auteur.

1. Pourquoi ne pas stocker le texte complet, le nombre de likes et le
   profil de l’auteur dans le fil pour éviter les recherches ?
2. Que doit-il se passer à la lecture à la place ? Comment cela
   s’appelle-t-il ?
3. Cela signifie-t-il que les jointures à la lecture rendent les systèmes
   lents ? Expliquez.
```

```
CORRECT_ANSWER_2:
1. Ces données changent vite : le nombre de likes et de réponses peut
   changer plusieurs fois par seconde sur un post populaire, et les
   utilisateurs changent leur nom ou leur photo. Le fil doit afficher les
   dernières valeurs au moment de la consultation, donc les copier dans
   des millions de fils les rendrait périmées ou exigerait des mises à
   jour permanentes. Cela augmenterait aussi fortement le coût de
   stockage.

2. À la lecture, le service cherche chaque ID de post pour récupérer son
   contenu et ses statistiques, et chaque ID d’auteur pour récupérer le
   profil. Cela s’appelle « hydrater » les ID (hydrating), essentiellement
   une jointure réalisée dans le code applicatif.

3. Non. L’hydratation se parallélise bien et son coût ne dépend pas du
   nombre de comptes suivis ni du nombre d’abonnés, donc elle passe
   assez facilement à l’échelle. Devoir joindre à la lecture n’est pas,
   comme on le prétend parfois, un obstacle à des services performants
   et scalables. La conception la plus scalable dénormalise certaines
   choses (la jointure coûteuse posts–follows) et en garde d’autres
   normalisées (les données de post et de profil qui changent vite).

GRADING_RUBRIC:
- Doit expliquer que les données omises changent souvent et doivent
  être fraîches, et que le coût de stockage augmenterait
- Doit décrire l’hydratation comme la recherche des ID à la lecture (une
  jointure dans le code applicatif)
- Doit conclure que les jointures à la lecture n’empêchent pas la
  scalabilité
- Idée clé : la meilleure conception mélange données normalisées et
  dénormalisées
- Bonus : remarquer que la décision dépend de la fréquence de changement
  des données et des valeurs extrêmes (utilisateurs avec beaucoup
  d’abonnements/abonnés)
```

---

## 🧪 Quiz de contrôle

### Q1 : Lequel est lequel ?
```
QUESTION:
Classez chaque conception comme normalisée ou dénormalisée, et nommez un
risque ou un coût :
a) Chaque ligne de commande stocke customer_id
b) Chaque ligne de commande stocke l’adresse de livraison complète du
   client en texte
c) Un cache de page produit stockant le nom, le prix et le stock
d) Une colonne « country_code » qui référence une table countries
```
```
CORRECT_ANSWER:
a) Normalisé. Coût : une jointure pour afficher le nom du client.
b) Dénormalisé. Risque : si le client change d’adresse, les anciennes
   copies diffèrent. (Note : pour des commandes, garder l’adresse telle
   qu’elle était au moment de la commande peut être voulu : un
   historique, pas une erreur.)
c) Dénormalisé (donnée dérivée). Risque : prix/stock périmés si le cache
   n’est pas mis à jour quand la source change.
d) Normalisé. Coût : une recherche pour afficher le nom du pays.

GRADING_RUBRIC:
- a et d normalisés ; b et c dénormalisés
- Un risque/coût pertinent pour chacun
- Bonus : remarquer que (b) peut volontairement préserver l’historique
```

### Q2 : Plantage à mi-chemin
```
QUESTION:
Un processus qui met à jour 340 000 copies dénormalisées d’un nom
d’entreprise plante après 200 000 mises à jour. Dans quel état sont les
données, et quels mécanismes le livre mentionne-t-il pour l’éviter ?
```
```
CORRECT_ANSWER:
Les données sont incohérentes : 200 000 profils affichent le nouveau nom,
140 000 l’ancien, et les lecteurs voient un mélange.

Mécanismes : les bases offrant des transactions atomiques facilitent la
cohérence (tout ou rien), mais toutes n’offrent pas l’atomicité sur
plusieurs documents. La cohérence peut aussi être assurée par le
traitement de flux (chapitre 12), par ex. un processus fiable qui
continue d’appliquer le changement jusqu’à ce que toutes les copies
soient à jour. Ou éviter le problème en normalisant.

GRADING_RUBRIC:
- Doit décrire l’état mixte/incohérent
- Doit mentionner les transactions atomiques et leurs limites sur
  plusieurs documents
- Bonus : le traitement de flux ou la normalisation comme alternatives
```

### Q3 : OLTP vs analytique
```
QUESTION:
Pourquoi le livre dit-il que la normalisation convient plutôt aux
systèmes OLTP, alors que les systèmes analytiques s’en sortent souvent
mieux avec des données dénormalisées ?
```
```
CORRECT_ANSWER:
En OLTP, les lectures comme les mises à jour doivent être rapides, et
les données changent sans cesse ; la normalisation garde une seule
copie, donc les mises à jour sont peu coûteuses et cohérentes. Les
systèmes analytiques font des mises à jour en masse et sont dominés par
des requêtes en lecture seule, donc éviter les jointures (dénormaliser)
accélère les requêtes qui comptent, et le coût de cohérence/d’écriture
des copies importe moins, d’autant que les données historiques changent
rarement.

GRADING_RUBRIC:
- Doit relier l’OLTP à des mises à jour rapides et à la cohérence
- Doit relier l’analytique aux mises à jour en masse et aux requêtes en
  lecture
- Bonus : les données historiques en analytique changent rarement
```

---

## 💡 À retenir

> **Les données normalisées stockent chaque fait porteur de sens une seule fois et y font référence par ID (écritures cohérentes et peu coûteuses ; jointures à la lecture), les données dénormalisées le copient (lectures rapides ; écritures coûteuses et risquées) ; aucune n’est bonne en soi, et les systèmes les plus scalables normalisent les données qui changent vite et dénormalisent les jointures coûteuses.**

---

## 🔗 Et ensuite

Les régions et les organisations introduisent des relations plusieurs-à-un et plusieurs-à-plusieurs, le terrain où les documents peinent et où les entrepôts de données brillent.

→ [Module 4 : Relations plusieurs-à-plusieurs et schémas pour l’analytique](./04-module-many-to-many-and-star-schemas.md)
