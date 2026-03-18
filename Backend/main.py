import pymysql

from flask import Flask, request, jsonify
from flask_socketio import SocketIO

app = Flask(__name__)

db = pymysql.connect(
    host="localhost",
    user="root",
    password="",
    database="motionguard_db",
    cursorclass=pymysql.cursors.Cursor,
    autocommit=True
)

socketio = SocketIO(app)

ALARM_ENABLED = True

last_trigger_time = 0
cooldown = 3  

@app.route("/motion", methods=["POST"])
def motion():
    global ALARM_ENABLED, last_trigger_time

    import time
    current_time = time.time()

    if current_time - last_trigger_time < cooldown:
        return jsonify({"message": "Ignored (cooldown)", "alarm": ALARM_ENABLED})

    last_trigger_time = current_time

    data = request.json
    motion_detected = data.get("motion", False)

    print("Motion received:", motion_detected)

    cur = db.cursor()
    cur.execute("INSERT INTO motion_logs (motion_detected) VALUES (%s)", (motion_detected,))
    db.commit()
    cur.close()

    socketio.emit("motion_alert", {"motion": motion_detected, "alarm": ALARM_ENABLED})

    return jsonify({"message": "Motion recorded", "alarm": ALARM_ENABLED})


@app.route("/history", methods=["GET"])
def history():
    cur = db.cursor()
    cur.execute("SELECT motion_detected, detected_at FROM motion_logs ORDER BY detected_at DESC")
    rows = cur.fetchall()
    cur.close()

    data = [{"motion": r[0], "time": str(r[1])} for r in rows]
    return jsonify(data)


@app.route("/alarm", methods=["POST"])
def toggle_alarm_http():
    global ALARM_ENABLED
    data = request.json
    ALARM_ENABLED = bool(data.get("alarm", True))
    socketio.emit("alarm_status", {"alarm": ALARM_ENABLED})
    return jsonify({"alarm": ALARM_ENABLED})


@app.route("/alarm", methods=["GET"])
def get_alarm_http():
    return jsonify({"alarm": ALARM_ENABLED})


@socketio.on("connect")
def connect():
    print("Client connected")


@socketio.on("disconnect")
def disconnect():
    print("Client disconnected")


@socketio.on("toggle_alarm")
def handle_toggle_alarm(data):
    global ALARM_ENABLED
    ALARM_ENABLED = bool(data.get("alarm", True))
    socketio.emit("alarm_status", {"alarm": ALARM_ENABLED})


if __name__ == "__main__":
    socketio.run(app, host="0.0.0.0", port=5000, debug=True)