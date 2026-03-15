import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View, Button, FlatList } from "react-native";
import { io, Socket } from "socket.io-client";

const SERVER_URL = "http://10.76.152.100:5000"; 

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [motion, setMotion] = useState(false);
  const [alarm, setAlarm] = useState(true);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    const newSocket = io(SERVER_URL, {
      transports: ["websocket"],
    });

    setSocket(newSocket);

    newSocket.on("connect", () => {
      console.log("Connected to server");
    });

    newSocket.on("motion_alert", (data) => {
      console.log("Motion event:", data);
      setMotion(data.motion);
      setAlarm(data.alarm);
      fetchHistory();
    });

    newSocket.on("alarm_status", (data) => {
      setAlarm(data.alarm);
    });

    fetchHistory();

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/history`);
      const data = await res.json();
      setHistory(data);
    } catch (err) {
      console.log("Error fetching history", err);
    }
  };

  const toggleAlarm = () => {
    if (!socket) return;

    socket.emit("toggle_alarm", {
      alarm: !alarm,
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>MotionGuard</Text>

      <Text style={styles.status}>
        Motion: {motion ? "🚨 Detected" : "✅ No Motion"}
      </Text>

      <Text style={styles.status}>
        Alarm: {alarm ? "🔊 ON" : "🔇 OFF"}
      </Text>

      <Button
        title={alarm ? "Disable Alarm" : "Enable Alarm"}
        onPress={toggleAlarm}
      />

      <Text style={styles.historyTitle}>History</Text>

      <FlatList
        data={history}
        keyExtractor={(item, index) => index.toString()}
        renderItem={({ item }) => (
          <Text style={styles.historyItem}>
            {item.motion ? "Motion" : "No Motion"} - {item.time}
          </Text>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 25,
    marginTop: 50,
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 20,
  },

  status: {
    fontSize: 18,
    marginBottom: 10,
  },

  historyTitle: {
    fontSize: 20,
    marginTop: 30,
    fontWeight: "bold",
  },

  historyItem: {
    fontSize: 16,
    paddingVertical: 5,
  },
});