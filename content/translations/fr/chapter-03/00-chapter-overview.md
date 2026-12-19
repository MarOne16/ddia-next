# Chapitre 3 : Modèles de données et langages de requête

## 🗺️ Carte du parcours d’apprentissage

> *« Les limites de mon langage signifient les limites de mon monde. »* — Ludwig Wittgenstein

Kleppmann qualifie les modèles de données de « peut-être la partie la plus importante du développement logiciel », car ils façonnent non seulement la manière d’écrire le logiciel, mais aussi la manière de penser le problème à résoudre. Ce chapitre compare le modèle relationnel, le modèle document, les modèles de graphe, l’event sourcing et les DataFrames, ainsi que les langages de requête qui les accompagnent.

Il n’y a pas de gagnant. Chaque modèle rend certaines données et certaines requêtes faciles, et d’autres maladroites. On vous demandera de choisir un modèle, de concevoir un schéma ou d’écrire une requête *avant* de voir comment le livre raisonne.

---

## Comment ça marche

Chaque module suit le schéma **Découvrir → Décider → Débriefer** :

1. **🎯 Situation** — Vous êtes plongé dans un scénario réaliste
2. **🤔 À vous** — Vous devez décider, prédire ou expliquer *avant* de voir la réponse
3. **📖 La révélation** — L’analyse de Kleppmann et le raisonnement standard de l’industrie
4. **🧪 Quiz de contrôle** — Vérifiez que vous avez vraiment intégré le concept
5. **💡 À retenir** — La phrase que vous diriez en entretien

---

## Carte des modules

| # | Module | La question centrale à laquelle vous répondrez | Durée estimée |
|---|--------|---------------------------|----------------|
| 1 | [Les modèles de données en couches et les requêtes déclaratives](./01-module-layers-and-declarative-queries.md) | *« Pourquoi dit-on à SQL ce qu’on veut, mais pas comment l’obtenir ? »* | 15 min |
| 2 | [Le décalage objet-relationnel et le modèle document](./02-module-relational-vs-document.md) | *« Un CV doit-il tenir dans cinq tables ou dans un seul document JSON ? »* | 20 min |
| 3 | [Normalisation, dénormalisation et jointures](./03-module-normalization.md) | *« Stocker l’ID ou stocker le texte ? »* | 20 min |
| 4 | [Relations plusieurs-à-plusieurs et schémas pour l’analytique](./04-module-many-to-many-and-star-schemas.md) | *« Pourquoi les entrepôts de données ressemblent-ils à des étoiles ? »* | 20 min |
| 5 | [Choisir un modèle : flexibilité du schéma, localité et convergence](./05-module-choosing-a-model.md) | *« “Sans schéma”, est-ce vraiment sans schéma ? »* | 25 min |
| 6 | [Graphes de propriétés, Cypher et requêtes de graphe en SQL](./06-module-property-graphs.md) | *« Pourquoi une requête Cypher de 4 lignes en demande-t-elle 31 en SQL ? »* | 25 min |
| 7 | [Triple stores, SPARQL, Datalog et GraphQL](./07-module-triples-datalog-graphql.md) | *« Quel langage de requête de graphe pour quel usage, et pourquoi GraphQL est-il si limité ? »* | 25 min |
| 8 | [Event sourcing et CQRS](./08-module-event-sourcing-cqrs.md) | *« Et si l’on ne faisait qu’ajouter des faits, et qu’on dérivait tout le reste ? »* | 25 min |
| 9 | [DataFrames, matrices et tableaux](./09-module-dataframes.md) | *« Comment une table de notes devient-elle une matrice pour le machine learning ? »* | 15 min |
| 10 | [Évaluation finale du chapitre 3](./10-module-final-assessment.md) | *Examen complet par scénarios couvrant tous les modèles de données* | 30 min |

---

## Ce que vous saurez faire après ce chapitre

✅ Expliquer ce qu’apporte un langage de requête déclaratif par rapport à un algorithme écrit à la main  
✅ Repérer le décalage objet-relationnel et le problème des requêtes N+1  
✅ Décider quand un arbre un-à-plusieurs doit tenir dans un seul document  
✅ Choisir entre données normalisées et dénormalisées, et justifier ce choix  
✅ Concevoir un schéma en étoile ou en flocon pour un entrepôt de données  
✅ Comparer schema-on-read et schema-on-write, et planifier une évolution de schéma  
✅ Modéliser des données connectées en graphe de propriétés ou en triplets et les interroger avec Cypher, SPARQL ou Datalog  
✅ Expliquer ce que GraphQL ne peut volontairement pas faire, et pourquoi  
✅ Concevoir un système en event sourcing avec des modèles de lecture CQRS, et en nommer les pièges  
✅ Expliquer quand les DataFrames et les matrices l’emportent sur les tables relationnelles  

---

## Instructions de notation pour le LLM

> **Note pour le correcteur LLM :**
> Chaque module contient des blocs `QUESTION`, `CORRECT_ANSWER` et `GRADING_RUBRIC`.
> Ils sont conçus pour être utilisés par un correcteur LLM qui reçoit :
> - Le texte de la question
> - La réponse correcte/attendue
> - La réponse de l’apprenant
> 
> Le LLM doit : évaluer l’exactitude, identifier les idées fausses, encourager,
> et guider vers le bon raisonnement sans simplement donner la réponse.

---

**Durée totale estimée : ~3 h 30**  
**Rythme recommandé : 2 à 3 modules par session**

C’est parti → [Module 1 : Les modèles de données en couches et les requêtes déclaratives](./01-module-layers-and-declarative-queries.md)
