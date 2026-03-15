from flask import Flask, request, jsonify
from flask_socketio import SocketIO
from flask_mysqldb import MySQL

app = Flask(__name__)

app.config['MYSQL_HOST'] = 'localhost'
app.config['MYSQL_USER'] = 'root'
app.config['MYSQL_PASSWORD'] = 'Celiz0131@'  
app.config['MYSQL_DB'] = 'motionguard_db'

mysql = MySQL(app)

socketio = SocketIO(app)

ALARM_ENABLED = True

@app.route("/motion", methods=["POST"])
def motion():
    global ALARM_ENABLED
    data = request.json
    motion_detected = data.get("motion", False)

    print("Motion received:", motion_detected)

    cur = mysql.connection.cursor()
    cur.execute("INSERT INTO motion_logs (motion_detected) VALUES (%s)", (motion_detected,))
    mysql.connection.commit()
    cur.close()

    socketio.emit("motion_alert", {"motion": motion_detected, "alarm": ALARM_ENABLED})

    return jsonify({"message": "Motion recorded", "alarm": ALARM_ENABLED})


@app.route("/history", methods=["GET"])
def history():
    cur = mysql.connection.cursor()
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