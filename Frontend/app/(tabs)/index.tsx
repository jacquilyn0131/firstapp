import React, { useEffect, useState, useRef } from "react";
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  FlatList, 
  SafeAreaView, 
  ScrollView,
  LogBox,
  StatusBar
} from "react-native";
import { Alert } from "react-native";
import { Audio } from "expo-av";
import { io, Socket } from "socket.io-client";
import { Platform } from "react-native";

LogBox.ignoreLogs(['[expo-av]', 'SafeAreaView has been deprecated']);

const SERVER_URL = "http://10.76.152.100:5000";

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [motion, setMotion] = useState(false);
  const [alarm, setAlarm] = useState(true);
  const [history, setHistory] = useState<any[]>([]);

  const soundRef = useRef<Audio.Sound | null>(null);
  const isPlayingRef = useRef(false);

  const playContinuousAlarm = async () => {
    if (isPlayingRef.current) return;
    try {
      const { sound } = await Audio.Sound.createAsync(
        require("../assets/alarm.mp3"),
        { shouldPlay: true, isLooping: true }
      );
      soundRef.current = sound;
      isPlayingRef.current = true;
    } catch (err) {
      console.log("Audio play error:", err);
    }
  };

  const stopAlarm = async () => {
    try {
      if (soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    } catch (err) {
      console.log("Audio stop error:", err);
    } finally {
      isPlayingRef.current = false;
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${SERVER_URL}/history`);
      const data = await res.json();
      setHistory(data);
    } catch (err) {
      console.log("Fetch error:", err);
    }
  };

  const deleteHistory = async (id: number) => {
    try {
      await fetch(`${SERVER_URL}/history/${id}`, { method: "DELETE" });
      setHistory(prev => prev.filter(item => item.id !== id));
    } catch (err) {
      console.log("Failed to delete log:", err);
    }
  };

  const confirmDelete = (id: number) => {
    Alert.alert(
      "Delete Log",
      "Are you sure you want to delete this?",
      [
        { 
          text: "Cancel", 
          style: "cancel", 
          onPress: () => Alert.alert("Cancelled", "Deletion canceled") 
        },
        { 
          text: "Delete", 
          style: "destructive", 
          onPress: () => deleteHistory(id) 
        },
      ]
    );
  };

  const toggleAlarm = async () => {
    if (!socket) return;
    const newAlarmState = !alarm;
    
    socket.emit("toggle_alarm", { alarm: newAlarmState });

    await fetch(`${SERVER_URL}/alarm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alarm: newAlarmState }),
    });
  };

  useEffect(() => {
    const newSocket = io(SERVER_URL, { transports: ["websocket"] });
    setSocket(newSocket);
    fetchHistory();

    newSocket.on("motion_alert", async (data: any) => {
      setMotion(data.motion);
      setAlarm(data.alarm);
      
      if (data.motion && data.alarm) {
        await playContinuousAlarm();
      } else {
        await stopAlarm();
      }
      fetchHistory();
    });

    newSocket.on("alarm_status", async (data: any) => {
      setAlarm(data.alarm);
      if (!data.alarm) await stopAlarm();
    });

    return () => {
      newSocket.disconnect();
      stopAlarm();
    };
  }, []);

  const renderLogItem = ({ item }: { item: any }) => (
    <View style={styles.tableRow}>
      <View style={{ flex: 2 }}>
        <Text style={styles.rowTextBold}>{item.motion ? 'Motion Detected' : 'System Event'}</Text>
        <Text style={styles.rowSubText}>{item.timestamp}</Text>
      </View>
      <TouchableOpacity onPress={() => confirmDelete(item.id)} style={styles.deleteBtn}>
        <Text style={styles.deleteText}>DELETE</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <ScrollView stickyHeaderIndices={[0]}>
        
        <View style={styles.header}>
          <Text style={styles.headerTitle}>MotionGuard Live</Text>
          <View style={styles.statusIndicator}>
            <View style={[styles.dot, { backgroundColor: socket?.connected ? '#28a745' : '#dc3545' }]} />
            <Text style={styles.headerSubtitle}>{socket?.connected ? 'Connected' : 'Offline'}</Text>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { borderLeftColor: motion ? '#dc3545' : '#28a745' }]}>
            <Text style={styles.statLabel}>Motion Status</Text>
            <Text style={[styles.statValue, { color: motion ? '#dc3545' : '#28a745' }]}>
              {motion ? 'DETECTED' : 'CLEAR'}
            </Text>
          </View>

          <View style={[styles.statCard, { borderLeftColor: '#f39c12' }]}>
            <Text style={styles.statLabel}>Alarm System</Text>
            <Text style={[styles.statValue, { color: '#f39c12' }]}>
              {alarm ? 'ARMED' : 'DISARMED'}
            </Text>
          </View>
        </View>

        <TouchableOpacity 
          style={[styles.actionButton, { backgroundColor: alarm ? '#dc3545' : '#28a745' }]} 
          onPress={toggleAlarm}
        >
          <Text style={styles.actionButtonText}>
            {alarm ? 'DISABLE ALARM' : 'ENABLE ALARM'}
          </Text>
        </TouchableOpacity>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Real-time History</Text>
          <View style={styles.card}>
            {history.length > 0 ? (
              <FlatList
                data={history}
                renderItem={renderLogItem}
                keyExtractor={(item) => item.id.toString()}
                scrollEnabled={false}
              />
            ) : (
              <Text style={styles.emptyText}>No recent activity</Text>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f7f6' , ...Platform.select({web: {maxWidth: 500,alignSelf: 'center',width: '100%'}}) },
  header: { padding: 20, backgroundColor: '#fff', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#eee' },
  headerTitle: { fontSize: 22, fontWeight: 'bold', color: '#2c3e50' },
  statusIndicator: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  headerSubtitle: { fontSize: 12, color: '#7f8c8d' },
  statsGrid: { flexDirection: 'row', padding: 10, justifyContent: 'space-between' },
  statCard: { backgroundColor: '#fff', width: '48%', padding: 15, borderRadius: 12, borderLeftWidth: 5, elevation: 3 },
  statLabel: { fontSize: 12, color: '#95a5a6', fontWeight: 'bold' },
  statValue: { fontSize: 18, fontWeight: 'bold', marginTop: 5 },
  actionButton: { margin: 15, padding: 18, borderRadius: 15, alignItems: 'center', elevation: 8 },
  actionButtonText: { color: '#fff', fontWeight: 'bold', letterSpacing: 1 },
  section: { padding: 15 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 10, color: '#34495e' },
  card: { backgroundColor: '#fff', borderRadius: 12, elevation: 2, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', padding: 15, borderBottomWidth: 1, borderBottomColor: '#ecf0f1', alignItems: 'center' },
  rowTextBold: { fontWeight: 'bold', color: '#2c3e50' },
  rowSubText: { fontSize: 11, color: '#95a5a6' },
  deleteBtn: { padding: 8 },
  deleteText: { color: '#dc3545', fontWeight: 'bold', fontSize: 10 },
  emptyText: { padding: 40, textAlign: 'center', color: '#999' }
});