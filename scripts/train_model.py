import os
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.metrics import classification_report, accuracy_score
import joblib

# Paths
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYNTHETIC_DATA_PATH = os.path.join(BASE_DIR, 'data', 'synthetic_traffic_data.csv')
REAL_DATA_PATH = os.path.join(BASE_DIR, 'data', 'real_traffic_data.csv')
MODEL_DIR = os.path.join(BASE_DIR, 'models')
CLASSIFIER_PATH = os.path.join(MODEL_DIR, 'traffic_model.pkl')
ANOMALY_MODEL_PATH = os.path.join(MODEL_DIR, 'anomaly_model.pkl')

def generate_synthetic_data(samples=1000):
    print(f"Generating {samples} synthetic samples...")
    data = []
    
    for _ in range(samples):
        traffic_type = np.random.choice([0, 1, 2])
        if traffic_type == 0:  # VoIP
            avg_packet_size = np.random.normal(150, 20)
            avg_entropy = np.random.normal(6.5, 0.5)
            packet_count = np.random.randint(100, 500)
            label = "VoIP"
        elif traffic_type == 1:  # Video / Bulk
            avg_packet_size = np.random.normal(1200, 150)
            avg_entropy = np.random.normal(7.8, 0.1)
            packet_count = np.random.randint(500, 5000)
            label = "Video / Bulk"
        else:  # Encrypted Web
            avg_packet_size = np.random.normal(500, 200)
            avg_entropy = np.random.normal(7.5, 0.3)
            packet_count = np.random.randint(10, 1000)
            label = "Encrypted Web"
            
        avg_packet_size = max(40, avg_packet_size)
        avg_entropy = min(8.0, max(0.0, avg_entropy))
        byte_count = packet_count * avg_packet_size
            
        data.append({
            "avg_packet_size": round(avg_packet_size, 2),
            "avg_entropy": round(avg_entropy, 3),
            "packet_count": packet_count,
            "byte_count": int(byte_count),
            "label": label
        })
        
    df = pd.DataFrame(data)
    os.makedirs(os.path.dirname(SYNTHETIC_DATA_PATH), exist_ok=True)
    df.to_csv(SYNTHETIC_DATA_PATH, index=False)
    print(f"Synthetic Dataset saved to {SYNTHETIC_DATA_PATH}")
    return df

def train_classifier():
    print("Training Classification Model (Supervised)...")
    df = pd.read_csv(SYNTHETIC_DATA_PATH)
    X = df[['avg_packet_size', 'avg_entropy', 'packet_count', 'byte_count']]
    y = df['label']
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    model = RandomForestClassifier(n_estimators=100, random_state=42)
    model.fit(X_train, y_train)
    
    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump(model, CLASSIFIER_PATH)
    print(f"Classifier saved to {CLASSIFIER_PATH}")

def train_anomaly_detector():
    print("Training Anomaly Detector (Unsupervised)...")
    # If real data exists, learn from it. Otherwise, learn from synthetic data baseline.
    if os.path.exists(REAL_DATA_PATH) and os.path.getsize(REAL_DATA_PATH) > 10:
        print(f"-> Learning baseline from YOUR REAL PCAP data: {REAL_DATA_PATH}")
        df = pd.read_csv(REAL_DATA_PATH)
    else:
        print("-> No real PCAP data found yet. Learning baseline from synthetic data.")
        df = pd.read_csv(SYNTHETIC_DATA_PATH)
        
    # We don't need labels for anomaly detection
    X = df[['avg_packet_size', 'avg_entropy', 'packet_count', 'byte_count']]
    
    # Train Isolation Forest to learn the "normal" baseline
    model = IsolationForest(contamination=0.05, random_state=42)
    model.fit(X)
    
    joblib.dump(model, ANOMALY_MODEL_PATH)
    print(f"Anomaly Detector saved to {ANOMALY_MODEL_PATH}")

if __name__ == "__main__":
    generate_synthetic_data(2000)
    train_classifier()
    train_anomaly_detector()
    print("All models trained successfully!")
