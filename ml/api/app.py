
import os
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel


# --------------------------------------------------
# 1. Load the trained model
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
# 2. Request format
# --------------------------------------------------

class PredictionRequest(BaseModel):
    answers: list[str]
    products: list[dict[str, Any]]


# --------------------------------------------------
# 3. Map actual quiz answers to training values
# --------------------------------------------------

def map_answers(answers):

    if len(answers) != 11:
        raise ValueError("Expected exactly 11 quiz answers.")

    # Property
    property_mapping = {
        "House": "Detached house",
        "Detached house": "Detached house",
        "Semi-detached house": "Semi-detached house",
        "Terraced house": "Terraced house",
        "Flat": "Flat",
        "Flat / Apartment": "Flat",
        "Apartment": "Flat",
        "Bungalow": "Bungalow",
        "Other": "Other",
    }

    property_value = property_mapping.get(
        answers[0], "Unknown"
    )

    # Number of people
    people_mapping = {
        "1 person": "1-2 people",
        "2 people": "1-2 people",
        "1-2 people": "1-2 people",
        "1–2 people": "1-2 people",
        "3-4 people": "3-4 people",
        "3–4 people": "3-4 people",
        "5 or more people": "5+ people",
        "5+ people": "5+ people",
    }

    people_value = people_mapping.get(
        answers[1], "Unknown"
    )

    # Ownership
    ownership_value = (
        "Own" if answers[2] == "Own" else
        "Rent" if answers[2] in [
            "Rent privately",
            "Rent from a council / housing association",
            "Rent",
        ] else "Unknown"
    )

    # Insulation
    insulation_mapping = {
        "Very well insulated": "Good",
        "Fairly well insulated": "Average",
        "Poorly insulated": "Poor",
        "Not sure": "Unknown",
    }

    insulation_value = insulation_mapping.get(
        answers[3], "Unknown"
    )

    # Windows
    windows_mapping = {
        "Single glazed": "Single glazed",
        "Double glazed": "Double glazed",
        "Triple glazed": "Triple glazed",
        "Not sure": "Unknown",
    }

    windows_value = windows_mapping.get(
        answers[4], "Unknown"
    )

    # Loft insulation
    loft_mapping = {
        "Yes": "Yes",
        "No": "No",
        "Not applicable": "Not applicable",
        "Not sure": "Unknown",
    }

    loft_value = loft_mapping.get(
        answers[5], "Unknown"
    )

    # Heating
    heating_mapping = {
        "Gas central heating": "Gas central heating",
        "Electric heating": "Electric heating",
        "Heat pump": "Heat pump",
        "Oil heating": "Oil heating",
        "Other": "Other",
        "Not sure": "Unknown",
    }

    heating_value = heating_mapping.get(
        answers[6], "Unknown"
    )

    # Monthly energy bill is answers[7].
    # It is not currently a feature in the trained model.

    # Smart meter
    smart_meter_value = answers[8]

    if smart_meter_value not in [
        "Yes",
        "No",
        "Not sure",
    ]:
        smart_meter_value = "Unknown"

    # Priority
    priority_value = answers[9]

    # Budget
    budget_mapping = {
        "Under £20": "Under £20",
        "£20–£50": "£20-£50",
        "£20-£50": "£20-£50",
        "£50–£100": "£50-£100",
        "£50-£100": "£50-£100",
        "£100+": "£100+",
        "No fixed budget": "No fixed budget",
    }

    budget_value = budget_mapping.get(
        answers[10], "No fixed budget"
    )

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
# 4. Extract product category safely
# --------------------------------------------------

def get_category_name(product):

    # Use an explicit category_name if supplied.
    category_name = product.get("category_name")

    if isinstance(category_name, str) and category_name.strip():
        return category_name.strip()

    category = product.get("category")

    # Supabase relationship returned as a dictionary.
    if isinstance(category, dict):
        return str(category.get("name") or "Unknown")

    # Supabase relationship returned as a list.
    if isinstance(category, list):
        names = [
            str(item.get("name"))
            for item in category
            if isinstance(item, dict) and item.get("name")
        ]

        return names[0] if names else "Unknown"

    # Category supplied directly as text.
    if isinstance(category, str) and category.strip():
        return category.strip()

    return "Unknown"


# --------------------------------------------------
# 5. Build product text used during training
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
        str(value)
        for value in fields
        if value is not None
    )


# --------------------------------------------------
# 6. Health check
# --------------------------------------------------

@app.get("/")
def health():

    return {
        "status": "online",
        "service": "EcoHome Product Suitability API",
    }


# --------------------------------------------------
# 7. Predict product suitability
# --------------------------------------------------

@app.post("/predict")
def predict(
    request: PredictionRequest,
    x_api_key: str | None = Header(default=None),
):

    expected_key = os.getenv("API_KEY")

    if expected_key and x_api_key != expected_key:
        raise HTTPException(
            status_code=401,
            detail="Unauthorised",
        )

    try:

        household = map_answers(request.answers)

        if not request.products:
            return {
                "recommendations": [],
            }

        rows = []

        for product in request.products:

            try:
                product_price = float(
                    product.get("price") or 0
                )
            except (TypeError, ValueError):
                product_price = 0

            row = {
                **household,
                "product_category": get_category_name(product),
                "product_price": product_price,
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
                "suitability_score": round(
                    float(probability), 4
                ),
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

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Prediction failed: {str(error)}",
        )


