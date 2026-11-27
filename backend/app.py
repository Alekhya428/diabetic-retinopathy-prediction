import os
from dotenv import load_dotenv

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename

from predict import predict_image
from auth_routes import auth_bp, init_auth_db


app = Flask(
    __name__,
    static_folder=os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "frontend"
    ),
    static_url_path=""
)
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

app.config["SECRET_KEY"] = os.getenv(
    "SECRET_KEY",
    "local-development-only-change-this-secret"
)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

CORS(app)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(BASE_DIR)

UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
SAMPLE_FOLDER = os.path.join(
    PROJECT_DIR, "test_images", "samples"
)

SAMPLE_CLASSES = {
    "No_DR",
    "Mild",
    "Moderate",
    "Severe",
    "Proliferative_DR"
}

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg"}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Initialize the local user database.
init_auth_db()

# Register authentication endpoints.
app.register_blueprint(auth_bp)
# Serve the frontend homepage.
@app.route("/", methods=["GET"])
def home():
    return app.send_static_file("index.html")


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "message": "Diabetic Retinopathy API is running"
    })


@app.route("/api/samples/<category>/<filename>", methods=["GET"])
def get_sample_image(category, filename):
    if category not in SAMPLE_CLASSES:
        return jsonify({
            "error": "Invalid sample category"
        }), 404

    if (
        not filename.lower().endswith((".png", ".jpg", ".jpeg"))
        or os.path.basename(filename) != filename
    ):
        return jsonify({
            "error": "Invalid image filename"
        }), 400

    folder = os.path.join(SAMPLE_FOLDER, category)

    if not os.path.isfile(os.path.join(folder, filename)):
        return jsonify({
            "error": "Sample image not found"
        }), 404

    return send_from_directory(folder, filename)


def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


@app.route("/api/predict", methods=["POST"])
def predict():
    if "image" not in request.files:
        return jsonify({
            "success": False,
            "error": "No image uploaded."
        }), 400

    file = request.files["image"]

    if file.filename == "":
        return jsonify({
            "success": False,
            "error": "No file selected."
        }), 400

    if not allowed_file(file.filename):
        return jsonify({
            "success": False,
            "error": "Only PNG, JPG and JPEG images are allowed."
        }), 400

    filename = secure_filename(file.filename)

    if not filename:
        return jsonify({
            "success": False,
            "error": "Invalid filename."
        }), 400

    file_path = os.path.join(UPLOAD_FOLDER, filename)

    try:
        file.save(file_path)
        result = predict_image(file_path)

        return jsonify({
            "success": True,
            "result": result
        })

    except Exception:
        app.logger.exception("Image prediction failed.")
        return jsonify({
            "success": False,
            "error": "Could not analyze this image. Please try another image."
        }), 500

    finally:
        if os.path.exists(file_path):
            os.remove(file_path)


if __name__ == "__main__":
    app.run(
    host="0.0.0.0",
    port=int(os.environ.get("PORT", 5000)),
    debug=False
)