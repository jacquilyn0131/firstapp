const { SerialPort } = require("serialport");
const { ReadlineParser } = require("@serialport/parser-readline");
const axios = require("axios");

const port = new SerialPort({
  path: "/dev/cu.usbserial-1460" ,
  baudRate: 9600,
});

const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

parser.on("data", async (data) => {

  console.log("Arduino:", data);

  if (data.trim() === "MOTION DETECTED") {

    try {

      await axios.post("http://localhost:5000/motion", {
        motion: true,
        time: new Date()
      });

      console.log("Motion sent to backend");

    } catch (err) {

      console.log("Error sending to backend");

    }

  }

});