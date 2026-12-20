# Temperature

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçon :** Temperature
> **Objectif certification :** Claude Certified Architect – Foundations

---

## À retenir

1. À chaque étape de génération, le modèle calcule une **probabilité pour chaque token suivant possible**, puis en **tire un**.
2. `temperature` modifie cette distribution avant le tirage : elle règle **la part d'aléatoire** dans le choix du token.
3. Plage **0.0 → 1.0**, défaut **1.0**.
4. **Basse (≈ 0)** : le token le plus probable gagne presque toujours. Sortie **stable et prévisible**.
5. **Haute (≈ 1)** : les tokens moins probables ont leur chance. Sortie **variée et créative**.
6. Même à `0.0`, la sortie **n'est pas totalement déterministe**.
7. Les modèles récents (Claude 4.7 et suivants) n'acceptent que la valeur par défaut, et la version d'API `2026-10-21` supprime le paramètre (voir [Pour aller plus loin](#pour-aller-plus-loin-hors-vidéo)).

---

## Rappel : où intervient la temperature

Dernière étape du traitement vu dans [Accessing the API](accessing-the-api.md#3-traitement-par-le-modèle) : la **génération**. Le modèle ne « choisit » pas un mot, il produit une distribution de probabilités sur tous les tokens possibles, puis il en tire un.

```mermaid
flowchart LR
    CX["Contextualisation"] --> P["Probabilités<br/>des tokens suivants"]
    P --> T{"temperature"}
    T -->|"≈ 0"| D["Distribution resserrée<br/>→ le plus probable gagne"]
    T -->|"≈ 1"| F["Distribution aplatie<br/>→ tokens rares possibles"]
    D --> S["Tirage du token"]
    F --> S
    S -->|"token ajouté,<br/>on recommence"| P
```

## Effet sur un exemple

Texte en cours : `What do you think` → candidats possibles pour le token suivant (valeurs illustratives).

| Token suivant | Probabilité brute | Temperature ≈ 0       | Temperature ≈ 1 |
| ------------- | ----------------- | --------------------- | --------------- |
| `about`       | 30 %              | quasi toujours choisi | souvent choisi  |
| `would`       | 20 %              | quasi jamais          | parfois         |
| `of`          | 10 %              | quasi jamais          | parfois         |
| autres        | 40 %              | quasi jamais          | possible        |

- **Temperature basse** : la probabilité du meilleur candidat est renforcée, les autres sont écrasées. Deux appels identiques donnent (presque) la même réponse.
- **Temperature haute** : la distribution est conservée telle quelle, les candidats moins probables sortent régulièrement. Deux appels identiques donnent des réponses différentes.

## Choisir sa valeur

| Temperature       | Comportement           | Cas d'usage                                                                       |
| ----------------- | ---------------------- | --------------------------------------------------------------------------------- |
| Basse (≈ 0 – 0.3) | Déterministe, cohérent | Extraction de données, classification, QCM, modération, code, réponses factuelles |
| Haute (≈ 0.7 – 1) | Varié, créatif         | Brainstorming, écriture, slogans marketing, idées, blagues                        |

Règle simple : **analytique → proche de 0, créatif → proche de 1**.

## En code

`temperature` est un paramètre optionnel de `messages.create`, à côté de `model`, `max_tokens` et `messages`. Dans le cours, il est ajouté à la fonction `chat` :

```python
def chat(messages, temperature=1.0):
    message = client.messages.create(
        model=model,
        max_tokens=1000,
        messages=messages,
        temperature=temperature,
    )
    return message.content[0].text
```

Test : demander plusieurs fois la même chose (ex. une idée de film en une phrase) avec `temperature=0` → réponses quasi identiques ; avec `temperature=1` → réponses différentes à chaque appel.

> ⚠️ Ce code correspond au cours (`anthropic-version: 2023-06-01`, modèle antérieur à Claude 4.7). Sur un modèle ou un SDK récent, il renvoie une erreur 400 : voir ci-dessous.

---

## Questions de vérification

**Q1.** Sur quoi agit exactement `temperature` ?

<details><summary>Réponse</summary>Sur la distribution de probabilités des tokens suivants, avant le tirage. Elle règle la part d'aléatoire dans le choix de chaque token.</details>

**Q2.** Plage et valeur par défaut ?

<details><summary>Réponse</summary>De 0.0 à 1.0. Défaut : 1.0.</details>

**Q3.** Extraire des champs d'une facture en JSON : quelle temperature ?

<details><summary>Réponse</summary>Proche de 0 : tâche analytique où l'on veut une sortie stable et reproductible.</details>

**Q4.** Générer 10 slogans différents pour une campagne : quelle temperature ?

<details><summary>Réponse</summary>Proche de 1 : tâche créative où la variété est recherchée.</details>

**Q5.** Avec `temperature=0`, deux appels identiques donnent-ils forcément le même texte ?

<details><summary>Réponse</summary>Non. La sortie est très stable mais pas totalement déterministe.</details>

**Q6.** Pourquoi une temperature haute augmente-t-elle la variété des réponses ?

<details><summary>Réponse</summary>Elle laisse aux tokens moins probables une vraie chance d'être tirés. Un token différent en début de réponse change toute la suite.</details>

**Q7.** Un appel avec `temperature: 0.2` vers un modèle récent renvoie une erreur 400. Pourquoi ?

<details><summary>Réponse</summary>Claude 4.7 et les modèles suivants n'acceptent que les valeurs par défaut des paramètres d'échantillonnage. Et avec la version d'API <code>2026-10-21</code>, envoyer <code>temperature</code> renvoie une 400 sur tous les modèles, même à 1.0.</details>

---

## Pour aller plus loin (hors vidéo)

**Paramètres voisins** (même famille « échantillonnage ») :

- `top_k` : ne tirer que parmi les K tokens les plus probables (coupe la « longue traîne »).
- `top_p` (nucleus sampling) : ne tirer que parmi les tokens dont la probabilité cumulée atteint `top_p`. La doc recommande de modifier **soit** `temperature`, **soit** `top_p`, pas les deux.
- Les deux sont réservés aux cas avancés : en pratique, `temperature` suffit.

**État actuel de l'API (décembre 2026)** :

| Contexte                                                                 | `temperature`                                                     |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `anthropic-version: 2023-06-01` + Claude Sonnet 4.6, Opus 4.6, Haiku 4.5 | Accepté, 0.0 à 1.0                                                |
| `2023-06-01` + Claude 4.7 et modèles ultérieurs                          | Seule la valeur par défaut est acceptée, toute autre valeur → 400 |
| `anthropic-version: 2026-10-21` (défaut des SDK récents)                 | Paramètre supprimé : 400 même à 1.0, sur tous les modèles         |

- Requêtes avec extended thinking : les valeurs de sampling sont déjà restreintes sur `2023-06-01`, quel que soit le modèle.
- Sans le paramètre, la requête échantillonne avec les valeurs par défaut (`temperature` 1.0). **Aucun autre réglage ne remplace une temperature basse** : pour une sortie plus constante, on passe par le prompt (instructions précises, exemples) ou par les **structured outputs** (`output_config.format`).
- Les dernières versions majeures des SDK et du CLI n'exposent plus `temperature`, `top_p` ni `top_k`.

Sources :

- Guide de migration `2026-10-21`, section « Sampling parameters are removed » : <https://platform.claude.com/docs/en/api/migration-2026-10-21>
- Plage, défaut et descriptions `top_p` / `top_k` : docstrings de `MessageCreateParams` dans le SDK Python (v0.75.0), la référence API en ligne ne documentant plus ces paramètres : <https://github.com/anthropics/anthropic-sdk-python/blob/v0.75.0/src/anthropic/types/message_create_params.py>
