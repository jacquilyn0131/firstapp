import requests
import time
import random

url = "http://127.0.0.1:5000/motion"

while True:
    try:
        motion = random.choices([True, False], weights=[1, 4])[0]

        if motion:
            payload = {"motion": True}
            response = requests.post(url, json=payload)

            print("MOTION DETECTED!")
            print("Server Response:", response.json())

    except Exception as e:
        print("Error:", e)

    time.sleep(2)