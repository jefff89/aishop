from __future__ import annotations

import numpy as np

from app.services.recommendation_ranking.ml.dataset import (
    build_multi_query_ranking_dataset,
)
from app.services.recommendation_ranking.ml.model import (
    MLRankingModel,
)
from app.services.recommendation_ranking.ml.synthetic import (
    build_synthetic_ranking_queries,
)


def test_model_save_and_load(tmp_path) -> None:
    queries = build_synthetic_ranking_queries(
        query_count=10,
        candidate_count=8,
        seed=42,
    )

    dataset = build_multi_query_ranking_dataset(
        queries,
    )

    model = MLRankingModel()
    model.fit(dataset)

    original_predictions = model.predict(
        dataset.values
    )

    model_path = tmp_path / "test_ranking_model.txt"

    model.save(model_path)

    loaded_model = MLRankingModel.load(
        model_path
    )

    loaded_predictions = loaded_model.predict(
        dataset.values
    )

    np.testing.assert_allclose(
        original_predictions,
        loaded_predictions,
        rtol=1e-5,
        atol=1e-5,
    )

    #  PYTHONPATH=. pytest scripts/test_model_persistence.py -v