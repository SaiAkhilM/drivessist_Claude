/*
 * AI DriverCoach - ESP32C3 Ultrasonic Distance Sensor
 *
 * Hardware:
 * - XIAO ESP32C3
 * - HC-SR04 Ultrasonic Sensor
 *
 * Pin Connections:
 * - HC-SR04 VCC -> 5V (IMPORTANT: HC-SR04 requires 5V for reliable operation)
 * - HC-SR04 GND -> GND
 * - HC-SR04 Trig -> GPIO2
 * - HC-SR04 Echo -> GPIO3
 *
 * Bluetooth Configuration:
 * - Device Name: "DriveCoach"
 * - Service UUID: 6e400001-b5a3-f393-e0a9-e50e24dcca9e
 * - Characteristic UUID: 6e400003-b5a3-f393-e0a9-e50e24dcca9e
 * - Data Format: {"cm": 123}
 */

#include "BLEDevice.h"
#include "BLEServer.h"
#include "BLEUtils.h"
#include "BLE2902.h"

// HC-SR04 Pin Definitions
#define TRIG_PIN 2
#define ECHO_PIN 3

// Bluetooth UUIDs (must match web application)
#define SERVICE_UUID        "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define CHARACTERISTIC_UUID "6e400003-b5a3-f393-e0a9-e50e24dcca9e"

// Measurement parameters
#define MEASUREMENT_INTERVAL 100  // milliseconds between measurements
#define MAX_DISTANCE 400          // maximum distance in cm
#define MIN_DISTANCE 2            // minimum reliable distance in cm
#define SOUND_SPEED 343           // speed of sound in m/s at 20°C

// Global variables
BLEServer* pServer = NULL;
BLECharacteristic* pCharacteristic = NULL;
bool deviceConnected = false;
bool oldDeviceConnected = false;
unsigned long lastMeasurement = 0;

// Connection status callback
class MyServerCallbacks: public BLEServerCallbacks {
    void onConnect(BLEServer* pServer) {
      deviceConnected = true;
      Serial.println("✓ Device connected to DriveCoach");
    };

    void onDisconnect(BLEServer* pServer) {
      deviceConnected = false;
      Serial.println("✗ Device disconnected from DriveCoach");
    }
};

void setup() {
  Serial.begin(115200);
  Serial.println("🚗 AI DriverCoach - ESP32C3 Starting...");

  // Initialize HC-SR04 pins
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  // Test sensor
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);

  Serial.println("📡 Initializing Bluetooth...");

  // Initialize BLE
  BLEDevice::init("DriveCoach");

  // Create BLE Server
  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new MyServerCallbacks());

  // Create BLE Service
  BLEService *pService = pServer->createService(SERVICE_UUID);

  // Create BLE Characteristic
  pCharacteristic = pService->createCharacteristic(
                      CHARACTERISTIC_UUID,
                      BLECharacteristic::PROPERTY_READ |
                      BLECharacteristic::PROPERTY_WRITE |
                      BLECharacteristic::PROPERTY_NOTIFY
                    );

  // Add descriptor for notifications
  pCharacteristic->addDescriptor(new BLE2902());

  // Start the service
  pService->start();

  // Start advertising
  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(false);
  pAdvertising->setMinPreferred(0x0);
  BLEDevice::startAdvertising();

  Serial.println("✓ Bluetooth initialized");
  Serial.println("📱 Waiting for device connection...");
  Serial.println("📏 HC-SR04 sensor ready");
  Serial.println();
}

void loop() {
  unsigned long currentTime = millis();

  // Check if it's time for a new measurement
  if (currentTime - lastMeasurement >= MEASUREMENT_INTERVAL) {
    lastMeasurement = currentTime;

    // Measure distance
    float distance = measureDistance();

    // Send data if device is connected and distance is valid
    if (deviceConnected && distance > 0) {
      sendDistanceData(distance);
    }

    // Print to serial for debugging
    if (distance > 0) {
      Serial.printf("📏 Distance: %.1f cm (%.1f ft) %s\n",
                   distance,
                   distance * 0.0328084,
                   deviceConnected ? "📱 SENT" : "❌ NO CONNECTION");
    } else {
      Serial.println("⚠️ Invalid distance reading");
    }
  }

  // Handle connection status changes
  if (!deviceConnected && oldDeviceConnected) {
    delay(500); // Give the bluetooth stack time to get ready
    pServer->startAdvertising();
    Serial.println("🔄 Restarting advertising...");
    oldDeviceConnected = deviceConnected;
  }

  if (deviceConnected && !oldDeviceConnected) {
    oldDeviceConnected = deviceConnected;
  }
}

float measureDistance() {
  // Clear the trigger pin
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);

  // Send 10 microsecond pulse to trigger
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  // Read the echo pin (timeout after 30ms for max ~5m range)
  unsigned long duration = pulseIn(ECHO_PIN, HIGH, 30000);

  // Check for timeout or invalid reading
  if (duration == 0) {
    return -1; // Timeout
  }

  // Calculate distance in centimeters
  // Distance = (time * speed of sound) / 2
  // Speed of sound ≈ 343 m/s = 0.0343 cm/µs
  float distance = (duration * 0.0343) / 2.0;

  // Validate measurement range
  if (distance < MIN_DISTANCE || distance > MAX_DISTANCE) {
    return -1; // Out of valid range
  }

  return distance;
}

void sendDistanceData(float distance) {
  if (!pCharacteristic) return;

  // Create JSON string: {"cm": 123.4}
  String jsonData = "{\"cm\":" + String(distance, 1) + "}";

  // Send via BLE notification
  pCharacteristic->setValue(jsonData.c_str());
  pCharacteristic->notify();
}

// Optional: Add calibration function for different temperatures
float getTemperatureAdjustedSpeed() {
  // For more accuracy, you could add a temperature sensor
  // Speed of sound = 331.3 + (0.606 * temperature_celsius)
  // For now, using standard 20°C value
  return 0.0343; // cm/µs at 20°C
}

// Optional: Add filtering for stable readings
class DistanceFilter {
private:
  static const int BUFFER_SIZE = 5;
  float buffer[BUFFER_SIZE];
  int index = 0;
  bool full = false;

public:
  float addReading(float reading) {
    buffer[index] = reading;
    index = (index + 1) % BUFFER_SIZE;
    if (index == 0) full = true;

    // Return median of readings for noise reduction
    if (full) {
      float sorted[BUFFER_SIZE];
      for (int i = 0; i < BUFFER_SIZE; i++) {
        sorted[i] = buffer[i];
      }

      // Simple bubble sort
      for (int i = 0; i < BUFFER_SIZE - 1; i++) {
        for (int j = 0; j < BUFFER_SIZE - i - 1; j++) {
          if (sorted[j] > sorted[j + 1]) {
            float temp = sorted[j];
            sorted[j] = sorted[j + 1];
            sorted[j + 1] = temp;
          }
        }
      }

      return sorted[BUFFER_SIZE / 2]; // Return median
    }

    return reading; // Not enough readings yet
  }
};

/*
 * TROUBLESHOOTING:
 *
 * 1. If no Bluetooth connection:
 *    - Check device name "DriveCoach" in web app
 *    - Verify UUIDs match exactly
 *    - Restart ESP32C3
 *
 * 2. If distance readings are 0 or invalid:
 *    - Check HC-SR04 wiring (VCC=5V, GND, Trig=GPIO2, Echo=GPIO3)
 *    - Ensure sensor has clear line of sight
 *    - Check Serial monitor for error messages
 *    - Verify 5V power supply is stable (HC-SR04 requires 5V, not 3.3V!)
 *
 * 3. If readings are unstable:
 *    - Mount sensor firmly to reduce vibrations
 *    - Add the DistanceFilter class for smoothing
 *    - Increase MEASUREMENT_INTERVAL for slower updates
 *
 * 4. For maximum range vehicle detection:
 *    - Mount sensor at front of vehicle pointing forward
 *    - Ensure sensor is level and stable
 *    - Consider weather protection for outdoor use
 */