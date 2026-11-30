import os
from datetime import datetime
from flask import Flask, send_from_directory, request, jsonify

app = Flask(__name__, static_folder=".")
learning_events = []


@app.route("/")
def index():
    return send_from_directory(".", "index.html")


@app.route("/<path:path>")
def static_files(path):
    return send_from_directory(".", path)


@app.route("/api/ping", methods=["GET"])
def ping():
    return jsonify({"status": "ok", "service": "yatai-ramen-jp"})


@app.route("/api/log", methods=["POST"])
def log_event():
    data = request.get_json(silent=True) or {}
    learning_events.append({
        "time": datetime.utcnow().isoformat(),
        "question": str(data.get("question", ""))[:100],
        "correct": bool(data.get("correct", False))
    })
    return jsonify({"recorded": True, "total": len(learning_events)})


@app.route("/api/stats", methods=["GET"])
def stats():
    total = len(learning_events)
    correct = sum(1 for e in learning_events if e["correct"])
    acc = round((correct / total) * 100, 1) if total > 0 else 0
    return jsonify({"total_attempts": total, "correct": correct, "accuracy": acc})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)