"""
Reproducible Model Training Script for the Student Retention Risk Classifier.

NOTE ON PROVENANCE:
This script generates a documented synthetic demonstration dataset (3,000 student
records), fits a StandardScaler, trains a RandomForestClassifier (3-class:
Low Risk, Medium Risk, High Risk), evaluates it on a stratified held-out test
split, and persists both artifacts + evaluation metadata to `ml-service/artifacts/`.

Original trained artifacts (`rf_model.joblib` and `scaler.joblib`) can be
substituted into `ml-service/artifacts/` at any time without changing the
inference or SHAP explanation pipeline, provided they accept the exact five
ordered features:
  1. attendance_rate
  2. gpa
  3. failed_courses
  4. disciplinary_incidents
  5. consecutive_absences
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

FEATURE_ORDER = [
    "attendance_rate",
    "gpa",
    "failed_courses",
    "disciplinary_incidents",
    "consecutive_absences",
]

RISK_LABELS = ["Low Risk", "Medium Risk", "High Risk"]

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"


def compute_domain_risk_points(df: pd.DataFrame) -> np.ndarray:
    """
    Transparent, explainable multi-factor rubric across all 5 indicators.
    No single mild/moderate indicator triggers High Risk on its own; High Risk
    requires persistent, overlapping academic and attendance concerns.
    """
    att = df["attendance_rate"].to_numpy()
    gpa = df["gpa"].to_numpy()
    failed = df["failed_courses"].to_numpy()
    disc = df["disciplinary_incidents"].to_numpy()
    consec = df["consecutive_absences"].to_numpy()

    # Attendance points (Indian school 75% attendance baseline)
    att_pts = np.where(att < 65.0, 3.0, np.where(att < 75.0, 2.0, np.where(att < 83.0, 1.0, 0.0)))

    # Academic Performance Index (0.0 - 4.0 scale)
    gpa_pts = np.where(gpa < 1.6, 3.0, np.where(gpa < 2.2, 2.0, np.where(gpa < 2.75, 1.0, 0.0)))

    # Failed subjects (1 failure alone is moderate, >=3 is severe)
    fail_pts = np.where(failed >= 3, 3.0, np.where(failed == 2, 2.0, np.where(failed == 1, 1.0, 0.0)))

    # Extended consecutive absence streaks
    consec_pts = np.where(consec >= 6, 2.0, np.where(consec >= 3, 1.0, 0.0))

    # Disciplinary incidents
    disc_pts = np.where(disc >= 3, 2.0, np.where(disc >= 1, 1.0, 0.0))

    return att_pts + gpa_pts + fail_pts + consec_pts + disc_pts


def generate_synthetic_demonstration_dataset(
    n_samples: int = 3000, seed: int = 42
) -> tuple[pd.DataFrame, np.ndarray]:
    """Generate a calibrated synthetic demonstration cohort for training."""
    rng = np.random.default_rng(seed)

    # Balanced school-like archetype mix (~63% steady, ~24% moderate support, ~13% persistent risk)
    archetypes = rng.choice([0, 1, 2], size=n_samples, p=[0.63, 0.24, 0.13])

    attendance_rate = np.empty(n_samples, dtype=float)
    gpa = np.empty(n_samples, dtype=float)
    failed_courses = np.empty(n_samples, dtype=int)
    disciplinary_incidents = np.empty(n_samples, dtype=int)
    consecutive_absences = np.empty(n_samples, dtype=int)

    for i, arch in enumerate(archetypes):
        if arch == 0:  # Typical steady learner
            attendance_rate[i] = np.clip(rng.normal(91.5, 4.5), 76.0, 99.5)
            gpa[i] = np.clip(rng.normal(3.32, 0.38), 2.15, 4.0)
            failed_courses[i] = int(rng.choice([0, 1], p=[0.91, 0.09]))
            disciplinary_incidents[i] = int(rng.choice([0, 1], p=[0.94, 0.06]))
            consecutive_absences[i] = int(np.clip(rng.poisson(0.6), 0, 3))
        elif arch == 1:  # Moderate concern learner
            attendance_rate[i] = np.clip(rng.normal(79.5, 5.8), 64.0, 93.0)
            gpa[i] = np.clip(rng.normal(2.38, 0.36), 1.55, 3.25)
            failed_courses[i] = int(rng.choice([0, 1, 2], p=[0.24, 0.54, 0.22]))
            disciplinary_incidents[i] = int(rng.choice([0, 1, 2], p=[0.55, 0.35, 0.10]))
            consecutive_absences[i] = int(np.clip(rng.poisson(2.5), 0, 7))
        else:  # Persistent multi-factor high-risk learner
            attendance_rate[i] = np.clip(rng.normal(60.0, 8.5), 35.0, 79.0)
            gpa[i] = np.clip(rng.normal(1.42, 0.38), 0.4, 2.35)
            failed_courses[i] = int(rng.choice([1, 2, 3, 4, 5], p=[0.10, 0.28, 0.35, 0.20, 0.07]))
            disciplinary_incidents[i] = int(rng.choice([0, 1, 2, 3, 4], p=[0.20, 0.26, 0.30, 0.16, 0.08]))
            consecutive_absences[i] = int(np.clip(rng.poisson(6.5), 2, 16))

    df = pd.DataFrame(
        {
            "attendance_rate": np.round(attendance_rate, 2),
            "gpa": np.round(gpa, 2),
            "failed_courses": failed_courses,
            "disciplinary_incidents": disciplinary_incidents,
            "consecutive_absences": consecutive_absences,
        },
        columns=FEATURE_ORDER,
    )

    risk_points = compute_domain_risk_points(df) + rng.normal(0.0, 0.45, size=n_samples)

    labels = np.where(
        risk_points >= 7.5,
        "High Risk",
        np.where(risk_points >= 3.0, "Medium Risk", "Low Risk"),
    )
    return df, labels


def train_and_save_artifacts(artifacts_dir: Path = ARTIFACTS_DIR) -> dict:
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    X_df, y = generate_synthetic_demonstration_dataset()

    X_train, X_test, y_train, y_test = train_test_split(
        X_df, y, test_size=0.2, random_state=42, stratify=y
    )

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    model = RandomForestClassifier(
        n_estimators=240,
        max_depth=9,
        min_samples_split=6,
        min_samples_leaf=3,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train_scaled, y_train)

    y_pred = model.predict(X_test_scaled)
    accuracy = float(accuracy_score(y_test, y_pred))
    report = classification_report(y_test, y_pred, output_dict=True)
    classes = [str(c) for c in model.classes_]
    cm = confusion_matrix(y_test, y_pred, labels=classes).tolist()

    unique_full, counts_full = np.unique(y, return_counts=True)
    full_dist = {str(k): int(v) for k, v in zip(unique_full, counts_full)}

    model_path = artifacts_dir / "rf_model.joblib"
    scaler_path = artifacts_dir / "scaler.joblib"
    metadata_path = artifacts_dir / "model_metadata.json"

    joblib.dump(model, model_path)
    joblib.dump(scaler, scaler_path)

    metadata = {
        "model_type": "RandomForestClassifier",
        "scaler_type": "StandardScaler",
        "feature_order": FEATURE_ORDER,
        "classes": classes,
        "dataset_source": "synthetic_demonstration_dataset",
        "dataset_samples": int(len(X_df)),
        "dataset_distribution": full_dist,
        "test_accuracy": round(accuracy, 4),
        "confusion_matrix_labels": classes,
        "confusion_matrix": cm,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "classification_report": report,
    }
    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    meta = train_and_save_artifacts()
    print(json.dumps(meta, indent=2))
