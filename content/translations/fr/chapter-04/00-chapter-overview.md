# Chapitre 4 : Stockage et récupération

## 🗺️ Carte du parcours d’apprentissage

> *« L’une des misères de la vie, c’est que tout le monde nomme les choses un peu de travers. […] Ce sont avant tout des systèmes de classement. »* — Richard Feynman

Au niveau le plus fondamental, une base de données fait deux choses : elle stocke les données que vous lui confiez, et elle vous les rend quand vous les redemandez. Le chapitre 3 portait sur le format dans lequel vous lui remettez les données. Ce chapitre adopte le point de vue de la base : comment un moteur de stockage organise les données sur disque et les retrouve.

Vous n’écrirez probablement jamais votre propre moteur de stockage. Mais vous devez en choisir un qui convient à votre charge de travail et le configurer, et pour cela il faut avoir une idée de ce qu’il fait sous le capot. La grande distinction du livre oppose les moteurs conçus pour le transactionnel (stockage structuré en log et B-trees) à ceux conçus pour l’analytique (stockage orienté colonnes). Il présente ensuite des index pour des requêtes plus difficiles : géospatiales, plein texte et vectorielles.

Comme dans les chapitres précédents, vous devrez prédire, choisir ou expliquer *avant* de voir comment le livre raisonne.

---

## Comment ça marche

Chaque module suit le schéma **Découvrir → Décider → Débriefer** :

1. **🎯 Situation** : vous êtes plongé dans un scénario réaliste
2. **🤔 À vous** : vous devez décider, prédire ou expliquer *avant* de voir la réponse
3. **📖 La révélation** : l’analyse de Kleppmann et le raisonnement standard de l’industrie
4. **🧪 Quiz de contrôle** : vérifiez que vous avez vraiment assimilé le concept
5. **💡 À retenir** : la phrase que vous diriez en entretien

---

## Carte des modules

| # | Module | Question centrale | Durée estimée |
|---|--------|---------------------------|----------------|
| 1 | [Logs, index et le coût des écritures](./01-module-logs-and-indexes.md) | *« Pourquoi la base n’indexe-t-elle pas simplement toutes les colonnes ? »* | 15 min |
| 2 | [SSTables, LSM-trees et filtres de Bloom](./02-module-sstables-and-lsm-trees.md) | *« Comment garder un fichier trié quand les écritures arrivent dans le désordre ? »* | 25 min |
| 3 | [Stratégies de compaction et moteurs embarqués](./03-module-compaction-and-embedded.md) | *« Size-tiered ou leveled, et quand une base doit-elle vivre dans votre processus ? »* | 15 min |
| 4 | [B-trees, pages et journal d’écriture anticipée](./04-module-b-trees.md) | *« Comment quatre lectures de page trouvent-elles une ligne parmi 250 To ? »* | 20 min |
| 5 | [Comparer B-trees et LSM-trees](./05-module-btree-vs-lsm.md) | *« Quel moteur pour une charge à dominante écriture, et comment le prouver ? »* | 25 min |
| 6 | [Index secondaires, clusterisés et couvrants, et bases en mémoire](./06-module-secondary-indexes-and-memory.md) | *« Où vit vraiment la ligne, et pourquoi les bases en mémoire sont-elles rapides ? »* | 20 min |
| 7 | [Stockage orienté colonnes pour l’analytique](./07-module-column-storage.md) | *« Pourquoi lire 100 colonnes quand la requête en utilise 3 ? »* | 25 min |
| 8 | [Exécution des requêtes, vues matérialisées et cubes de données](./08-module-query-execution-and-cubes.md) | *« Comment les entrepôts occupent-ils le CPU, et quand faut-il précalculer ? »* | 20 min |
| 9 | [Index multidimensionnels et plein texte](./09-module-multidimensional-and-full-text.md) | *« Pourquoi un B-tree sur (latitude, longitude) ne trouve-t-il pas les restaurants sur une carte ? »* | 20 min |
| 10 | [Embeddings vectoriels et index vectoriels](./10-module-vector-indexes.md) | *« Comment “fermer mon compte” trouve-t-il la page “Résilier votre abonnement” ? »* | 20 min |
| 11 | [Évaluation finale du chapitre 4](./11-module-final-assessment.md) | *Examen complet par scénarios sur tous les moteurs de stockage et index* | 30 min |

---

## Ce que vous saurez faire après ce chapitre

✅ Expliquer pourquoi chaque index accélère certaines lectures et ralentit toutes les écritures  
✅ Décrire comment un LSM-tree transforme des écritures aléatoires en fichiers triés et immuables  
✅ Expliquer ce que fait un filtre de Bloom et pourquoi ses faux positifs sont sans danger  
✅ Choisir entre compaction size-tiered et leveled  
✅ Dérouler une recherche dans un B-tree, une division de page et une reprise après panne avec un WAL  
✅ Comparer B-trees et LSM-trees sur les lectures, les écritures, l’amplification d’écriture et l’espace disque  
✅ Distinguer index clusterisé, fichier heap et index couvrant  
✅ Expliquer d’où les bases en mémoire tirent réellement leur vitesse  
✅ Concevoir l’ordre de tri et la compression d’un stockage en colonnes  
✅ Expliquer la compilation de requêtes, le traitement vectorisé, les vues matérialisées et les cubes de données  
✅ Choisir un index géospatial, plein texte, trigramme ou vectoriel pour un problème de recherche  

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
> et guider vers le bon raisonnement sans simplement donner la réponse.

---

**Durée totale estimée : ~4 heures**  
**Rythme recommandé : 2-3 modules par session**

C’est parti → [Module 1 : Logs, index et le coût des écritures](./01-module-logs-and-indexes.md)
