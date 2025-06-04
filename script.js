// script.js (한국어화 적용)
document.addEventListener('DOMContentLoaded', () => { // DOM 내용 로드 완료 시 실행
    const calculateButton = document.getElementById('calculate-button'); // "성능 계산" 버튼

    if (calculateButton) {
        calculateButton.addEventListener('click', () => {
            // 1. 입력 값 읽기
            const vehicleMass = parseFloat(document.getElementById('vehicle-mass').value);
            // 'wheel-radius'는 'tireRadius'로 ID가 변경되었으므로, 해당 ID로 읽어야 합니다.
            // 이 부분은 calculatePerformance 함수 내부에서 simParams 객체 생성 시 처리되므로 여기서는 중복.
            // const tireRadius = parseFloat(document.getElementById('tireRadius').value);
            const dragCoefficient = parseFloat(document.getElementById('drag-coefficient').value);
            const frontalArea = parseFloat(document.getElementById('frontal-area').value);
            const maxEnginePower = parseFloat(document.getElementById('max-engine-power').value); // kW 단위
            const maxMotorPower = parseFloat(document.getElementById('max-motor-power').value); // kW 단위
            const batteryCapacity = parseFloat(document.getElementById('battery-capacity').value); // kWh 단위
            const initialBatteryCharge = parseFloat(document.getElementById('initial-battery-charge').value); // % 단위

            // 2. 토크 커브 데이터 파싱
            const engineTorqueCurveData = parseTorqueCurve(document.getElementById('engine-torque-curve').value);
            const motorTorqueCurveData = parseTorqueCurve(document.getElementById('motor-torque-curve').value);

            // 3. 성능 계산 실행
            // calculatePerformance 함수는 이제 내부에서 모든 DOM 값을 읽으므로, 파라미터 전달 방식 변경.
            const results = calculatePerformance(engineTorqueCurveData, motorTorqueCurveData);


            // 4. 결과 표시
            displayResults(results);
        });
    }

    // 차트 인스턴스 변수
    let timeVsSpeedChartInstance = null;
    let timeVsAccelerationChartInstance = null;
    let timeVsEngineRpmChartInstance = null;

    // --- 입력 유효성 검사 헬퍼 함수 ---
    function updateValidationFeedback(element, isValid) {
        // isValid: 유효한지 여부 (boolean)
        // element: 유효성 검사를 진행할 DOM 요소
        if (isValid) {
            element.classList.remove('border-red-500'); // 빨간 테두리 제거
            if (!element.classList.contains('border-gray-300')) {
                 element.classList.add('border-gray-300'); // 기본 테두리 색상
            }
        } else {
            element.classList.remove('border-gray-300'); // 기본 테두리 제거
            element.classList.add('border-red-500'); // 유효하지 않은 경우 빨간 테두리 추가
        }
    }

    function validateNumericInput(element, minValue = -Infinity, maxValue = Infinity, allowEmpty = false) {
        // element: 검사할 input 요소
        // minValue: 허용되는 최소값
        // maxValue: 허용되는 최대값
        // allowEmpty: 빈 값을 허용할지 여부
        if (allowEmpty && element.value.trim() === "") {
            updateValidationFeedback(element, true); // 빈 값을 허용하고 실제로 비어있으면 유효 처리
            return true;
        }
        const value = parseFloat(element.value);
        const isValid = !isNaN(value) && isFinite(value) && value >= minValue && value <= maxValue;
        updateValidationFeedback(element, isValid);
        return isValid;
    }

    function validateGearRatiosInput(element, allowEmpty = false) {
        if (allowEmpty && element.value.trim() === "") {
            updateValidationFeedback(element, true);
            return true;
        }
        const parts = element.value.split(',');
        if (parts.some(part => part.trim() === "")) {
             updateValidationFeedback(element, false);
             return false;
        }
        const gears = parts.map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0);
        const isValid = gears.length > 0 && gears.length === parts.length;
        updateValidationFeedback(element, isValid);
        return isValid;
    }

    function validateTorqueCurveInput(elementId, showAlertsOnParseFail = false, allowEmpty = true) {
        const textarea = document.getElementById(elementId);
        if (!textarea) return true;
        const dataString = textarea.value;

        if (allowEmpty && dataString.trim() === "") {
            updateValidationFeedback(textarea, true);
            return true;
        }
        const curve = parseTorqueCurve(dataString, showAlertsOnParseFail);
        const isValid = curve.length > 0;
        updateValidationFeedback(textarea, isValid);
        return isValid;
    }
    // --- 입력 유효성 검사 헬퍼 함수 종료 ---

    // 숫자 입력 필드 유효성 검사 설정 (전역 접근 가능)
    const numericFieldsToValidateConfig = [
        { id: 'vehicle-mass', min: 1, default: 1500, name: '차량 질량' },
        { id: 'tireRadius', min: 0.1, max: 1, default: 0.3, name: '타이어 반경' },
        { id: 'drag-coefficient', min: 0, max: 2, default: 0.3, name: '항력 계수' },
        { id: 'frontal-area', min: 0.1, max: 5, default: 2.2, name: '전면 면적' },
        { id: 'max-engine-power', min: 0, default: 150, name: '최대 엔진 파워' },
        { id: 'max-motor-power', min: 0, default: 75, name: '최대 모터 파워' },
        { id: 'battery-capacity', min: 0, default: 10, name: '배터리 용량' },
        { id: 'initial-battery-charge', min: 0, max: 100, default: 80, name: '초기 배터리 충전율' },
        { id: 'road-gradient', min: -100, max: 100, default: 0, name: '도로 경사도' },
        { id: 'rollingResistanceCoefficient', min: 0, max: 0.2, default: 0.01, name: '구름 저항 계수' },
        { id: 'finalDriveRatio', min: 0.1, default: 3.5, name: '최종 감속비' },
        { id: 'commonShiftRpmEngine', min: 1000, default: 5500, name: '엔진 변속 RPM' },
        { id: 'engineRedlineRpm', min: 1000, default: 6500, name: '엔진 레드라인 RPM' },
        { id: 'motorRedlineRpm', min: 0, default: 15000, name: '모터 레드라인 RPM' },
        { id: 'shiftTimeSeconds', min: 0, max: 2, default: 0.2, name: '변속 시간' },
        { id: 'additionalMass', min: 0, default: 0, name: '추가 질량' },
        { id: 'drivetrainEfficiency', min: 0, max: 100, default: 85, name: '구동계 효율' },
        { id: 'maxTotalTorqueNm', min: 0, default: 1000, name: '최대 허용 총 토크' },
        { id: 'maxBatteryDischargePowerKw', min: 0, default: 200, name: '최대 배터리 방전 파워' }
    ];

    // DOMContentLoaded 시 유효성 검사 리스너 연결
    numericFieldsToValidateConfig.forEach(field => {
        const el = document.getElementById(field.id);
        if (el) {
            el.addEventListener('input', () => {
                validateNumericInput(el, field.min, field.max, false);
            });
            if (el.value.trim() !== '') {
                validateNumericInput(el, field.min, field.max, false);
            }
        } else {
            console.warn(`유효성 검사 설정: ID '${field.id}'에 해당하는 요소를 찾을 수 없습니다.`);
        }
    });

    const gearRatiosEl = document.getElementById('gearRatios');
    if (gearRatiosEl) {
        gearRatiosEl.addEventListener('input', () => validateGearRatiosInput(gearRatiosEl, false));
        if (gearRatiosEl.value.trim() !== '') validateGearRatiosInput(gearRatiosEl, false);
    } else {
        console.warn("유효성 검사 설정: ID 'gearRatios' 요소를 찾을 수 없습니다.");
    }

    const engineTorqueEl = document.getElementById('engine-torque-curve');
    if(engineTorqueEl) {
        engineTorqueEl.addEventListener('input', () => validateTorqueCurveInput('engine-torque-curve', false, false));
        if (engineTorqueEl.value.trim() !== '') validateTorqueCurveInput('engine-torque-curve', false, false);
    } else {
        console.warn("유효성 검사 설정: ID 'engine-torque-curve' 요소를 찾을 수 없습니다.");
    }

    const motorTorqueEl = document.getElementById('motor-torque-curve');
    if(motorTorqueEl) {
        motorTorqueEl.addEventListener('input', () => validateTorqueCurveInput('motor-torque-curve', false, true));
        if (motorTorqueEl.value.trim() !== '') validateTorqueCurveInput('motor-torque-curve', false, true);
    } else {
        console.warn("유효성 검사 설정: ID 'motor-torque-curve' 요소를 찾을 수 없습니다.");
    }

    const loadExampleDataBtn = document.getElementById('loadExampleDataBtn');
    if (loadExampleDataBtn) {
        loadExampleDataBtn.addEventListener('click', loadExampleData);
    }
    // --- DOMContentLoaded 리스너 종료 ---

    // 예시 데이터 객체
    const exampleData = {
        'vehicle-mass': 1650, 'tireRadius': 0.32, 'drag-coefficient': 0.28, 'frontal-area': 2.3,
        'max-engine-power': 140, 'max-motor-power': 85, 'battery-capacity': 12, 'initial-battery-charge': 75,
        'road-gradient': 0, 'rollingResistanceCoefficient': 0.009, 'gearRatios': "3.8,2.2,1.5,1.1,0.85",
        'finalDriveRatio': 3.45, 'commonShiftRpmEngine': 6000, 'engineRedlineRpm': 6800, 'motorRedlineRpm': 16000,
        'shiftTimeSeconds': 0.15, 'additionalMass': 0, 'drivetrainEfficiency': 88,
        'maxTotalTorqueNm': 550, 'maxBatteryDischargePowerKw': 100,
        'engine-torque-curve': `1000,150\n1500,180\n2000,220\n2500,240\n3000,255\n3500,260\n4000,260\n4500,250\n5000,235\n5500,220\n6000,200\n6500,180\n6800,170`,
        'motor-torque-curve': `0,250\n500,250\n1000,245\n1500,240\n2000,230\n3000,220\n4000,210\n5000,200\n6000,185\n8000,160\n10000,140\n12000,120\n14000,100\n16000,80`
    };

    // 예시 데이터 로드 함수
    function loadExampleData() {
        for (const config of numericFieldsToValidateConfig) {
            if (exampleData.hasOwnProperty(config.id)) {
                const value = exampleData[config.id];
                if (typeof value !== 'number' || value < (config.min || -Infinity) || value > (config.max || Infinity)) {
                    console.error(`${config.name || config.id}에 대한 예시 데이터(${value})가 정의된 범위[${config.min}-${config.max}]를 벗어났습니다. exampleData를 수정해주세요.`);
                }
            }
        }
        const exampleGearParts = exampleData['gearRatios'].split(',');
        if (exampleGearParts.some(part => isNaN(parseFloat(part.trim())) || parseFloat(part.trim()) <= 0)) {
             console.error(`기어비 예시 데이터("${exampleData['gearRatios']}")에 유효하지 않은 항목이 포함되어 있습니다. exampleData를 수정해주세요.`);
        }

        for (const key in exampleData) {
            const element = document.getElementById(key);
            if (element) {
                element.value = exampleData[key];
                const fieldConfig = numericFieldsToValidateConfig.find(f => f.id === key);
                if (fieldConfig) {
                    validateNumericInput(element, fieldConfig.min, field.max, false);
                } else if (key === 'gearRatios') {
                    validateGearRatiosInput(element, false);
                } else if (key === 'engine-torque-curve' || key === 'motor-torque-curve') {
                    validateTorqueCurveInput(key, false, false);
                }
            } else {
                console.warn(`예시 데이터 로드: ID '${key}'에 해당하는 요소를 DOM에서 찾을 수 없습니다.`);
            }
        }
        if (timeVsSpeedChartInstance) timeVsSpeedChartInstance.destroy();
        if (timeVsAccelerationChartInstance) timeVsAccelerationChartInstance.destroy();
        if (timeVsEngineRpmChartInstance) timeVsEngineRpmChartInstance.destroy();
        timeVsSpeedChartInstance = null; timeVsAccelerationChartInstance = null; timeVsEngineRpmChartInstance = null;

        document.getElementById('max-speed').textContent = 'N/A';
        document.getElementById('acceleration-time').textContent = 'N/A';
        const timeTo400mEl = document.getElementById('time-to-400m'); if(timeTo400mEl) timeTo400mEl.textContent = 'N/A';
        const time80To120El = document.getElementById('time-80-120'); if(time80To120El) time80To120El.textContent = 'N/A';
        const engineTopSpeedEl = document.getElementById('engine-only-top-speed'); if(engineTopSpeedEl) engineTopSpeedEl.textContent = 'N/A';
        document.getElementById('fuel-consumption').textContent = 'N/A';
        document.getElementById('electric-range').textContent = 'N/A';

        alert("예시 값을 성공적으로 불러왔습니다. 필요에 따라 값을 조정한 후 '성능 계산' 버튼을 클릭하세요.");
    }

    // 토크 커브 데이터 파싱 함수
    function parseTorqueCurve(dataString, showAlerts = true) {
        if (!dataString) return [];
        const lines = dataString.trim().split('\n');
        const curve = [];
        const headerKeywords = ['rpm', 'torque', 'speed', 'value', '속도', '토크']; // 한국어 헤더 키워드 추가

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue; // 빈 줄 건너뛰기

            let parts = trimmedLine.split(',');
            if (parts.length < 2) parts = trimmedLine.split(/\s+/);

            if (parts.length === 2) {
                const firstPart = parts[0].toLowerCase();
                if (headerKeywords.some(keyword => firstPart.includes(keyword)) || isNaN(parseFloat(parts[0]))) {
                    console.log(`헤더 또는 유효하지 않은 줄 건너뜀: "${line}"`);
                    continue;
                }
                const rpm = parseFloat(parts[0]);
                const torque = parseFloat(parts[1]);
                if (!isNaN(rpm) && !isNaN(torque)) {
                    curve.push({ rpm, torque });
                } else {
                    console.warn(`파싱 불가 라인: "${line}". 숫자 두 개가 필요합니다.`);
                }
            } else {
                console.warn(`예상치 못한 형식의 라인 건너뜀: "${line}"`);
            }
        }
        if (curve.length === 0 && showAlerts && dataString.trim() !== "") {
            alert(`토크 커브 입력에서 유효한 데이터 포인트를 파싱할 수 없습니다. 데이터 시작: "${dataString.substring(0,100)}...". 형식을 확인해주세요 ('RPM,토크' 또는 탭/공백 구분, 한 줄에 한 항목).`);
        }
        curve.sort((a, b) => a.rpm - b.rpm); // RPM 기준으로 정렬
        return curve;
    }

    // 특정 RPM에서 토크를 가져오는 함수 (선형 보간)
    function getTorque(targetRpm, torqueCurve) {
        if (!torqueCurve || torqueCurve.length === 0) return 0; // 토크 데이터 없음

        if (targetRpm <= torqueCurve[0].rpm) return torqueCurve[0].torque; // 첫 데이터 포인트 이하 RPM
        if (targetRpm >= torqueCurve[torqueCurve.length - 1].rpm) return torqueCurve[torqueCurve.length - 1].torque; // 마지막 데이터 포인트 이상 RPM

        let lowerPoint = torqueCurve[0], upperPoint = torqueCurve[torqueCurve.length - 1];
        for (let i = 0; i < torqueCurve.length - 1; i++) {
            if (targetRpm >= torqueCurve[i].rpm && targetRpm <= torqueCurve[i + 1].rpm) {
                lowerPoint = torqueCurve[i]; upperPoint = torqueCurve[i + 1]; break;
            }
        }
        const rpmRange = upperPoint.rpm - lowerPoint.rpm;
        if (rpmRange === 0) return lowerPoint.torque; // 동일 RPM 포인트 방지
        const torqueRange = upperPoint.torque - lowerPoint.torque;
        return lowerPoint.torque + (torqueRange * (targetRpm - lowerPoint.rpm) / rpmRange); // 선형 보간
    }

    // 차트 초기화 또는 업데이트 함수
    function initOrUpdateCharts(simulationData) {
        if (!simulationData || !simulationData.time || !simulationData.speed || !simulationData.acceleration || !simulationData.engineRpm) {
            console.warn("차트 데이터가 불완전합니다. 차트 업데이트를 건너<0xEB><0x9B><0x84>니다.");
            return;
        }
        const commonOptions = (yLabel, beginAtZero = false) => ({
            responsive: true, maintainAspectRatio: false,
            scales: {
                x: { title: { display: true, text: '시간 (초)' },
                     ticks: { callback: (v, i, vals) => (i % Math.max(1, Math.floor(vals.length / 20)) === 0) ? simulationData.time[i].toFixed(1) : '', maxRotation:0, autoSkip:false }},
                y: { title: { display: true, text: yLabel }, beginAtZero: beginAtZero }
            },
            elements: { point: { radius: 0 } },
            animation: { duration: 0 }
        });

        if (timeVsSpeedChartInstance) timeVsSpeedChartInstance.destroy();
        timeVsSpeedChartInstance = new Chart(document.getElementById('timeVsSpeedChart').getContext('2d'), {
            type: 'line', data: { labels: simulationData.time, datasets: [{ label: '차속 (km/h)', data: simulationData.speed, borderColor: 'rgba(54, 162, 235, 1)', tension: 0.1 }] },
            options: commonOptions('차속 (km/h)', true)
        });
        if (timeVsAccelerationChartInstance) timeVsAccelerationChartInstance.destroy();
        timeVsAccelerationChartInstance = new Chart(document.getElementById('timeVsAccelerationChart').getContext('2d'), {
            type: 'line', data: { labels: simulationData.time, datasets: [{ label: '가속도 (m/s²)', data: simulationData.acceleration, borderColor: 'rgba(255, 99, 132, 1)', tension: 0.1 }] },
            options: commonOptions('가속도 (m/s²)', false)
        });
        if (timeVsEngineRpmChartInstance) timeVsEngineRpmChartInstance.destroy();
        timeVsEngineRpmChartInstance = new Chart(document.getElementById('timeVsEngineRpmChart').getContext('2d'), {
            type: 'line', data: { labels: simulationData.time, datasets: [{ label: '엔진 RPM', data: simulationData.engineRpm, borderColor: 'rgba(75, 192, 192, 1)', tension: 0.1 }] },
            options: commonOptions('엔진 RPM', true)
        });
    }

    // --- 전역 상수 ---
    const g = 9.81; // 중력 가속도 (m/s^2)
    const airDensity = 1.225; // 공기 밀도 (kg/m^3)
    const idleRpmEngine = 800; // 엔진 아이들 RPM (기본값)
    const idleRpmMotor = 0;   // 모터 아이들 RPM (기본값)

    // 시뮬레이션 실행 함수
    function runSimulation(simParams, engineTorqueCurve, motorTorqueCurve, simulationMode = "hybrid") {
        let {
            vehicleMass, tireRadius, dragCoefficient, frontalArea,
            maxEnginePowerKw, maxMotorPowerKw, batteryCapacityKwh, initialBatteryChargePercent,
            roadGradientPercent, rollingResistanceCoefficient, gearRatios, finalDriveRatio,
            commonShiftRpmEngine, engineRedlineRpm, motorRedlineRpm, shiftTimeSeconds, additionalMass,
            drivetrainEfficiency, maxTotalTorqueNm, maxBatteryDischargePowerKw
        } = simParams;

        const totalVehicleMass = vehicleMass + additionalMass; // 총 차량 질량
        const maxEnginePowerW = maxEnginePowerKw * 1000;    // 엔진 최대 파워 (W)
        const maxMotorPowerW = maxMotorPowerKw * 1000;      // 모터 최대 파워 (W)
        const maxBatteryDischargePowerW = maxBatteryDischargePowerKw * 1000; // 배터리 최대 방전 파워 (W)

        let time = 0, speed = 0, distance = 0; // 시뮬레이션 상태 변수
        const actualGearRatios = [0, ...gearRatios.filter(g => g > 0)]; // 중립 기어(0) 추가 및 유효한 기어만 필터링
        let currentGear = actualGearRatios.length > 1 ? 1 : 0; // 유효한 기어가 있으면 1단, 아니면 중립
        if(actualGearRatios.length <=1 && currentGear === 1) currentGear = 0; // 방어 코드: 기어가 하나뿐(중립뿐)이면 0단으로 강제.

        let engineRpm = idleRpmEngine, motorRpm = idleRpmMotor;
        let batteryChargeJoules = batteryCapacityKwh * 3.6e6 * (initialBatteryChargePercent / 100);
        let isShifting = false, shiftTimer = 0;

        const dt = 0.05, maxTime = 120; // 시간 간격, 최대 시간
        const timeData=[], speedDataKmh=[], accelData=[], engineRpmData=[]; // 결과 데이터 배열
        let timeTo100kph = -1, timeTo400m = -1, maxSpeedReached = 0;
        let timeAt80kph = -1, timeTo120kphFrom80 = -1;
        let achieved100kph=false, achieved400m=false, achieved80kph=false, achieved120kphAfter80=false;

        // --- 주 시뮬레이션 루프 ---
        while (time < maxTime) {
            timeData.push(time); speedDataKmh.push(speed * 3.6); engineRpmData.push(engineRpm);

            if (isShifting) { // 변속 중 로직
                shiftTimer -= dt;
                if (shiftTimer <= 0) {
                    isShifting = false; currentGear++;
                    if (currentGear >= actualGearRatios.length) currentGear = actualGearRatios.length - 1;
                }
                engineRpm = speed > 0.1 && actualGearRatios[currentGear] > 0 ? Math.max(idleRpmEngine, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmEngine;
                motorRpm = speed > 0.1 ? Math.max(idleRpmMotor, (speed / tireRadius) * finalDriveRatio * (30 / Math.PI)) : idleRpmMotor;

                const resistiveForce = (0.5 * airDensity * frontalArea * dragCoefficient * speed * speed) +
                                     (rollingResistanceCoefficient * totalVehicleMass * g) +
                                     (totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100)));
                const acceleration = -resistiveForce / totalVehicleMass;
                accelData.push(acceleration);
                speed = Math.max(0, speed + acceleration * dt);
                distance += speed * dt; time += dt; maxSpeedReached = Math.max(maxSpeedReached, speed);
                continue;
            }

            // RPM 계산
            engineRpm = (speed > 0.1 && actualGearRatios[currentGear] > 0) ? Math.max(idleRpmEngine, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmEngine;
            motorRpm = (speed > 0.1) ? Math.max(idleRpmMotor, (speed / tireRadius) * finalDriveRatio * (30 / Math.PI)) : idleRpmMotor;
            if (engineRpm > engineRedlineRpm) engineRpm = engineRedlineRpm;
            if (motorRpm > motorRedlineRpm) motorRpm = motorRedlineRpm;

            // 토크 및 파워 계산
            let engTorque = getTorque(engineRpm, engineTorqueCurve);
            let motTorque = (simulationMode === "engine_only" || batteryChargeJoules <= 0) ? 0 : getTorque(motorRpm, motorTorqueCurve);
            let engPowerW = engTorque * engineRpm * (Math.PI / 30);
            if (engPowerW > maxEnginePowerW) { engTorque = (maxEnginePowerW / (engineRpm * (Math.PI / 30))) || 0; engPowerW = maxEnginePowerW; }
            let motPowerW = motTorque * motorRpm * (Math.PI / 30);
            if (motPowerW > maxMotorPowerW) { motTorque = (maxMotorPowerW / (motorRpm * (Math.PI / 30))) || 0; motPowerW = maxMotorPowerW; }
            if (motPowerW > maxBatteryDischargePowerW && simulationMode !== "engine_only") {
                motPowerW = maxBatteryDischargePowerW; motTorque = (motPowerW / (motorRpm * (Math.PI / 30))) || 0;
            }

            // 배터리 소모
            if (simulationMode !== "engine_only" && motPowerW > 0 && batteryChargeJoules > 0) {
                batteryChargeJoules -= motPowerW * dt;
                if (batteryChargeJoules <= 0) { batteryChargeJoules = 0; motTorque = 0; motPowerW = 0; }
            } else if (simulationMode !== "engine_only" && batteryChargeJoules <= 0) {
                 motTorque = 0; motPowerW = 0;
            }

            // 총 휠 토크 및 힘 계산
            const engTorqueAtWheels = actualGearRatios[currentGear] > 0 ? engTorque * actualGearRatios[currentGear] * finalDriveRatio * drivetrainEfficiency : 0;
            const motTorqueAtWheels = motTorque * finalDriveRatio * drivetrainEfficiency;
            let totalWheelTorque = Math.min(engTorqueAtWheels + motTorqueAtWheels, maxTotalTorqueNm);

            const drivingForce = totalWheelTorque / tireRadius;
            const airRes = 0.5 * airDensity * frontalArea * dragCoefficient * speed * speed;
            const rollRes = rollingResistanceCoefficient * totalVehicleMass * g;
            const gradRes = totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100));
            const netForce = drivingForce - (airRes + rollRes + gradRes);
            const acceleration = netForce / totalVehicleMass;
            accelData.push(acceleration);

            // 상태 업데이트
            speed = Math.max(0, speed + acceleration * dt);
            distance += speed * dt; time += dt; maxSpeedReached = Math.max(maxSpeedReached, speed);

            // 성능 지표 추적
            const currentSpeedKmh = speed * 3.6;
            if (!achieved100kph && currentSpeedKmh >= 100) { timeTo100kph = time; achieved100kph = true; }
            if (!achieved400m && distance >= 400) { timeTo400m = time; achieved400m = true; }
            if (!achieved80kph && currentSpeedKmh >= 80) { timeAt80kph = time; achieved80kph = true; }
            if (achieved80kph && !achieved120kphAfter80 && currentSpeedKmh >= 120) { timeTo120kphFrom80 = time - timeAt80kph; achieved120kphAfter80 = true; }

            // 기어 변속 로직
            if (engineRpm >= commonShiftRpmEngine && currentGear < actualGearRatios.length - 1 && currentGear > 0 && !isShifting && actualGearRatios[currentGear+1] > 0) {
                isShifting = true; shiftTimer = shiftTimeSeconds;
            }

            // 시뮬레이션 종료 조건
            if (acceleration <= 0.01 && speed > 1 && time > 10) {
                if ((engineRpm < commonShiftRpmEngine && engineRpm > idleRpmEngine + 100) || currentGear === actualGearRatios.length - 1 || (actualGearRatios[currentGear+1] || 0) === 0) {
                    console.log(`시뮬레이션 종료: 낮은 가속도 (${acceleration.toFixed(2)} m/s^2) at t=${time.toFixed(1)}s, 속도=${currentSpeedKmh.toFixed(1)}km/h, 기어=${currentGear}, 엔진RPM=${engineRpm.toFixed(0)}`);
                    break;
                }
            }
            if (engineRpm >= engineRedlineRpm && currentGear > 0 && actualGearRatios[currentGear] > 0) {
                if (currentGear === actualGearRatios.length - 1 || (actualGearRatios[currentGear+1] || 0) === 0) {
                    console.log(`시뮬레이션 종료: 최고 기어에서 엔진 레드라인 도달 at t=${time.toFixed(1)}s`); break;
                } else if (!isShifting) { isShifting = true; shiftTimer = shiftTimeSeconds; }
            }
            if (speed < 0.1 && time > 10 && acceleration < 0) { console.log(`시뮬레이션 종료: 차량 정지/멈춤 at t=${time.toFixed(1)}s`); break; }
        } // 루프 종료

        return {
            timeTo100kph: achieved100kph ? timeTo100kph.toFixed(2) : "N/A", timeTo400m: achieved400m ? timeTo400m.toFixed(2) : "N/A",
            time80To120kph: achieved120kphAfter80 ? timeTo120kphFrom80.toFixed(2) : "N/A", maxSpeedKmh: (maxSpeedReached * 3.6).toFixed(1),
            timeData, speedDataKmh, accelData, engineRpmData
        };
    }

    // "성능 계산" 버튼 클릭 시 호출되는 메인 함수
    function calculatePerformance(engineTorqueCurveData, motorTorqueCurveData) { // 파라미터 목록 변경됨
        let allInputsValid = true;
        numericFieldsToValidateConfig.forEach(field => {
            const el = document.getElementById(field.id);
            if (el && !validateNumericInput(el, field.min, field.max, false)) {
                allInputsValid = false; console.warn(`계산 전 유효성 검사 실패 (숫자 필드): ${field.name || field.id}`);
            }
        });
        if (!validateGearRatiosInput(document.getElementById('gearRatios'), false)) {
            allInputsValid = false; console.warn("계산 전 유효성 검사 실패: gearRatios");
        }
        if (!validateTorqueCurveInput('engine-torque-curve', true, false)) {
            allInputsValid = false; console.warn("계산 전 유효성 검사 실패: engine-torque-curve");
        }
        const motorTorqueEl = document.getElementById('motor-torque-curve');
        if (motorTorqueEl.value.trim() !== "" && !validateTorqueCurveInput('motor-torque-curve', true, false)) {
            allInputsValid = false; console.warn("계산 전 유효성 검사 실패: motor-torque-curve (비어있지 않지만 유효하지 않음)");
        }

        if (!allInputsValid) {
            alert("일부 입력값이 유효하지 않거나 누락되었습니다. 강조 표시된 필드를 수정한 후 다시 계산해주세요.");
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }

        const simParams = {
            vehicleMass: parseFloat(document.getElementById('vehicle-mass').value),
            tireRadius: parseFloat(document.getElementById('tireRadius').value),
            dragCoefficient: parseFloat(document.getElementById('drag-coefficient').value),
            frontalArea: parseFloat(document.getElementById('frontal-area').value),
            maxEnginePowerKw: parseFloat(document.getElementById('max-engine-power').value),
            maxMotorPowerKw: parseFloat(document.getElementById('max-motor-power').value),
            batteryCapacityKwh: parseFloat(document.getElementById('battery-capacity').value),
            initialBatteryChargePercent: parseFloat(document.getElementById('initial-battery-charge').value),
            roadGradientPercent: parseFloat(document.getElementById('road-gradient').value),
            rollingResistanceCoefficient: parseFloat(document.getElementById('rollingResistanceCoefficient').value),
            gearRatios: (document.getElementById('gearRatios').value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0)),
            finalDriveRatio: parseFloat(document.getElementById('finalDriveRatio').value),
            commonShiftRpmEngine: parseInt(document.getElementById('commonShiftRpmEngine').value),
            engineRedlineRpm: parseInt(document.getElementById('engineRedlineRpm').value),
            motorRedlineRpm: parseInt(document.getElementById('motorRedlineRpm').value),
            shiftTimeSeconds: parseFloat(document.getElementById('shiftTimeSeconds').value),
            additionalMass: parseFloat(document.getElementById('additionalMass').value),
            drivetrainEfficiency: (parseFloat(document.getElementById('drivetrainEfficiency').value)) / 100,
            maxTotalTorqueNm: parseFloat(document.getElementById('maxTotalTorqueNm').value),
            maxBatteryDischargePowerKw: parseFloat(document.getElementById('maxBatteryDischargePowerKw').value),
        };

        if (simParams.commonShiftRpmEngine >= simParams.engineRedlineRpm) {
            alert("엔진 변속 RPM은 엔진 레드라인 RPM보다 작아야 합니다.");
            updateValidationFeedback(document.getElementById('commonShiftRpmEngine'), false);
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }
        if (simParams.gearRatios.length === 0) {
            alert("기어비가 유효하지 않거나 사용할 수 있는 기어가 없습니다. 쉼표로 구분된 숫자를 입력해주세요 (예: 3.0,2.0,1.4).");
            updateValidationFeedback(document.getElementById('gearRatios'), false);
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }
        if (!engineTorqueCurveData || engineTorqueCurveData.length === 0) { // 파싱된 데이터 사용
            alert("엔진 토크 커브 데이터가 없거나 유효하지 않습니다. 시뮬레이션을 실행할 수 없습니다.");
            return { maxSpeed: "N/A", accelerationTime: "N/A", fuelConsumption: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };
        }
        if (!motorTorqueCurveData || motorTorqueCurveData.length === 0) { // 파싱된 데이터 사용
            console.warn("모터 토크 커브가 비어있습니다. 하이브리드 모드 시뮬레이션은 모터 지원 없이 진행되거나, 엔진 단독 모드는 정상적으로 실행됩니다.");
        }

        const hybridResults = runSimulation(simParams, engineTorqueCurveData, motorTorqueCurveData, "hybrid");
        const engineOnlyTopSpeedResults = runSimulation(simParams, engineTorqueCurveData, [], "engine_only");

        const fuelConsumption = simParams.maxEnginePowerKw > 0 ? (simParams.vehicleMass / 200 + Math.random() * 2).toFixed(1) : "N/A";
        const electricRange = simParams.batteryCapacityKwh > 0 && simParams.maxMotorPowerKw > 0 ? (simParams.batteryCapacityKwh * 5 + Math.random() * 10).toFixed(1) : "N/A";

        return {
            maxSpeed: hybridResults.maxSpeedKmh, accelerationTime: hybridResults.timeTo100kph,
            timeTo400m: hybridResults.timeTo400m, time80To120kph: hybridResults.time80To120kph,
            engineOnlyTopSpeed: engineOnlyTopSpeedResults.maxSpeedKmh,
            fuelConsumption: fuelConsumption, electricRange: electricRange,
            graphData: { time: hybridResults.timeData, speed: hybridResults.speedDataKmh, acceleration: hybridResults.accelData, engineRpm: hybridResults.engineRpmData }
        };
    }

    // UI에 결과 표시 함수
    function displayResults(results) {
        document.getElementById('max-speed').textContent = results.maxSpeed ? results.maxSpeed + ' km/h (하이브리드)' : 'N/A';
        document.getElementById('acceleration-time').textContent = results.accelerationTime ? results.accelerationTime + ' 초 (0-100km/h)' : 'N/A';
        const timeTo400mEl = document.getElementById('time-to-400m'); if(timeTo400mEl) timeTo400mEl.textContent = results.timeTo400m ? results.timeTo400m + ' 초' : 'N/A';
        const time80To120El = document.getElementById('time-80-120'); if(time80To120El) time80To120El.textContent = results.time80To120kph ? results.time80To120kph + ' 초' : 'N/A';
        const engineTopSpeedEl = document.getElementById('engine-only-top-speed'); if(engineTopSpeedEl) engineTopSpeedEl.textContent = results.engineOnlyTopSpeed ? results.engineOnlyTopSpeed + ' km/h' : 'N/A';
        document.getElementById('fuel-consumption').textContent = results.fuelConsumption + ' L/100km';
        document.getElementById('electric-range').textContent = results.electricRange + ' km';

        if (results.graphData) {
            console.log("그래프 데이터 사용 가능:", results.graphData);
            initOrUpdateCharts(results.graphData);
        } else {
            console.warn("결과에 그래프 데이터가 없습니다.");
        }
    }
});
