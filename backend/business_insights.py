
from pathlib import Path

import pandas as pd
import numpy as np


# ==========================================
# PROJECT PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent

DATA_PATH = (
    PROJECT_DIR
    / "data"
    / "cleaned"
    / "manufacturing_integrated.csv"
)


# ==========================================
# LOAD DATA
# ==========================================

def load_business_data():

    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Integrated dataset not found: {DATA_PATH}"
        )

    df = pd.read_csv(DATA_PATH)

    numeric_columns = [
        "processing_time",
        "energy_consumption",
        "machine_availability",
        "processing_time_min",
        "energy_consumption_kwh",
        "planned_units",
        "units_produced",
        "raw_material_cost_inr",
        "labour_cost_inr",
        "electricity_cost_inr",
        "maintenance_cost_inr",
        "scrap_rework_cost_inr",
        "total_production_cost_inr",
        "cost_per_unit_inr",
        "calculated_total_cost",
        "cost_difference"
    ]

    for column in numeric_columns:
        if column in df.columns:
            df[column] = pd.to_numeric(
                df[column],
                errors="coerce"
            )

    return df


# ==========================================
# SAFE CALCULATION HELPERS
# ==========================================

def safe_sum(series):
    return float(series.fillna(0).sum())


def safe_average(series):

    value = series.mean()

    if pd.isna(value):
        return 0.0

    return float(value)


def safe_percentage(numerator, denominator):

    if denominator == 0:
        return 0.0

    return float((numerator / denominator) * 100)


def format_number(value):
    return round(float(value), 2)


# ==========================================
# BUSINESS FILTER OPTIONS
# ==========================================

def get_business_filter_options():

    df = load_business_data()

    status_options = sorted(
        df["job_status_expenses"]
        .dropna()
        .astype(str)
        .str.strip()
        .unique()
        .tolist()
    )

    machine_options = sorted(
        df["machine_id_hybrid"]
        .dropna()
        .astype(str)
        .str.strip()
        .unique()
        .tolist()
    )

    operation_options = sorted(
        df["operation_type_hybrid"]
        .dropna()
        .astype(str)
        .str.strip()
        .unique()
        .tolist()
    )

    return {
        "job_status": status_options,
        "machines": machine_options,
        "operation_types": operation_options
    }


# ==========================================
# APPLY BUSINESS FILTERS
# ==========================================

def apply_business_filters(
    df,
    job_status=None,
    machine=None,
    operation_type=None
):

    filtered_df = df.copy()

    if job_status and job_status.lower() != "all":
        filtered_df = filtered_df[
            filtered_df["job_status_expenses"]
            .fillna("")
            .astype(str)
            .str.strip()
            .str.lower()
            == job_status.strip().lower()
        ]

    if machine and machine.lower() != "all":
        filtered_df = filtered_df[
            filtered_df["machine_id_hybrid"]
            .fillna("")
            .astype(str)
            .str.strip()
            == machine.strip()
        ]

    if operation_type and operation_type.lower() != "all":
        filtered_df = filtered_df[
            filtered_df["operation_type_hybrid"]
            .fillna("")
            .astype(str)
            .str.strip()
            .str.lower()
            == operation_type.strip().lower()
        ]

    return filtered_df


# ==========================================
# BUSINESS KPI CALCULATIONS
# ==========================================

def calculate_business_kpis(df):

    total_jobs = int(len(df))

    completed_jobs = 0

    if "job_status_expenses" in df.columns:
        completed_jobs = int(
            df["job_status_expenses"]
            .astype(str)
            .str.strip()
            .str.lower()
            .eq("completed")
            .sum()
        )

    planned_production = safe_sum(
        df["planned_units"]
    )

    actual_production = safe_sum(
        df["units_produced"]
    )

    production_achievement = safe_percentage(
        actual_production,
        planned_production
    )

    total_cost = safe_sum(
        df["total_production_cost_inr"]
    )

    raw_material_cost = safe_sum(
        df["raw_material_cost_inr"]
    )

    labour_cost = safe_sum(
        df["labour_cost_inr"]
    )

    electricity_cost = safe_sum(
        df["electricity_cost_inr"]
    )

    maintenance_cost = safe_sum(
        df["maintenance_cost_inr"]
    )

    scrap_rework_cost = safe_sum(
        df["scrap_rework_cost_inr"]
    )

    average_cost_per_unit = safe_average(
        df["cost_per_unit_inr"]
    )

    average_machine_availability = safe_average(
        df["machine_availability"]
    )

    total_energy = safe_sum(
        df["energy_consumption_kwh"]
    )

    return {
        "total_jobs": total_jobs,
        "completed_jobs": completed_jobs,
        "completion_rate": format_number(
            safe_percentage(completed_jobs, total_jobs)
        ),
        "planned_production": format_number(
            planned_production
        ),
        "actual_production": format_number(
            actual_production
        ),
        "production_achievement": format_number(
            production_achievement
        ),
        "total_production_cost_inr": format_number(
            total_cost
        ),
        "average_cost_per_unit_inr": format_number(
            average_cost_per_unit
        ),
        "machine_availability": format_number(
            average_machine_availability
        ),
        "total_energy_consumption_kwh": format_number(
            total_energy
        ),
        "raw_material_cost_inr": format_number(
            raw_material_cost
        ),
        "labour_cost_inr": format_number(
            labour_cost
        ),
        "electricity_cost_inr": format_number(
            electricity_cost
        ),
        "maintenance_cost_inr": format_number(
            maintenance_cost
        ),
        "scrap_rework_cost_inr": format_number(
            scrap_rework_cost
        )
    }


# ==========================================
# COST BREAKDOWN
# ==========================================

def calculate_cost_breakdown(df):

    cost_columns = {
        "Raw Materials": "raw_material_cost_inr",
        "Labour": "labour_cost_inr",
        "Electricity": "electricity_cost_inr",
        "Maintenance": "maintenance_cost_inr",
        "Scrap & Rework": "scrap_rework_cost_inr"
    }

    breakdown = []

    for category, column in cost_columns.items():

        amount = safe_sum(df[column])

        breakdown.append({
            "category": category,
            "amount_inr": format_number(amount)
        })

    return breakdown


# ==========================================
# PRODUCTION PERFORMANCE
# ==========================================

def calculate_production_performance(df):

    planned = safe_sum(df["planned_units"])
    produced = safe_sum(df["units_produced"])

    shortfall = max(planned - produced, 0)
    excess = max(produced - planned, 0)

    return {
        "planned_units": format_number(planned),
        "produced_units": format_number(produced),
        "shortfall_units": format_number(shortfall),
        "excess_units": format_number(excess),
        "achievement_percentage": format_number(
            safe_percentage(produced, planned)
        )
    }


# ==========================================
# PRODUCTION EFFICIENCY BY MACHINE
# ==========================================

def calculate_machine_performance(df):

    required_columns = [
        "machine_id_hybrid",
        "planned_units",
        "units_produced",
        "machine_availability"
    ]

    for column in required_columns:
        if column not in df.columns:
            return []

    if df.empty:
        return []

    working_df = df.copy()

    working_df["machine_id_hybrid"] = (
        working_df["machine_id_hybrid"]
        .fillna("Unknown")
        .astype(str)
        .str.strip()
    )

    machine_groups = working_df.groupby(
        "machine_id_hybrid"
    )

    performance = []

    for machine, group in machine_groups:

        planned = safe_sum(group["planned_units"])
        produced = safe_sum(group["units_produced"])

        achievement = safe_percentage(
            produced,
            planned
        )

        availability = safe_average(
            group["machine_availability"]
        )

        shortfall = max(planned - produced, 0)

        performance.append({
            "machine": str(machine),
            "total_jobs": int(len(group)),
            "planned_units": format_number(planned),
            "produced_units": format_number(produced),
            "shortfall_units": format_number(shortfall),
            "production_achievement": format_number(
                achievement
            ),
            "machine_availability": format_number(
                availability
            ),
            "performance_status": (
                "Below Target"
                if achievement < 100
                else "Target Achieved"
            )
        })

    performance.sort(
        key=lambda item: item["production_achievement"]
    )

    return performance


# ==========================================
# JOB STATUS BREAKDOWN
# ==========================================

def calculate_job_status(df):

    status_counts = (
        df["job_status_expenses"]
        .fillna("Unknown")
        .astype(str)
        .str.strip()
        .value_counts()
    )

    return [
        {
            "status": str(status),
            "count": int(count)
        }
        for status, count in status_counts.items()
    ]


# ==========================================
# BUSINESS INSIGHTS
# ==========================================

def generate_business_insights(df, kpis):

    insights = []

    achievement = kpis["production_achievement"]
    completion = kpis["completion_rate"]
    availability = kpis["machine_availability"]

    if achievement < 90:
        insights.append({
            "title": "Production Below Target",
            "category": "Production",
            "priority": "High",
            "description": (
                f"Production achievement is {achievement}%. "
                "Actual output is below planned production."
            ),
            "action": (
                "Review production schedules, machine downtime "
                "and operational bottlenecks."
            )
        })

    elif achievement >= 100:
        insights.append({
            "title": "Production Target Achieved",
            "category": "Production",
            "priority": "Low",
            "description": (
                f"Production achievement is {achievement}%. "
                "Actual output has met or exceeded the plan."
            ),
            "action": (
                "Continue monitoring production quality "
                "and resource utilization."
            )
        })

    if completion < 80:
        insights.append({
            "title": "Low Job Completion Rate",
            "category": "Operations",
            "priority": "High",
            "description": (
                f"Only {completion}% of recorded jobs "
                "are marked completed."
            ),
            "action": (
                "Investigate pending jobs and review "
                "production scheduling."
            )
        })

    if availability < 85:
        insights.append({
            "title": "Machine Availability Needs Attention",
            "category": "Machine Operations",
            "priority": "Medium",
            "description": (
                f"Average machine availability is "
                f"{availability}%."
            ),
            "action": (
                "Review machine downtime and maintenance schedules."
            )
        })

    if not insights:
        insights.append({
            "title": "Operations Within Current KPI Thresholds",
            "category": "Business Performance",
            "priority": "Low",
            "description": (
                "No major production or availability warning "
                "was triggered by the current KPI rules."
            ),
            "action": (
                "Continue monitoring production, costs "
                "and machine performance."
            )
        })

    return insights


# ==========================================
# MAIN BUSINESS INTELLIGENCE FUNCTION
# ==========================================

def get_business_insights(
    job_status=None,
    machine=None,
    operation_type=None
):

    df = load_business_data()

    filtered_df = apply_business_filters(
        df,
        job_status=job_status,
        machine=machine,
        operation_type=operation_type
    )

    kpis = calculate_business_kpis(filtered_df)

    return {
        "dataset_records": int(len(df)),
        "filtered_records": int(len(filtered_df)),
        "applied_filters": {
            "job_status": job_status or "All",
            "machine": machine or "All",
            "operation_type": operation_type or "All"
        },
        "kpis": kpis,
        "cost_breakdown": calculate_cost_breakdown(filtered_df),
        "production_performance": calculate_production_performance(
            filtered_df
        ),
        "machine_performance": calculate_machine_performance(
            filtered_df
        ),
        "job_status": calculate_job_status(filtered_df),
        "insights": generate_business_insights(
            filtered_df,
            kpis
        )
    }
