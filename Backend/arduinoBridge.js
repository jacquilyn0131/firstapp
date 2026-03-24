const { SerialPort } = require("serialport");
const { ReadlineParser } = require("@serialport/parser-readline");
const axios = require("axios");

const ARDUINO_PORT = "COM3"; 
const BACKEND_URL = "http://10.76.152.100:5000/motion";

const port = new SerialPort({ path: ARDUINO_PORT, baudRate: 9600 });
const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

let lastSent = 0;
const COOLDOWN = 3000;

port.on("open", () => console.log("Serial connected:", ARDUINO_PORT));
port.on("error", (err) => console.error("Serial Error:", err.message));

parser.on("data", async (data) => {
  const cleanData = data.toString().trim();
  console.log("Arduino:", cleanData);

  if (cleanData === "MOTION DETECTED") {
    const now = Date.now();
    if (now - lastSent > COOLDOWN) {
      lastSent = now;
      try {
        await axios.post(BACKEND_URL, { motion: true, time: new Date().toISOString() });
        console.log("Motion sent to backend");
      } catch (err) {
        console.error("HTTP Error:", err.message);
      }
    }
  }
});