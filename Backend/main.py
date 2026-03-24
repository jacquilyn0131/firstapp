from flask import Flask, request, jsonify
from flask_socketio import SocketIO
from flask_cors import CORS
import pymysql
import time

app = Flask(__name__)
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

db = pymysql.connect(
    host="localhost",
    user="root",
    password="Celiz0131@",
    database="motionguard_db",
    cursorclass=pymysql.cursors.Cursor,
    autocommit=True
)

ALARM_ENABLED = True
last_trigger_time = 0
cooldown = 3  
MOTION_DISPLAY_TIME = 4

def load_alarm_state():
    """Safely load alarm status from DB, default to False if not found."""
    global ALARM_ENABLED
    try:
        cur = db.cursor()
        cur.execute("SELECT status FROM alarm_settings WHERE id = 1")
        result = cur.fetchone()
        if result is not None:
            ALARM_ENABLED = bool(result[0])
        else:
            ALARM_ENABLED = False
        cur.close()
    except Exception as e:
        print("Error loading alarm:", e)
        ALARM_ENABLED = False

load_alarm_state()

def update_alarm_status(status: bool):
    global ALARM_ENABLED
    try:
        cur = db.cursor()
        cur.execute("UPDATE alarm_settings SET status = %s WHERE id = 1", (int(status),))
        db.commit()
        ALARM_ENABLED = status
        socketio.emit("alarm_status", {"alarm": ALARM_ENABLED})
    except Exception as e:
        db.rollback()
        print("Failed to update alarm:", e)
        raise
    finally:
        cur.close()

@app.route("/motion", methods=["POST"])
def motion():
    global ALARM_ENABLED, last_trigger_time
    current_time = time.time()
    
    if current_time - last_trigger_time < cooldown:
        return jsonify({"message": "Cooldown active", "alarm": ALARM_ENABLED})

    data = request.json
    motion_detected = bool(data.get("motion", False))
    last_trigger_time = current_time

    if motion_detected:
        try:
            cur = db.cursor()
            cur.execute("INSERT INTO motion_logs (motion_detected) VALUES (%s)", (1,))
            cur.close()
        except Exception as e:
            print("DB Error:", e)

        socketio.emit("motion_alert", {"motion": True, "alarm": ALARM_ENABLED})

        def reset_ui():
            time.sleep(MOTION_DISPLAY_TIME)
            socketio.emit("motion_alert", {"motion": False, "alarm": ALARM_ENABLED})
        
        socketio.start_background_task(reset_ui)

    return jsonify({"message": "Motion recorded", "alarm": ALARM_ENABLED})

@app.route("/history", methods=["GET"])
def history():
    try:
        cur = db.cursor()
        cur.execute("SELECT id, motion_detected, detected_at FROM motion_logs ORDER BY detected_at DESC LIMIT 50")
        rows = cur.fetchall()
        cur.close()
       
        data = [{"id": r[0], "motion": bool(r[1]), "timestamp": str(r[2])} for r in rows]
        return jsonify(data)
    except Exception as e:
        print("DB Error:", e)
        return jsonify([])

@app.route("/history/<int:log_id>", methods=["DELETE"])
def delete_history(log_id):
    try:
        cur = db.cursor()
        cur.execute("DELETE FROM motion_logs WHERE id = %s", (log_id,))
        cur.close()
        return jsonify({"success": True}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/alarm", methods=["POST"])
def toggle_alarm_http():
    data = request.json
    status = bool(data.get("alarm", True))
    try:
        update_alarm_status(status)
        return jsonify({"alarm": ALARM_ENABLED})
    except:
        return jsonify({"error": "Failed to update"}), 500

@socketio.on("toggle_alarm")
def handle_toggle_alarm(data):
    status = bool(data.get("alarm", True))
    try:
        update_alarm_status(status)
    except:
        pass 

if __name__ == "__main__":
    socketio.run(app, host="0.0.0.0", port=5000, debug=True)