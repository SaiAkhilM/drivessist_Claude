# AI DriverCoach - Real-Time Following Distance Safety System

A single-page web application that connects to an ultrasonic sensor via Bluetooth to provide real-time voice feedback on safe following distances while driving.

## 🚗 Overview

AI DriverCoach helps prevent rear-end collisions by monitoring the distance to the vehicle ahead and providing intelligent voice coaching to maintain proper following distances at all speeds (25-80 mph).

## 📱 Features

- **Real-time Bluetooth connectivity** to HC-SR04 sensor via XIAO ESP32C3
- **Speedometer-style dashboard** with color-coded safety zones
- **Intelligent voice coaching** that never suggests unsafe practices
- **Research-based safe distance calculations** (3-4 second following rule)
- **Four safety zones**: Danger (red), Warning (orange), Safe (green), Very Safe (dark green)
- **Responsive design** optimized for mobile/tablet use in vehicles

## 🔧 Technical Specifications

### Bluetooth Configuration
- **Device Name**: DriveCoach
- **Service UUID**: `6e400001-b5a3-f393-e0a9-e50e24dcca9e`
- **Characteristic UUID**: `6e400003-b5a3-f393-e0a9-e50e24dcca9e`
- **Data Format**: `{"cm": 45}` (JSON with distance in centimeters)

### Safe Distance Chart
Based on the 3-4 second following rule:

| Speed (mph) | Safe Distance (feet) | Following Time |
|-------------|---------------------|----------------|
| 25          | 110                 | 3.0 seconds    |
| 30          | 132                 | 3.0 seconds    |
| 35          | 154                 | 3.0 seconds    |
| 40          | 176                 | 3.0 seconds    |
| 45          | 220                 | 3.5 seconds    |
| 50          | 245                 | 3.5 seconds    |
| 55          | 270                 | 3.5 seconds    |
| 60          | 290                 | 3.5 seconds    |
| 65          | 315                 | 4.0 seconds    |
| 70          | 340                 | 4.0 seconds    |
| 75          | 365                 | 4.0 seconds    |
| 80          | 390                 | 4.0 seconds    |

### Safety Zones
- **DANGER**: < 40% of safe distance (immediate voice alert)
- **WARNING**: 40-70% of safe distance (4-second cooldown)
- **SAFE**: 70-150% of safe distance
- **VERY SAFE**: > 150% of safe distance

## 🚀 Getting Started

### Files
- `index.html` - Main application with Bluetooth connectivity
- `driver-coach.js` - Core JavaScript functionality
- `demo.html` - Demo version with simulated sensor data

### Usage
1. Open `index.html` in a modern web browser (Chrome/Edge recommended for Bluetooth support)
2. Click "Connect to DriveCoach Sensor" to pair with your ESP32C3 device
3. Set your current driving speed using the +/- buttons or input field
4. The system will automatically provide voice feedback based on distance readings

### Demo Mode
Open `demo.html` to test the system without Bluetooth hardware:
- Use the distance slider to simulate different following distances
- Try the preset scenario buttons (Danger, Warning, Safe, Very Safe)
- Experience the voice feedback and UI color changes

## 🎯 Voice Feedback Messages

**DANGER Zone**:
> "DANGER! Slow down immediately! You're only [X] feet from the car ahead. Safe distance at [speed] mph is [safe_distance] feet."

**WARNING Zone**:
> "Caution! Please slow down. You're [X] feet from the car ahead. Increase distance to [safe_distance] feet for safety."

**SAFE Zone**:
> "Good job! You're maintaining a safe following distance."

**VERY SAFE Zone**:
> "Excellent! You're driving very safely."

## 🔊 Audio System

- **Primary**: Web Speech Synthesis API
- **Voice Rate**: Faster for danger alerts (1.2x), normal for others (1.0x)
- **Cooldown**: 4 seconds between alerts (except danger - immediate)
- **Volume**: Higher for danger alerts

## 🛡️ Safety Features

- **Never suggests speeding up** or getting closer to vehicles
- **Immediate alerts** for dangerous situations (no cooldown)
- **5-sample moving average** for smooth distance readings
- **Large, clear displays** for quick glances while driving
- **Error handling** for sensor disconnections and bad data

## 🌐 Browser Compatibility

- **Required**: Web Bluetooth API support
- **Recommended**: Chrome 56+, Edge 79+
- **Mobile**: Android Chrome, Samsung Internet
- **Note**: Web Bluetooth is not supported in Firefox or Safari

## 📡 Hardware Requirements

- **Sensor**: HC-SR04 Ultrasonic Distance Sensor
- **Microcontroller**: XIAO ESP32C3 with Bluetooth capability
- **Mounting**: Secure vehicle installation with clear sensor path
- **Power**: USB or vehicle power adapter

## 🎨 UI Design

- **Speedometer-style** circular display
- **Color-coded backgrounds** that change with safety zones
- **Large, readable fonts** optimized for driving conditions
- **Responsive design** works on phones and tablets
- **High contrast** for visibility in various lighting conditions

## 🔬 Data Processing

- **Conversion**: Centimeters to feet (cm × 0.0328084)
- **Smoothing**: 5-sample moving average for stable readings
- **Validation**: Speed limits (25-80 mph), distance reasonability checks
- **Real-time**: Updates as fast as sensor provides data

This system is designed specifically for hackathon demonstration, focusing on core safety functionality without unnecessary features or logging.