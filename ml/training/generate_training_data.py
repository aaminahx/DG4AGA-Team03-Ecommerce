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


# The supplied products.csv stores category_id rather than category_name.
# Map the category IDs in this catalogue to the names used by the rules below.
CATEGORY_ID_TO_NAME = {
    "0d6b28e8-258f-4680-a082-8f3d81b7b17a": "Lighting",
    "7854b0a8-0442-4b1c-ad7e-9c37d6c22b71": "Heating & Insulation",
    "f7514927-e5df-420f-818e-88d7a408e594": "Smart Energy",
    "fac9f18b-afb7-4def-ab4f-aa9f5112a86d": "Water Saving",
    "fcbdccb9-c01e-44f3-95d3-1ca51b15e6d5": "Kitchen Appliances",
}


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
# Check whether product matches household characteristics
# --------------------------------------------------

def matches_household_context(household, product_text):
    """
    Reject products that clearly do not fit the household's
    insulation, windows, loft or explicitly stated heating setup.

    The quiz's loft answer is interpreted as whether loft insulation
    is present: "No" means a loft exists but is not insulated;
    "Not applicable" means there is no relevant loft space.
    """

    insulation = str(household.get("insulation", "")).strip().lower()
    windows = str(household.get("windows", "")).strip().lower()
    loft = str(household.get("loft", "")).strip().lower()
    heating = str(household.get("heating", "")).strip().lower()
    text = str(product_text).lower()

    # Normalise common answer variants.
    poor_insulation = insulation in {
        "poor",
        "poorly insulated",
        "very poor",
    }
    single_glazed = windows in {"single glazed", "single-glazed"}
    triple_glazed = windows in {
        "triple glazed",
        "triple-glazed",
        "triple glazing",
    }
    loft_not_applicable = loft in {
        "not applicable",
        "n/a",
        "no loft",
        "does not have a loft",
    }
    loft_not_insulated = loft in {"no", "not insulated"}

    # Products that specifically require a loft or attic space.
    attic_access_terms = [
        "attic ladder",
        "attic stair",
        "attic hatch",
        "loft hatch",
        "loft access",
    ]
    is_attic_access_product = any(
        term in text for term in attic_access_terms
    )

    if is_attic_access_product and loft_not_applicable:
        return False

    # Loft-roll / loft-insulation materials are relevant when the
    # household says its loft is not insulated. "Not applicable"
    # is handled separately because there is no loft to insulate.
    loft_insulation_terms = [
        "loft insulation",
        "loft roll",
        "attic insulation",
        "loft insulation roll",
        "mineral wool",
        "ceiling joist insulation",
    ]
    is_loft_insulation_material = any(
        term in text for term in loft_insulation_terms
    )

    if is_loft_insulation_material and not (
        loft_not_insulated or (poor_insulation and not loft_not_applicable)
    ):
        return False

    # Identify products that reduce draughts or improve insulation.
    # Include product wording used in the supplied catalogue, such as
    # "pile tape draught seal".
    insulation_product_terms = [
        "insulation",
        "draught excluder",
        "draft excluder",
        "draught proof",
        "draft proof",
        "draught seal",
        "draft seal",
        "pile tape",
        "weatherstrip",
        "weather strip",
        "brush seal",
        "gap seal",
        "thermal curtain",
        "heat retention",
        "radiator reflector",
        "door seal",
        "window seal",
        "window insulation",
        "pipe insulation",
    ]
    is_insulation_product = any(
        term in text for term in insulation_product_terms
    )

    # Only label these products suitable where the answers show a
    # plausible heat-loss problem. "Average" by itself is not enough.
    has_insulation_issue = (
        poor_insulation
        or single_glazed
        or loft_not_insulated
    )

    if is_insulation_product and not has_insulation_issue:
        return False

    # Window insulation film/seals are not recommended for triple-
    # glazed windows under this conservative rule.
    window_product_terms = [
        "window insulation",
        "window insulation film",
        "window insulating film",
        "window seal",
        "window sealing",
    ]
    is_window_product = any(
        term in text for term in window_product_terms
    )

    if is_window_product and triple_glazed:
        return False

    # Enforce heating compatibility only when the product text makes
    # an explicit exclusive requirement. Generic "boiler" or
    # "thermostat" wording is not enough to infer compatibility.
    gas_only_terms = [
        "gas boiler only",
        "only compatible with gas boilers",
        "for gas boilers only",
        "gas heating systems only",
    ]
    heat_pump_only_terms = [
        "heat pump only",
        "only compatible with heat pumps",
        "for heat pumps only",
        "heat pump systems only",
    ]

    requires_gas_only = any(term in text for term in gas_only_terms)
    requires_heat_pump_only = any(
        term in text for term in heat_pump_only_terms
    )

    household_has_gas = "gas" in heating
    household_has_heat_pump = "heat pump" in heating

    if requires_gas_only and not household_has_gas:
        return False

    if requires_heat_pump_only and not household_has_heat_pump:
        return False

    return True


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

    # Check whether the product also fits the household's
    # insulation, windows, loft and heating-system answers.
    if not matches_household_context(household, product_text):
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

    # Resolve category names from category_id when category_name is absent.
    # This matches the structure of the supplied products.csv.
    if "category_name" not in products.columns:
        if "category_id" not in products.columns:
            raise ValueError(
                "Products file must contain either category_name or category_id."
            )

        products["category_name"] = (
            products["category_id"]
            .astype(str)
            .map(CATEGORY_ID_TO_NAME)
            .fillna("")
        )

        unknown_categories = sorted(
            products.loc[
                products["category_name"] == "", "category_id"
            ].dropna().astype(str).unique().tolist()
        )

        if unknown_categories:
            print(
                "Warning: category names could not be mapped for category IDs: "
                + ", ".join(unknown_categories)
            )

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

    