"""Content-based stage recommendations using TF-IDF and user feedback."""

import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal


@dataclass(frozen=True)
class Stage:
    id: str
    name: str
    genres: tuple[str, ...] = ()
    activities: tuple[str, ...] = ()
    vibes: tuple[str, ...] = ()
    popularity: float = 0.0


@dataclass(frozen=True)
class UserProfile:
    genres: tuple[str, ...] = ()
    activities: tuple[str, ...] = ()
    vibes: tuple[str, ...] = ()
    liked_stage_ids: tuple[str, ...] = ()
    disliked_stage_ids: tuple[str, ...] = ()


@dataclass(frozen=True)
class Recommendation:
    stage_id: str
    name: str
    score: float
    reason: str
    score_basis: Literal["similarity", "popularity"]


def _tokens(genres: tuple[str, ...], activities: tuple[str, ...], vibes: tuple[str, ...]) -> set[str]:
    tokens = set()
    for category, values in (("genre", genres), ("activity", activities), ("vibe", vibes)):
        for value in values:
            normalized = " ".join(value.casefold().split())
            if not normalized:
                raise ValueError(f"{category} values must not be empty")
            tokens.add(f"{category}:{normalized}")
    return tokens


def _normalize(vector: dict[str, float]) -> dict[str, float]:
    norm = math.sqrt(sum(value * value for value in vector.values()))
    if not norm:
        return {}
    return {key: value / norm for key, value in vector.items()}


@dataclass
class RecommendationModel:
    """Fit tag weights to a catalog and rank its stages for a user."""

    stages: tuple[Stage, ...]
    _vectors: dict[str, dict[str, float]] = field(init=False, repr=False)
    _idf: dict[str, float] = field(init=False, repr=False)

    def __post_init__(self) -> None:
        tokens_by_stage = {}
        for stage in self.stages:
            if not stage.id.strip() or not stage.name.strip():
                raise ValueError("Stage ID and name must not be empty")
            if stage.id in tokens_by_stage:
                raise ValueError(f"Duplicate stage ID: {stage.id}")
            if not math.isfinite(stage.popularity) or not 0 <= stage.popularity <= 1:
                raise ValueError("Stage popularity must be between 0 and 1")
            tokens_by_stage[stage.id] = _tokens(stage.genres, stage.activities, stage.vibes)

        frequencies: dict[str, int] = {}
        for tokens in tokens_by_stage.values():
            for token in tokens:
                frequencies[token] = frequencies.get(token, 0) + 1
        self._idf = {
            token: math.log((1 + len(self.stages)) / (1 + frequency)) + 1
            for token, frequency in frequencies.items()
        }
        self._vectors = {
            stage_id: _normalize({token: self._idf[token] for token in tokens})
            for stage_id, tokens in tokens_by_stage.items()
        }

    def recommend(self, profile: UserProfile, limit: int = 5) -> list[Recommendation]:
        if isinstance(limit, bool) or not isinstance(limit, int) or limit < 0:
            raise ValueError("limit must be a non-negative integer")

        liked = set(profile.liked_stage_ids)
        disliked = set(profile.disliked_stage_ids)
        if liked & disliked:
            raise ValueError("A stage cannot have both positive and negative feedback")
        unknown = (liked | disliked) - self._vectors.keys()
        if unknown:
            raise ValueError(f"Unknown feedback stage IDs: {', '.join(sorted(unknown))}")

        preferences = _tokens(profile.genres, profile.activities, profile.vibes)
        user_vector = _normalize(
            {token: self._idf[token] for token in preferences if token in self._idf}
        )
        for stage_ids, sign in ((liked, 1), (disliked, -1)):
            for stage_id in sorted(stage_ids):
                for token, value in self._vectors[stage_id].items():
                    user_vector[token] = user_vector.get(token, 0.0) + sign * value
        user_vector = _normalize(user_vector)

        results = []
        for stage in self.stages:
            if stage.id in disliked:
                continue
            if user_vector:
                score = sum(
                    weight * self._vectors[stage.id].get(token, 0.0)
                    for token, weight in user_vector.items()
                )
                reason = "Similarity to your preferences and feedback"
            else:
                score = stage.popularity
                reason = "Popularity: no applicable preferences or feedback"
            results.append((stage, score, reason))

        results.sort(key=lambda result: (-result[1], -result[0].popularity, result[0].id))
        return [
            Recommendation(
                stage.id, stage.name, score, reason,
                "similarity" if user_vector else "popularity",
            )
            for stage, score, reason in results[:limit]
        ]


def stages_from_demo_data(data: dict) -> tuple[Stage, ...]:
    return tuple(
        Stage(
            id=item["id"],
            name=item["name"],
            genres=tuple(item["genres"]),
            activities=tuple(item["activities"]),
            vibes=tuple(item["vibes"]),
            popularity=item["popularity"],
        )
        for item in data["stages"]
    )


def main() -> None:
    fixture = Path(__file__).resolve().parents[1] / "data" / "recommendations_mock.json"
    with fixture.open(encoding="utf-8") as file:
        data = json.load(file)
    stages = stages_from_demo_data(data)
    model = RecommendationModel(stages)
    print("Recomandări pe date simulate (scor de similaritate, nu probabilitate):")
    for user in data["users"]:
        profile = UserProfile(
            genres=tuple(user["genres"]),
            activities=tuple(user["activities"]),
            vibes=tuple(user["vibes"]),
            liked_stage_ids=tuple(user["liked_stage_ids"]),
            disliked_stage_ids=tuple(user["disliked_stage_ids"]),
        )
        print(f"\n{user['name']}:")
        for recommendation in model.recommend(profile, limit=3):
            print(f"  {recommendation.name}: {recommendation.score:.3f}")


if __name__ == "__main__":
    main()
