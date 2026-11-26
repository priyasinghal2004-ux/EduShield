"""
Independent Python FastAPI Microservice for Student Retention Risk Prediction
and SHAP Explainability.

Endpoints:
  GET  /health
  POST /predict
  POST /explain
"""

from __future__ import annotations

import hashlib
import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from train_model import ARTIFACTS_DIR, FEATURE_ORDER, train_and_save_artifacts

FEATURE_LABELS = {
    "attendance_rate": "Attendance (%)",
    "gpa": "Academic Performance Index",
    "failed_courses": "Failed Subjects",
    "disciplinary_incidents": "Disciplinary Incidents",
    "consecutive_absences": "Consecutive Absences",
}

MODEL_PATH = Path(os.getenv("RF_MODEL_PATH", str(ARTIFACTS_DIR / "rf_model.joblib")))
SCALER_PATH = Path(os.getenv("SCALER_PATH", str(ARTIFACTS_DIR / "scaler.joblib")))
METADATA_PATH = Path(os.getenv("MODEL_METADATA_PATH", str(ARTIFACTS_DIR / "model_metadata.json")))
CODE_HASH = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()[:16]

state: dict[str, Any] = {
    "model": None,
    "scaler": None,
    "explainer": None,
    "metadata": {},
}


class StudentFeaturesRequest(BaseModel):
    attendance_rate: float = Field(..., ge=0.0, le=100.0, description="Attendance percentage (0-100)")
    gpa: float = Field(..., ge=0.0, le=4.0, description="Grade point average (0.0-4.0)")
    failed_courses: int = Field(..., ge=0, le=30, description="Number of failed courses")
    disciplinary_incidents: int = Field(..., ge=0, le=100, description="Number of disciplinary incidents")
    consecutive_absences: int = Field(..., ge=0, le=180, description="Max consecutive absent days")


def _artifacts_match_schema(model: Any, scaler: Any) -> bool:
    n_features = len(FEATURE_ORDER)
    if getattr(scaler, "n_features_in_", None) != n_features:
        return False
    if getattr(model, "n_features_in_", None) != n_features:
        return False
    scaler_names = getattr(scaler, "feature_names_in_", None)
    if scaler_names is not None and list(scaler_names) != FEATURE_ORDER:
        return False
    return True


def _load_artifacts() -> None:
    if not MODEL_PATH.exists() or not SCALER_PATH.exists():
        train_and_save_artifacts(MODEL_PATH.parent)

    model = joblib.load(MODEL_PATH)
    scaler = joblib.load(SCALER_PATH)
    if not _artifacts_match_schema(model, scaler):
        train_and_save_artifacts(MODEL_PATH.parent)
        model = joblib.load(MODEL_PATH)
        scaler = joblib.load(SCALER_PATH)

    explainer = shap.TreeExplainer(model)

    metadata: dict[str, Any] = {
        "model_type": type(model).__name__,
        "scaler_type": type(scaler).__name__,
        "feature_order": FEATURE_ORDER,
        "classes": [str(c) for c in getattr(model, "classes_", ["High Risk", "Low Risk", "Medium Risk"])],
        "dataset_source": "custom_or_pretrained_artifacts",
    }
    if METADATA_PATH.exists():
        try:
            metadata = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass

    state["model"] = model
    state["scaler"] = scaler
    state["explainer"] = explainer
    state["metadata"] = metadata


@asynccontextmanager
async def lifespan(_: FastAPI):
    _load_artifacts()
    yield


app = FastAPI(
    title="Student Retention ML Microservice",
    description="Random Forest classification, StandardScaler preprocessing, and SHAP explainability API.",
    version="1.0.0",
    lifespan=lifespan,
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "*").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


def _to_ordered_dataframe(payload: StudentFeaturesRequest) -> pd.DataFrame:
    row = {
        "attendance_rate": float(payload.attendance_rate),
        "gpa": float(payload.gpa),
        "failed_courses": int(payload.failed_courses),
        "disciplinary_incidents": int(payload.disciplinary_incidents),
        "consecutive_absences": int(payload.consecutive_absences),
    }
    return pd.DataFrame([[row[col] for col in FEATURE_ORDER]], columns=FEATURE_ORDER)


def _extract_class_shap_values(
    shap_values: Any, expected_value: Any, class_idx: int, n_features: int
) -> tuple[np.ndarray, float]:
    """
    Normalize SHAP TreeExplainer outputs across SHAP versions:
    - Older SHAP returns a list of (n_samples, n_features) arrays (one per class)
    - Newer SHAP returns a 3D ndarray of shape (n_samples, n_features, n_classes)
    """
    if isinstance(shap_values, list):
        vec = np.asarray(shap_values[class_idx][0], dtype=float)
    else:
        arr = np.asarray(shap_values, dtype=float)
        if arr.ndim == 3:
            vec = arr[0, :, class_idx]
        elif arr.ndim == 2:
            vec = arr[0, :]
        else:
            vec = arr.reshape(-1)[:n_features]

    if isinstance(expected_value, (list, np.ndarray)):
        exp_arr = np.asarray(expected_value, dtype=float).reshape(-1)
        base_val = float(exp_arr[class_idx]) if class_idx < len(exp_arr) else float(exp_arr[0])
    else:
        base_val = float(expected_value)

    return vec, base_val


@app.get("/health")
def health_check() -> dict[str, Any]:
    if state["model"] is None or state["scaler"] is None:
        raise HTTPException(status_code=503, detail="ML artifacts not loaded")
    return {
        "status": "ok",
        "model_type": state["metadata"].get("model_type", "RandomForestClassifier"),
        "dataset_source": state["metadata"].get("dataset_source", "synthetic_demonstration_dataset"),
        "feature_order": FEATURE_ORDER,
        "feature_labels": FEATURE_LABELS,
        "code_hash": CODE_HASH,
        "classes": [str(c) for c in state["model"].classes_],
    }


@app.post("/predict")
def predict_risk(payload: StudentFeaturesRequest) -> dict[str, Any]:
    model = state["model"]
    scaler = state["scaler"]
    if model is None or scaler is None:
        raise HTTPException(status_code=503, detail="Model artifacts unavailable")

    df = _to_ordered_dataframe(payload)
    scaled = scaler.transform(df)
    predicted_label = str(model.predict(scaled)[0])
    probabilities_arr = model.predict_proba(scaled)[0]
    classes = [str(c) for c in model.classes_]
    probabilities = {
        cls: round(float(prob), 4) for cls, prob in zip(classes, probabilities_arr)
    }

    # Risk severity score in [0, 100] derived from predicted class probabilities
    risk_score = round(
        (probabilities.get("High Risk", 0.0) * 100.0)
        + (probabilities.get("Medium Risk", 0.0) * 50.0),
        2,
    )

    return {
        "riskLevel": predicted_label,
        "riskScore": risk_score,
        "confidence": round(float(max(probabilities_arr)), 4),
        "probabilities": probabilities,
        "featureOrder": FEATURE_ORDER,
        "modelSource": state["metadata"].get("dataset_source", "synthetic_demonstration_dataset"),
    }


@app.post("/explain")
def explain_prediction(payload: StudentFeaturesRequest) -> dict[str, Any]:
    model = state["model"]
    scaler = state["scaler"]
    explainer = state["explainer"]
    if model is None or scaler is None or explainer is None:
        raise HTTPException(status_code=503, detail="Explainer artifacts unavailable")

    df = _to_ordered_dataframe(payload)
    scaled = scaler.transform(df)
    predicted_label = str(model.predict(scaled)[0])
    probabilities_arr = model.predict_proba(scaled)[0]
    classes = [str(c) for c in model.classes_]
    probabilities = {
        cls: round(float(prob), 4) for cls, prob in zip(classes, probabilities_arr)
    }

    shap_values_raw = explainer.shap_values(scaled)
    expected_val_raw = explainer.expected_value

    # Compute SHAP contributions toward elevated risk:
    # We report the SHAP values for "High Risk" + 0.5 * "Medium Risk" so positive values
    # consistently mean "increases dropout/academic risk" and negative values mean
    # "decreases risk (protective factor)", plus the exact predicted-class SHAP values.
    class_to_idx = {cls: idx for idx, cls in enumerate(classes)}
    pred_idx = class_to_idx[predicted_label]
    pred_vec, pred_base = _extract_class_shap_values(
        shap_values_raw, expected_val_raw, pred_idx, len(FEATURE_ORDER)
    )

    high_vec = np.zeros(len(FEATURE_ORDER), dtype=float)
    med_vec = np.zeros(len(FEATURE_ORDER), dtype=float)
    risk_base = 0.0

    if "High Risk" in class_to_idx:
        hv, hb = _extract_class_shap_values(
            shap_values_raw, expected_val_raw, class_to_idx["High Risk"], len(FEATURE_ORDER)
        )
        high_vec = hv
        risk_base += hb
    if "Medium Risk" in class_to_idx:
        mv, mb = _extract_class_shap_values(
            shap_values_raw, expected_val_raw, class_to_idx["Medium Risk"], len(FEATURE_ORDER)
        )
        med_vec = mv
        risk_base += 0.5 * mb

    elevated_risk_vec = high_vec + 0.5 * med_vec

    raw_values = df.iloc[0].to_dict()
    contributions = []
    for i, feature in enumerate(FEATURE_ORDER):
        risk_impact = float(elevated_risk_vec[i])
        pred_impact = float(pred_vec[i])
        direction = "increases_risk" if risk_impact >= 0 else "decreases_risk"
        contributions.append(
            {
                "feature": feature,
                "label": FEATURE_LABELS[feature],
                "value": raw_values[feature],
                "scaledValue": round(float(scaled[0][i]), 4),
                "shapValue": round(risk_impact, 4),
                "predictedClassShapValue": round(pred_impact, 4),
                "absImpact": round(abs(risk_impact), 4),
                "direction": direction,
            }
        )

    contributions_sorted = sorted(contributions, key=lambda c: c["absImpact"], reverse=True)
    top_increasing = [c for c in contributions_sorted if c["direction"] == "increases_risk"][:2]
    top_protective = [c for c in contributions_sorted if c["direction"] == "decreases_risk"][:2]

    inc_text = (
        ", ".join(f"{c['label']} ({c['value']})" for c in top_increasing)
        if top_increasing
        else "no major risk-elevating factors"
    )
    dec_text = (
        ", ".join(f"{c['label']} ({c['value']})" for c in top_protective)
        if top_protective
        else "no strong protective factors"
    )
    summary = (
        f"Predicted {predicted_label}. Primary risk drivers: {inc_text}. "
        f"Protective factors reducing risk: {dec_text}."
    )

    return {
        "riskLevel": predicted_label,
        "probabilities": probabilities,
        "baseValue": round(float(risk_base), 4),
        "predictedClassBaseValue": round(float(pred_base), 4),
        "contributions": contributions_sorted,
        "summary": summary,
        "featureOrder": FEATURE_ORDER,
        "modelSource": state["metadata"].get("dataset_source", "synthetic_demonstration_dataset"),
    }
