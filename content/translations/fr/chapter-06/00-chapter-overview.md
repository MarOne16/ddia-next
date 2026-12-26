# Chapitre 6 : Réplication

## 🗺️ Carte du parcours d’apprentissage

> *« La principale différence entre une chose qui peut mal tourner et une chose qui ne peut absolument pas mal tourner, c’est que lorsqu’une chose qui ne peut absolument pas mal tourner tourne mal, il s’avère généralement impossible d’y accéder ou de la réparer. »* — Douglas Adams, *Globalement inoffensive* (1992)

Répliquer, c’est conserver une copie des mêmes données sur plusieurs machines reliées par un réseau. On réplique pour garder les données près des utilisateurs, pour continuer à fonctionner quand certaines machines tombent en panne, et pour servir plus de lectures qu’une seule machine n’en peut traiter. Si les données ne changeaient jamais, la réplication serait triviale : on copie une fois et c’est fini. Toute la difficulté consiste à propager les **modifications** des données répliquées.

Ce chapitre couvre les trois familles d’algorithmes qu’utilisent presque toutes les bases distribuées : la réplication **à leader unique**, **multi-leader** et **sans leader**. En chemin, vous verrez la réplication synchrone et asynchrone, le basculement (failover) et le split brain, les journaux de réplication, les anomalies dues au retard de réplication, les moteurs de synchronisation et les applications local-first, la résolution de conflits avec les CRDT, les quorums et les vecteurs de versions.

Comme dans les chapitres précédents, vous déciderez, prédirez ou expliquerez *avant* de voir le raisonnement du livre.

---

## Comment ça marche

Chaque module suit le schéma **Découvrir → Décider → Débriefer** :

1. **🎯 Situation** : vous êtes plongé dans un scénario réaliste
2. **🤔 À vous** : vous devez décider, prédire ou expliquer *avant* de voir la réponse
3. **📖 La révélation** : l’analyse de Kleppmann et le raisonnement de référence de l’industrie
4. **🧪 Quiz de contrôle** : vérifiez que vous avez vraiment assimilé le concept
5. **💡 À retenir** : la phrase que vous diriez en entretien

---

## Carte des modules

| # | Module | Question centrale | Durée estimée |
|---|--------|---------------------------|----------------|
| 1 | [Leaders, followers et réplication synchrone ou asynchrone](./01-module-leaders-and-followers.md) | *« Le leader doit-il attendre ses followers avant de répondre OK ? »* | 20 min |
| 2 | [Nouveaux followers, pannes de nœuds et basculement](./02-module-failover.md) | *« Que peut-il mal se passer quand le leader meurt ? »* | 25 min |
| 3 | [L’implémentation des journaux de réplication](./03-module-replication-logs.md) | *« Qu’envoie exactement le leader à ses followers ? »* | 20 min |
| 4 | [Les problèmes du retard de réplication](./04-module-replication-lag.md) | *« Pourquoi mon commentaire vient-il de disparaître ? »* | 25 min |
| 5 | [La réplication multi-leader entre régions](./05-module-multi-leader.md) | *« Quand vaut-il la peine d’avoir plus d’un leader ? »* | 20 min |
| 6 | [Moteurs de synchronisation et logiciels local-first](./06-module-sync-engines.md) | *« Comment une application continue-t-elle de fonctionner dans un avion ? »* | 15 min |
| 7 | [Gérer les écritures conflictuelles](./07-module-conflict-resolution.md) | *« Deux utilisateurs ont modifié le même titre. Qui gagne ? »* | 25 min |
| 8 | [Réplication sans leader et quorums](./08-module-leaderless-quorums.md) | *« Pourquoi w + r > n n’est-il pas tout à fait une garantie ? »* | 25 min |
| 9 | [Performances sans leader et détection des écritures concurrentes](./09-module-concurrent-writes.md) | *« Comment une base distingue-t-elle un écrasement d’un conflit ? »* | 25 min |
| 10 | [Évaluation finale du chapitre 6](./10-module-final-assessment.md) | *Examen complet par scénarios couvrant toute la réplication* | 30 min |

---

## Ce que vous saurez faire après ce chapitre

✅ Expliquer pourquoi la réplication ne remplace pas les sauvegardes  
✅ Décrire le fonctionnement de la réplication à leader et où elle est utilisée  
✅ Peser réplication synchrone, semi-synchrone et asynchrone  
✅ Ajouter un follower sans interruption de service, et expliquer le rattrapage  
✅ Lister ce qui peut mal tourner lors d’un basculement, split brain compris  
✅ Comparer réplication par instructions, envoi du WAL et journaux logiques  
✅ Reconnaître et corriger les anomalies read-after-write, lectures monotones et préfixe cohérent  
✅ Décider quand la réplication multi-leader vaut sa complexité  
✅ Expliquer les moteurs de synchronisation, l’offline-first et le local-first  
✅ Choisir une stratégie de résolution de conflits : évitement, LWW, siblings, CRDT ou OT  
✅ Configurer des quorums (n, w, r) et expliquer leurs limites  
✅ Expliquer la relation happens-before et la détection des écritures concurrentes par vecteurs de versions  

---

## Instructions de notation pour le LLM

> **Note pour le correcteur LLM :**
> Chaque module contient des blocs `QUESTION`, `CORRECT_ANSWER` et `GRADING_RUBRIC`.
> Ils sont conçus pour un correcteur LLM qui reçoit :
> - Le texte de la question
> - La réponse correcte/attendue
> - La réponse de l’apprenant
> 
> Le LLM doit : évaluer l’exactitude, repérer les idées fausses, encourager,
> et guider vers le bon raisonnement sans donner directement la réponse.

---

**Durée totale estimée : ~4 heures**  
**Rythme conseillé : 2 à 3 modules par séance**

C’est parti → [Module 1 : Leaders, followers et réplication synchrone ou asynchrone](./01-module-leaders-and-followers.md)
