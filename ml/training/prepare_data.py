
import pandas as pd
from pathlib import Path

DATA_DIR = Path("ml/data")

# Load Supabase exports
products = pd.read_csv(DATA_DIR / "products_rows.csv")
categories = pd.read_csv(DATA_DIR / "categories_rows.csv")

# Join products to category names
products = products.merge(
    categories[["id", "name"]],
    left_on="category_id",
    right_on="id",
    how="left",
    suffixes=("", "_category")
)

# Keep active products
products = products[
    products["is_active"].astype(str).str.lower() == "true"
].copy()

# Rename category column
products = products.rename(
    columns={"name_category": "category_name"}
)

# Select relevant fields
columns = [
    "id",
    "name",
    "description",
    "price",
    "category_name",
    "product_type",
    "specifications",
    "energy_saving",
    "drawbacks",
    "is_active",
]

products = products[columns].copy()

# Handle missing text values
text_columns = [
    "name",
    "description",
    "category_name",
    "product_type",
    "specifications",
    "energy_saving",
    "drawbacks",
]

for column in text_columns:
    products[column] = products[column].fillna("")

# Ensure prices are numeric
products["price"] = pd.to_numeric(
    products["price"],
    errors="coerce"
).fillna(0)

# Save prepared products
products.to_csv(
    DATA_DIR / "products.csv",
    index=False
)

print(f"Prepared {len(products)} active products.")
print("\nProducts by category:")
print(products["category_name"].value_counts())
print("\nSaved ml/data/products.csv")

 