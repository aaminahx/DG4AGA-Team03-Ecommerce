
import os
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel
from typing import Any


# --------------------------------------------------
# Load the trained model
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = BASE_DIR / "models" / "suitability_model.joblib"

if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Model not found: {MODEL_PATH}")

model = joblib.load(MODEL_PATH)

app = FastAPI(
    title="EcoHome Product Suitability API",
    version="1.0.0",
)


# --------------------------------------------------
# Request format
# --------------------------------------------------

class PredictionRequest(BaseModel):
    answers: list[str]
    products: list[dict[str, Any]]


# --------------------------------------------------
# Map actual quiz answers to training values
# --------------------------------------------------

def map_answers(answers):

    if len(answers) != 11:
        raise ValueError("Expected exactly 11 quiz answers.")

    property_value = {
        "House": "Detached house",
        "Flat / Apartment": "Flat",
        "Bungalow": "Other",
        "Other": "Other",
    }.get(answers[0], "Unknown")

    people_value = {
        "1 person": "1-2 people",
        "2 people": "1-2 people",
        "3–4 people": "3-4 people",
        "5 or more people": "5+ people",
    }.get(answers[1], "Unknown")

    ownership_value = (
        "Own" if answers[2] == "Own" else
        "Rent" if answers[2] in [
            "Rent privately",
            "Rent from a council / housing association",
        ] else "Unknown"
    )

    insulation_value = {
        "Very well insulated": "Good",
        "Fairly well insulated": "Average",
        "Poorly insulated": "Poor",
        "Not sure": "Unknown",
    }.get(answers[3], "Unknown")

    windows_value = {
        "Single glazed": "Single glazed",
        "Double glazed": "Double glazed",
        "Triple glazed": "Unknown",
        "Not sure": "Unknown",
    }.get(answers[4], "Unknown")

    loft_value = {
        "Yes": "Yes",
        "No": "No",
        "Not applicable": "Not applicable",
        "Not sure": "Unknown",
    }.get(answers[5], "Unknown")

    heating_value = {
        "Gas central heating": "Gas central heating",
        "Electric heating": "Electric heating",
        "Heat pump": "Unknown",
        "Other": "Unknown",
        "Not sure": "Unknown",
    }.get(answers[6], "Unknown")

    smart_meter_value = answers[8]

    priority_value = answers[9]

    budget_value = {
        "Under £20": "Under £20",
        "£20–£50": "£20-£50",
        "£50–£100": "£50-£100",
        "£100+": "£100+",
        "No fixed budget": "No fixed budget",
    }.get(answers[10], "No fixed budget")

    return {
        "property": property_value,
        "people": people_value,
        "ownership": ownership_value,
        "insulation": insulation_value,
        "windows": windows_value,
        "loft": loft_value,
        "heating": heating_value,
        "smart_meter": smart_meter_value,
        "priority": priority_value,
        "budget": budget_value,
    }


# --------------------------------------------------
# Build the same product text used during training
# --------------------------------------------------

def build_product_text(product):

    fields = [
        product.get("name", ""),
        product.get("description", ""),
        product.get("product_type", ""),
        product.get("specifications", ""),
        product.get("energy_saving", ""),
    ]

    return " ".join(
        str(value) if value is not None else ""
        for value in fields
    )


# --------------------------------------------------
# Health check
# --------------------------------------------------

@app.get("/")
def health():
    return {
        "status": "online",
        "service": "EcoHome Product Suitability API",
    }


# --------------------------------------------------
# Predict product suitability
# --------------------------------------------------

@app.post("/predict")
def predict(
    request: PredictionRequest,
    x_api_key: str | None = Header(default=None),
):

    expected_key = os.getenv("API_KEY")

    if expected_key and x_api_key != expected_key:
        raise HTTPException(status_code=401, detail="Unauthorised")

    try:
        household = map_answers(request.answers)

        if not request.products:
            return {"recommendations": []}

        rows = []

        for product in request.products:

            category = product.get("category") or {}

            if isinstance(category, dict):
                category_name = category.get("name", "Unknown")
            else:
                category_name = str(category)

            row = {
                **household,
                "product_category": category_name,
                "product_price": product.get("price", 0) or 0,
                "product_text": build_product_text(product),
            }

            rows.append(row)

        features = pd.DataFrame(rows)

        probabilities = model.predict_proba(features)

        suitable_index = list(model.classes_).index(1)

        results = []

        for product, probability in zip(
            request.products,
            probabilities[:, suitable_index],
        ):
            results.append({
                "id": product.get("id"),
                "name": product.get("name"),
                "description": product.get("description"),
                "price": product.get("price"),
                "image_url": product.get("image_url"),
                "category": product.get("category"),
                "suitability_score": round(float(probability), 4),
            })

        results.sort(
            key=lambda item: item["suitability_score"],
            reverse=True,
        )

        return {
            "recommendations": results[:6],
            "model_note": (
                "Experimental suitability ranking based on "
                "synthetic training examples. Scores are not "
                "verified probabilities of energy or cost savings."
            ),
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction failed: {str(error)}",
        )

