
from pathlib import Path
import sqlite3
import json
from datetime import datetime, timezone

import joblib
import pandas as pd
import shap
import numpy as np

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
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

MODEL_PATH = PROJECT_DIR / "models" / "random_forest_maintenance.pkl"
METADATA_PATH = PROJECT_DIR / "models" / "model_metadata.pkl"
DATABASE_PATH = PROJECT_DIR / "database" / "predictions.db"


# ==========================================
# FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="OpsIntel - AI Business Operations Intelligence",
    description=(
        "AI-powered predictive maintenance and manufacturing "
        "business intelligence API."
    ),
    version="2.3.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ==========================================
# LOAD MACHINE LEARNING MODEL
# ==========================================

try:
    model = joblib.load(MODEL_PATH)
    metadata = joblib.load(METADATA_PATH)

    FEATURE_COLUMNS = metadata["feature_columns"]
    PRODUCT_TYPE_CATEGORIES = metadata["product_type_categories"]

    MODEL_LOADED = True

except Exception as error:
    model = None
    metadata = {}
    FEATURE_COLUMNS = []
    PRODUCT_TYPE_CATEGORIES = []

    MODEL_LOADED = False
    print(f"Model loading error: {error}")


# ==========================================
# INITIALIZE SHAP EXPLAINER
# ==========================================

try:
    if MODEL_LOADED:
        explainer = shap.TreeExplainer(model)
        SHAP_LOADED = True
    else:
        explainer = None
        SHAP_LOADED = False

except Exception as error:
    explainer = None
    SHAP_LOADED = False
    print(f"SHAP initialization error: {error}")


# ==========================================
# DATABASE CONNECTION
# ==========================================

DATABASE_PATH.parent.mkdir(
    parents=True,
    exist_ok=True
)


def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


# ==========================================
# INITIALIZE SQLITE DATABASE
# ==========================================

def initialize_database():

    connection = get_connection()

    try:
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

        connection.commit()

    finally:
        connection.close()


initialize_database()


# ==========================================
# SAVE PREDICTION HISTORY
# ==========================================

def save_prediction(
    machine_inputs,
    prediction,
    result,
    failure_probability,
    explanation
):

    connection = get_connection()

    created_at = datetime.now(
        timezone.utc
    ).isoformat()

    try:

        cursor = connection.execute(
            """
            INSERT INTO prediction_history (
                created_at,
                machine_inputs,
                prediction,
                result,
                failure_probability,
                explanation
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                created_at,
                json.dumps(machine_inputs),
                int(prediction),
                result,
                float(failure_probability),
                json.dumps(explanation)
            )
        )

        connection.commit()

        return {
            "id": cursor.lastrowid,
            "created_at": created_at
        }

    finally:
        connection.close()


# ==========================================
# READ PREDICTION HISTORY
# ==========================================

def get_prediction_history(limit=100):

    connection = get_connection()

    try:

        rows = connection.execute(
            """
            SELECT *
            FROM prediction_history
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,)
        ).fetchall()

        history = []

        for row in rows:

            failure_probability = float(
                row["failure_probability"]
            )

            history.append({
                "id": row["id"],
                "date": row["created_at"],
                "inputs": json.loads(row["machine_inputs"]),
                "prediction": row["prediction"],
                "result": row["result"],
                "failure_probability": failure_probability,
                "failure_probability_percentage": round(
                    failure_probability * 100,
                    2
                ),
                "explanation": json.loads(row["explanation"])
            })

        return history

    finally:
        connection.close()


# ==========================================
# MACHINE INPUT VALIDATION
# ==========================================

class MachineInput(BaseModel):

    type: str = Field(
        default="M",
        pattern="^[LMH]$"
    )

    air_temperature_k: float = Field(gt=0)

    process_temperature_k: float = Field(gt=0)

    rotational_speed_rpm: float = Field(gt=0)

    torque_nm: float = Field(ge=0)

    tool_wear_min: float = Field(ge=0)


# ==========================================
# PREPARE MACHINE DATA FOR MODEL
# ==========================================

def prepare_input_data(machine_data):

    input_df = pd.DataFrame([machine_data])

    input_df = pd.get_dummies(
        input_df,
        columns=["type"],
        drop_first=True,
        dtype=int
    )

    input_df = input_df.reindex(
        columns=FEATURE_COLUMNS,
        fill_value=0
    )

    return input_df


# ==========================================
# GET FAILURE CLASS PROBABILITY
# ==========================================

def get_failure_probability(input_df):

    probabilities = model.predict_proba(input_df)[0]

    classes = list(model.classes_)

    if 1 not in classes:
        return 0.0

    failure_index = classes.index(1)

    return float(probabilities[failure_index])


# ==========================================
# GET SHAP CONTRIBUTIONS
# ==========================================

def get_shap_contributions(input_df):

    if not SHAP_LOADED:
        return []

    shap_values = explainer.shap_values(input_df)

    if isinstance(shap_values, list):

        if len(shap_values) > 1:
            values = np.asarray(shap_values[1])
        else:
            values = np.asarray(shap_values[0])

    else:

        values = np.asarray(shap_values)

        if values.ndim == 3:

            if values.shape[-1] > 1:
                values = values[:, :, 1]
            else:
                values = values[:, :, 0]

    values = values.reshape(-1)

    feature_names = list(input_df.columns)

    contributions = []

    for feature, shap_value in zip(
        feature_names,
        values
    ):

        contributions.append({
            "feature": feature,
            "shap_value": float(shap_value),
            "impact": (
                "Increases failure prediction"
                if shap_value > 0
                else "Decreases failure prediction"
            )
        })

    contributions.sort(
        key=lambda item: abs(item["shap_value"]),
        reverse=True
    )

    return contributions[:5]


# ==========================================
# MAINTENANCE RECOMMENDATION ENGINE
# ==========================================

def generate_recommendations(
    machine_inputs,
    prediction,
    failure_probability,
    explanation
):

    recommendations = []

    tool_wear = machine_inputs["tool_wear_min"]
    torque = machine_inputs["torque_nm"]

    air_temperature = machine_inputs["air_temperature_k"]
    process_temperature = machine_inputs["process_temperature_k"]

    temperature_difference = (
        process_temperature - air_temperature
    )

    # TOOL WEAR RULES

    if tool_wear >= 200:

        recommendations.append({
            "category": "Tool Condition",
            "title": "Inspect High Tool Wear",
            "priority": "High",
            "reason": (
                f"Tool wear is currently {tool_wear} minutes, "
                "which exceeds the configured inspection threshold."
            ),
            "action": (
                "Inspect the cutting tool and assess whether "
                "replacement is required."
            )
        })

    elif tool_wear >= 150:

        recommendations.append({
            "category": "Tool Condition",
            "title": "Monitor Tool Wear",
            "priority": "Medium",
            "reason": (
                f"Tool wear is currently {tool_wear} minutes."
            ),
            "action": (
                "Monitor tool condition and schedule an inspection."
            )
        })

    # TORQUE RULE

    if torque >= 60:

        recommendations.append({
            "category": "Machine Performance",
            "title": "Review Machine Torque",
            "priority": "High",
            "reason": (
                f"Recorded torque is {torque} Nm, "
                "above the configured review threshold."
            ),
            "action": (
                "Inspect machine loading and operating conditions."
            )
        })

    # TEMPERATURE RULE

    if temperature_difference >= 12:

        recommendations.append({
            "category": "Temperature Monitoring",
            "title": "Review Temperature Difference",
            "priority": "Medium",
            "reason": (
                f"The process and air temperature difference "
                f"is {temperature_difference:.2f} K."
            ),
            "action": (
                "Review temperature readings and cooling conditions."
            )
        })

    # SHAP-BASED RECOMMENDATIONS

    feature_actions = {
        "tool_wear_min": (
            "Tool Condition",
            "Review Tool Wear Contribution",
            "Inspect tool condition and monitor wear progression."
        ),
        "torque_nm": (
            "Machine Performance",
            "Review Torque Contribution",
            "Review torque readings and machine operating load."
        ),
        "rotational_speed_rpm": (
            "Machine Performance",
            "Review Rotational Speed",
            "Check whether rotational speed is appropriate "
            "for the operating process."
        ),
        "air_temperature_k": (
            "Temperature Monitoring",
            "Review Air Temperature",
            "Check air temperature readings and cooling conditions."
        ),
        "process_temperature_k": (
            "Temperature Monitoring",
            "Review Process Temperature",
            "Monitor process temperature and operating conditions."
        ),
        "type_L": (
            "Product Configuration",
            "Review Product Type Contribution",
            "Review the operating requirements for this product type."
        ),
        "type_M": (
            "Product Configuration",
            "Review Product Type Contribution",
            "Review the operating requirements for this product type."
        )
    }

    positive_contributors = [
        item for item in explanation
        if item["shap_value"] > 0
    ]

    for item in positive_contributors[:2]:

        feature = item["feature"]

        if feature not in feature_actions:
            continue

        category, title, action = feature_actions[feature]

        recommendations.append({
            "category": category,
            "title": title,
            "priority": "Medium",
            "reason": (
                f"{feature} contributed positively to the "
                "model's failure prediction."
            ),
            "action": action
        })

    # DEFAULT RECOMMENDATION

    if not recommendations:

        recommendations.append({
            "category": "Routine Monitoring",
            "title": "Continue Routine Monitoring",
            "priority": "Low",
            "reason": (
                "No configured maintenance recommendation "
                "rules were triggered."
            ),
            "action": (
                "Continue regular machine monitoring and "
                "scheduled preventive maintenance."
            )
        })

    # RISK LEVEL

    if prediction == 1:
        risk_level = "High"

    elif failure_probability >= 0.30:
        risk_level = "Elevated"

    else:
        risk_level = "Low"

    # OVERALL PRIORITY

    priorities = [
        item["priority"]
        for item in recommendations
    ]

    if "High" in priorities:
        overall_priority = "High"

    elif "Medium" in priorities:
        overall_priority = "Medium"

    else:
        overall_priority = "Low"

    return {
        "risk_level": risk_level,
        "priority": overall_priority,
        "recommendation_count": len(recommendations),
        "recommendations": recommendations
    }


# ==========================================
# HOME ENDPOINT
# ==========================================

@app.get("/")
def home():

    return {
        "application": "OpsIntel",
        "description": "AI Business Operations Intelligence",
        "version": "2.3.0",
        "status": "running"
    }


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "model_loaded": MODEL_LOADED,
        "shap_loaded": SHAP_LOADED,
        "database": "connected"
    }


# ==========================================
# MACHINE FAILURE PREDICTION
# ==========================================

@app.post("/predict")
def predict_machine_failure(machine: MachineInput):

    if not MODEL_LOADED:
        raise HTTPException(
            status_code=503,
            detail="Machine learning model is unavailable."
        )

    machine_data = machine.model_dump()

    try:

        input_df = prepare_input_data(machine_data)

        prediction = int(
            model.predict(input_df)[0]
        )

        failure_probability = get_failure_probability(
            input_df
        )

        result = (
            "Machine Failure Detected"
            if prediction == 1
            else "Machine Operating Normally"
        )

        explanation = get_shap_contributions(
            input_df
        )

        maintenance = generate_recommendations(
            machine_data,
            prediction,
            failure_probability,
            explanation
        )

        saved_record = save_prediction(
            machine_inputs=machine_data,
            prediction=prediction,
            result=result,
            failure_probability=failure_probability,
            explanation=explanation
        )

        return {
            "id": saved_record["id"],
            "created_at": saved_record["created_at"],
            "prediction": prediction,
            "result": result,
            "failure_probability": round(
                failure_probability,
                6
            ),
            "failure_probability_percentage": round(
                failure_probability * 100,
                2
            ),
            "explanation": explanation,
            "recommendations": maintenance["recommendations"]
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Prediction error: {str(error)}"
        )


# ==========================================
# MAINTENANCE RECOMMENDATIONS
# ==========================================

@app.get("/recommendations")
def get_maintenance_recommendations():

    try:

        history = get_prediction_history(limit=100)

        assessments = []

        for item in history:

            maintenance = generate_recommendations(
                machine_inputs=item["inputs"],
                prediction=item["prediction"],
                failure_probability=item["failure_probability"],
                explanation=item["explanation"]
            )

            assessments.append({
                "id": item["id"],
                "date": item["date"],
                "result": item["result"],
                "prediction": item["prediction"],
                "failure_probability": item["failure_probability"],
                "failure_probability_percentage": (
                    item["failure_probability_percentage"]
                ),
                "risk_level": maintenance["risk_level"],
                "priority": maintenance["priority"],
                "recommendation_count": (
                    maintenance["recommendation_count"]
                ),
                "recommendations": maintenance["recommendations"]
            })

        return {
            "total_assessments": len(assessments),
            "assessments": assessments
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to load recommendations: {str(error)}"
        )


# ==========================================
# GET PREDICTION HISTORY
# ==========================================

@app.get("/history")
def get_history():

    try:

        history = get_prediction_history(limit=100)

        return {
            "total": len(history),
            "history": history
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to load history: {str(error)}"
        )


# ==========================================
# DELETE ONE PREDICTION
# ==========================================

@app.delete("/history/{prediction_id}")
def delete_prediction(prediction_id: int):

    connection = get_connection()

    try:

        cursor = connection.execute(
            """
            DELETE FROM prediction_history
            WHERE id = ?
            """,
            (prediction_id,)
        )

        connection.commit()

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail=f"Prediction with ID {prediction_id} was not found."
            )

        return {
            "status": "success",
            "deleted_id": prediction_id,
            "message": (
                f"Prediction #{prediction_id} deleted successfully."
            )
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to delete prediction: {str(error)}"
        )

    finally:
        connection.close()


# ==========================================
# CLEAR ALL PREDICTION HISTORY
# ==========================================

@app.delete("/history")
def clear_history():

    connection = get_connection()

    try:

        connection.execute(
            "DELETE FROM prediction_history"
        )

        connection.commit()

        return {
            "status": "success",
            "message": "Prediction history cleared successfully."
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to clear history: {str(error)}"
        )

    finally:
        connection.close()


# ==========================================
# BUSINESS INTELLIGENCE FILTER OPTIONS
# ==========================================

@app.get("/business-filter-options")
def business_filter_options():

    try:

        return get_business_filter_options()

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to load business filter options: {str(error)}"
        )


# ==========================================
# BUSINESS INTELLIGENCE DASHBOARD
# ==========================================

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

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to load business insights: {str(error)}"
        )
