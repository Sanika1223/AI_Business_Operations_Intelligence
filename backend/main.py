
from pathlib import Path
import sqlite3
import json
from datetime import datetime, timezone

import joblib
import pandas as pd
import shap
import numpy as np

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from business_insights import (
    get_business_insights,
    get_business_filter_options
)

# ==========================================
# PROJECT PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
MODELS_DIR = PROJECT_DIR / "models"

DATABASE_PATH = PROJECT_DIR / "database" / "predictions.db"
DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)


# ==========================================
# LOAD AI MODEL AND METADATA
# ==========================================

model = joblib.load(
    MODELS_DIR / "random_forest_maintenance.pkl"
)

metadata = joblib.load(
    MODELS_DIR / "model_metadata.pkl"
)

FEATURE_COLUMNS = metadata["feature_columns"]
PRODUCT_CATEGORIES = metadata["product_type_categories"]

FAILURE_CLASS_INDEX = list(model.classes_).index(1)

explainer = shap.TreeExplainer(model)

print("Random Forest model loaded successfully!")
print("SHAP Explainer initialized successfully!")


# ==========================================
# SQLITE DATABASE
# ==========================================

def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS prediction_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                machine_inputs TEXT NOT NULL,
                prediction INTEGER NOT NULL,
                result TEXT NOT NULL,
                failure_probability REAL NOT NULL,
                explanation TEXT NOT NULL
            )
        """)

    print("SQLite database initialized successfully!")


initialize_database()


# ==========================================
# SAVE PREDICTION TO DATABASE
# ==========================================

def save_prediction(
    inputs,
    prediction,
    result,
    failure_probability,
    explanation
):

    created_at = datetime.now(timezone.utc).isoformat()

    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO prediction_history (
                created_at,
                machine_inputs,
                prediction,
                result,
                failure_probability,
                explanation
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            created_at,
            json.dumps(inputs),
            prediction,
            result,
            failure_probability,
            json.dumps(explanation)
        ))

        prediction_id = cursor.lastrowid

    return prediction_id, created_at


# ==========================================
# SHAP EXPLANATION
# ==========================================

def get_shap_contributions(input_encoded):

    shap_values = explainer.shap_values(input_encoded)

    if isinstance(shap_values, list):
        class_shap_values = shap_values[FAILURE_CLASS_INDEX]

    else:
        shap_array = np.asarray(shap_values)

        if shap_array.ndim == 3:
            class_shap_values = shap_array[:, :, FAILURE_CLASS_INDEX]

        elif shap_array.ndim == 2:
            class_shap_values = shap_array

        else:
            raise ValueError(
                f"Unexpected SHAP output shape: {shap_array.shape}"
            )

    contributions = np.asarray(class_shap_values)[0].flatten()

    if len(contributions) != len(FEATURE_COLUMNS):
        raise ValueError(
            "SHAP contribution count does not match model features."
        )

    explanation = []

    for feature, value, contribution in zip(
        FEATURE_COLUMNS,
        input_encoded.iloc[0].values,
        contributions
    ):

        explanation.append({
            "feature": feature,
            "input_value": float(value),
            "shap_value": round(float(contribution), 6),
            "impact": (
                "Increases failure prediction"
                if contribution > 0
                else "Decreases failure prediction"
                if contribution < 0
                else "No contribution"
            )
        })

    explanation.sort(
        key=lambda item: abs(item["shap_value"]),
        reverse=True
    )

    return explanation


# ==========================================
# MAINTENANCE RECOMMENDATION ENGINE
# ==========================================

def generate_recommendations(
    inputs,
    prediction,
    failure_probability,
    explanation
):

    recommendations = []

    # Identify the strongest positive SHAP contributors.
    risk_features = [
        item for item in explanation
        if item["shap_value"] > 0
    ]

    # Risk level based on model output.
    if prediction == 1:
        risk_level = "High"
        priority = "Immediate inspection recommended"

    elif failure_probability >= 0.30:
        risk_level = "Elevated"
        priority = "Schedule a preventive inspection"

    else:
        risk_level = "Low"
        priority = "Continue routine monitoring"

    # Tool wear recommendation.
    tool_wear = inputs["tool_wear_min"]

    if tool_wear >= 200:
        recommendations.append({
            "title": "Inspect Tool Wear",
            "category": "Equipment Maintenance",
            "priority": "High",
            "reason": (
                f"Tool wear is {tool_wear} minutes. "
                "Inspect the tool and assess whether replacement is needed."
            ),
            "action": (
                "Arrange a tool condition inspection and follow "
                "the manufacturer's replacement limits."
            )
        })

    elif tool_wear >= 150:
        recommendations.append({
            "title": "Monitor Tool Condition",
            "category": "Preventive Maintenance",
            "priority": "Medium",
            "reason": (
                f"Tool wear is {tool_wear} minutes. "
                "Closer monitoring may help identify deterioration."
            ),
            "action": (
                "Increase inspection frequency and review tool wear trends."
            )
        })

    # Torque recommendation.
    torque = inputs["torque_nm"]

    if torque >= 60:
        recommendations.append({
            "title": "Review Machine Torque",
            "category": "Machine Performance",
            "priority": "High",
            "reason": (
                f"Recorded torque is {torque} Nm. "
                "Review the machine load and operating conditions."
            ),
            "action": (
                "Inspect load conditions and compare torque with "
                "the equipment manufacturer's operating limits."
            )
        })

    # Temperature difference recommendation.
    temperature_difference = (
        inputs["process_temperature_k"]
        - inputs["air_temperature_k"]
    )

    if temperature_difference >= 12:
        recommendations.append({
            "title": "Review Temperature Conditions",
            "category": "Process Monitoring",
            "priority": "Medium",
            "reason": (
                f"The process-to-air temperature difference is "
                f"{temperature_difference:.2f} K."
            ),
            "action": (
                "Check temperature sensors, cooling performance "
                "and process operating conditions."
            )
        })

    # SHAP-based recommendation.
    for feature in risk_features[:2]:

        feature_name = feature["feature"]

        feature_titles = {
            "tool_wear_min": "Tool Wear Contributes to Model Risk",
            "torque_nm": "Torque Contributes to Model Risk",
            "rotational_speed_rpm": "Rotational Speed Contributes to Model Risk",
            "air_temperature_k": "Air Temperature Contributes to Model Risk",
            "process_temperature_k": "Process Temperature Contributes to Model Risk",
            "type_L": "Product Type L Contributes to Model Risk",
            "type_M": "Product Type M Contributes to Model Risk"
        }

        recommendations.append({
            "title": feature_titles.get(
                feature_name,
                f"Review {feature_name}"
            ),
            "category": "SHAP Model Explanation",
            "priority": "High" if prediction == 1 else "Medium",
            "reason": (
                f"{feature_name} has a positive SHAP contribution "
                f"of {feature['shap_value']:.5f}, meaning it pushes "
                "the model output toward the failure class."
            ),
            "action": (
                "Review this parameter against equipment operating "
                "limits and historical machine performance."
            )
        })

    # Default recommendation.
    if not recommendations:
        recommendations.append({
            "title": "Continue Routine Monitoring",
            "category": "Operational Monitoring",
            "priority": "Low",
            "reason": (
                "No specific maintenance trigger was identified "
                "by the current recommendation rules."
            ),
            "action": (
                "Continue scheduled maintenance and monitor "
                "machine operating parameters."
            )
        })

    return {
        "risk_level": risk_level,
        "priority": priority,
        "recommendation_count": len(recommendations),
        "recommendations": recommendations
    }


# ==========================================
# FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="AI Business Operations Intelligence",
    description=(
        "Machine failure prediction using Random Forest, "
        "SHAP Explainable AI, SQLite history and maintenance recommendations."
    ),
    version="2.1.0"
)


# ==========================================
# INPUT SCHEMA
# ==========================================

class MachineInput(BaseModel):

    type: str

    air_temperature_k: float = Field(gt=0)

    process_temperature_k: float = Field(gt=0)

    rotational_speed_rpm: float = Field(gt=0)

    torque_nm: float = Field(ge=0)

    tool_wear_min: float = Field(ge=0)


# ==========================================
# ROOT ENDPOINT
# ==========================================

@app.get("/")
def home():

    return {
        "message": "AI Business Operations Intelligence API is running!"
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "model_loaded": True,
        "shap_loaded": True,
        "database": "connected"
    }


# ==========================================
# MACHINE FAILURE PREDICTION
# ==========================================

@app.post("/predict")
def predict_machine_failure(data: MachineInput):

    if data.type not in PRODUCT_CATEGORIES:

        raise HTTPException(
            status_code=400,
            detail=f"Invalid product type. Allowed values: {PRODUCT_CATEGORIES}"
        )

    try:

        input_data = pd.DataFrame([data.model_dump()])

        input_data["type"] = pd.Categorical(
            input_data["type"],
            categories=PRODUCT_CATEGORIES
        )

        input_encoded = pd.get_dummies(
            input_data,
            columns=["type"],
            drop_first=True,
            dtype=int
        )

        input_encoded = input_encoded.reindex(
            columns=FEATURE_COLUMNS,
            fill_value=0
        )

        prediction = int(model.predict(input_encoded)[0])

        probabilities = model.predict_proba(input_encoded)[0]

        failure_probability = float(
            probabilities[FAILURE_CLASS_INDEX]
        )

        prediction_result = (
            "Machine Failure Predicted"
            if prediction == 1
            else "No Machine Failure Predicted"
        )

        shap_explanation = get_shap_contributions(input_encoded)

        recommendation_data = generate_recommendations(
            inputs=data.model_dump(),
            prediction=prediction,
            failure_probability=failure_probability,
            explanation=shap_explanation
        )

        # Save prediction to SQLite.
        prediction_id, created_at = save_prediction(
            inputs=data.model_dump(),
            prediction=prediction,
            result=prediction_result,
            failure_probability=failure_probability,
            explanation=shap_explanation[:5]
        )

        return {
            "id": prediction_id,
            "created_at": created_at,
            "prediction": prediction,
            "result": prediction_result,
            "failure_probability": round(
                failure_probability, 4
            ),
            "failure_probability_percentage": round(
                failure_probability * 100, 2
            ),
            "explanation": shap_explanation[:5],
            "recommendations": recommendation_data
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Prediction failed: {str(error)}"
        )


# ==========================================
# GET MAINTENANCE RECOMMENDATIONS
# ==========================================

@app.get("/recommendations")
def get_recommendations():

    try:

        with get_connection() as connection:

            rows = connection.execute("""
                SELECT *
                FROM prediction_history
                ORDER BY id DESC
                LIMIT 100
            """).fetchall()

        if not rows:
            return {
                "total_assessments": 0,
                "message": "No prediction records available.",
                "assessments": []
            }

        assessments = []

        for row in rows:

            inputs = json.loads(row["machine_inputs"])
            explanation = json.loads(row["explanation"])

            recommendation_data = generate_recommendations(
                inputs=inputs,
                prediction=row["prediction"],
                failure_probability=row["failure_probability"],
                explanation=explanation
            )

            assessments.append({
                "id": row["id"],
                "date": row["created_at"],
                "result": row["result"],
                "prediction": row["prediction"],
                "failure_probability_percentage": round(
                    row["failure_probability"] * 100, 2
                ),
                "risk_level": recommendation_data["risk_level"],
                "priority": recommendation_data["priority"],
                "recommendation_count": recommendation_data[
                    "recommendation_count"
                ],
                "recommendations": recommendation_data[
                    "recommendations"
                ]
            })

        return {
            "total_assessments": len(assessments),
            "assessments": assessments
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate recommendations: {str(error)}"
        )


# ==========================================
# GET PREDICTION HISTORY
# ==========================================

@app.get("/history")
def get_prediction_history():

    try:

        with get_connection() as connection:

            rows = connection.execute("""
                SELECT *
                FROM prediction_history
                ORDER BY id DESC
                LIMIT 100
            """).fetchall()

        history = []

        for row in rows:

            history.append({
                "id": row["id"],
                "date": row["created_at"],
                "inputs": json.loads(row["machine_inputs"]),
                "prediction": row["prediction"],
                "result": row["result"],
                "failure_probability": row["failure_probability"],
                "failure_probability_percentage": round(
                    row["failure_probability"] * 100, 2
                ),
                "explanation": json.loads(row["explanation"])
            })

        return {
            "total": len(history),
            "history": history
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve history: {str(error)}"
        )


# ==========================================
# CLEAR PREDICTION HISTORY
# ==========================================

@app.delete("/history")
def clear_prediction_history():

    try:

        with get_connection() as connection:

            connection.execute("""
                DELETE FROM prediction_history
            """)

        return {
            "message": "Prediction history cleared successfully."
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to clear history: {str(error)}"
        )
    
# ==========================================
# BUSINESS INTELLIGENCE API
# ==========================================

@app.get("/business-filter-options")
def business_filter_options():

    try:
        return get_business_filter_options()

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to load business filter options: {str(e)}"
        )


@app.get("/business-insights")
def business_insights(
    job_status: str = None,
    machine: str = None,
    operation_type: str = None
):

    try:
        return get_business_insights(
            job_status=job_status,
            machine=machine,
            operation_type=operation_type
        )

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate business insights: {str(e)}"
        )