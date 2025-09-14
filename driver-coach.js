class DriverCoach {
    constructor() {
        this.currentSpeed = 35; // Default mph
        this.currentDistance = 0; // feet
        this.safetyZone = 'SAFE';
        this.bluetoothDevice = null;
        this.characteristic = null;
        this.lastVoiceAlert = 0;
        this.distanceBuffer = [];

        // Bluetooth UUIDs
        this.serviceUUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
        this.characteristicUUID = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

        // Safe distance chart (hardcoded based on research)
        this.safeDistanceChart = {
            25: 110,  // 3 seconds
            30: 132,  // 3 seconds
            35: 154,  // 3 seconds
            40: 176,  // 3 seconds
            45: 220,  // 3.5 seconds
            50: 245,  // 3.5 seconds
            55: 270,  // 3.5 seconds
            60: 290,  // 3.5 seconds
            65: 315,  // 4 seconds
            70: 340,  // 4 seconds
            75: 365,  // 4 seconds
            80: 390   // 4 seconds
        };

        this.initializeUI();
    }

    // Get safe distance for given speed
    getSafeDistanceForSpeed(speedMph) {
        return this.safeDistanceChart[speedMph] || 154; // Default to 35 mph if speed not found
    }

    // Calculate safety zone based on current distance and speed
    calculateSafetyZone(currentDistanceFeet, speedMph) {
        const safeDistance = this.getSafeDistanceForSpeed(speedMph);
        const warningDistance = safeDistance * 0.7; // 70% of safe distance
        const dangerDistance = safeDistance * 0.4;  // 40% of safe distance

        if (currentDistanceFeet < dangerDistance) return 'DANGER';
        if (currentDistanceFeet < warningDistance) return 'WARNING';
        if (currentDistanceFeet > safeDistance * 1.5) return 'VERY_SAFE';
        return 'SAFE';
    }

    // Smooth distance readings with 5-sample moving average
    smoothDistance(newReading) {
        this.distanceBuffer.push(newReading);
        if (this.distanceBuffer.length > 5) {
            this.distanceBuffer.shift();
        }
        return this.distanceBuffer.reduce((a, b) => a + b, 0) / this.distanceBuffer.length;
    }

    // Process distance reading from sensor
    processDistanceReading(cmReading) {
        const feet = cmReading * 0.0328084; // Convert cm to feet
        return this.smoothDistance(feet);
    }

    // Connect to Bluetooth sensor
    async connectToSensor() {
        try {
            console.log('Requesting Bluetooth Device...');

            this.bluetoothDevice = await navigator.bluetooth.requestDevice({
                filters: [{ name: 'DriveCoach' }],
                optionalServices: [this.serviceUUID]
            });

            console.log('Connecting to GATT Server...');
            const server = await this.bluetoothDevice.gatt.connect();

            console.log('Getting Service...');
            const service = await server.getPrimaryService(this.serviceUUID);

            console.log('Getting Characteristic...');
            this.characteristic = await service.getCharacteristic(this.characteristicUUID);

            // Start notifications
            await this.characteristic.startNotifications();
            this.characteristic.addEventListener('characteristicvaluechanged', this.handleSensorData.bind(this));

            // Update UI
            this.updateConnectionStatus(true);
            console.log('Successfully connected to DriveCoach sensor');

            // Handle disconnection
            this.bluetoothDevice.addEventListener('gattserverdisconnected', () => {
                this.updateConnectionStatus(false);
                console.log('Disconnected from DriveCoach sensor');
            });

            return true;
        } catch (error) {
            console.error('Bluetooth connection failed:', error);
            this.updateConnectionStatus(false);
            return false;
        }
    }

    // Handle incoming sensor data
    handleSensorData(event) {
        const value = event.target.value;
        const decoder = new TextDecoder('utf-8');
        const jsonString = decoder.decode(value);

        try {
            const data = JSON.parse(jsonString);
            if (data.cm !== undefined) {
                const smoothedDistance = this.processDistanceReading(data.cm);
                this.updateDistance(smoothedDistance);
            }
        } catch (error) {
            console.error('Error parsing sensor data:', error);
        }
    }

    // Update distance and safety calculations
    updateDistance(distanceFeet) {
        this.currentDistance = distanceFeet;
        this.safetyZone = this.calculateSafetyZone(distanceFeet, this.currentSpeed);

        this.updateDisplay();
        this.checkVoiceAlert();
    }

    // Voice feedback system
    async speakAlert(message) {
        const now = Date.now();
        const cooldownPeriod = this.safetyZone === 'DANGER' ? 0 : 4000; // No cooldown for danger

        if (now - this.lastVoiceAlert < cooldownPeriod) {
            return;
        }

        try {
            // Try OpenAI TTS first (if API key is available)
            // For now, using Web Speech Synthesis as fallback
            await this.speakWithWebAPI(message);
            this.lastVoiceAlert = now;
        } catch (error) {
            console.error('Voice alert failed:', error);
        }
    }

    // Web Speech Synthesis implementation
    async speakWithWebAPI(message) {
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(message);
            utterance.rate = this.safetyZone === 'DANGER' ? 1.2 : 1.0;
            utterance.volume = this.safetyZone === 'DANGER' ? 1.0 : 0.8;
            utterance.pitch = this.safetyZone === 'DANGER' ? 1.1 : 1.0;

            speechSynthesis.speak(utterance);
        }
    }

    // Check if voice alert should be triggered
    checkVoiceAlert() {
        const safeDistance = this.getSafeDistanceForSpeed(this.currentSpeed);
        let message = '';

        switch (this.safetyZone) {
            case 'DANGER':
                message = `DANGER! Slow down immediately! You're only ${Math.round(this.currentDistance)} feet from the car ahead. Safe distance at ${this.currentSpeed} mph is ${safeDistance} feet.`;
                break;
            case 'WARNING':
                message = `Caution! Please slow down. You're ${Math.round(this.currentDistance)} feet from the car ahead. Increase distance to ${safeDistance} feet for safety.`;
                break;
            case 'SAFE':
                message = "Good job! You're maintaining a safe following distance.";
                break;
            case 'VERY_SAFE':
                message = "Excellent! You're driving very safely.";
                break;
        }

        if (message) {
            this.speakAlert(message);
        }
    }

    // Update UI display
    updateDisplay() {
        // Update speed display
        document.getElementById('speedDisplay').textContent = this.currentSpeed;
        document.getElementById('speedInput').value = this.currentSpeed;

        // Update distance display
        const distanceDisplay = document.getElementById('distanceDisplay');
        distanceDisplay.textContent = this.currentDistance > 0 ? Math.round(this.currentDistance) : '--';

        // Update safe distance requirement
        const safeDistance = this.getSafeDistanceForSpeed(this.currentSpeed);
        document.getElementById('safeDistanceValue').textContent = safeDistance;

        // Update safety zone
        const safetyIndicator = document.getElementById('safetyIndicator');
        const safetyZoneText = document.getElementById('safetyZoneText');

        // Remove all zone classes
        document.body.classList.remove('zone-danger', 'zone-warning', 'zone-safe', 'zone-very-safe');
        safetyIndicator.classList.remove('zone-danger', 'zone-warning', 'zone-safe', 'zone-very-safe');

        // Add appropriate zone class and update text
        switch (this.safetyZone) {
            case 'DANGER':
                document.body.classList.add('zone-danger');
                safetyIndicator.classList.add('zone-danger');
                safetyIndicator.textContent = 'DANGER - TOO CLOSE!';
                safetyZoneText.textContent = 'DANGER';
                break;
            case 'WARNING':
                document.body.classList.add('zone-warning');
                safetyIndicator.classList.add('zone-warning');
                safetyIndicator.textContent = 'WARNING - SLOW DOWN';
                safetyZoneText.textContent = 'WARNING';
                break;
            case 'SAFE':
                document.body.classList.add('zone-safe');
                safetyIndicator.classList.add('zone-safe');
                safetyIndicator.textContent = 'SAFE DISTANCE';
                safetyZoneText.textContent = 'SAFE';
                break;
            case 'VERY_SAFE':
                document.body.classList.add('zone-very-safe');
                safetyIndicator.classList.add('zone-very-safe');
                safetyIndicator.textContent = 'EXCELLENT DISTANCE';
                safetyZoneText.textContent = 'VERY SAFE';
                break;
        }
    }

    // Update connection status
    updateConnectionStatus(connected) {
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        const connectBtn = document.getElementById('connectBtn');

        if (connected) {
            statusIndicator.classList.add('connected');
            statusText.textContent = 'Connected to DriveCoach';
            connectBtn.textContent = 'Connected';
            connectBtn.disabled = true;
        } else {
            statusIndicator.classList.remove('connected');
            statusText.textContent = 'Disconnected';
            connectBtn.textContent = 'Connect to DriveCoach Sensor';
            connectBtn.disabled = false;
        }
    }

    // Update speed
    updateSpeed(newSpeed) {
        // Validate speed range
        if (newSpeed < 25) newSpeed = 25;
        if (newSpeed > 80) newSpeed = 80;

        this.currentSpeed = newSpeed;

        // Recalculate safety zone with new speed
        if (this.currentDistance > 0) {
            this.safetyZone = this.calculateSafetyZone(this.currentDistance, this.currentSpeed);
        }

        this.updateDisplay();
    }

    // Initialize UI event listeners
    initializeUI() {
        // Connect button
        document.getElementById('connectBtn').addEventListener('click', () => {
            this.connectToSensor();
        });

        // Speed controls
        document.getElementById('speedUp').addEventListener('click', () => {
            this.updateSpeed(this.currentSpeed + 5);
        });

        document.getElementById('speedDown').addEventListener('click', () => {
            this.updateSpeed(this.currentSpeed - 5);
        });

        document.getElementById('speedInput').addEventListener('input', (e) => {
            const speed = parseInt(e.target.value);
            if (!isNaN(speed)) {
                this.updateSpeed(speed);
            }
        });

        // Initial display update
        this.updateDisplay();

        // Check for Web Bluetooth support
        if (!navigator.bluetooth) {
            console.warn('Web Bluetooth API is not supported in this browser');
            document.getElementById('connectBtn').textContent = 'Bluetooth Not Supported';
            document.getElementById('connectBtn').disabled = true;
        }
    }
}

// Initialize the DriverCoach system when page loads
document.addEventListener('DOMContentLoaded', () => {
    window.driverCoach = new DriverCoach();
    console.log('AI DriverCoach initialized');
});