import os
import json
import numpy as np
from PIL import Image
import tensorflow as tf


BASE_DIR = os.path.dirname(
    os.path.dirname(
        os.path.abspath(__file__)
    )
)

MODEL_DIR = os.path.join(
    BASE_DIR,
    "model"
)

MODEL_PATH = os.path.join(
    MODEL_DIR,
    "diabetic_retinopathy_mobilenetv2.keras"
)

CONFIG_PATH = os.path.join(
    MODEL_DIR,
    "class_config.json"
)


with open(CONFIG_PATH, "r") as f:
    config = json.load(f)


CLASS_NAMES = config["class_names"]

IMG_HEIGHT = config["image_size"][0]
IMG_WIDTH = config["image_size"][1]


print("Loading diabetic retinopathy model...")

model = tf.keras.models.load_model(MODEL_PATH)

print("Model loaded successfully.")


def preprocess_image(image_path):

    image = Image.open(image_path).convert("RGB")

    image = image.resize(
        (IMG_WIDTH, IMG_HEIGHT)
    )

    image_array = np.array(
        image,
        dtype=np.float32
    )

    image_array = (
        tf.keras.applications.mobilenet_v2
        .preprocess_input(image_array)
    )

    image_array = np.expand_dims(
        image_array,
        axis=0
    )

    return image_array


def predict_image(image_path):

    image_array = preprocess_image(
        image_path
    )

    probabilities = model.predict(
        image_array,
        verbose=0
    )[0]

    predicted_class = int(
        np.argmax(probabilities)
    )

    confidence = float(
        probabilities[predicted_class]
    )

    probability_dict = {}

    for class_id in range(
        len(CLASS_NAMES)
    ):

        probability_dict[
            CLASS_NAMES[class_id]
        ] = float(
            probabilities[class_id]
        )

    return {
        "predicted_class": predicted_class,
        "predicted_label": CLASS_NAMES[
            predicted_class
        ],
        "confidence": confidence,
        "probabilities": probability_dict
    }