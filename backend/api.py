"""Demo-only API for simulated crowd predictions and recommendations."""

import json
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from backend.ml.recommendations import RecommendationModel, UserProfile, stages_from_demo_data
from backend.ml.train_crowd import select_model, simulated_observations, split_observations


DATA_DIR = Path(__file__).resolve().parent / "data"
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
Scenario = Literal["balanced", "crowded", "quiet"]
OccupancyLevel = Literal["low", "medium", "high"]
StageStatus = Literal["open", "closed", "unsafe"]


class CrowdSnapshot(BaseModel):
    stage_id: Tag
    previous_people: int = Field(ge=0)
    current_people: int = Field(ge=0)
    capacity: int = Field(gt=0)
    status: StageStatus

    @model_validator(mode="after")
    def validate_capacity(self):
        if self.previous_people > self.capacity or self.current_people > self.capacity:
            raise ValueError("Crowd counts must not exceed capacity")
        return self


class CrowdFixture(BaseModel):
    observed_at: datetime
    measurement_interval_minutes: Literal[15]
    scenarios: dict[Scenario, list[CrowdSnapshot]]

    @model_validator(mode="after")
    def validate_stages(self):
        if set(self.scenarios) != {"balanced", "crowded", "quiet"}:
            raise ValueError("All demo crowd scenarios must be present")
        for stages in self.scenarios.values():
            ids = [stage.stage_id for stage in stages]
            if not ids or len(ids) != len(set(ids)):
                raise ValueError("Crowd stage IDs must be non-empty and unique")
        return self


class CrowdForecast(BaseModel):
    stage_id: str
    current_people: int
    predicted_people: int
    capacity: int
    status: StageStatus
    current_occupancy: float = Field(ge=0, le=1)
    predicted_occupancy: float = Field(ge=0, le=1)
    current_level: OccupancyLevel
    predicted_level: OccupancyLevel
    horizon_minutes: Literal[15] = 15
    observed_at: datetime


class CrowdResponse(BaseModel):
    simulated: Literal[True] = True
    model: Literal["linear", "xgboost"]
    scenario: Scenario
    stages: list[CrowdForecast]


class Preferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    genres: list[Tag] = Field(default_factory=list, max_length=20)
    activities: list[Tag] = Field(default_factory=list, max_length=20)
    vibes: list[Tag] = Field(default_factory=list, max_length=20)
    liked_stage_ids: list[Tag] = Field(default_factory=list, max_length=20)
    disliked_stage_ids: list[Tag] = Field(default_factory=list, max_length=20)
    limit: int = Field(default=3, ge=1, le=10)
    scenario: Scenario = "balanced"
    avoid_crowded: bool = False
    horizon_minutes: Literal[15] = 15


class RecommendationItem(BaseModel):
    stage_id: str
    name: str
    score: float
    reason: str
    score_basis: Literal["similarity", "popularity"]
    preference_similarity: float | None
    crowd_availability: float


class RecommendationsResponse(BaseModel):
    simulated: Literal[True] = True
    scenario: Scenario
    avoid_crowded: bool
    horizon_minutes: Literal[15] = 15
    recommendations: list[RecommendationItem]


@asynccontextmanager
async def lifespan(app: FastAPI):
    with (DATA_DIR / "recommendations_mock.json").open(encoding="utf-8") as file:
        catalog = json.load(file)
    stages = stages_from_demo_data(catalog)
    with (DATA_DIR / "crowd_demo.json").open(encoding="utf-8") as file:
        crowd = CrowdFixture.model_validate(json.load(file))
    for snapshots in crowd.scenarios.values():
        if {stage.id for stage in stages} != {stage.stage_id for stage in snapshots}:
            raise ValueError("Demo crowd and recommendation stage IDs must match")

    training, validation, _ = split_observations(simulated_observations())
    app.state.crowd_selection = select_model(training, validation, 1000)
    app.state.crowd_fixture = crowd
    app.state.recommendation_model = RecommendationModel(stages)
    yield


app = FastAPI(title="Nibiru demo API", lifespan=lifespan)


def occupancy_level(occupancy: float) -> OccupancyLevel:
    if occupancy < 0.5:
        return "low"
    if occupancy < 0.75:
        return "medium"
    return "high"


def build_forecasts(request: Request, scenario: Scenario) -> list[CrowdForecast]:
    selection = request.app.state.crowd_selection
    fixture = request.app.state.crowd_fixture
    forecasts = []
    for stage in fixture.scenarios[scenario]:
        predicted_people = round(
            selection.model.predict(stage.previous_people, stage.current_people, stage.capacity)
        )
        current_occupancy = stage.current_people / stage.capacity
        predicted_occupancy = predicted_people / stage.capacity
        forecasts.append(
            CrowdForecast(
                stage_id=stage.stage_id,
                current_people=stage.current_people,
                predicted_people=predicted_people,
                capacity=stage.capacity,
                status=stage.status,
                current_occupancy=current_occupancy,
                predicted_occupancy=predicted_occupancy,
                current_level=occupancy_level(current_occupancy),
                predicted_level=occupancy_level(predicted_occupancy),
                observed_at=fixture.observed_at,
            ),
        )
    return forecasts


@app.get("/demo/crowd", response_model=CrowdResponse)
def demo_crowd(
    request: Request,
    scenario: Scenario = "balanced",
    horizon_minutes: int = Query(default=15, ge=15, le=15),
) -> CrowdResponse:
    return CrowdResponse(
        scenario=scenario,
        model=request.app.state.crowd_selection.name,
        stages=build_forecasts(request, scenario),
    )


@app.post("/demo/recommendations", response_model=RecommendationsResponse)
def demo_recommendations(preferences: Preferences, request: Request) -> RecommendationsResponse:
    profile = UserProfile(
        genres=tuple(preferences.genres),
        activities=tuple(preferences.activities),
        vibes=tuple(preferences.vibes),
        liked_stage_ids=tuple(preferences.liked_stage_ids),
        disliked_stage_ids=tuple(preferences.disliked_stage_ids),
    )
    try:
        model = request.app.state.recommendation_model
        recommendations = model.recommend(profile, len(model.stages))
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    forecasts = {item.stage_id: item for item in build_forecasts(request, preferences.scenario)}
    items = []
    for item in recommendations:
        forecast = forecasts[item.stage_id]
        if forecast.status != "open":
            continue
        similarity = item.score if item.score_basis == "similarity" else None
        availability = 1 - forecast.predicted_occupancy
        if preferences.avoid_crowded:
            normalized_similarity = max(0.0, min(1.0, (similarity + 1) / 2)) if similarity is not None else 0.0
            score = 0.65 * normalized_similarity + 0.35 * availability
        else:
            score = item.score
        items.append(
            RecommendationItem(
                stage_id=item.stage_id,
                name=item.name,
                score=score,
                reason=item.reason,
                score_basis=item.score_basis,
                preference_similarity=similarity,
                crowd_availability=availability,
            )
        )
    if preferences.avoid_crowded:
        items.sort(key=lambda item: -item.score)
    return RecommendationsResponse(
        scenario=preferences.scenario,
        avoid_crowded=preferences.avoid_crowded,
        recommendations=items[:preferences.limit],
    )
