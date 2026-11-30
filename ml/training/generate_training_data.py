
import pandas as pd
from pathlib import Path

# --------------------------------------------------
# File paths
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"

PRODUCTS_FILE = DATA_DIR / "products.csv"
OUTPUT_FILE = DATA_DIR / "training_pairs.csv"


# --------------------------------------------------
# Household profiles
# --------------------------------------------------

HOUSEHOLDS = [
    {
        "household_id": "H001",
        "property": "Detached house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Yes",
        "heating": "Gas central heating",
        "smart_meter": "Yes",
        "priority": "Reduce heating costs",
        "budget": "£50-£100",
    },
    {
        "household_id": "H002",
        "property": "Flat",
        "people": "1-2 people",
        "ownership": "Rent",
        "insulation": "Good",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "No",
        "priority": "Reduce electricity usage",
        "budget": "Under £20",
    },
    {
        "household_id": "H003",
        "property": "Semi-detached house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "No",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Improve insulation",
        "budget": "£100+",
    },
    {
        "household_id": "H004",
        "property": "Terraced house",
        "people": "1-2 people",
        "ownership": "Rent",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "Yes",
        "priority": "Reduce water usage",
        "budget": "£20-£50",
    },
    {
        "household_id": "H005",
        "property": "Detached house",
        "people": "5+ people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "No",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Make my home more energy efficient",
        "budget": "No fixed budget",
    },
    {
        "household_id": "H006",
        "property": "Semi-detached house",
        "people": "3-4 people",
        "ownership": "Rent",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Gas central heating",
        "smart_meter": "Yes",
        "priority": "Reduce heating costs",
        "budget": "£20-£50",
    },
    {
        "household_id": "H007",
        "property": "Flat",
        "people": "1-2 people",
        "ownership": "Own",
        "insulation": "Good",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "Yes",
        "priority": "Improve insulation",
        "budget": "Under £20",
    },
    {
        "household_id": "H008",
        "property": "Terraced house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "No",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Reduce electricity usage",
        "budget": "£50-£100",
    },
]


# --------------------------------------------------
# Budget limits
# --------------------------------------------------

BUDGET_LIMITS = {
    "Under £20": 20,
    "£20-£50": 50,
    "£50-£100": 100,
    "£100+": float("inf"),
    "No fixed budget": float("inf"),
}


# --------------------------------------------------
# Relevant categories for each priority
# --------------------------------------------------

PRIORITY_CATEGORIES = {
    "Reduce heating costs": [
        "Heating & Insulation",
        "Smart Energy",
    ],
    "Reduce electricity usage": [
        "Lighting",
        "Smart Energy",
        "Kitchen Appliances",
    ],
    "Improve insulation": [
        "Heating & Insulation",
    ],
    "Reduce water usage": [
        "Water Saving",
    ],
    "Make my home more energy efficient": [
        "Heating & Insulation",
        "Lighting",
        "Smart Energy",
        "Water Saving",
        "Kitchen Appliances",
    ],
}


# --------------------------------------------------
# Product relevance keywords
# --------------------------------------------------

KEYWORDS = {
    "heating": [
        "thermostat",
        "radiator",
        "heating control",
        "pipe insulation",
        "loft insulation",
        "draught excluder",
        "draft excluder",
        "heat retention",
        "thermal curtain",
        "hot water cylinder jacket",
        "radiator reflector",
    ],

    "insulation": [
        "insulation",
        "draught",
        "draft",
        "heat retention",
        "thermal curtain",
        "window insulation",
        "pipe insulation",
        "radiator reflector",
    ],

    "electricity": [
        "led",
        "energy monitoring",
        "power monitoring",
        "electricity monitoring",
        "smart plug",
        "solar powered",
        "low energy",
        "low wattage",
        "energy efficient",
        "power meter",
    ],

    "water": [
        "water saving",
        "water-saving",
        "flow limiting",
        "flow restrictor",
        "water efficient",
        "water efficiency",
        "eco flow",
        "low flow",
        "water saver",
    ],

    "general_energy": [
        "energy efficient",
        "energy-saving",
        "energy saving",
        "low energy",
        "energy monitoring",
        "power monitoring",
        "solar powered",
        "insulation",
        "led",
        "thermostat",
        "water saving",
        "water-saving",
        "flow restrictor",
        "low flow",
        "radiator reflector",
        "draught",
        "draft",
        "heat retention",
        "smart plug",
    ],
}


# --------------------------------------------------
# Combine product information into searchable text
# --------------------------------------------------

def get_product_text(product):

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
        if pd.notna(value)
    ).lower()


# --------------------------------------------------
# Check whether product matches a priority
# --------------------------------------------------

def has_relevant_keyword(product_text, priority):

    if priority == "Reduce heating costs":
        keywords = KEYWORDS["heating"]

    elif priority == "Improve insulation":
        keywords = KEYWORDS["insulation"]

    elif priority == "Reduce electricity usage":
        keywords = KEYWORDS["electricity"]

    elif priority == "Reduce water usage":
        keywords = KEYWORDS["water"]

    elif priority == "Make my home more energy efficient":
        keywords = KEYWORDS["general_energy"]

    else:
        keywords = []

    return any(
        keyword in product_text
        for keyword in keywords
    )


# --------------------------------------------------
# Calculate suitability label
# 1 = suitable
# 0 = unsuitable
# --------------------------------------------------

def calculate_suitability(household, product):

    score = 0

    priority = household["priority"]
    ownership = household["ownership"]

    category = str(
        product.get("category_name", "")
    ).strip()

    product_text = get_product_text(product)

    # Check category relevance.

    relevant_categories = PRIORITY_CATEGORIES.get(
        priority, []
    )

    if category not in relevant_categories:
        return 0

    score += 2

    # Require product-level evidence of relevance.
    # A category match by itself is not enough.

    keyword_match = has_relevant_keyword(
        product_text,
        priority
    )

    if keyword_match:
        score += 3
    else:
        return 0

    # Check product price against household budget.

    try:
        product_price = float(product.get("price", 0))
    except (TypeError, ValueError):
        product_price = 0

    budget_limit = BUDGET_LIMITS.get(
        household["budget"],
        float("inf")
    )

    if product_price <= budget_limit:
        score += 1
    else:
        score -= 2

    # Consider renters.
    # Penalise products explicitly requiring permanent installation.

    if ownership.lower() == "rent":

        installation_terms = [
            "permanent installation",
            "loft insulation installation",
            "wall insulation installation",
        ]

        if any(
            term in product_text
            for term in installation_terms
        ):
            score -= 2

    # Final label.

    return 1 if score >= 3 else 0


# --------------------------------------------------
# Generate training dataset
# --------------------------------------------------

def main():

    if not PRODUCTS_FILE.exists():
        raise FileNotFoundError(
            f"Products file not found: {PRODUCTS_FILE}"
        )

    products = pd.read_csv(PRODUCTS_FILE)

    print(f"Loaded {len(products)} active products.")

    training_rows = []

    for household in HOUSEHOLDS:

        for _, product in products.iterrows():

            suitable = calculate_suitability(
                household,
                product
            )

            row = {
                **household,
                "product_id": product.get("id", ""),
                "product_name": product.get("name", ""),
                "product_category": product.get("category_name", ""),
                "product_price": product.get("price", 0),
                "product_type": product.get("product_type", ""),
                "product_description": product.get("description", ""),
                "product_specifications": product.get("specifications", ""),
                "product_energy_saving": product.get("energy_saving", ""),
                "product_drawbacks": product.get("drawbacks", ""),
                "suitable": suitable,
            }

            training_rows.append(row)

    training_data = pd.DataFrame(training_rows)

    training_data.to_csv(
        OUTPUT_FILE,
        index=False
    )

    # --------------------------------------------------
    # Print dataset summary
    # --------------------------------------------------

    print("\nTraining data generated successfully.")

    print(f"Total examples: {len(training_data)}")

    print("\nLabel distribution:")
    print(training_data["suitable"].value_counts().sort_index())

    print("\nLabel percentages:")
    print(
        (
            training_data["suitable"]
            .value_counts(normalize=True) * 100
        ).round(1)
    )

    print("\nExamples per household:")
    print(
        training_data.groupby(
            ["household_id", "suitable"]
        ).size().unstack(fill_value=0)
    )

    print("\nPositive labels by priority and category:")

    positive_rows = training_data[
        training_data["suitable"] == 1
    ]

    if not positive_rows.empty:
        print(
            positive_rows.groupby(
                ["priority", "product_category"]
            ).size().unstack(fill_value=0)
        )

    print(f"\nSaved to: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()

