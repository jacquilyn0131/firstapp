import requests
import time
import random

url = "http://127.0.0.1:5000/motion"

while True:

    motion = random.choice([True, False])

    payload = {
        "motion": motion
        }

    response = requests.post(url,json=payload)

    print("SEnt:", payload)
    print("Server Response:", response.json())

    time.sleep(3)
