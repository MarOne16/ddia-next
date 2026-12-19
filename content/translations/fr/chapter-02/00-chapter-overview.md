# Chapitre 2 : Définir les exigences non fonctionnelles

## 🗺️ Carte du parcours d’apprentissage

> *« Internet a été si bien conçu que la plupart des gens le considèrent comme une ressource naturelle, comme l’océan Pacifique, plutôt que comme une création humaine. »* — Alan Kay

Toute application a des **exigences fonctionnelles** : les écrans, les boutons et les opérations qu’elle doit offrir. Ce chapitre porte sur l’autre liste, celle qu’on n’écrit souvent pas : l’application doit être **rapide**, **fiable**, **scalable** et **facile à maintenir**. Comme le dit Kleppmann, une application insupportablement lente ou peu fiable pourrait aussi bien ne pas exister.

Vous n’allez pas seulement apprendre du vocabulaire. Vous serez placé dans des situations où vous devrez fixer un objectif de latence, choisir quelle panne tolérer ou freiner une mise à l’échelle prématurée, *avant* de voir comment le livre raisonne.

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
| 1 | [Étude de cas : les fils d’actualité d’un réseau social](./01-module-home-timelines.md) | *« Faut-il travailler au moment où un post est écrit, ou au moment où le fil est lu ? »* | 20 min |
| 2 | [Débit, temps de réponse et surcharge](./02-module-throughput-response-time.md) | *« Pourquoi un serveur à 95 % d’utilisation semble-t-il dix fois plus lent qu’à 50 % ? »* | 20 min |
| 3 | [Percentiles et latence de queue](./03-module-percentiles-tail-latency.md) | *« Votre moyenne est de 120 ms. Pourquoi vos meilleurs clients se plaignent-ils encore ? »* | 20 min |
| 4 | [SLO, SLA et mesure de la latence en pratique](./04-module-slos-slas.md) | *« Comment transformer “l’appli doit être rapide” en un chiffre sur lequel on peut vous juger ? »* | 20 min |
| 5 | [Fautes, défaillances et tolérance aux fautes](./05-module-faults-and-fault-tolerance.md) | *« Un disque mort est-il une faute ou une défaillance ? Tout dépend d’où on regarde. »* | 15 min |
| 6 | [Fautes matérielles et logicielles](./06-module-hardware-software-faults.md) | *« Pourquoi un seul bug fait-il tomber 1 000 serveurs alors que 1 000 disques meurent rarement ensemble ? »* | 25 min |
| 7 | [L’humain et la fiabilité](./07-module-humans-and-reliability.md) | *« Une modification de config a causé la panne. Faut-il sanctionner la personne qui l’a faite ? »* | 20 min |
| 8 | [Scalabilité](./08-module-scalability.md) | *« “Est-ce scalable ?” est la mauvaise question. Quelle est la bonne ? »* | 25 min |
| 9 | [Maintenabilité : exploitabilité, simplicité, évolutivité](./09-module-maintainability.md) | *« L’essentiel du coût d’un système vient après le lancement. Comment concevoir pour cela ? »* | 20 min |
| 10 | [Évaluation finale du chapitre 2](./10-module-final-assessment.md) | *Examen complet par scénarios couvrant les quatre exigences non fonctionnelles* | 30 min |

---

## Ce que vous saurez faire après ce chapitre

✅ Raisonner sur le fan-out et décider quand précalculer (matérialiser) des résultats  
✅ Expliquer la différence entre temps de réponse, temps de service, latence et délai d’attente en file  
✅ Lire une distribution de latence et expliquer pourquoi le p99 compte plus que la moyenne  
✅ Rédiger un SLO concret et expliquer en quoi il diffère d’un SLA  
✅ Distinguer une faute d’une défaillance et identifier les points de défaillance uniques  
✅ Expliquer pourquoi les fautes logicielles sont plus dangereuses que les fautes matérielles  
✅ Mener (ou défendre) un postmortem sans reproche  
✅ Décrire précisément la charge et comparer la mise à l’échelle verticale, à disque partagé et sans partage  
✅ Évaluer une conception sous l’angle de l’exploitabilité, de la simplicité et de l’évolutivité  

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

C’est parti → [Module 1 : Étude de cas : les fils d’actualité d’un réseau social](./01-module-home-timelines.md)
