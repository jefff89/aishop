# ML Ranking System — Architecture & Onboarding Guide

## 1. Overview

This document explains the end-to-end ML ranking pipeline: how a user's request becomes structured preferences, how products and preferences are converted into ML features, how training labels are generated, how LightGBM is trained and selected, how the model is evaluated, and how the trained model is used at inference time.

The system is a **learning-to-rank pipeline built around LightGBM `LGBMRanker`**.

At a high level:

```text
User request
    ↓
Preference extraction
    ↓
Preference resolution
    ↓
Candidate products + resolved preferences
    ↓
Feature engineering
    ↓
Candidate-relative normalization
    ↓
Ranking dataset: X + labels + query groups
    ↓
Train / validation / test split
    ↓
LightGBM ranking model selection
    ↓
Retrain selected model on train + validation
    ↓
Evaluate on untouched test set
    ↓
Save trained model
    ↓
Inference: score candidates and sort them
```

A key architectural detail is that the current ML model is trained on **pseudo-labels produced by the deterministic ranking system**. In other words, the deterministic ranker acts as the teacher/reference, and LightGBM learns to reproduce its ranking behavior from features.

---

# 2. The Whole Picture

There are two major paths:

## Training path

```text
recommendation.py
        │
        │ user request → preferences
        ▼
preference resolution
        │
        │ concrete catalog attributes
        ▼
RankingQuery
(products + preferences)
        │
        ▼
features.py
        │
        │ product + preference features
        ▼
dataset.py
        │
        │ candidate-relative normalization
        ▼
RankingDataset
(X, y, feature_names, product_ids, group_sizes)
        │
        ├─────────────── split.py ───────────────┐
        │                                        │
        ▼                                        ▼
    train queries                        validation/test queries
        │
        ▼
     train.py
        │
        ▼
     model.py
        │
        │ LightGBM LGBMRanker
        ▼
validation metrics
        │
        ▼
select configuration
        │
        ▼
retrain on train + validation
        │
        ▼
final model
        │
        ▼
evaluate.py
        │
        ▼
test metrics
```

## Inference path

```text
User request
    ↓
Resolved preferences
    ↓
Candidate products
    ↓
inference.py
    ↓
build_ranking_dataset()
    ↓
same feature engineering as training
    ↓
trained LightGBM model
    ↓
prediction score per candidate
    ↓
sort descending
    ↓
ranked products
```

The important design principle is:

> **Training and inference must construct features in the same way.**

The inference path deliberately reuses the same dataset/feature-building pipeline used during training.

---

# 3. Role of Each File

| File | Main responsibility | Important output |
|---|---|---|
| `recommendation.py` | Extract user preferences | `RankingPreferences` / `LLMRankingPreferences` |
| Preference resolution module | Map requested concepts to real catalog attributes | `ResolvedRankingPreferences` |
| `ranking.py` | Deterministic baseline ranking | Ranked products + score breakdown |
| `features.py` | Convert products/preferences into feature dictionaries | `dict[str, float]` per product |
| `labels.py` | Convert deterministic ranking into ML relevance labels | Labels such as `3, 2, 1, 0` |
| `dataset.py` | Build matrices, normalize features, preserve query groups | `RankingDataset` |
| `synthetic.py` | Generate training/evaluation examples | `list[RankingQuery]` |
| `split.py` | Split queries into train/validation/test | `RankingQuerySplit` |
| `model.py` | Wrap LightGBM | `MLRankingModel` |
| `train.py` | Train, select, retrain and save models | `TrainingResult` |
| `evaluate.py` | Calculate ranking metrics | `RankingMetrics` |
| `inference.py` | Production ranking | `list[MLRankedProduct]` |

Each file owns a different stage. This separation makes it easier to understand, test and replace individual parts of the system.

---

# 4. Step 1 — Understanding the User's Preferences

## File: `recommendation.py`

The first ML-related stage is understanding what the user wants.

A request can contain universal preferences such as:

- lower price
- higher rating
- higher popularity

It can also contain concrete attribute preferences such as:

- more RAM
- less weight
- higher battery capacity
- 4K resolution

And semantic preferences such as a concept/use case that needs to be mapped to an actual catalog attribute.

The main structures are:

```python
AttributePreference
SemanticPreference
UniversalPreference
RankingPreferences
LLMRankingPreferences
ResolvedAttributePreference
ResolvedRankingPreferences
```

The important distinction is between:

### Raw/extracted preference

```text
"Prefer lightweight laptops with lots of RAM"
```

becomes concepts such as:

```text
weight → prefer_low
ram    → prefer_high
```

### Resolved preference

The system then maps those concepts to actual attributes available in the catalog.

For example:

```text
source_attribute = "lightweight"
attribute        = "weight"
direction        = "prefer_low"
importance       = "high"
```

The result is a `ResolvedRankingPreferences`.

---

# 5. Preference Resolution

The preference resolution stage connects the language-level preference to the actual product schema.

The resolver first looks for exact catalog attribute matches.

If an attribute cannot be resolved directly, it uses Gemma to map the preference to one of the supplied catalog attributes.

The important principle is:

```text
User language
    ↓
preference concept
    ↓
catalog attribute
```

For example:

```text
"lightweight"
    ↓
weight
```

or:

```text
"good for gaming"
    ↓
a concrete catalog attribute, when the resolver can map it
```

The resolver produces:

```python
ResolvedRankingPreferences(
    price=...,
    rating=...,
    popularity=...,
    attributes=[...]
)
```

This object is what downstream ML code consumes.

---

# 6. The Deterministic Ranker

## File: `ranking.py`

This file is important even though it is **not the ML model**.

It provides the deterministic baseline ranking system.

Conceptually it calculates:

```text
Score(product)
    =
    Σ preference_weight × preference_score(product)
```

The deterministic ranker understands:

- numeric attributes
- categorical attributes
- ordinal attributes
- price
- rating
- popularity

Examples:

```text
RAM       → higher can be better
Weight    → lower can be better
Rating    → higher can be better
Resolution → ordinal preference
Panel type → categorical match
```

The file defines:

```python
AttributeDefinition
ATTRIBUTE_DEFINITIONS
PREFERENCE_WEIGHTS
```

and provides functions such as:

```python
score_product()
rank_products()
calculate_product_ranges()
calculate_preference_weights()
```

The most important output is the ranked product list.

For example:

```text
product A → rank 0
product B → rank 1
product C → rank 2
product D → rank 3
...
```

The deterministic ranker is the **teacher/reference** used to create the ML labels.

---

# 7. Feature Engineering

## File: `features.py`

This is the bridge between the product/ranking logic and machine learning.

Its job is:

> Convert a product and the user's resolved preferences into numerical features that LightGBM can consume.

The output for one product is essentially:

```python
dict[str, float]
```

There are three major types of information.

## 7.1 Product features

Examples:

```text
product_price
product_rating
product_review_count
product_popularity
product_stock
```

These describe the product itself.

---

## 7.2 Dynamic attribute features

For catalog attributes, the system creates features such as:

```text
product_attribute_ram_present
product_attribute_ram_numeric

product_attribute_storage_present
product_attribute_storage_numeric
```

The important rule is that categorical values are not arbitrarily converted into numbers.

For example:

```text
panel_type = "OLED"
```

is not automatically converted to:

```text
OLED = 3
```

Instead, categorical preference matching is handled explicitly where appropriate.

---

# 8. Preference Interaction Features

This is one of the most important parts of the ML feature design.

The model does not only see:

```text
product RAM = 32
```

It also sees information describing the user's preference:

```text
preference_ram_direction
preference_ram_importance
preference_ram_match
```

So the model can learn a relationship between:

```text
what the product has
+
what the user wants
```

The central feature is the match signal.

For example:

```text
user: prefer_high RAM
product: RAM = 32
```

can generate a positive directional match.

For:

```text
user: prefer_low weight
product: weight = 1.2kg
```

the feature represents the opposite direction.

For:

```text
user: prefer_value resolution = 4K
product: resolution = 4K
```

the categorical match can be exact.

This makes the features query-aware.

---

# 9. Universal Preference Features

Universal preferences such as price, rating and popularity also receive preference features.

Conceptually:

```text
product_price
universal_price_direction
universal_price_importance
universal_price_match
```

The same pattern applies to rating and popularity.

This means the ML model does not have to infer the entire meaning of the user request from raw product values alone.

The dataset explicitly tells the model:

```text
what the product is
+
what the user prefers
+
how the product relates to that preference
```

---

# 10. Candidate-Relative Normalization

## File: `dataset.py`

Raw numeric values are not always directly comparable.

For example:

```text
RAM:       8, 16, 32
Price:     700, 1000, 1800
```

The system therefore creates candidate-relative normalized features.

The important function is:

```python
add_candidate_relative_features()
```

It normalizes values **within the current candidate set**.

Conceptually:

```text
candidate set
    ↓
find observed min/max
    ↓
normalize each product
    ↓
relative feature
```

For example:

```text
RAM values:
8, 16, 32

relative RAM:
0.0, 0.5, 1.0
```

This is done per ranking query.

### Why this matters

The same product value can have a different relative position depending on the candidates around it.

For example:

```text
Candidate set A:
8, 16, 32 GB

Candidate set B:
16, 32, 64 GB
```

A 32 GB product is the maximum in A but the middle value in B.

Therefore:

> Candidate-relative features describe how good a product is **relative to the products currently competing with it**.

This behavior is part of the current architecture and must also happen at inference time.

---

# 11. Building the ML Dataset

Still in `dataset.py`, the system converts feature dictionaries into a dense matrix.

The key data structures are:

```python
FeatureRow
FeatureMatrix
RankingDataset
RankingQuery
```

The most important one for LightGBM is:

```python
RankingDataset
```

which contains:

```python
values
labels
feature_names
product_ids
group_sizes
```

Think of it as:

```text
X        = values
y        = labels
schema   = feature_names
IDs      = product_ids
queries  = group_sizes
```

---

# 12. Why `group_sizes` Exists

LightGBM is doing **learning-to-rank**, so it needs to know which products belong to the same ranking query.

Suppose we have:

```text
Query 1 → 3 products
Query 2 → 3 products
Query 3 → 2 products
```

Then:

```python
group_sizes = [3, 3, 2]
```

The rows are arranged like:

```text
rows 0-2 → Query 1
rows 3-5 → Query 2
rows 6-7 → Query 3
```

This is essential.

The model should compare products against the other products in the **same query**, rather than treating the entire training dataset as one giant ranking problem.

---

# 13. Generating ML Labels

## File: `labels.py`

The system does not currently receive real user click/purchase/relevance labels.

Instead, it generates pseudo-labels from the deterministic ranker.

The process is:

```text
products + preferences
        ↓
deterministic rank_products()
        ↓
ordered products
        ↓
convert rank → relevance label
```

The mapping is:

```text
rank 0 → label 3
rank 1 → label 2
rank 2 → label 1
rank 3+ → label 0
```

So a query with eight candidates might become:

```text
rank:     0  1  2  3  4  5  6  7
label:    3  2  1  0  0  0  0  0
```

The output is a `RankingLabels` object containing:

```python
candidates
group_size
```

---

# 14. What This Means for the ML Model

This is an important architectural point.

The current model is not learning directly from:

```text
user clicks
user purchases
user ratings
```

Instead it is learning from:

```text
deterministic ranking behavior
```

Therefore the ML model can be thought of as a learned approximation of the deterministic ranking system.

The architecture is approximately:

```text
deterministic rules
        ↓
pseudo-labels
        ↓
LightGBM
        ↓
learned approximation of those rules
```

This is useful for building and validating the ML pipeline, but it should not be confused with learning real user preferences from behavioral data.

---

# 15. Synthetic Data

## File: `synthetic.py`

This file creates reproducible ranking queries for training and evaluation.

A query contains:

```python
RankingQuery(
    products=[...],
    preferences=...
)
```

The synthetic generator creates:

- product templates
- candidate sets
- preference templates
- complete ranking queries

The default configuration creates:

```text
50 queries
×
8 candidates
=
400 candidate rows
```

There are 12 base product templates and a set of repeated preference templates.

The candidate selection changes between queries, while preference templates cycle and can occasionally be randomized.

### Important limitation

The synthetic dataset is primarily useful for validating:

- data flow
- feature generation
- label generation
- training
- evaluation
- reproducibility

Because only a small set of preference templates is repeated, it does not represent the complexity of real-world user behavior.

---

# 16. Splitting the Data

## File: `split.py`

The system splits at the **query level**, not at the individual product-row level.

The output is:

```python
RankingQuerySplit(
    train=[...],
    validation=[...],
    test=[...]
)
```

With the default ratios:

```text
70% train
15% validation
15% test
```

For 50 queries, the implementation produces:

```text
35 train
7 validation
8 test
```

The list is shuffled using a deterministic seed.

## Why query-level splitting matters

A ranking query contains multiple products that compete with each other.

We must keep the entire query in one split.

Bad:

```text
Query 1:
  Product A → train
  Product B → test
  Product C → train
```

Good:

```text
Query 1 → train
Query 2 → validation
Query 3 → test
```

This prevents candidates from the same ranking problem from leaking across train and test.

---

# 17. The Final Training Dataset

`build_multi_query_ranking_dataset()` combines multiple queries.

For example:

```text
Query 1 → 8 products
Query 2 → 8 products
Query 3 → 8 products
```

produces:

```python
group_sizes = [8, 8, 8]
```

and:

```text
values.shape
    =
(number of candidate rows, number of features)
```

The final structure is:

```text
RankingDataset
│
├── values
├── labels
├── feature_names
├── product_ids
└── group_sizes
```

This is the exact structure consumed by the model.

---

# 18. The ML Model

## File: `model.py`

`model.py` wraps LightGBM's:

```python
LGBMRanker
```

with:

```python
objective="lambdarank"
metric="ndcg"
boosting_type="gbdt"
```

The default configuration is:

```text
n_estimators       = 100
learning_rate      = 0.05
num_leaves         = 15
max_depth          = -1
min_child_samples  = 5
random_state       = 42
```

The wrapper is:

```python
MLRankingModel
```

It owns the LightGBM model and provides a smaller application-facing API.

---

# 19. `MLRankingModel.fit()`

The main training method is:

```python
fit(dataset)
```

Before fitting, it validates:

```text
dataset is not empty
rows == labels
sum(group_sizes) == number of rows
feature width == number of feature names
```

Then it calls:

```python
self.model.fit(
    dataset.values,
    dataset.labels,
    group=dataset.group_sizes,
)
```

The conceptual mapping is:

```text
RankingDataset.values      → X
RankingDataset.labels     → y
RankingDataset.group_sizes → ranking queries
```

After fitting, the wrapper stores:

```text
booster
feature_names
is_fitted
```

---

# 20. Prediction vs Ranking

The model produces a numerical score for each candidate.

These scores are **not ranks**.

For example:

```text
Product A → 2.14
Product B → 0.73
Product C → 1.42
```

The ranking is produced by sorting:

```text
A → 2.14
C → 1.42
B → 0.73
```

So the ML model's responsibility is:

```text
product features → score
```

and the wrapper's ranking responsibility is:

```text
score → descending order
```

---

# 21. Feature Schema Alignment

`model.py` also contains:

```python
align_dataset()
```

This protects the model from feature-schema differences at prediction time.

The training model has an expected feature list:

```text
feature_1
feature_2
feature_3
...
```

Incoming data is aligned to that exact schema.

If a training feature is missing:

```text
→ filled with 0
```

If incoming data contains an extra feature:

```text
→ ignored
```

This makes the model input schema explicit and stable.

---

# 22. Model Selection and Training Lifecycle

## File: `train.py`

`train.py` is the experiment orchestration layer.

It does not define the underlying feature engineering or ranking algorithm.

Instead it coordinates:

```text
dataset
→ model configurations
→ training
→ validation
→ selection
→ final retraining
→ test evaluation
```

---

# 23. Model Configurations

`RankingModelConfig` stores:

```text
name
n_estimators
learning_rate
num_leaves
max_depth
min_child_samples
random_state
```

The default experiment contains three configurations:

### Baseline

```text
100 estimators
learning rate 0.05
15 leaves
5 minimum child samples
```

### More leaves

```text
31 leaves
```

### More regularized

```text
10 minimum child samples
```

These are alternative LightGBM configurations.

---

# 24. Model Selection

The key function is:

```python
select_model()
```

For every configuration:

```text
1. Build model
2. Train on training dataset
3. Predict validation dataset
4. Calculate validation metrics
5. Compare validation NDCG@5
```

The selected configuration is the one with the highest validation NDCG@5.

The test set is not used during this selection.

This is important because the test set should remain untouched until the final evaluation.

The output is:

```python
ModelSelectionResult(
    config=...,
    model=...,
    validation_metrics=...
)
```

---

# 25. Final Retraining

After selecting the configuration, the system combines:

```text
training dataset
+
validation dataset
```

using:

```python
combine_ranking_datasets()
```

For example:

```text
train groups:
[8, 8, 8, 8]

validation groups:
[8, 8]

combined:
[8, 8, 8, 8, 8, 8]
```

Then a **fresh model** is built using the selected configuration and retrained on:

```text
train + validation
```

The test set is still untouched.

This final model becomes the production model.

---

# 26. Model Persistence

The final model is saved under:

```text
models/ranking/ranking_model.txt
```

The model's metadata is stored alongside it.

The metadata includes:

```text
feature_names
hyperparameters
```

`MLRankingModel.load()` restores the LightGBM `Booster` and the feature schema.

This means production inference does not need to retrain the model.

---

# 27. Evaluation

## File: `evaluate.py`

This file contains the ranking evaluation logic.

The metrics are:

```text
NDCG@5
NDCG@10
MRR@5
Precision@5
```

The evaluation is done **per query**.

This is critical for ranking systems.

---

# 28. NDCG

NDCG measures how well the predicted ordering places highly relevant items near the top.

The implementation first calculates:

```text
DCG
```

using:

```text
(2^relevance - 1) / log2(rank + 1)
```

Then it compares the actual ordering with the ideal ordering:

```text
NDCG = DCG / ideal_DCG
```

A score closer to 1 means the ordering is closer to the ideal ordering defined by the labels.

---

# 29. MRR@5

MRR asks:

> How early does the first relevant result appear?

The implementation considers the first product with:

```text
label > 0
```

within the top 5.

For example:

```text
top 5 labels:
0, 0, 3, 0, 0
```

The first relevant result is at position 3, giving:

```text
1 / 3
```

If there is no relevant result in the top 5:

```text
MRR = 0
```

---

# 30. Precision@5

Precision@5 treats any positive relevance label as relevant:

```text
label > 0
```

So:

```text
3 → relevant
2 → relevant
1 → relevant
0 → not relevant
```

Then:

```text
Precision@5
=
relevant items in top 5
/
number of top-5 items
```

---

# 31. Query-Level Evaluation

Suppose the dataset contains:

```text
Query 1 → 8 products
Query 2 → 8 products
Query 3 → 8 products
```

Evaluation does not sort all 24 products together.

Instead:

```text
Query 1 → rank its 8 products → calculate metrics
Query 2 → rank its 8 products → calculate metrics
Query 3 → rank its 8 products → calculate metrics
```

Then it averages the metrics across queries.

This matches the actual ranking problem:

> Given a candidate set for one user/query, how well did we order those candidates?

---

# 32. Deterministic Baseline Evaluation

`evaluate_deterministic_baseline()` evaluates the deterministic ranker.

However, there is an important interpretation detail.

The labels were themselves generated from the deterministic ranker.

Therefore:

```text
deterministic ranker
    ↓
creates labels
    ↓
same deterministic ranker
    ↓
evaluated against those labels
```

So the deterministic baseline is not an independent ground-truth benchmark.

It is effectively a reference/ceiling for how well the ML model reproduces the deterministic teacher's ranking.

---

# 33. Inference

## File: `inference.py`

Production ranking is handled by:

```python
rank_candidates_with_ml()
```

The function receives:

```text
products
preferences
model
```

and returns:

```python
list[MLRankedProduct]
```

where:

```python
MLRankedProduct(
    product=...,
    score=...
)
```

The flow is:

```text
candidate products
        +
resolved preferences
        ↓
build_ranking_dataset()
        ↓
same features used during training
        ↓
model.rank()
        ↓
ML scores
        ↓
sort descending
        ↓
ranked products
```

If there are no products, it returns an empty list.

---

# 34. Why Reusing `build_ranking_dataset()` Matters

Training and inference both use:

```python
build_ranking_dataset()
```

This ensures the same transformation pipeline is applied.

The intended flow is:

```text
TRAINING

products + preferences
        ↓
features.py
        ↓
dataset.py
        ↓
X
        ↓
LightGBM


INFERENCE

products + preferences
        ↓
features.py
        ↓
dataset.py
        ↓
X
        ↓
LightGBM
```

The only major difference is that training also has labels and query groups.

---

# 35. One Complete Example

Imagine the user asks:

```text
"I want a laptop with lots of RAM and low weight."
```

## Step 1 — Preference extraction

`recommendation.py` identifies preferences approximately as:

```text
RAM    → prefer_high
Weight → prefer_low
```

with their importance levels.

---

## Step 2 — Preference resolution

The system maps these to catalog attributes:

```text
ram
weight
```

producing:

```text
ResolvedRankingPreferences
```

---

## Step 3 — Candidate products

Suppose the candidate set is:

```text
A: RAM 16 GB, weight 1.8 kg
B: RAM 32 GB, weight 1.4 kg
C: RAM 8 GB,  weight 1.2 kg
```

---

## Step 4 — Deterministic ranking

`ranking.py` scores these according to the preferences.

It produces an ordering.

For illustration:

```text
B
A
C
```

---

## Step 5 — Labels

`labels.py` converts the ordering into:

```text
B → 3
A → 2
C → 1
```

if these are the top three ranks.

---

## Step 6 — Features

`features.py` creates product and preference features.

Conceptually, product B could have:

```text
product_attribute_ram_numeric = 32
product_attribute_weight_numeric = 1.4

preference_ram_direction = +1
preference_ram_importance = ...
preference_ram_match = ...

preference_weight_direction = -1
preference_weight_importance = ...
preference_weight_match = ...
```

---

## Step 7 — Relative features

`dataset.py` normalizes numeric values relative to A/B/C.

The model therefore sees both:

```text
absolute product information
```

and:

```text
position relative to the current candidates
```

---

## Step 8 — Dataset

The query becomes something like:

```text
X = feature matrix
y = [2, 3, 1]   # aligned back to product IDs
group = [3]
```

The exact row order follows the dataset construction; labels are aligned using product IDs.

---

## Step 9 — LightGBM

LightGBM receives:

```text
X
y
group=[3]
```

and learns to assign higher scores to candidates that should appear earlier according to the training labels.

---

## Step 10 — Prediction

At inference time the model might output:

```text
A → 0.81
B → 1.42
C → 0.31
```

The scores are sorted:

```text
B
A
C
```

The model has reproduced the desired ordering without directly executing the deterministic scoring formula.

---

# 36. The Most Important Data Objects

A new engineer should understand these objects first.

## `RankingQuery`

Represents one ranking problem:

```text
products + preferences
```

---

## `ResolvedRankingPreferences`

Represents the normalized, catalog-aware user preferences.

---

## Feature dictionary

Represents one product after feature engineering:

```text
feature_name → numeric value
```

---

## `RankingDataset`

Represents ML-ready data:

```text
X
y
feature schema
product IDs
query groups
```

---

## `RankingLabels`

Represents relevance labels generated from the deterministic ranking.

---

## `MLRankingModel`

Represents the LightGBM model and its application-facing operations:

```text
fit
predict
rank
save
load
```

---

## `RankingMetrics`

Represents aggregate ranking quality:

```text
NDCG@5
NDCG@10
MRR@5
Precision@5
query_count
```

---

# 37. The Architecture in One Diagram

```text
                         USER REQUEST
                              │
                              ▼
                    ┌───────────────────┐
                    │ recommendation.py │
                    │ preference        │
                    │ extraction        │
                    └─────────┬─────────┘
                              │
                              ▼
                    ┌───────────────────┐
                    │ Preference        │
                    │ Resolution        │
                    │ catalog-aware     │
                    └─────────┬─────────┘
                              │
                              ▼
                  RankingQuery:
                  products + preferences
                              │
                 ┌────────────┴────────────┐
                 │                         │
                 ▼                         ▼
        ┌─────────────────┐       ┌────────────────┐
        │ ranking.py      │       │ features.py    │
        │ deterministic   │       │ ML features    │
        │ teacher         │       │                │
        └────────┬────────┘       └───────┬────────┘
                 │                        │
                 │                        ▼
                 │               ┌────────────────┐
                 │               │ dataset.py     │
                 │               │ normalization  │
                 │               │ + matrices     │
                 │               └───────┬────────┘
                 │                       │
                 ▼                       │
        ┌─────────────────┐              │
        │ labels.py       │              │
        │ pseudo-labels   │              │
        └────────┬────────┘              │
                 │                       │
                 └──────────┬────────────┘
                            ▼
                    ┌───────────────┐
                    │ RankingDataset│
                    │ X / y / group │
                    └───────┬───────┘
                            │
                       ┌────┴────┐
                       │ split.py│
                       └────┬────┘
                            │
              ┌─────────────┼─────────────┐
              ▼             ▼             ▼
            TRAIN       VALIDATION       TEST
              │             │             │
              └──────┬──────┘             │
                     ▼                    │
               ┌───────────┐              │
               │ train.py  │              │
               │ selection │              │
               └─────┬─────┘              │
                     ▼                    │
               ┌───────────┐              │
               │ model.py  │              │
               │ LightGBM  │              │
               └─────┬─────┘              │
                     ▼                    │
               validation metrics         │
                     │                    │
                     ▼                    │
               selected config            │
                     │                    │
                     ▼                    │
             train + validation           │
                     │                    │
                     ▼                    │
                FINAL MODEL               │
                     │                    │
                     ├──────────────┐     │
                     │              │     │
                     ▼              ▼     ▼
                  save/load     inference  test
                                    │       │
                                    ▼       ▼
                              ranked list  metrics
```

---

# 38. Training vs Inference: The Key Difference

## Training

Training needs:

```text
products
preferences
features
labels
groups
```

because the model has to learn.

```text
X + y + group
    ↓
fit()
```

## Inference

Inference does not need labels.

```text
products
preferences
    ↓
features
    ↓
model.predict()
    ↓
scores
    ↓
sort
```

So:

```text
Training:
X + y + groups → model

Inference:
X → scores → ranking
```

---

# 39. What Each Layer Should Own

A useful way to reason about the architecture is by responsibility.

### `recommendation.py`

**What does the user want?**

### Preference resolution

**Which catalog attributes represent that request?**

### `ranking.py`

**How would our deterministic rules rank these products?**

### `labels.py`

**How do we turn that ranking into training targets?**

### `features.py`

**How do we represent the product and user preference relationship numerically?**

### `dataset.py`

**How do we turn those representations into ML-ready matrices and query groups?**

### `split.py`

**Which ranking queries are used for training, validation and testing?**

### `model.py`

**How do we train and execute LightGBM?**

### `train.py`

**How do we run the ML experiment and select the model configuration?**

### `evaluate.py`

**How well does the model rank candidates?**

### `inference.py`

**How do we use the trained model to rank real candidates?**

### `synthetic.py`

**How do we generate reproducible ranking problems for development and testing?**

---

# 40. Important Architectural Characteristics

## 40.1 Query-aware learning

This is not ordinary regression or classification.

The model learns a ranking within groups of candidates.

That is why `group_sizes` is fundamental.

---

## 40.2 Preference-aware features

The features are not just product features.

They encode:

```text
product
+
user preference
+
product/preference relationship
```

This makes the model query-aware.

---

## 40.3 Candidate-relative normalization

Some numeric signals are normalized against the current candidate set.

Therefore the model learns relative positioning, not only absolute values.

---

## 40.4 Deterministic teacher

The current ML labels originate from the deterministic ranker.

Therefore the ML system currently learns to reproduce an existing ranking policy rather than discover user preferences independently.

---

## 40.5 Query-level evaluation

Metrics are calculated independently for each ranking query and then averaged.

This matches the actual usage pattern.

---

## 40.6 Test set isolation

The test set is held out during model selection.

The flow is:

```text
train → fit candidates
validation → choose configuration
train + validation → final fit
test → final evaluation
```

This keeps the final test measurement separate from configuration selection.

---

# 41. Important Caveats for Future Engineers

### 1. Pseudo-labels are not real relevance

A label of `3` does not mean a real user clicked, purchased or preferred that product.

It means:

> The deterministic ranker placed this candidate first.

---

### 2. Only the top three deterministic ranks receive positive labels

The current mapping is:

```text
3, 2, 1, 0, 0, 0, ...
```

The magnitude of the deterministic score is discarded.

---

### 3. Synthetic data is intentionally limited

The synthetic generator uses a small collection of repeated preference patterns.

It is suitable for validating the pipeline, but it should not be interpreted as representative real-world training data.

---

### 4. Candidate-relative features depend on the candidate set

Changing the candidate set can change relative feature values.

This is intentional, but it means candidate retrieval and feature construction are part of the ranking behavior.

---

### 5. NDCG@10 has limited distinction with 8 candidates

The default synthetic candidate count is 8.

Therefore top 10 effectively covers all candidates in these queries.

NDCG@5 is more directly focused on the top of the ranking for this dataset.

---

### 6. The deterministic baseline is self-referential

Because the deterministic ranker creates the labels, its evaluation is not an independent real-world quality measurement.

It is primarily a reference for how closely ML reproduces the teacher.

---

# 42. Mental Model for Onboarding

If you remember only one thing, remember this:

```text
                 WHAT DOES THE USER WANT?
                           │
                           ▼
                  Resolved preferences
                           │
                           ▼
        ┌──────────────────────────────────┐
        │                                  │
        │   HOW SHOULD PRODUCTS BE        │
        │   REPRESENTED FOR THIS QUERY?   │
        │                                  │
        └────────────────┬─────────────────┘
                         │
                         ▼
                   Feature matrix X
                         │
                         │
        WHAT SHOULD THE MODEL LEARN?
                         │
                         ▼
                 Pseudo labels y
                         │
                         ▼
                  Query groups
                         │
                         ▼
                  LightGBM Ranker
                         │
                         ▼
                    ML scores
                         │
                         ▼
                 Ranked products
```

The entire ML system can therefore be summarized as:

> **Turn a user request into resolved preferences, represent each candidate relative to those preferences, create ranking targets from the deterministic teacher, train LightGBM on grouped queries, validate the ranking quality, and use the trained model to score and order candidates at inference time.**

That is the complete flow from user request to production ranking.
