
import pandas as pd
import joblib

from pathlib import Path

from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    accuracy_score,
)
from sklearn.model_selection import GroupShuffleSplit
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


# --------------------------------------------------
# 1. File paths
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = BASE_DIR / "data"
MODEL_DIR = BASE_DIR / "models"

DATA_FILE = DATA_DIR / "training_pairs.csv"
MODEL_FILE = MODEL_DIR / "suitability_model.joblib"
FALSE_POSITIVES_FILE = DATA_DIR / "false_positives.csv"
FALSE_NEGATIVES_FILE = DATA_DIR / "false_negatives.csv"


# --------------------------------------------------
# 2. Load dataset
# --------------------------------------------------

if not DATA_FILE.exists():
    raise FileNotFoundError(
        f"Training data not found: {DATA_FILE}"
    )

df = pd.read_csv(DATA_FILE)

print("=" * 55)
print("ECOHOME PRODUCT SUITABILITY NEURAL NETWORK")
print("=" * 55)

print(f"\nLoaded training data: {len(df)} examples")

if df.empty:
    raise ValueError("The training dataset is empty.")

if df["suitable"].nunique() < 2:
    raise ValueError(
        "The dataset must contain both suitable and unsuitable examples."
    )


# --------------------------------------------------
# 3. Prepare product text
# --------------------------------------------------

text_columns = [
    "product_name",
    "product_description",
    "product_type",
    "product_specifications",
    "product_energy_saving",
]

for column in text_columns:
    if column not in df.columns:
        df[column] = ""

df["product_text"] = (
    df[text_columns]
    .fillna("")
    .astype(str)
    .agg(" ".join, axis=1)
)


# --------------------------------------------------
# 4. Select model features
# --------------------------------------------------

categorical_features = [
    "property",
    "people",
    "ownership",
    "insulation",
    "windows",
    "loft",
    "heating",
    "smart_meter",
    "priority",
    "budget",
    "product_category",
]

numeric_features = [
    "product_price",
]

for column in categorical_features:
    if column not in df.columns:
        df[column] = "Unknown"

for column in numeric_features:
    if column not in df.columns:
        df[column] = 0

df[numeric_features] = df[numeric_features].apply(
    pd.to_numeric,
    errors="coerce",
)

X = df[
    categorical_features
    + numeric_features
    + ["product_text"]
]

y = df["suitable"].astype(int)


# --------------------------------------------------
# 5. Split by household
# --------------------------------------------------
# Keep all rows for a household together so the model
# is evaluated on household profiles it did not train on.

splitter = GroupShuffleSplit(
    n_splits=1,
    test_size=0.25,
    random_state=42,
)

train_indices, test_indices = next(
    splitter.split(
        X,
        y,
        groups=df["household_id"],
    )
)

X_train = X.iloc[train_indices].copy()
X_test = X.iloc[test_indices].copy()

y_train = y.iloc[train_indices].copy()
y_test = y.iloc[test_indices].copy()

print("\nTraining households:")
print(
    sorted(
        df.iloc[train_indices]["household_id"].unique()
    )
)

print("\nTesting households:")
print(
    sorted(
        df.iloc[test_indices]["household_id"].unique()
    )
)

print(f"\nTraining examples: {len(X_train)}")
print(f"Testing examples: {len(X_test)}")


# --------------------------------------------------
# 6. Preprocessing
# --------------------------------------------------

preprocessor = ColumnTransformer(
    transformers=[
        (
            "categorical",
            OneHotEncoder(handle_unknown="ignore"),
            categorical_features,
        ),
        (
            "numeric",
            Pipeline([
                (
                    "imputer",
                    SimpleImputer(strategy="median"),
                ),
                (
                    "scaler",
                    StandardScaler(),
                ),
            ]),
            numeric_features,
        ),
        (
            "text",
            TfidfVectorizer(
                max_features=300,
                ngram_range=(1, 2),
                min_df=2,
            ),
            "product_text",
        ),
    ]
)


# --------------------------------------------------
# 7. Define neural network
# --------------------------------------------------

neural_network = MLPClassifier(
    hidden_layer_sizes=(16,),
    activation="relu",
    solver="adam",
    alpha=0.05,
    learning_rate_init=0.001,
    max_iter=500,
    early_stopping=False,
    random_state=42,
)

model = Pipeline([
    ("preprocessor", preprocessor),
    ("classifier", neural_network),
])


# --------------------------------------------------
# 8. Balance training examples
# --------------------------------------------------
# Oversample suitable examples in the training set only.
# The test set remains unchanged.

train_data = X_train.copy()
train_data["target"] = y_train.values

majority = train_data[
    train_data["target"] == 0
]

minority = train_data[
    train_data["target"] == 1
]

if len(minority) == 0 or len(majority) == 0:
    raise ValueError(
        "Both classes must be present in the training set."
    )

minority_balanced = minority.sample(
    n=len(majority),
    replace=True,
    random_state=42,
)

balanced_data = pd.concat(
    [majority, minority_balanced],
    ignore_index=True,
)

balanced_data = balanced_data.sample(
    frac=1,
    random_state=42,
)

X_balanced = balanced_data.drop(
    columns=["target"]
)

y_balanced = balanced_data["target"]

print("\nTraining class distribution before balancing:")
print(y_train.value_counts())

print("\nTraining class distribution after balancing:")
print(y_balanced.value_counts())


# --------------------------------------------------
# 9. Train neural network
# --------------------------------------------------

print("\nTraining neural network...")

model.fit(
    X_balanced,
    y_balanced,
)

print("Training completed successfully.")


# --------------------------------------------------
# 10. Evaluate model
# --------------------------------------------------

print("\n" + "=" * 55)
print("MODEL EVALUATION")
print("=" * 55)

predictions = model.predict(X_test)

print("\nConfusion matrix:")
print(confusion_matrix(y_test, predictions))

print("\nClassification report:")
print(
    classification_report(
        y_test,
        predictions,
        labels=[0, 1],
        target_names=[
            "Unsuitable",
            "Suitable",
        ],
        zero_division=0,
    )
)

accuracy = accuracy_score(
    y_test,
    predictions,
)

print(f"\nOverall accuracy: {accuracy:.2%}")


# --------------------------------------------------
# 11. Inspect incorrect predictions
# --------------------------------------------------
# False positive: actual label is unsuitable (0),
# but the model predicted suitable (1).
#
# False negative: actual label is suitable (1),
# but the model predicted unsuitable (0).

test_results = df.iloc[test_indices].copy()

test_results["actual_suitable"] = y_test.to_numpy()
test_results["predicted_suitable"] = predictions

report_columns = [
    "household_id",
    "property",
    "people",
    "ownership",
    "insulation",
    "heating",
    "priority",
    "budget",
    "product_id",
    "product_name",
    "product_category",
    "product_price",
    "product_type",
    "product_description",
    "product_specifications",
    "product_energy_saving",
    "product_drawbacks",
    "actual_suitable",
    "predicted_suitable",
]

# Keep only columns that exist in the dataset.
report_columns = [
    column
    for column in report_columns
    if column in test_results.columns
]

false_positives = test_results[
    (test_results["actual_suitable"] == 0)
    & (test_results["predicted_suitable"] == 1)
][report_columns].copy()

false_negatives = test_results[
    (test_results["actual_suitable"] == 1)
    & (test_results["predicted_suitable"] == 0)
][report_columns].copy()

print("\n" + "=" * 55)
print(f"FALSE POSITIVES: {len(false_positives)}")
print("Predicted suitable, but the generated label says unsuitable")
print("=" * 55)

if false_positives.empty:
    print("No false positives in this test split.")
else:
    print(
        false_positives[
            [
                column
                for column in [
                    "household_id",
                    "priority",
                    "budget",
                    "product_name",
                    "product_category",
                    "product_price",
                ]
                if column in false_positives.columns
            ]
        ].to_string(index=False)
    )

    false_positives.to_csv(
        FALSE_POSITIVES_FILE,
        index=False,
    )
    print(f"\nFull false-positive details saved to: {FALSE_POSITIVES_FILE}")


print("\n" + "=" * 55)
print(f"FALSE NEGATIVES: {len(false_negatives)}")
print("Predicted unsuitable, but the generated label says suitable")
print("=" * 55)

if false_negatives.empty:
    print("No false negatives in this test split.")
else:
    print(
        false_negatives[
            [
                column
                for column in [
                    "household_id",
                    "priority",
                    "budget",
                    "product_name",
                    "product_category",
                    "product_price",
                ]
                if column in false_negatives.columns
            ]
        ].to_string(index=False)
    )

    false_negatives.to_csv(
        FALSE_NEGATIVES_FILE,
        index=False,
    )
    print(f"\nFull false-negative details saved to: {FALSE_NEGATIVES_FILE}")


# --------------------------------------------------
# 12. Save trained model
# --------------------------------------------------

MODEL_DIR.mkdir(
    parents=True,
    exist_ok=True,
)

joblib.dump(
    model,
    MODEL_FILE,
)

print("\n" + "=" * 55)
print("TRAINING COMPLETE")
print("=" * 55)

print("\nModel saved successfully:")
print(MODEL_FILE)



