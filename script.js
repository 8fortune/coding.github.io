document.addEventListener('DOMContentLoaded', () => {
    const calculateButton = document.getElementById('calculate-button');

    if (calculateButton) {
        calculateButton.addEventListener('click', () => {
            // 1. Read input values
            const vehicleMass = parseFloat(document.getElementById('vehicle-mass').value);
            const wheelRadius = parseFloat(document.getElementById('wheel-radius').value);
            const dragCoefficient = parseFloat(document.getElementById('drag-coefficient').value);
            const frontalArea = parseFloat(document.getElementById('frontal-area').value);
            const maxEnginePower = parseFloat(document.getElementById('max-engine-power').value);
            const maxMotorPower = parseFloat(document.getElementById('max-motor-power').value);
            const batteryCapacity = parseFloat(document.getElementById('battery-capacity').value);
            const initialBatteryCharge = parseFloat(document.getElementById('initial-battery-charge').value);

            // 2. Parse torque curve data
            const engineTorqueCurveData = parseTorqueCurve(document.getElementById('engine-torque-curve').value);
            const motorTorqueCurveData = parseTorqueCurve(document.getElementById('motor-torque-curve').value);

            // 3. Perform calculations (simplified placeholders for now)
            const results = calculatePerformance(
                vehicleMass, wheelRadius, dragCoefficient, frontalArea,
                maxEnginePower, maxMotorPower, batteryCapacity, initialBatteryCharge,
                engineTorqueCurveData, motorTorqueCurveData
            );

            // 4. Display results
            displayResults(results);
        });
    }

    function parseTorqueCurve(dataString, showAlerts = true) { // Modified signature
        if (!dataString) return [];
        const lines = dataString.trim().split('\n');
        const curve = [];
        const headerKeywords = ['rpm', 'torque', 'speed', 'value'];

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue; // Skip empty lines

            // Attempt to split by comma, then space, then tab
            let parts = trimmedLine.split(',');
            if (parts.length < 2) {
                parts = trimmedLine.split(/\s+/); // Splits by one or more spaces or tabs
            }

            if (parts.length === 2) {
                const firstPart = parts[0].toLowerCase();
                // Check if the first part looks like a header keyword or is not a number
                if (headerKeywords.some(keyword => firstPart.includes(keyword)) || isNaN(parseFloat(parts[0]))) {
                    console.log(`Skipping header or invalid line: "${line}"`);
                    continue;
                }

                const rpm = parseFloat(parts[0]);
                const torque = parseFloat(parts[1]);

                if (!isNaN(rpm) && !isNaN(torque)) {
                    curve.push({ rpm, torque });
                } else {
                    console.warn(`Could not parse line: "${line}". Expected two numbers.`);
                }
            } else {
                console.warn(`Skipping line with unexpected format: "${line}"`);
            }
        }

        if (curve.length === 0 && showAlerts && dataString.trim() !== "") { // Only alert if parsing failed AND string wasn't just whitespace
            alert(`Could not parse any valid data points from a torque curve input. Problematic data might start with: "${dataString.substring(0,100)}...". Please ensure data is in 'RPM,Torque' (or space/tab separated) format, one entry per line, and contains numeric values.`);
        }
        // Sort by RPM to ensure correct interpolation later
        curve.sort((a, b) => a.rpm - b.rpm);
        return curve;
    }

    function getTorque(targetRpm, torqueCurve) {
        if (!torqueCurve || torqueCurve.length === 0) {
            return 0; // No torque data available
        }

        // RPM is below the first data point
        if (targetRpm <= torqueCurve[0].rpm) {
            return torqueCurve[0].torque;
        }

        // RPM is above the last data point
        if (targetRpm >= torqueCurve[torqueCurve.length - 1].rpm) {
            return torqueCurve[torqueCurve.length - 1].torque;
        }

        // Find the two points to interpolate between
        let lowerPoint = torqueCurve[0];
        let upperPoint = torqueCurve[torqueCurve.length - 1];

        for (let i = 0; i < torqueCurve.length - 1; i++) {
            if (targetRpm >= torqueCurve[i].rpm && targetRpm <= torqueCurve[i + 1].rpm) {
                lowerPoint = torqueCurve[i];
                upperPoint = torqueCurve[i + 1];
                break;
            }
        }

        // Linear interpolation
        const rpmRange = upperPoint.rpm - lowerPoint.rpm;
        // Avoid division by zero if points are identical (should not happen with sorted distinct RPMs)
        if (rpmRange === 0) {
            return lowerPoint.torque;
        }

        const torqueRange = upperPoint.torque - lowerPoint.torque;
        const interpolatedTorque = lowerPoint.torque + (torqueRange * (targetRpm - lowerPoint.rpm) / rpmRange);

        return interpolatedTorque;
    }

    // --- Global Constants ---
    const g = 9.81; // m/s^2
    const airDensity = 1.225; // kg/m^3
    const idleRpmEngine = 800; // Typical engine idle RPM, could be an advanced input.
    const idleRpmMotor = 0; // Motor can be at 0 RPM.

    // Chart instance variables
    let timeVsSpeedChartInstance = null;
    let timeVsAccelerationChartInstance = null;
    let timeVsEngineRpmChartInstance = null;

    // --- Input Validation Helper Functions ---
    function updateValidationFeedback(element, isValid) {
        if (isValid) {
            element.classList.remove('border-red-500');
            // Ensure the default border class is present.
            // Most Tailwind setups have a default border on form elements via a global style or utility class.
            // If not, or if it was removed, ensure it's re-added.
            if (!element.classList.contains('border-gray-300')) {
                 element.classList.add('border-gray-300');
            }
        } else {
            element.classList.remove('border-gray-300');
            element.classList.add('border-red-500');
        }
    }

    function validateNumericInput(element, minValue = -Infinity, maxValue = Infinity, allowEmpty = false) {
        if (allowEmpty && element.value.trim() === "") {
            updateValidationFeedback(element, true);
            return true;
        }
        const value = parseFloat(element.value);
        // Check if it's a number, finite, and within optional min/max bounds
        const isValid = !isNaN(value) && isFinite(value) && value >= minValue && value <= maxValue;
        updateValidationFeedback(element, isValid);
        return isValid;
    }

    function validateGearRatiosInput(element, allowEmpty = false) {
        if (allowEmpty && element.value.trim() === "") {
            updateValidationFeedback(element, true);
            return true;
        }
        // Ensure every comma-separated part is a valid positive number
        const parts = element.value.split(',');
        if (parts.some(part => part.trim() === "")) { // Handles cases like "1, ,2" or "1,"
             updateValidationFeedback(element, false);
             return false;
        }
        const gears = parts.map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0);
        // All original parts must parse to a valid positive number
        const isValid = gears.length > 0 && gears.length === parts.length;
        updateValidationFeedback(element, isValid);
        return isValid;
    }

    function validateTorqueCurveInput(elementId, showAlertsOnParseFail = false, allowEmpty = true) {
        const textarea = document.getElementById(elementId);
        if (!textarea) return true; // Should not happen if ID is correct
        const dataString = textarea.value;

        if (allowEmpty && dataString.trim() === "") {
            updateValidationFeedback(textarea, true); // Empty is valid
            return true;
        }
        // Pass showAlertsOnParseFail to parseTorqueCurve. During live validation, we set this to false.
        const curve = parseTorqueCurve(dataString, showAlertsOnParseFail);
        const isValid = curve.length > 0;
        updateValidationFeedback(textarea, isValid);
        return isValid;
    }
    // --- End Input Validation Helper Functions ---

    // Configuration for numeric input fields validation (globally accessible)
    const numericFieldsToValidateConfig = [
        { id: 'vehicle-mass', min: 1, default: 1500 },
        { id: 'tireRadius', min: 0.1, max: 1, default: 0.3, name: 'Tire Radius' },
        { id: 'drag-coefficient', min: 0, max: 2, default: 0.3, name: 'Drag Coefficient' },
            { id: 'frontal-area', min: 0.1, max: 5, default: 2.2, name: 'Frontal Area' },
            { id: 'max-engine-power', min: 0, default: 150 },
            { id: 'max-motor-power', min: 0, default: 75 },
            { id: 'battery-capacity', min: 0, default: 10 },
            { id: 'initial-battery-charge', min: 0, max: 100, default: 80 },
            { id: 'road-gradient', min: -100, max: 100, default: 0 },
            { id: 'rollingResistanceCoefficient', min: 0, max: 0.2, default: 0.01, name: 'Rolling Resistance Coeff.' },
            { id: 'finalDriveRatio', min: 0.1, default: 3.5, name: 'Final Drive Ratio' },
            { id: 'commonShiftRpmEngine', min: 1000, default: 5500, name: 'Engine Shift RPM' },
            { id: 'engineRedlineRpm', min: 1000, default: 6500 },
            { id: 'motorRedlineRpm', min: 0, default: 15000 },
            { id: 'shiftTimeSeconds', min: 0, max: 2, default: 0.2, name: 'Shift Time' },
            { id: 'additionalMass', min: 0, default: 0 },
            { id: 'drivetrainEfficiency', min: 0, max: 100, default: 85 },
            { id: 'maxTotalTorqueNm', min: 0, default: 1000, name: 'Max Total Torque' },
        { id: 'maxBatteryDischargePowerKw', min: 0, default: 200, name: 'Max Battery Discharge Power' }
    ];

    // Attach validation listeners on DOMContentLoaded
    document.addEventListener('DOMContentLoaded', () => {
        numericFieldsToValidateConfig.forEach(field => { // Use the global config array
            const el = document.getElementById(field.id);
            if (el) {
                el.addEventListener('input', () => {
                    validateNumericInput(el, field.min, field.max, false); // Not allowing empty during live typing for these
                });
                // Initial validation for pre-filled values
                if (el.value.trim() !== '') {
                    validateNumericInput(el, field.min, field.max, false);
                }
            } else {
                console.warn(`Validation setup: Element with ID '${field.id}' not found.`);
            }
        });

        // Listeners for text/textarea based complex inputs (this part remains the same as your previous successful step)
        const gearRatiosEl = document.getElementById('gearRatios');
        if (gearRatiosEl) {
            gearRatiosEl.addEventListener('input', () => validateGearRatiosInput(gearRatiosEl, false)); // Not allowing empty during typing
            if (gearRatiosEl.value.trim() !== '') validateGearRatiosInput(gearRatiosEl, false); // Initial check
        } else {
            console.warn("Validation setup: Element with ID 'gearRatios' not found.");
        }

        const engineTorqueEl = document.getElementById('engine-torque-curve');
        if(engineTorqueEl) {
            // showAlertsOnParseFail is false for live validation, true for final check in calculatePerformance
            engineTorqueEl.addEventListener('input', () => validateTorqueCurveInput('engine-torque-curve', false, false));
            if (engineTorqueEl.value.trim() !== '') validateTorqueCurveInput('engine-torque-curve', false, false); // Initial check
        } else {
            console.warn("Validation setup: Element with ID 'engine-torque-curve' not found.");
        }

        const motorTorqueEl = document.getElementById('motor-torque-curve');
        if(motorTorqueEl) {
            motorTorqueEl.addEventListener('input', () => validateTorqueCurveInput('motor-torque-curve', false, true)); // Motor curve can be empty
            if (motorTorqueEl.value.trim() !== '') validateTorqueCurveInput('motor-torque-curve', false, true); // Initial check, allow empty
        } else {
            console.warn("Validation setup: Element with ID 'motor-torque-curve' not found.");
        }

        const loadExampleDataBtn = document.getElementById('loadExampleDataBtn');
        if (loadExampleDataBtn) {
            loadExampleDataBtn.addEventListener('click', loadExampleData);
        }
    });

    const exampleData = {
        'vehicle-mass': 1650,
        'tireRadius': 0.32,
        'drag-coefficient': 0.28,
        'frontal-area': 2.3,
        'max-engine-power': 140, // kW
        'max-motor-power': 85,  // kW
        'battery-capacity': 12, // kWh
        'initial-battery-charge': 75, // %
        'road-gradient': 0, // %
        'rollingResistanceCoefficient': 0.009,
        'gearRatios': "3.8,2.2,1.5,1.1,0.85",
        'finalDriveRatio': 3.45,
        'commonShiftRpmEngine': 6000,
        'engineRedlineRpm': 6800,
        'motorRedlineRpm': 16000,
        'shiftTimeSeconds': 0.15,
        'additionalMass': 0,
        'drivetrainEfficiency': 88, // %
        'maxTotalTorqueNm': 550,
        'maxBatteryDischargePowerKw': 100, // kW
        'engine-torque-curve': `1000,150
1500,180
2000,220
2500,240
3000,255
3500,260
4000,260
4500,250
5000,235
5500,220
6000,200
6500,180
6800,170`,
        'motor-torque-curve': `0,250
500,250
1000,245
1500,240
2000,230
3000,220
4000,210
5000,200
6000,185
8000,160
10000,140
12000,120
14000,100
16000,80`
    };

    function loadExampleData() {
        for (const id in exampleData) {
            const element = document.getElementById(id);
            if (element) {
                element.value = exampleData[id];
                // Trigger validation for the populated field
                if (numericFieldsToValidateConfig.some(field => field.id === id)) {
                    const fieldConfig = numericFieldsToValidateConfig.find(f => f.id === id);
                    if(fieldConfig) validateNumericInput(element, fieldConfig.min, field.max, false);
                } else if (id === 'gearRatios') {
                    validateGearRatiosInput(element, false);
                } else if (id === 'engine-torque-curve') {
                    validateTorqueCurveInput(id, false, false);
                } else if (id === 'motor-torque-curve') {
                    validateTorqueCurveInput(id, false, true);
                }
            }
        }
        // Clear any existing charts as the data has changed
        if (timeVsSpeedChartInstance) timeVsSpeedChartInstance.destroy();
        if (timeVsAccelerationChartInstance) timeVsAccelerationChartInstance.destroy();
        if (timeVsEngineRpmChartInstance) timeVsEngineRpmChartInstance.destroy();
        timeVsSpeedChartInstance = null;
        timeVsAccelerationChartInstance = null;
        timeVsEngineRpmChartInstance = null;
        // Clear text results
         document.getElementById('max-speed').textContent = 'N/A';
        document.getElementById('acceleration-time').textContent = 'N/A';
        const timeTo400mEl = document.getElementById('time-to-400m');
        if(timeTo400mEl) timeTo400mEl.textContent = 'N/A';
        const time80To120El = document.getElementById('time-80-120');
        if(time80To120El) time80To120El.textContent = 'N/A';
        const engineTopSpeedEl = document.getElementById('engine-only-top-speed');
        if(engineTopSpeedEl) engineTopSpeedEl.textContent = 'N/A';
        document.getElementById('fuel-consumption').textContent = 'N/A';
        document.getElementById('electric-range').textContent = 'N/A';

        alert("Example data loaded. Adjust as needed and click 'Calculate Performance'.");
    }


    function initOrUpdateCharts(simulationData) {
        if (!simulationData || !simulationData.time || !simulationData.speed || !simulationData.acceleration || !simulationData.engineRpm) {
            console.warn("Chart data is incomplete. Skipping chart update.");
            return;
        }

        const commonOptions = (yLabel, beginAtZero = false) => ({
            responsive: true,
            maintainAspectRatio: false, // Allow charts to shrink if container is small
            scales: {
                x: {
                    title: { display: true, text: 'Time (s)' },
                    ticks: {
                        callback: function(value, index, values) {
                            // Display every Nth label or based on data density
                            return (index % Math.max(1, Math.floor(simulationData.time.length / 20)) === 0) ? simulationData.time[index].toFixed(1) : '';
                        },
                        maxRotation: 0,
                        autoSkip: false // We handle skipping with callback
                    }
                },
                y: {
                    title: { display: true, text: yLabel },
                    beginAtZero: beginAtZero
                }
            },
            elements: {
                point: {
                    radius: 0 // No points on the line for cleaner look
                }
            },
            animation: {
                duration: 0 // Disable animation for faster updates if preferred
            }
        });

        // Time vs Speed Chart
        const speedCtx = document.getElementById('timeVsSpeedChart').getContext('2d');
        if (timeVsSpeedChartInstance) {
            timeVsSpeedChartInstance.destroy();
        }
        timeVsSpeedChartInstance = new Chart(speedCtx, {
            type: 'line',
            data: {
                labels: simulationData.time,
                datasets: [{
                    label: 'Speed (km/h)',
                    data: simulationData.speed,
                    borderColor: 'rgba(54, 162, 235, 1)',
                    tension: 0.1
                }]
            },
            options: commonOptions('Speed (km/h)', true)
        });

        // Time vs Acceleration Chart
        const accelCtx = document.getElementById('timeVsAccelerationChart').getContext('2d');
        if (timeVsAccelerationChartInstance) {
            timeVsAccelerationChartInstance.destroy();
        }
        timeVsAccelerationChartInstance = new Chart(accelCtx, {
            type: 'line',
            data: {
                labels: simulationData.time,
                datasets: [{
                    label: 'Acceleration (m/s²)',
                    data: simulationData.acceleration,
                    borderColor: 'rgba(255, 99, 132, 1)',
                    tension: 0.1
                }]
            },
            options: commonOptions('Acceleration (m/s²)', false) // Acceleration can be negative
        });

        // Time vs Engine RPM Chart
        const rpmCtx = document.getElementById('timeVsEngineRpmChart').getContext('2d');
        if (timeVsEngineRpmChartInstance) {
            timeVsEngineRpmChartInstance.destroy();
        }
        timeVsEngineRpmChartInstance = new Chart(rpmCtx, {
            type: 'line',
            data: {
                labels: simulationData.time,
                datasets: [{
                    label: 'Engine RPM',
                    data: simulationData.engineRpm,
                    borderColor: 'rgba(75, 192, 192, 1)',
                    tension: 0.1
                }]
            },
            options: commonOptions('Engine RPM', true)
        });
    }


    function runSimulation(simParams, engineTorqueCurve, motorTorqueCurve, simulationMode = "hybrid") {
        // Destructure all necessary parameters from simParams
        let {
            vehicleMass, tireRadius, dragCoefficient, frontalArea,
            maxEnginePowerKw, maxMotorPowerKw, batteryCapacityKwh, initialBatteryChargePercent,
            roadGradientPercent, rollingResistanceCoefficient, gearRatios, finalDriveRatio,
            commonShiftRpmEngine, engineRedlineRpm, motorRedlineRpm, shiftTimeSeconds, additionalMass,
            drivetrainEfficiency, maxTotalTorqueNm, maxBatteryDischargePowerKw
        } = simParams;

        // Adjust vehicle mass with additional mass
        const totalVehicleMass = vehicleMass + additionalMass;

        // Convert powers to Watts
        const maxEnginePowerW_fromInput = maxEnginePowerKw * 1000;
        const maxMotorPowerW_fromInput = maxMotorPowerKw * 1000;
        const maxBatteryDischargePowerW_fromInput = maxBatteryDischargePowerKw * 1000;


        // Simulation state variables
        let time = 0;
        let speed = 0; // m/s
        let distance = 0;
        // Ensure gearRatios has a 0th gear for neutral, even if user doesn't provide it.
        const actualGearRatios = [...gearRatios]; // Make a copy
        if (actualGearRatios.length === 0 || actualGearRatios[0] !== 0) {
             actualGearRatios.unshift(0); // Add 0 for neutral if not present or first element isn't 0
        }
        let currentGear = 1; // Start in 1st gear (actualGearRatios[1])
        if (actualGearRatios.length <= 1) { // No actual gears defined beyond neutral
            console.error("No valid gears provided for simulation!");
            currentGear = 0; // Stay in neutral
        }

        let engineRpm = idleRpmEngine;
        let motorRpm = idleRpmMotor;
        let batteryChargeJoules = batteryCapacityKwh * 3.6e6 * (initialBatteryChargePercent / 100);
        let isShifting = false;
        let shiftTimer = 0;

        const dt = 0.05; // Time step in seconds. Smaller can be more accurate but slower.
        const maxTime = 120; // Max simulation time in seconds to prevent infinite loops.

        // Data for results and potential graphing
        const timeData = [];
        const speedDataKmh = [];
        const accelData = [];
        const engineRpmData = [];
        const motorRpmData = []; // For future use if motor RPM is independently controlled/logged

        let achieved100kph = false;
        let timeTo100kph = -1;
        let achieved400m = false;
        let timeTo400m = -1;
        let maxSpeedReached = 0; // in m/s for internal calcs, convert to km/h for display

        let speedAt80kph = -1;
        let timeAt80kph = -1;
        let achieved80kph = false;
        let timeTo120kphFrom80 = -1;
        let achieved120kphAfter80 = false;


        // --- Main Simulation Loop ---
        while (time < maxTime) {
            // Store data at the beginning of the step
            timeData.push(time);
            speedDataKmh.push(speed * 3.6);
            engineRpmData.push(engineRpm);
            // motorRpmData.push(motorRpm); // Uncomment if motor RPM is tracked

            if (isShifting) {
                shiftTimer -= dt;
                if (shiftTimer <= 0) {
                    isShifting = false;
                    currentGear++;
                    // Prevent shifting beyond available gears
                    if (currentGear >= actualGearRatios.length) {
                        currentGear = actualGearRatios.length - 1;
                    }
                }
                // During shift, assume no driving torque, only resistive forces apply
                engineRpm = speed > 0.1 && actualGearRatios[currentGear] > 0 ? Math.max(idleRpmEngine, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmEngine;
                motorRpm = speed > 0.1 ? Math.max(idleRpmMotor, (speed / tireRadius) * finalDriveRatio * (30 / Math.PI)) : idleRpmMotor;


                const airResistance = 0.5 * airDensity * frontalArea * dragCoefficient * speed * speed;
                const currentRollingResistance = rollingResistanceCoefficient * totalVehicleMass * g;
                const currentGradientResistance = totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100));
                const resistiveForce = airResistance + currentRollingResistance + currentGradientResistance;
                const netForce = -resistiveForce; // Only resistance during shift
                const acceleration = netForce / totalVehicleMass;
                accelData.push(acceleration);


                speed += acceleration * dt;
                if (speed < 0) speed = 0;
                distance += speed * dt;
                time += dt;
                maxSpeedReached = Math.max(maxSpeedReached, speed);
                continue; // Skip to next iteration for the rest of the shift duration
            }

            // RPM Calculations (prioritized for torque lookup)
            if (speed > 0.1 && actualGearRatios[currentGear] > 0) {
                engineRpm = (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI); // rad/s to RPM
                engineRpm = Math.max(idleRpmEngine, engineRpm);
            } else {
                engineRpm = idleRpmEngine;
            }
            motorRpm = (speed / tireRadius) * finalDriveRatio * (30 / Math.PI);
            motorRpm = Math.max(idleRpmMotor, motorRpm);

            // Cap RPMs by their redlines
            if (engineRpm > engineRedlineRpm) engineRpm = engineRedlineRpm;
            if (motorRpm > motorRedlineRpm) motorRpm = motorRedlineRpm;

            // --- Torque and Power Calculations ---
            let engineTorqueAtRpm = getTorque(engineRpm, engineTorqueCurve);
            let motorTorqueAtRpm = (simulationMode === "engine_only" || batteryChargeJoules <= 0) ? 0 : getTorque(motorRpm, motorTorqueCurve);

            // Calculate power from torque and RPM (P = T * RPM * 2*PI/60)
            let enginePowerW = engineTorqueAtRpm * engineRpm * (Math.PI / 30);
            if (enginePowerW > maxEnginePowerW_fromInput) {
                engineTorqueAtRpm = (maxEnginePowerW_fromInput / (engineRpm * (Math.PI / 30))) || 0;
                enginePowerW = maxEnginePowerW_fromInput; // Cap power
            }

            let motorPowerW = motorTorqueAtRpm * motorRpm * (Math.PI / 30);
            if (motorPowerW > maxMotorPowerW_fromInput) {
                motorTorqueAtRpm = (maxMotorPowerW_fromInput / (motorRpm * (Math.PI / 30))) || 0;
                motorPowerW = maxMotorPowerW_fromInput; // Cap power
            }

            // Battery discharge power limit from input
            if (motorPowerW > maxBatteryDischargePowerW_fromInput && simulationMode !== "engine_only") {
                motorPowerW = maxBatteryDischargePowerW_fromInput;
                motorTorqueAtRpm = (motorPowerW / (motorRpm * (Math.PI / 30))) || 0;
            }

            // Battery consumption
            if (simulationMode !== "engine_only" && motorPowerW > 0 && batteryChargeJoules > 0) {
                batteryChargeJoules -= motorPowerW * dt; // Deduct energy used by motor
                if (batteryChargeJoules < 0) {
                    batteryChargeJoules = 0;
                    motorTorqueAtRpm = 0; // Battery depleted for this step
                    motorPowerW = 0;
                }
            } else if (simulationMode !== "engine_only") {
                motorTorqueAtRpm = 0; // Ensure motor torque is zero if no charge or not engine_only mode
                motorPowerW = 0;
            }
            // Placeholder for battery charging (e.g. during braking or from engine) - not implemented

            // --- Total Wheel Torque ---
            let engineTorqueAtWheels = 0;
            if (actualGearRatios[currentGear] > 0) { // No engine torque to wheels if in neutral (gear 0)
                 engineTorqueAtWheels = engineTorqueAtRpm * actualGearRatios[currentGear] * finalDriveRatio * drivetrainEfficiency;
            }

            let motorTorqueAtWheels = motorTorqueAtRpm * finalDriveRatio * drivetrainEfficiency;

            let totalWheelTorque = engineTorqueAtWheels + motorTorqueAtWheels;
            // Apply user-defined max total torque cap
            totalWheelTorque = Math.min(totalWheelTorque, simParams.maxTotalTorqueNm);


            // --- Driving and Resistive Forces ---
            const drivingForce = totalWheelTorque / tireRadius;

            const currentAirResistance = 0.5 * airDensity * frontalArea * dragCoefficient * speed * speed;
            const currentRollingResistance = rollingResistanceCoefficient * totalVehicleMass * g;
            const currentGradientResistance = totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100));

            const netForce = drivingForce - (currentAirResistance + currentRollingResistance + currentGradientResistance);

            // --- Acceleration ---
            const acceleration = netForce / totalVehicleMass;
            accelData.push(acceleration);

            // Update vehicle state
            speed += acceleration * dt;
            if (speed < 0) speed = 0;
            distance += speed * dt;
            time += dt;
            maxSpeedReached = Math.max(maxSpeedReached, speed);

            // Metric tracking (0-100, 80-120, 400m)
            const currentSpeedKmh = speed * 3.6;

            if (!achieved100kph && currentSpeedKmh >= 100) {
                timeTo100kph = time;
                achieved100kph = true;
            }
            if (!achieved400m && distance >= 400) {
                timeTo400m = time;
                achieved400m = true;
            }

            // 80-120 km/h tracking
            if (!achieved80kph && currentSpeedKmh >= 80) {
                timeAt80kph = time;
                achieved80kph = true;
            }
            if (achieved80kph && !achieved120kphAfter80 && currentSpeedKmh >= 120) {
                timeTo120kphFrom80 = time - timeAt80kph;
                achieved120kphAfter80 = true;
            }

            // Gear Shifting Logic
             if (engineRpm >= commonShiftRpmEngine && currentGear < actualGearRatios.length - 1 && currentGear > 0 && !isShifting && actualGearRatios[currentGear+1] > 0) {
                isShifting = true;
                shiftTimer = simParams.shiftTimeSeconds; // Use shift time from params
            }

            // End conditions
            if (acceleration <= 0.01 && speed > 1 && time > 10) {
                if ( (engineRpm < commonShiftRpmEngine && engineRpm > idleRpmEngine + 100) || currentGear === actualGearRatios.length -1 || actualGearRatios[currentGear+1] === 0) {
                     console.log(`Simulation ended: Low acceleration (${acceleration.toFixed(2)} m/s^2) at t=${time.toFixed(1)}s, speed=${(speed*3.6).toFixed(1)}km/h, gear=${currentGear}, engineRPM=${engineRpm.toFixed(0)}`);
                     break;
                }
            }
            if (engineRpm >= engineRedlineRpm && currentGear > 0 && actualGearRatios[currentGear] > 0) { // Hit redline
                 if (currentGear === actualGearRatios.length - 1 || actualGearRatios[currentGear+1] === 0) { // And in top gear
                    console.log(`Simulation ended: Engine redline hit in top gear at t=${time.toFixed(1)}s`);
                    break;
                 } else if (!isShifting) { // If not already shifting, force shift
                    isShifting = true;
                    shiftTimer = simParams.shiftTimeSeconds;
                 }
            }
            if (speed < 0.1 && time > 10 && acceleration < 0) { // Stuck or rolled back
                console.log(`Simulation ended: Vehicle stopped/stuck at t=${time.toFixed(1)}s`);
                break;
            }


        } // End of while loop

        return {
            timeTo100kph: achieved100kph ? timeTo100kph.toFixed(2) : "N/A",
            timeTo400m: achieved400m ? timeTo400m.toFixed(2) : "N/A",
            time80To120kph: achieved120kphAfter80 ? timeTo120kphFrom80.toFixed(2) : "N/A",
            maxSpeedKmh: (maxSpeedReached * 3.6).toFixed(1),
            timeData,
            speedDataKmh,
            accelData,
            engineRpmData
            // motorRpmData // if tracked
        };
    }


    function calculatePerformance(
        mass, wheelRadius, dragCoeff, frontalArea,
        enginePowerKw, motorPowerKw, batteryCapKwh, initialSoc,
        engineTorqueCurve, motorTorqueCurve
    ) {
        // --- Pre-calculation Validation ---
        let allInputsValid = true;
        // Validate all numeric fields first using the config
        numericFieldsToValidateConfig.forEach(field => {
            const el = document.getElementById(field.id);
            if (el) {
                if (!validateNumericInput(el, field.min, field.max, false)) { // false for allowEmpty, as these are generally required for calc
                    allInputsValid = false;
                    console.warn(`Pre-calc validation failed for numeric field: ${field.id}`);
                }
            }
        });

        // Validate complex text/textarea fields
        if (!validateGearRatiosInput(document.getElementById('gearRatios'), false)) { // false for allowEmpty
            allInputsValid = false;
            console.warn("Pre-calc validation failed for: gearRatios");
        }
        // For torque curves, only fail if they are NOT empty AND invalid. Empty motor curve is allowed.
        const engineTorqueElValid = validateTorqueCurveInput('engine-torque-curve', true, false); // showAlerts=true, allowEmpty=false
        if (!engineTorqueElValid) {
            allInputsValid = false;
            console.warn("Pre-calc validation failed for: engine-torque-curve");
        }
        const motorTorqueEl = document.getElementById('motor-torque-curve');
        if (motorTorqueEl.value.trim() !== "") { // Only validate if not empty
            if (!validateTorqueCurveInput('motor-torque-curve', true, false)) { // showAlerts=true, allowEmpty=false (because it's not empty)
                 allInputsValid = false;
                 console.warn("Pre-calc validation failed for: motor-torque-curve (non-empty but invalid)");
            }
        }


        if (!allInputsValid) {
            alert("Some inputs are invalid or incomplete. Please correct the highlighted fields before calculating.");
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }
        // --- End Pre-calculation Validation ---

        // Read all input values from the DOM
        const simParams = {
            vehicleMass: parseFloat(document.getElementById('vehicle-mass').value) || 1500,
            tireRadius: parseFloat(document.getElementById('tireRadius').value) || 0.3, // Wheel Radius was old ID
            dragCoefficient: parseFloat(document.getElementById('drag-coefficient').value) || 0.3,
            frontalArea: parseFloat(document.getElementById('frontal-area').value) || 2.2,
            maxEnginePowerKw: parseFloat(document.getElementById('max-engine-power').value) || 150,
            maxMotorPowerKw: parseFloat(document.getElementById('max-motor-power').value) || 75,
            batteryCapacityKwh: parseFloat(document.getElementById('battery-capacity').value) || 10,
            initialBatteryChargePercent: parseFloat(document.getElementById('initial-battery-charge').value) || 80,
            roadGradientPercent: parseFloat(document.getElementById('road-gradient').value) || 0,
            rollingResistanceCoefficient: parseFloat(document.getElementById('rollingResistanceCoefficient').value) || 0.01,
            gearRatios: (document.getElementById('gearRatios').value.split(',').map(Number).filter(n => !isNaN(n) && n > 0)),
            finalDriveRatio: parseFloat(document.getElementById('finalDriveRatio').value) || 3.5,
            commonShiftRpmEngine: parseInt(document.getElementById('commonShiftRpmEngine').value) || 5500,
            engineRedlineRpm: parseInt(document.getElementById('engineRedlineRpm').value) || 6500,
            motorRedlineRpm: parseInt(document.getElementById('motorRedlineRpm').value) || 15000,
            shiftTimeSeconds: parseFloat(document.getElementById('shiftTimeSeconds').value) || 0.2,
            additionalMass: parseFloat(document.getElementById('additionalMass').value) || 0,
            drivetrainEfficiency: (parseFloat(document.getElementById('drivetrainEfficiency').value) || 85) / 100, // Convert % to decimal
            maxTotalTorqueNm: parseFloat(document.getElementById('maxTotalTorqueNm').value) || 1000,
            maxBatteryDischargePowerKw: parseFloat(document.getElementById('maxBatteryDischargePowerKw').value) || 200,
        };

        // Additional cross-field validation after reading simParams
        if (simParams.commonShiftRpmEngine >= simParams.engineRedlineRpm) {
            alert("Engine Shift RPM must be less than Engine Redline RPM.");
            updateValidationFeedback(document.getElementById('commonShiftRpmEngine'), false);
            // Potentially mark engineRedlineRpm as well, or just the one that needs to change
            // allInputsValid = false; // This flag was local to the block above, re-check or ensure it's handled
            // To integrate with the existing allInputsValid check, this logic should ideally be part of it.
            // For now, direct return:
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }


        // These specific critical checks are somewhat redundant if pre-calc validation is thorough,
        // but serve as a final guard, especially for values derived after initial parsing (like simParams.gearRatios.length)
        if (simParams.gearRatios.length === 0) { // This check is good as it's post-parsing
            alert("Gear ratios are invalid or result in no usable gears. Please provide comma-separated numbers (e.g., 3.0,2.0,1.4).");
            updateValidationFeedback(document.getElementById('gearRatios'), false); // Ensure UI reflects this
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }

        console.log("Starting HYBRID simulation with params:", simParams);
        // Engine torque curve is essential.
        if (!engineTorqueCurve || engineTorqueCurve.length === 0) {
            alert("Engine torque curve data is missing or invalid. Cannot run simulation.");
            // updateValidationFeedback is already called by validateTorqueCurveInput during pre-check
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }

        // Motor torque curve can be empty (engine-only mode or user choice)
        if (!motorTorqueCurve || motorTorqueCurve.length === 0) {
            console.warn("Motor torque curve is empty. Simulation will run assuming no motor assistance for hybrid mode, or correctly for engine-only mode.");
        }

        const hybridResults = runSimulation(simParams, engineTorqueCurve, motorTorqueCurve, "hybrid");

        console.log("Starting ENGINE-ONLY top speed simulation with params:", simParams);
        const engineOnlyTopSpeedResults = runSimulation(simParams, engineTorqueCurve, [], "engine_only");


        // Dummy fuel consumption and electric range
        const fuelConsumption = simParams.maxEnginePowerKw > 0 ? (simParams.vehicleMass / 200 + Math.random() * 2).toFixed(1) : "N/A";
        const electricRange = simParams.batteryCapacityKwh > 0 && simParams.maxMotorPowerKw > 0 ? (simParams.batteryCapacityKwh * 5 + Math.random() * 10).toFixed(1) : "N/A";

        return {
            maxSpeed: hybridResults.maxSpeedKmh,
            accelerationTime: hybridResults.timeTo100kph,
            timeTo400m: hybridResults.timeTo400m,
            time80To120kph: hybridResults.time80To120kph,
            engineOnlyTopSpeed: engineOnlyTopSpeedResults.maxSpeedKmh,
            fuelConsumption: fuelConsumption,
            electricRange: electricRange,
            graphData: { // This is already structured as expected by initOrUpdateCharts
                time: hybridResults.timeData, // x-axis
                speed: hybridResults.speedDataKmh, // y-axis for speed chart
                acceleration: hybridResults.accelData, // y-axis for accel chart
                engineRpm: hybridResults.engineRpmData, // y-axis for RPM chart
            }
        };
    }

    function displayResults(results) {
        document.getElementById('max-speed').textContent = results.maxSpeed ? results.maxSpeed + ' km/h (Hybrid)' : 'N/A';
        document.getElementById('acceleration-time').textContent = results.accelerationTime ? results.accelerationTime + ' s (0-100km/h)' : 'N/A';

        const timeTo400mEl = document.getElementById('time-to-400m') || createResultDisplayField('time-to-400m', '0-400m Time (s)');
        timeTo400mEl.textContent = results.timeTo400m ? results.timeTo400m + ' s' : 'N/A';

        const time80To120El = document.getElementById('time-80-120') || createResultDisplayField('time-80-120', '80-120km/h Time (s)');
        time80To120El.textContent = results.time80To120kph ? results.time80To120kph + ' s' : 'N/A';

        const engineTopSpeedEl = document.getElementById('engine-only-top-speed') || createResultDisplayField('engine-only-top-speed', 'Top Speed (Engine Only, km/h)');
        engineTopSpeedEl.textContent = results.engineOnlyTopSpeed ? results.engineOnlyTopSpeed + ' km/h' : 'N/A';

        document.getElementById('fuel-consumption').textContent = results.fuelConsumption + ' L/100km'; // Still dummy
        document.getElementById('electric-range').textContent = results.electricRange + ' km'; // Still dummy

        if (results.graphData) {
            console.log("Graph Data Available for plotting:", results.graphData);
            initOrUpdateCharts(results.graphData); // Call the chart function
        } else {
            console.warn("No graph data found in results.");
            // Optionally clear charts if no data or hide them
        }
    }
});
