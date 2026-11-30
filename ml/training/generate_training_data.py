import re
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
# The original eight profiles are retained. Twenty-two
# additional profiles broaden the household scenarios.
# These are illustrative profiles, not real customer records.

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

    # Additional profiles: H009-H030
    {
        "household_id": "H009",
        "property": "Bungalow",
        "people": "1-2 people",
        "ownership": "Own",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Yes",
        "heating": "Gas central heating",
        "smart_meter": "Yes",
        "priority": "Reduce heating costs",
        "budget": "Under £20",
    },
    {
        "household_id": "H010",
        "property": "Flat",
        "people": "3-4 people",
        "ownership": "Rent",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "No",
        "priority": "Reduce heating costs",
        "budget": "£20-£50",
    },
    {
        "household_id": "H011",
        "property": "Semi-detached house",
        "people": "5+ people",
        "ownership": "Own",
        "insulation": "Good",
        "windows": "Triple glazed",
        "loft": "Yes",
        "heating": "Heat pump",
        "smart_meter": "Yes",
        "priority": "Reduce heating costs",
        "budget": "£100+",
    },
    {
        "household_id": "H012",
        "property": "Terraced house",
        "people": "1-2 people",
        "ownership": "Rent",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "Not applicable",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Improve insulation",
        "budget": "£20-£50",
    },
    {
        "household_id": "H013",
        "property": "Detached house",
        "people": "5+ people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Double glazed",
        "loft": "No",
        "heating": "Oil heating",
        "smart_meter": "Yes",
        "priority": "Improve insulation",
        "budget": "£100+",
    },
    {
        "household_id": "H014",
        "property": "Bungalow",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Yes",
        "heating": "Electric heating",
        "smart_meter": "No",
        "priority": "Improve insulation",
        "budget": "£50-£100",
    },
    {
        "household_id": "H015",
        "property": "Flat",
        "people": "1-2 people",
        "ownership": "Rent",
        "insulation": "Good",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "Yes",
        "priority": "Reduce electricity usage",
        "budget": "£20-£50",
    },
    {
        "household_id": "H016",
        "property": "Detached house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Average",
        "windows": "Triple glazed",
        "loft": "Yes",
        "heating": "Heat pump",
        "smart_meter": "Yes",
        "priority": "Reduce electricity usage",
        "budget": "£100+",
    },
    {
        "household_id": "H017",
        "property": "Terraced house",
        "people": "5+ people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "No",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Reduce electricity usage",
        "budget": "Under £20",
    },
    {
        "household_id": "H018",
        "property": "Semi-detached house",
        "people": "1-2 people",
        "ownership": "Rent",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "No",
        "priority": "Reduce electricity usage",
        "budget": "£50-£100",
    },
    {
        "household_id": "H019",
        "property": "Detached house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Good",
        "windows": "Triple glazed",
        "loft": "Yes",
        "heating": "Gas central heating",
        "smart_meter": "Yes",
        "priority": "Reduce water usage",
        "budget": "Under £20",
    },
    {
        "household_id": "H020",
        "property": "Flat",
        "people": "5+ people",
        "ownership": "Rent",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "No",
        "priority": "Reduce water usage",
        "budget": "£20-£50",
    },
    {
        "household_id": "H021",
        "property": "Semi-detached house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "No",
        "heating": "Gas central heating",
        "smart_meter": "Yes",
        "priority": "Reduce water usage",
        "budget": "£50-£100",
    },
    {
        "household_id": "H022",
        "property": "Terraced house",
        "people": "1-2 people",
        "ownership": "Rent",
        "insulation": "Good",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Gas central heating",
        "smart_meter": "Yes",
        "priority": "Reduce water usage",
        "budget": "Under £20",
    },
    {
        "household_id": "H023",
        "property": "Detached house",
        "people": "5+ people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "No",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Make my home more energy efficient",
        "budget": "£20-£50",
    },
    {
        "household_id": "H024",
        "property": "Flat",
        "people": "1-2 people",
        "ownership": "Rent",
        "insulation": "Good",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Electric heating",
        "smart_meter": "Yes",
        "priority": "Make my home more energy efficient",
        "budget": "Under £20",
    },
    {
        "household_id": "H025",
        "property": "Semi-detached house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Yes",
        "heating": "Heat pump",
        "smart_meter": "Yes",
        "priority": "Make my home more energy efficient",
        "budget": "£50-£100",
    },
    {
        "household_id": "H026",
        "property": "Terraced house",
        "people": "5+ people",
        "ownership": "Rent",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "Not applicable",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Make my home more energy efficient",
        "budget": "£20-£50",
    },
    {
        "household_id": "H027",
        "property": "Bungalow",
        "people": "1-2 people",
        "ownership": "Own",
        "insulation": "Good",
        "windows": "Triple glazed",
        "loft": "Yes",
        "heating": "Electric heating",
        "smart_meter": "Yes",
        "priority": "Make my home more energy efficient",
        "budget": "£100+",
    },
    {
        "household_id": "H028",
        "property": "Detached house",
        "people": "3-4 people",
        "ownership": "Rent",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Not applicable",
        "heating": "Oil heating",
        "smart_meter": "No",
        "priority": "Make my home more energy efficient",
        "budget": "No fixed budget",
    },
    {
        "household_id": "H029",
        "property": "Semi-detached house",
        "people": "1-2 people",
        "ownership": "Own",
        "insulation": "Poor",
        "windows": "Single glazed",
        "loft": "No",
        "heating": "Gas central heating",
        "smart_meter": "No",
        "priority": "Make my home more energy efficient",
        "budget": "Under £20",
    },
    {
        "household_id": "H030",
        "property": "Terraced house",
        "people": "3-4 people",
        "ownership": "Own",
        "insulation": "Average",
        "windows": "Double glazed",
        "loft": "Yes",
        "heating": "Electric heating",
        "smart_meter": "Yes",
        "priority": "Make my home more energy efficient",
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
        "heating controller",
        "pipe insulation",
        "loft insulation",
        "draught excluder",
        "draft excluder",
        "heat retention",
        "thermal curtain",
        "hot water cylinder jacket",
        "radiator reflector",
        "thermostatic radiator valve",
    ],

    "insulation": [
        "insulation",
        "draught",
        "draft",
        "heat retention",
        "thermal curtain",
        "window insulation",
        "pipe insulation",
        "loft insulation",
        "wall insulation",
        "radiator reflector",
        "door seal",
        "window seal",
    ],

    # Strict electricity-use evidence. General heating controls,
    # radiator products and insulation terms are deliberately excluded.
    "electricity": [
        "energy monitoring",
        "power monitoring",
        "power metering",
        "electricity monitoring",
        "electricity usage",
        "electricity consumption",
        "power consumption",
        "power meter",
        "smart plug",
        "solar powered",
        "solar-powered",
        "low wattage",
        "energy monitor",
        "energy efficient",
        "energy-efficient",
        "energy saving",
        "energy-saving",
        "low energy",
        "efficient lighting",
    ],

    "water": [
        "water saving",
        "water-saving",
        "flow limiter",
        "flow limiting",
        "flow restrictor",
        "water efficient",
        "water efficiency",
        "eco flow",
        "low flow",
        "water saver",
        "cistern displacer",
        "shower regulator",
        "tap aerator",
        "water butt",
        "rainwater harvesting",
    ],

    # General energy efficiency deliberately excludes
    # water-only terms. Water products are handled
    # separately using the hot-water energy rule.
    "general_energy": [
        "energy efficient",
        "energy-saving",
        "energy saving",
        "low energy",
        "energy monitoring",
        "power monitoring",
        "power metering",
        "electricity monitoring",
        "electricity usage",
        "electricity consumption",
        "power consumption",
        "power meter",
        "solar powered",
        "solar-powered",
        "insulation",
        "thermostat",
        "led",
        "radiator reflector",
        "draught",
        "draft",
        "heat retention",
        "smart plug",
        "smart switch",
        "motion sensor",
        "pir sensor",
        "low wattage",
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

def has_relevant_keyword(product_text, priority, product_category=""):
    if priority == "Reduce heating costs":
        keywords = KEYWORDS["heating"]

    elif priority == "Improve insulation":
        keywords = KEYWORDS["insulation"]

    elif priority == "Reduce electricity usage":
        # Strict category gate: electricity recommendations must
        # come from the catalogue's relevant electricity categories.
        allowed_categories = PRIORITY_CATEGORIES[priority]
        if str(product_category).strip() not in allowed_categories:
            return False

        # LED lighting is accepted as a direct electricity-efficiency
        # signal, but only as a whole word (not a substring).
        if re.search(r"\bled\b", product_text):
            return True

        keywords = KEYWORDS["electricity"]

    elif priority == "Reduce water usage":
        keywords = KEYWORDS["water"]

    elif priority == "Make my home more energy efficient":
        general_match = any(
            keyword in product_text
            for keyword in KEYWORDS["general_energy"]
        )

        # Water-saving products only qualify here
        # when the description explicitly links them
        # to hot-water or water-heating energy savings.
        hot_water_energy_terms = [
            "hot water consumption",
            "hot-water consumption",
            "water heating energy",
            "energy used to heat water",
            "energy required to heat water",
            "water heating costs",
            "hot water energy",
            "heating water",
            "reduce energy for water heating",
            "reduces water-heating energy",
        ]

        hot_water_energy_match = any(
            term in product_text
            for term in hot_water_energy_terms
        )

        return general_match or hot_water_energy_match

    else:
        keywords = []

    # Avoid accidental matches such as finding
    # "led" inside an unrelated word.
    for keyword in keywords:
        if keyword == "led":
            if re.search(r"\bled\b", product_text):
                return True
        elif keyword in product_text:
            return True

    return False


# --------------------------------------------------
# Check renter installation barriers
# --------------------------------------------------

def has_renter_installation_barrier(product_text):
    installation_terms = [
        "permanent installation",
        "requires permanent installation",
        "structural modification",
        "structural modifications",
        "requires landlord permission",
        "loft insulation installation",
        "wall insulation installation",
        "professional installation required",
    ]

    return any(
        term in product_text
        for term in installation_terms
    )


# --------------------------------------------------
# Read and validate product price
# --------------------------------------------------

def get_product_price(product):
    try:
        price = float(product.get("price"))

        if pd.isna(price) or price < 0:
            return None

        return price

    except (TypeError, ValueError):
        return None


# --------------------------------------------------
# Calculate suitability label
# 1 = suitable
# 0 = unsuitable
# --------------------------------------------------

def calculate_suitability(household, product):
    priority = household["priority"]
    ownership = household["ownership"]

    product_text = get_product_text(product)

    # Enforce the category rule for every priority.
    # A matching keyword alone must not make a product suitable
    # when its catalogue category is not allowed for that priority.
    product_category = str(
        product.get("category_name", "")
    ).strip()

    allowed_categories = PRIORITY_CATEGORIES.get(priority, [])

    if product_category not in allowed_categories:
        return 0

    # Require product-level evidence of relevance as well.
    if not has_relevant_keyword(
        product_text,
        priority,
        product_category,
    ):
        return 0

    # Check product price against household budget.
    product_price = get_product_price(product)

    if product_price is None:
        return 0

    budget_limit = BUDGET_LIMITS.get(
        household["budget"],
        float("inf")
    )

    if product_price > budget_limit:
        return 0

    # Consider renters.
    # Reject products with explicit permanent
    # installation or structural barriers.
    if ownership.lower() == "rent":
        if has_renter_installation_barrier(product_text):
            return 0

    return 1


# --------------------------------------------------
# Generate training dataset
# --------------------------------------------------

def main():
    if not PRODUCTS_FILE.exists():
        raise FileNotFoundError(
            f"Products file not found: {PRODUCTS_FILE}"
        )

    products = pd.read_csv(PRODUCTS_FILE)

    # Use active products only when the column exists.
    if "is_active" in products.columns:
        active_values = (
            products["is_active"]
            .astype(str)
            .str.lower()
        )
        products = products[
            active_values.isin(["true", "1", "yes"])
        ].copy()

    print(f"Loaded {len(products)} active products.")
    print(f"Loaded {len(HOUSEHOLDS)} household profiles.")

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
                "product_price": product.get("price", ""),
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
    print(
        "Expected examples from current products and profiles: "
        f"{len(products) * len(HOUSEHOLDS)}"
    )

    print("\nLabel distribution:")
    print(
        training_data["suitable"]
        .value_counts()
        .sort_index()
    )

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

    print("\nExamples by priority and label:")
    print(
        training_data.groupby(
            ["priority", "suitable"]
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

    # --------------------------------------------------
    # Inspect general energy-efficiency matches
    # --------------------------------------------------

    general_energy_rows = training_data[
        (training_data["suitable"] == 1)
        & (
            training_data["priority"]
            == "Make my home more energy efficient"
        )
    ]

    print("\nGeneral energy-efficiency suitable products:")

    if not general_energy_rows.empty:
        print(
            general_energy_rows[
                [
                    "product_category",
                    "product_name",
                    "product_price",
                ]
            ]
            .drop_duplicates()
            .to_string(index=False)
        )
    else:
        print("No suitable products found for this priority.")

    print(f"\nSaved to: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()



