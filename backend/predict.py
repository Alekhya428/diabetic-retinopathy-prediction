
import os
import json
import time
import numpy as np
from PIL import Image
import tensorflow as tf
# Render CPU configuration
try:
    tf.config.set_visible_devices([], "GPU")
except RuntimeError:
    pass

tf.config.threading.set_intra_op_parallelism_threads(1)
tf.config.threading.set_inter_op_parallelism_threads(1)

BASE_DIR = os.path.dirname(
    os.path.dirname(os.path.abspath(__file__))
)

MODEL_DIR = os.path.join(BASE_DIR, "model")
MODEL_PATH = os.path.join(
    MODEL_DIR,
    "diabetic_retinopathy_mobilenetv2.keras"
)
CONFIG_PATH = os.path.join(MODEL_DIR, "class_config.json")


with open(CONFIG_PATH, "r") as f:
    config = json.load(f)


CLASS_NAMES = config["class_names"]
IMG_HEIGHT = config["image_size"][0]
IMG_WIDTH = config["image_size"][1]


print("Loading diabetic retinopathy model...", flush=True)

model_start = time.perf_counter()

model = tf.keras.models.load_model(MODEL_PATH)

model_load_time = time.perf_counter() - model_start

print(
    f"Model loaded successfully in {model_load_time:.2f} seconds.",
    flush=True
)


def preprocess_image(image_path):
    start = time.perf_counter()

    image = Image.open(image_path).convert("RGB")
    image = image.resize((IMG_WIDTH, IMG_HEIGHT))

    image_array = np.array(image, dtype=np.float32)

    image_array = (
        tf.keras.applications.mobilenet_v2
        .preprocess_input(image_array)
    )

    image_array = np.expand_dims(image_array, axis=0)

    elapsed = time.perf_counter() - start

    print(
        f"Image preprocessing time: {elapsed:.2f} seconds.",
        flush=True
    )

    return image_array


def predict_image(image_path):
    total_start = time.perf_counter()

    image_array = preprocess_image(image_path)

    prediction_start = time.perf_counter()

    print("Starting model inference...", flush=True)

    prediction_start = time.perf_counter()

    probabilities = model(
    image_array,
    training=False
    ).numpy()[0]

    prediction_time = time.perf_counter() - prediction_start

    print(
        f"Model prediction time: {prediction_time:.2f} seconds.",
        flush=True
    )

    predicted_class = int(np.argmax(probabilities))
    confidence = float(probabilities[predicted_class])

    probability_dict = {}

    for class_id in range(len(CLASS_NAMES)):
        probability_dict[CLASS_NAMES[class_id]] = float(
            probabilities[class_id]
        )

    total_time = time.perf_counter() - total_start

    print(
        f"Total image analysis time: {total_time:.2f} seconds.",
        flush=True
    )

    return {
        "predicted_class": predicted_class,
        "predicted_label": CLASS_NAMES[predicted_class],
        "confidence": confidence,
        "probabilities": probability_dict
    }
