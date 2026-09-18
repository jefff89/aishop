from dataclasses import dataclass
import json
from pathlib import Path

import numpy as np
from lightgbm import Booster, LGBMRanker

from app.services.recommendation_ranking.ml.dataset import RankingDataset


@dataclass(frozen=True)
class RankedPrediction:
    product_id: str
    score: float


class MLRankingModel:
    """
    LightGBM LambdaMART ranking model.

    This class owns the ML model itself. Feature engineering,
    candidate retrieval, preference extraction, and label generation
    remain outside this class.
    """

    def __init__(
        self,
        *,
        n_estimators: int = 100,
        learning_rate: float = 0.05,
        num_leaves: int = 15,
        max_depth: int = -1,
        min_child_samples: int = 5,
        random_state: int = 42,
    ) -> None:
        self.model = LGBMRanker(
            objective="lambdarank",
            metric="ndcg",
            boosting_type="gbdt",
            n_estimators=n_estimators,
            learning_rate=learning_rate,
            num_leaves=num_leaves,
            max_depth=max_depth,
            min_child_samples=min_child_samples,
            random_state=random_state,
            n_jobs=-1,
        )

        self.booster: Booster | None = None
        self.feature_names: list[str] = []
        self.is_fitted = False

    def fit(self, dataset: RankingDataset) -> None:
        """
        Train the LambdaMART model on a ranking dataset.
        """
        if dataset.values.shape[0] == 0:
            raise ValueError("Cannot train ranking model on empty dataset")

        if dataset.values.shape[0] != len(dataset.labels):
            raise ValueError(
                "Feature row count and label count must match"
            )

        if sum(dataset.group_sizes) != dataset.values.shape[0]:
            raise ValueError(
                "Sum of group sizes must equal number of feature rows"
            )

        if dataset.values.shape[1] != len(dataset.feature_names):
            raise ValueError(
                "Feature matrix width must match feature names"
            )

        self.model.fit(
            dataset.values,
            dataset.labels,
            group=dataset.group_sizes,
        )

        self.booster = self.model.booster_
        self.feature_names = list(dataset.feature_names)
        self.is_fitted = True


    def align_dataset(
        self,
        dataset: RankingDataset,
    ) -> np.ndarray:
        """
        Align dataset columns to the feature schema learned during training.

        Missing features are filled with 0.0.
        Extra features are ignored.
        """

        if not self.is_fitted:
            raise RuntimeError(
                "Model must be fitted before aligning features"
            )

        dataset_feature_index = {
            name: index
            for index, name in enumerate(
                dataset.feature_names
            )
        }

        aligned = np.zeros(
            (
                dataset.values.shape[0],
                len(self.feature_names),
            ),
            dtype=np.float32,
        )

        for target_index, feature_name in enumerate(
            self.feature_names
        ):
            source_index = dataset_feature_index.get(
                feature_name
            )

            if source_index is not None:
                aligned[:, target_index] = (
                    dataset.values[:, source_index]
                )

        return aligned

    def predict(
        self,
        values: np.ndarray,
    ) -> np.ndarray:
        """
        Predict ranking scores for candidate products.
        """

        if not self.is_fitted or self.booster is None:
            raise RuntimeError(
                "Model must be fitted before prediction"
            )

        if values.ndim != 2:
            raise ValueError(
                "values must be a 2-dimensional array"
            )

        if values.shape[1] != len(self.feature_names):
            raise ValueError(
                "Feature count does not match the "
                "training feature count"
            )

        return np.asarray(
            self.booster.predict(values),
            dtype=np.float64,
        )

    def rank(
        self,
        dataset: RankingDataset,
    ) -> list[RankedPrediction]:
        """
        Predict scores and return candidates sorted by score descending.
        """

        values = self.align_dataset(dataset)
        scores = self.predict(values)

        predictions = [
            RankedPrediction(
                product_id=product_id,
                score=float(score),
            )
            for product_id, score in zip(
                dataset.product_ids,
                scores,
            )
        ]

        predictions.sort(
            key=lambda prediction: prediction.score,
            reverse=True,
        )

        return predictions

        
    def save(self, model_path: str | Path) -> None:
        if not self.is_fitted:
            raise RuntimeError(
                "Cannot save an unfitted ranking model."
            )

        model_path = Path(model_path)
        metadata_path = model_path.with_suffix(".json")

        model_path.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

        self.booster.save_model(
            str(model_path)
        )

        metadata = {
            "feature_names": self.feature_names,
            "n_estimators": self.model.n_estimators,
            "learning_rate": self.model.learning_rate,
            "num_leaves": self.model.num_leaves,
            "max_depth": self.model.max_depth,
            "min_child_samples": self.model.min_child_samples,
            "random_state": self.model.random_state,
        }

        metadata_path.write_text(
            json.dumps(metadata, indent=2),
            encoding="utf-8",
        )

    @classmethod
    def load(
        cls,
        model_path: str | Path,
    ) -> "MLRankingModel":
        """
        Load a previously saved LightGBM ranking model
        together with its feature schema.
        """

        model_path = Path(model_path)
        metadata_path = model_path.with_suffix(".json")

        if not model_path.exists():
            raise FileNotFoundError(
                f"Ranking model not found: {model_path}"
            )

        if not metadata_path.exists():
            raise FileNotFoundError(
                f"Ranking model metadata not found: {metadata_path}"
            )

        metadata = json.loads(
            metadata_path.read_text(
                encoding="utf-8"
            )
        )

        instance = cls(
            n_estimators=metadata["n_estimators"],
            learning_rate=metadata["learning_rate"],
            num_leaves=metadata["num_leaves"],
            max_depth=metadata["max_depth"],
            min_child_samples=metadata["min_child_samples"],
            random_state=metadata["random_state"],
        )

        # instance.model = LGBMRanker(
        #     objective="lambdarank",
        #     metric="ndcg",
        #     boosting_type="gbdt",
        #     n_estimators=metadata["n_estimators"],
        #     learning_rate=metadata["learning_rate"],
        #     num_leaves=metadata["num_leaves"],
        #     max_depth=metadata["max_depth"],
        #     min_child_samples=metadata["min_child_samples"],
        #     random_state=metadata["random_state"],
        #     n_jobs=-1,
        # )

        instance.booster = Booster(
            model_file=str(model_path)
        )

        instance.feature_names = list(
            metadata["feature_names"]
        )

        instance.is_fitted = True

        return instance
