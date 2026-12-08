# Chapitre 1 : Compromis dans l’architecture des systèmes de données

## 🗺️ Carte du parcours d’apprentissage

> *« Il n’y a pas de solutions ; il n’y a que des compromis. »* — Thomas Sowell

Bienvenue dans le chapitre 1. Ce n’est **pas** une lecture passive. Vous serez placé dans des scénarios réels où **vous** devrez prendre des décisions d’architecture avant de voir l’analyse de l’expert. L’objectif : développer l’intuition d’un ingénieur data senior, qui *ressent* les compromis avant même de savoir les formuler.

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
| 1 | [L’anatomie des applications à forte intensité de données](./01-module-anatomy-of-data-intensive-apps.md) | *« Avec 5 briques de base, pourriez-vous concevoir n’importe quelle application moderne ? »* | 15 min |
| 2 | [Systèmes opérationnels vs analytiques](./02-module-operational-vs-analytical.md) | *« Pourquoi la même base de données ne peut-elle pas servir à la fois votre site ET vos analystes ? »* | 25 min |
| 3 | [Le parcours des pipelines de données : entrepôts, lacs et au-delà](./03-module-data-pipeline-journey.md) | *« Où chaque octet des données de votre organisation doit-il résider ? »* | 25 min |
| 4 | [Système de référence vs données dérivées](./04-module-system-of-record.md) | *« Si votre cache et votre base de données ne sont pas d’accord, lequel a raison ? »* | 15 min |
| 5 | [Cloud vs auto-hébergement](./05-module-cloud-vs-selfhost.md) | *« Quand le cloud fait-il économiser de l’argent, et quand vous saigne-t-il à blanc ? »* | 25 min |
| 6 | [Plongée dans l’architecture cloud native](./06-module-cloud-native-architecture.md) | *« Que signifie réellement “séparer le stockage et le calcul” ? »* | 20 min |
| 7 | [Systèmes distribués vs mono-nœud](./07-module-distributed-vs-single-node.md) | *« La base de données de votre startup est lente — avez-vous vraiment besoin d’un cluster ? »* | 25 min |
| 8 | [Microservices, serverless et patterns d’architecture](./08-module-microservices-serverless.md) | *« À partir de quelle taille d’équipe les microservices cessent-ils d’être un surcoût ? »* | 20 min |
| 9 | [Systèmes de données, droit et société](./09-module-law-and-society.md) | *« Comment le RGPD casse-t-il votre journal en ajout seul ? »* | 20 min |
| 10 | [Évaluation finale du chapitre 1](./10-module-final-assessment.md) | *Examen complet par scénarios couvrant tous les compromis* | 30 min |

---

## Ce que vous saurez faire après ce chapitre

✅ Expliquer à un interlocuteur non technique pourquoi OLTP et OLAP nécessitent des systèmes différents  
✅ Formuler une recommandation argumentée cloud vs auto-hébergement pour une charge de travail donnée  
✅ Défendre ou contester la distribution d’un système sur plusieurs nœuds  
✅ Concevoir le flux de données global d’une organisation (opérationnel → ETL → entrepôt/lac)  
✅ Identifier quand un système est un « système de référence » ou des « données dérivées »  
✅ Anticiper les implications du RGPD dans les décisions d’architecture de données  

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

C’est parti → [Module 1 : L’anatomie des applications à forte intensité de données](./01-module-anatomy-of-data-intensive-apps.md)
