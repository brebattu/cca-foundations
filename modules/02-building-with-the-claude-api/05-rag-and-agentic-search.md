# RAG and Agentic Search

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** [Introducing Retrieval Augmented Generation](#introducing-retrieval-augmented-generation) · [Text chunking strategies](#text-chunking-strategies) · [Text embeddings](#text-embeddings) · [The full RAG flow](#the-full-rag-flow) · [Implementing the RAG flow](#implementing-the-rag-flow) · [BM25 lexical search](#bm25-lexical-search) · [A multi-index RAG pipeline](#a-multi-index-rag-pipeline)
> **Objectif certification :** Claude Certified Architect – Foundations

**D'où vient le contenu :** les pages publiques des 7 leçons (Claude Academy), lues sous forme de résumés, sans les vidéos.

- 📓 = tiré du notebook [005_hybrid.ipynb](005_hybrid.ipynb).
- 📖 = tiré d'une doc officielle (Anthropic, Voyage AI), hors leçon.
- 🧪 = testé en local, sur un petit corpus écrit pour l'occasion et sans appel aux API.

---

## À retenir

1. **RAG** = découper les documents en **chunks**, retrouver ceux qui concernent la question, et ne mettre **que ceux-là** dans le prompt.
2. On gagne en coût, en latence et en volume traitable. On paie en complexité, avec un risque nouveau : **si le bon chunk n'est pas retrouvé, Claude ne peut pas bien répondre**.
3. **Chunking** : par structure si le format est maîtrisé, par phrases pour du texte courant, par taille avec overlap en solution de repli. Pas de meilleure méthode universelle.
4. **Embedding** = liste de nombres qui représente le **sens** d'un texte. Anthropic n'a pas de modèle d'embedding ; le cours utilise **Voyage AI**.
5. **Similarité cosinus** : proche de 1 = sens proche. **Distance cosinus** = 1 − similarité : proche de **0** = sens proche.
6. La recherche **sémantique** rate des termes exacts (identifiants, codes). **BM25** (lexicale) les trouve, en donnant plus de poids aux mots **rares**.
7. **Recherche hybride** : interroger les deux index, puis fusionner par **Reciprocal Rank Fusion**, qui compare des **rangs** et non des scores.

---

## Introducing Retrieval Augmented Generation

Exemple du cours : un document financier de 800 pages et la question « Quels sont les facteurs de risque de cette entreprise ? ».

|                 | Option 1 : tout dans le prompt                    | Option 2 : RAG                                         |
| --------------- | ------------------------------------------------- | ------------------------------------------------------ |
| Taille          | Limitée par la fenêtre de contexte                | Très gros documents, ou plusieurs                      |
| Qualité         | Claude est moins efficace sur un prompt très long | Claude se concentre sur l'essentiel                    |
| Coût et latence | Élevés                                            | Réduits                                                |
| Complexité      | Aucune                                            | Prétraitement + moteur de recherche                    |
| Risque          | Information noyée                                 | Chunk utile **non retrouvé**, ou privé de son contexte |

**Quand se passer de RAG ?** 📖 Sous environ **200 000 tokens** (≈ 500 pages), Anthropic indique qu'on peut mettre toute la base dans le prompt, avec du prompt caching pour réduire coût et latence.

## Text chunking strategies

Un mauvais découpage envoie le mauvais contexte à Claude. Exemple du cours : une question sur les « bugs » corrigés par les ingénieurs remonte la section médicale, où « bug » désigne un microbe.

| Stratégie      | Principe                          | Pour                               | Contre                                           | Usage                                |
| -------------- | --------------------------------- | ---------------------------------- | ------------------------------------------------ | ------------------------------------ |
| **Taille**     | Chunks de N caractères            | Marche sur tout, y compris du code | Coupe les mots, sépare titre et contenu          | Solution de repli, avec overlap      |
| **Structure**  | Coupe sur les titres              | Chunks les plus propres            | Exige un format fiable (Markdown, HTML)          | Documents dont on maîtrise le format |
| **Phrases**    | Groupe N phrases                  | Bon compromis                      | Se trompe sur « M. Dupont », les listes, le code | Texte courant                        |
| **Sémantique** | Groupe les phrases de sens proche | Chunks les plus pertinents         | Coûteux, complexe                                | Quand la qualité le justifie         |

**Overlap** = répéter la fin d'un chunk au début du suivant, pour ne pas perdre le contexte à la coupure.

```python
import re

# Par taille
def chunk_by_char(text, chunk_size=150, chunk_overlap=20):
    chunks, start = [], 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        chunks.append(text[start:end])
        start = end - chunk_overlap if end < len(text) else len(text)
    return chunks

# Par phrases
def chunk_by_sentence(text, max_sentences=5, overlap=1):
    sentences = re.split(r"(?<=[.!?])\s+", text)
    chunks, start = [], 0
    while start < len(sentences):
        chunks.append(" ".join(sentences[start:start + max_sentences]))
        if start + max_sentences >= len(sentences):
            break                          # évite un dernier chunk fait du seul overlap
        start += max_sentences - overlap
    return chunks

# Par structure 📓
def chunk_by_section(document_text):
    return re.split(r"\n## ", document_text)
```

Les deux premières fonctions sont réécrites d'après la leçon, elles ne sont pas dans le notebook. L'overlap doit rester **inférieur** à la taille du chunk, sinon la boucle ne finit pas.

## Text embeddings

Retrouver les bons chunks est un problème de **recherche**. La recherche sémantique compare le sens, pas les mots.

- Texte → **modèle d'embedding** → longue liste de nombres entre −1 et +1.
- Chaque nombre note une caractéristique du texte, mais **on ne sait pas laquelle** : ce n'est pas interprétable directement.
- La clé `VOYAGE_API_KEY` se crée sur un compte Voyage AI, séparé du compte Anthropic. Elle va dans `.env`.

```python
def generate_embedding(chunks, model="voyage-4-large", input_type="query"):   # 📓
    is_list = isinstance(chunks, list)
    input = chunks if is_list else [chunks]
    result = client.embed(input, model=model, input_type=input_type)
    return result.embeddings if is_list else result.embeddings[0]
```

La page de la leçon utilise `voyage-3-large`, le notebook `voyage-4-large`. **Un index se cherche avec le modèle qui l'a créé**, sauf compatibilité annoncée : Voyage l'annonce entre les modèles de la série 4 📖.

| `voyage-4-large` 📖 | Valeur (vérifiée le 24/12/2026)                                |
| ------------------- | -------------------------------------------------------------- |
| Dimensions          | 1024 par défaut ; 256, 512, 2048 possibles                     |
| Contexte            | 32 000 tokens par texte                                        |
| Limite par requête  | 1 000 textes et 120 000 tokens au total                        |
| Prix                | 0,12 $ par million de tokens, 200 millions gratuits par compte |

> ⚠️ **`input_type` : le notebook indexe les documents avec `"query"`.** 📖 Voyage recommande `"document"` pour les textes indexés et `"query"` pour la question : le modèle ajoute une consigne différente devant chaque texte. Le code marche quand même, mais n'utilise pas le réglage prévu. Correction [plus bas](#compléter-le-notebook).

## The full RAG flow

```mermaid
flowchart TD
    subgraph P["Avant : une seule fois"]
        D["Documents"] --> C["1. Chunking"]
        C --> E["2. Embeddings<br/>+ normalisation"]
        E --> V[("3. Base vectorielle")]
    end
    subgraph Q["À chaque question"]
        U["4. Question"] --> EQ["Embedding<br/>de la question"]
        EQ --> S["5. Recherche des<br/>chunks les plus proches"]
        S --> PR["6. Prompt =<br/>question + chunks"]
        PR --> R["Réponse de Claude"]
    end
    V --> S
```

**L'exemple du cours**, avec un modèle imaginaire à 2 nombres (médical, logiciel) :

| Texte                            | Embedding    | Normalisé (longueur 1) | Similarité avec la question | Distance  |
| -------------------------------- | ------------ | ---------------------- | --------------------------- | --------- |
| Question sur l'équipe logicielle | [0.1, 0.89]  | [0.112, 0.993]         |                             |           |
| Section Software Engineering     | [0.30, 0.97] | [0.295, 0.955]         | **0,982**                   | **0,018** |
| Section Medical Research         | [0.97, 0.34] | [0.944, 0.331]         | 0,434                       | 0,566     |

🧪 Similarités et distances recalculées avec le `VectorIndex` du notebook. La leçon affiche 0,983 et 0,398 : le second chiffre ne correspond pas à ses propres vecteurs, mais le classement est le même.

- **Similarité cosinus** = cosinus de l'angle entre deux vecteurs, de −1 à 1. 0 = aucun rapport.
- **Distance cosinus** = 1 − similarité. C'est ce que renvoie `VectorIndex.search` : **le plus petit gagne**.
- Vecteurs normalisés → le **produit scalaire** suffit. Ceux de Voyage le sont déjà 📖.

**Le prompt final :**

```text
Answer the user's question about the financial document.

<user_question>
How many bugs did engineers fix this year?
</user_question>

<report>
## Section 2: Software Engineering
...
</report>
```

## Implementing the RAG flow

```python
chunks = chunk_by_section(text)                       # 1. chunking
embeddings = generate_embedding(chunks)               # 2. embeddings, en un seul appel

store = VectorIndex()                                 # 3. base vectorielle
for embedding, chunk in zip(embeddings, chunks):
    store.add_vector(embedding, {"content": chunk})   # garder le texte avec le vecteur !

user_embedding = generate_embedding("What did the software engineering dept do last year?")  # 4.

for doc, distance in store.search(user_embedding, 2): # 5. les 2 plus proches
    print(distance, doc["content"][:200])
```

- **Stocker le texte avec le vecteur** : on ne peut pas retrouver le texte à partir des nombres.
- Résultat du cours : _Software Engineering_ à **0,71**, _Methodology_ à **0,72**. L'écart est mince : c'est le **classement** qui compte, pas la valeur absolue.
- `VectorIndex` compare la question à **tous** les vecteurs, en mémoire. Suffisant pour apprendre ; en production, on prend une vraie base vectorielle.

## BM25 lexical search

**Le problème :** pour « What happened with INC-2023-Q4-011? », la recherche sémantique remonte bien la section cybersécurité, mais aussi l'analyse financière, qui ne contient pas cet identifiant.

**La solution :** ajouter une recherche **lexicale**, sur les mots exacts. BM25 (_Best Match 25_) procède en 4 étapes :

1. **Tokenizer** la question : `["a", "INC-2023-Q4-011"]`.
2. **Compter** chaque terme dans les documents.
3. **Pondérer** : terme rare = poids fort, terme fréquent (« a ») = poids faible.
4. **Classer** les documents selon les termes de poids fort qu'ils contiennent.

| Réglage 📓 | Défaut | Effet                                                                   |
| ---------- | ------ | ----------------------------------------------------------------------- |
| `k1`       | 1.5    | Répéter un mot rapporte de moins en moins ; `k1` règle cette saturation |
| `b`        | 0.75   | Pénalise les documents longs (0 = pas du tout, 1 = au maximum)          |

Résultat du cours avec BM25 : _Software Engineering_ (0,27) et _Cybersecurity_ (0,33) passent en tête. Les deux contiennent l'identifiant.

> **Sens du score.** Un score BM25 brut est meilleur quand il est **grand**. Le notebook le convertit avec `exp(-0.1 × score)` pour que **le plus petit gagne**, comme une distance. Ce n'est pas pour autant une distance cosinus : les deux ne se comparent pas.

> ⚠️ **Le tokenizer du notebook coupe les identifiants.** 🧪 `INC-2023-Q4-011` devient `["inc", "2023", "q4", "011"]`, et non un seul terme comme dans la leçon. Une section qui contient seulement « 2023 » et « Q4 » remonte donc aussi. Pour garder les identifiants entiers :
>
> ```python
> bm25_index = BM25Index(tokenizer=lambda t: re.findall(r"\w+(?:-\w+)*", t.lower()))
> ```
>
> En contrepartie, chercher « 2023 » ne trouve plus `INC-2023-Q4-011`.

|            | Sémantique (embeddings)        | Lexicale (BM25)                   |
| ---------- | ------------------------------ | --------------------------------- |
| Compare    | Le sens                        | Les mots exacts                   |
| Fort sur   | Reformulations, synonymes      | Identifiants, codes, noms propres |
| Faible sur | Termes exacts et rares         | Synonymes                         |
| Coût       | Un appel au modèle d'embedding | Calcul local                      |

## A multi-index RAG pipeline

```mermaid
flowchart LR
    Q["Question"] --> R["Retriever"]
    R --> V["VectorIndex<br/>(sens)"]
    R --> B["BM25Index<br/>(mots exacts)"]
    V --> F["Fusion RRF"]
    B --> F
    F --> K["Top k chunks"]
    K --> C["Prompt → Claude"]
```

Les deux index ont la **même interface** (`add_document`, `search`). Le `Retriever` peut donc les combiner, et accepter un troisième index sans être modifié. 📓

### Reciprocal Rank Fusion (RRF)

Les scores des deux index ne sont pas comparables. RRF ne garde que le **rang** :

$$RRF(d) = \sum_i \frac{1}{k + rang_i(d)}$$

Exemple du cours, avec k = 1 pour des chiffres lisibles (60 est la valeur habituelle, et le défaut du notebook) :

| Section | Rang vectoriel | Rang BM25 | Calcul    | Score     | Final |
| ------- | -------------- | --------- | --------- | --------- | ----- |
| 2       | 1              | 2         | 1/2 + 1/3 | **0,833** | 1er   |
| 6       | 3              | 1         | 1/4 + 1/2 | **0,750** | 2e    |
| 7       | 2              | 3         | 1/3 + 1/4 | **0,583** | 3e    |

🧪 Le `Retriever` du notebook redonne ces scores, et le même classement avec k = 60.

- Ici, **le plus grand gagne** : c'est l'inverse des deux index.
- Un document absent d'un index ne reçoit rien de cet index, mais reste dans la course.
- `Retriever.search` demande `k × 5` résultats à chaque index avant de fusionner, pour repêcher un document moyen dans l'un et bon dans l'autre. 📓

**Résultat du cours** sur « what happened with INC-2023-Q4-011? » : la recherche vectorielle seule donnait _Cybersecurity_ puis _Financial Analysis_ ; l'hybride donne _Cybersecurity_ puis _Software Engineering_, qui est pertinent.

---

## Le notebook du dossier

[005_hybrid.ipynb](005_hybrid.ipynb) est celui de la **dernière leçon**. Il reprend les briques des précédentes, mais pas tout :

| Leçon                      | Dans le notebook ?                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| Introducing RAG            | Pas de code dans cette leçon                                                                |
| Text chunking strategies   | **En partie** : `chunk_by_section` seulement. Manquent taille et phrases                    |
| Text embeddings            | Oui : `generate_embedding`                                                                  |
| The full RAG flow          | **En partie** : manque l'étape 6, le prompt envoyé à Claude                                 |
| Implementing the RAG flow  | Oui pour `VectorIndex`. La recherche vectorielle seule n'est pas montrée                    |
| BM25 lexical search        | Oui pour `BM25Index`. La recherche BM25 seule n'est pas montrée                             |
| A multi-index RAG pipeline | Oui pour `Retriever`, mais **aucune recherche n'est lancée** : la dernière cellule est vide |

**Pour le lancer :** `pip install voyageai python-dotenv`, `VOYAGE_API_KEY` dans `.env`, et `report.md` à côté du notebook. Ce fichier n'est pas ici : il est dans `report.zip`, en téléchargement sur la leçon [Implementing the RAG flow](https://academy.claude.com/courses/building-with-the-claude-api/implementing-the-rag-flow).

### Compléter le notebook

**1. Corriger `input_type`** (remplace la cellule `generate_embedding`). `Retriever.add_documents` envoie une **liste**, `search` envoie une **chaîne** : on s'en sert pour distinguer documents et question.

```python
def generate_embedding(chunks, model="voyage-4-large"):
    is_list = isinstance(chunks, list)
    result = client.embed(
        chunks if is_list else [chunks],
        model=model,
        input_type="document" if is_list else "query",
    )
    return result.embeddings if is_list else result.embeddings[0]
```

Utiliser alors `add_documents` et non `add_document`, qui envoie une chaîne et serait traité comme une question.

**2. Chercher, puis interroger Claude** (dans la dernière cellule, vide). Demande aussi `pip install anthropic` et `ANTHROPIC_API_KEY`.

```python
from anthropic import Anthropic

anthropic_client = Anthropic()

def answer(question, k=3):
    results = retriever.search(question, k=k)
    report = "\n\n".join(doc["content"] for doc, _ in results)
    prompt = f"""Answer the user's question using only the report extracts below.
If the answer is not in the extracts, say so.

<user_question>
{question}
</user_question>

<report>
{report}
</report>"""
    response = anthropic_client.messages.create(
        model="claude-opus-5-6",
        max_tokens=4096,
        messages=[{"role": "user", "content": prompt}],
    )
    return "".join(b.text for b in response.content if b.type == "text")

print(answer("What happened with INC-2023-Q4-011?"))
```

🧪 Enchaînement testé avec des clients simulés. Pas lancé contre les vraies API.

---

## Questions de vérification

**Q1.** Ta base documentaire fait 80 000 tokens. Faut-il du RAG ?

<details><summary>Réponse</summary>Pas forcément. Sous environ 200 000 tokens, tout mettre dans le prompt avec du prompt caching est plus simple et évite de rater un chunk.</details>

**Q2.** Des PDF convertis en texte brut, sans titres fiables. Quelle stratégie de chunking ?

<details><summary>Réponse</summary>Par phrases, ou par taille avec overlap. Le découpage par structure a besoin de marqueurs fiables.</details>

**Q3.** À quoi sert l'overlap, et que coûte-t-il ?

<details><summary>Réponse</summary>Il garde le contexte autour des coupures. En échange, du texte est dupliqué : plus de chunks ou des chunks plus longs à indexer.</details>

**Q4.** Deux chunks ont une distance cosinus de 0,1 et 0,8 avec la question. Lequel garder ?

<details><summary>Réponse</summary>Celui à 0,1. Distance = 1 − similarité, donc proche de 0 = sens proche.</details>

**Q5.** Pourquoi stocker le texte avec son embedding ?

<details><summary>Réponse</summary>Claude a besoin du texte dans le prompt, et on ne peut pas le reconstituer à partir du vecteur.</details>

**Q6.** Les utilisateurs cherchent des références comme <code>REF-88213</code> et la recherche sémantique échoue. Que faire ?

<details><summary>Réponse</summary>Ajouter un index BM25 et fusionner les résultats (recherche hybride). Vérifier aussi que le tokenizer ne coupe pas les références.</details>

**Q7.** Pourquoi ne pas additionner le score BM25 et la distance cosinus ?

<details><summary>Réponse</summary>Ils n'ont pas la même échelle ni la même signification. RRF contourne le problème en utilisant les rangs.</details>

**Q8.** Avec k = 60, un document est 1er dans un index et absent de l'autre. Un second est 2e dans les deux. Lequel gagne ?

<details><summary>Réponse</summary>Le second : 1/62 + 1/62 ≈ 0,0323, contre 1/61 ≈ 0,0164. RRF favorise les documents sur lesquels les index s'accordent.</details>

**Q9.** Claude répond à côté alors que l'information est dans la base. Que vérifier en premier ?

<details><summary>Réponse</summary>Les chunks retrouvés. Si le bon n'y est pas, le problème vient du chunking ou de la recherche, pas du prompt.</details>

**Q10.** Que faut-il pour ajouter un troisième index au <code>Retriever</code> ?

<details><summary>Réponse</summary>Qu'il ait la même interface : <code>add_document</code>, <code>add_documents</code> et <code>search</code>, avec des résultats triés du meilleur au moins bon.</details>

---

## Pour aller plus loin (hors leçons)

**Contextual Retrieval** 📖 : un chunk isolé perd son contexte (« le chiffre d'affaires a augmenté de 3 % » : de quelle entreprise ?). Claude rédige une courte mise en contexte, ajoutée au chunk **avant** l'indexation. Le **reranking** ajoute un second tri : un modèle spécialisé note les candidats et ne garde que les meilleurs.

| Méthode (mesures d'Anthropic) | Chunks pertinents absents du top 20 |
| ----------------------------- | ----------------------------------- |
| Embeddings seuls              | 5,7 %                               |
| Embeddings contextuels        | 3,7 % (−35 %)                       |
| + BM25 contextuel             | 2,9 % (−49 %)                       |
| + reranking                   | 1,9 % (−67 %)                       |

Sources :

- Leçons du module : <https://academy.claude.com/courses/building-with-the-claude-api>
- Contextual Retrieval, seuil des 200 000 tokens : <https://www.anthropic.com/news/contextual-retrieval>
- Embeddings (doc Anthropic) : <https://platform.claude.com/docs/en/build-with-claude/embeddings>
- API Voyage, `input_type`, limites : <https://docs.voyageai.com/reference/embeddings-api>
- Prix Voyage : <https://docs.voyageai.com/docs/pricing>
