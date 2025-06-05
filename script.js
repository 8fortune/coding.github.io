// script.js (한국어화, 통합 차트, 파일 입출력, 줌/팬, 추가 지표, 디버깅 로그 및 오류 처리 강화)
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM 로드 완료. 이벤트 리스너 설정 시작.');
    const calculateButton = document.getElementById('calculate-button'); // 철자 수정: calculateButton
    if (calculateButton) {
        calculateButton.addEventListener('click', () => {
            alert('성능 계산 버튼 클릭됨'); // 리스너 작동 확인용 alert
            console.log('성능 계산 버튼 클릭됨.');
            try {
                calculatePerformanceAndDisplayResults(); // 함수명 변경 및 호출 방식 단순화
            } catch (e) {
                alert('calculatePerformanceAndDisplayResults 호출 중 최상위 오류: ' + e.message);
                console.error('calculatePerformanceAndDisplayResults 호출 중 최상위 오류:', e, e.stack);
            }
        });
    }

    let combinedChartInstance = null;
    let engineTorqueChartInstance = null;
    let motorTorqueChartInstance = null;

    function updateValidationFeedback(element, isValid) {
        if (isValid) { element.classList.remove('border-red-500'); if (!element.classList.contains('border-gray-300')) element.classList.add('border-gray-300'); }
        else { element.classList.remove('border-gray-300'); element.classList.add('border-red-500'); }
    }
    function validateNumericInput(element, minValue = -Infinity, maxValue = Infinity, allowEmpty = false) {
        if (allowEmpty && element.value.trim() === "") { updateValidationFeedback(element, true); return true; }
        const value = parseFloat(element.value);
        const isValid = !isNaN(value) && isFinite(value) && value >= minValue && value <= maxValue;
        updateValidationFeedback(element, isValid); return isValid;
    }
    function validateGearRatiosInput(element, allowEmpty = false) {
        if (allowEmpty && element.value.trim() === "") { updateValidationFeedback(element, true); return true; }
        const parts = element.value.split(','); if (parts.some(part => part.trim() === "")) { updateValidationFeedback(element, false); return false; }
        const gears = parts.map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0);
        const isValid = gears.length > 0 && gears.length === parts.length;
        updateValidationFeedback(element, isValid); return isValid;
    }
    function validateTorqueCurveInput(elementId, showAlertsOnParseFail = false, allowEmpty = true) {
        const textarea = document.getElementById(elementId); if (!textarea) return true;
        const dataString = textarea.value; if (allowEmpty && dataString.trim() === "") { updateValidationFeedback(textarea, true); return true; }
        const curve = parseTorqueCurve(dataString, showAlertsOnParseFail);
        const isValid = curve.length > 0; updateValidationFeedback(textarea, isValid); return isValid;
    }

    const numericFieldsToValidateConfig = [
        { id: 'vehicle-mass', min: 1, default: 1500, name: '차량 질량' }, { id: 'tireRadius', min: 0.01, max: 1, default: 0.3, name: '타이어 반경' },
        { id: 'drag-coefficient', min: 0, max: 2, default: 0.28, name: '항력 계수' }, { id: 'frontal-area', min: 0.1, max: 5, default: 2.2, name: '전면 면적' },
        { id: 'max-engine-power', min: 0, default: 140, name: '최대 엔진 파워' }, { id: 'max-motor-power', min: 0, default: 85, name: '최대 모터 파워' },
        { id: 'battery-capacity', min: 0, default: 12, name: '배터리 용량' }, { id: 'initial-battery-charge', min: 0, max: 100, default: 75, name: '초기 배터리 충전율' },
        { id: 'road-gradient', min: -100, max: 100, default: 0, name: '도로 경사도' }, { id: 'rollingResistanceCoefficient', min: 0, max: 0.2, default: 0.009, name: '구름 저항 계수' },
        { id: 'finalDriveRatio', min: 0.1, default: 3.45, name: '최종 감속비' }, { id: 'commonShiftRpmEngine', min: 500, default: 6000, name: '엔진 변속 RPM' },
        { id: 'engineRedlineRpm', min: 500, default: 6800, name: '엔진 레드라인 RPM' }, { id: 'motorRedlineRpm', min: 0, default: 16000, name: '모터 레드라인 RPM' },
        { id: 'shiftTimeSeconds', min: 0, max: 2, default: 0.15, name: '변속 시간' }, { id: 'additionalMass', min: 0, default: 0, name: '추가 질량' },
        { id: 'drivetrainEfficiency', min: 1, max: 100, default: 88, name: '구동계 효율' }, { id: 'maxTotalTorqueNm', min: 0, default: 550, name: '변속기 입력 최대 허용 토크' },
        { id: 'maxBatteryDischargePowerKw', min: 0, default: 100, name: '최대 배터리 방전 파워' }
    ];

    numericFieldsToValidateConfig.forEach(field => {
        const el = document.getElementById(field.id);
        if (el) { el.addEventListener('input', () => validateNumericInput(el, field.min, field.max, false)); if (el.value.trim() !== '') validateNumericInput(el, field.min, field.max, false); else el.value = field.default; // 기본값 설정 추가
        } else { console.warn(`유효성 검사 설정: ID '${field.id}'에 해당하는 요소를 찾을 수 없습니다.`); }
    });
    const gearRatiosEl = document.getElementById('gearRatios');
    if (gearRatiosEl) { gearRatiosEl.addEventListener('input', () => validateGearRatiosInput(gearRatiosEl, false)); if (gearRatiosEl.value.trim() !== '') validateGearRatiosInput(gearRatiosEl, false); else gearRatiosEl.value = exampleData.gearRatios; // 기본값 설정
    } else { console.warn("유효성 검사 설정: ID 'gearRatios' 요소를 찾을 수 없습니다.");}
    const engineTorqueEl = document.getElementById('engine-torque-curve');
    if(engineTorqueEl) { engineTorqueEl.addEventListener('input', () => validateTorqueCurveInput('engine-torque-curve', false, false)); if (engineTorqueEl.value.trim() !== '') validateTorqueCurveInput('engine-torque-curve', false, false); else engineTorqueEl.value = exampleData['engine-torque-curve']; // 기본값 설정
    } else { console.warn("유효성 검사 설정: ID 'engine-torque-curve' 요소를 찾을 수 없습니다.");}
    const motorTorqueEl = document.getElementById('motor-torque-curve');
    if(motorTorqueEl) { motorTorqueEl.addEventListener('input', () => validateTorqueCurveInput('motor-torque-curve', false, true)); if (motorTorqueEl.value.trim() !== '') validateTorqueCurveInput('motor-torque-curve', false, true); else motorTorqueEl.value = exampleData['motor-torque-curve']; // 기본값 설정
    } else { console.warn("유효성 검사 설정: ID 'motor-torque-curve' 요소를 찾을 수 없습니다.");}

    const loadExampleDataBtn = document.getElementById('loadExampleDataBtn');
    if (loadExampleDataBtn) loadExampleDataBtn.addEventListener('click', loadExampleData);

    const exportInputsBtn = document.getElementById('exportInputsBtn');
    if (exportInputsBtn) exportInputsBtn.addEventListener('click', exportInputsHandler);

    const importInputsBtn = document.getElementById('importInputsBtn');
    const fileInput = document.getElementById('fileInput');
    if (importInputsBtn && fileInput) {
        importInputsBtn.addEventListener('click', () => { fileInput.value = null; fileInput.click(); });
        fileInput.addEventListener('change', importInputsHandler);
    }

    const exportReportBtn = document.getElementById('exportReportBtn');
    if (exportReportBtn) exportReportBtn.addEventListener('click', exportReportHandler);
    console.log('이벤트 리스너 설정 완료.');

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

    function populateAndValidateForm(dataObject, isExample) { /* ... 이전과 동일 ... */ }
    function loadExampleData() { /* ... 이전과 동일 ... */ }
    function importInputsHandler(event) { /* ... 이전과 동일 ... */ }
    function exportInputsHandler() { /* ... 이전과 동일 ... */ }
    function exportReportHandler() { /* ... 이전과 동일 ... */ }
    function parseTorqueCurve(dataString, showAlerts = true) { /* ... 이전과 동일 ... */ }
    function getTorque(torqueCurve, targetRpm) { /* ... 이전과 동일 ... */ }
    function initOrUpdateCharts(simulationData) { /* ... 이전과 동일 ... */ }
    function displayIndividualTorqueCharts(engineTorqueData, motorTorqueData) { /* ... 이전과 동일 ... */ }

    const g = 9.81;
    const airDensity = 1.225;
    const idleRpmEngine = 800;
    const idleRpmMotor = 0;

    function runSimulation(simParams, engineTorqueCurve, motorTorqueCurve, simulationMode = "hybrid") {
        console.log('[runSimulation] 시작, 모드:', simulationMode);
        try { // runSimulation 전체를 try...catch로 감쌈
            let { vehicleMass, tireRadius, dragCoefficient, frontalArea, maxEnginePowerKw, maxMotorPowerKw, batteryCapacityKwh, initialBatteryChargePercent, roadGradientPercent, rollingResistanceCoefficient, gearRatios, finalDriveRatio, commonShiftRpmEngine, engineRedlineRpm, motorRedlineRpm, shiftTimeSeconds, additionalMass, drivetrainEfficiency, maxTotalTorqueNm, maxBatteryDischargePowerKw } = simParams;
            const totalVehicleMass = vehicleMass + additionalMass;
            const maxEnginePowerW = maxEnginePowerKw * 1000; const maxMotorPowerW = maxMotorPowerKw * 1000; const maxBatteryDischargePowerW = maxBatteryDischargePowerKw * 1000;

            let time = 0, speed = 0, distance = 0;
            const actualGearRatios = [0, ...gearRatios.filter(r => typeof r === 'number' && r > 0 && isFinite(r))];
            let currentGear = actualGearRatios.length > 1 ? 1 : 0;
            if(actualGearRatios.length <=1 && currentGear === 1) {
                console.warn("[runSimulation] 유효한 기어가 중립 외에 없어 중립으로 강제 시작합니다.");
                currentGear = 0;
            }

            let engineRpm = idleRpmEngine, motorRpm = idleRpmMotor;
            let batteryChargeJoules = batteryCapacityKwh * 3.6e6 * (initialBatteryChargePercent / 100);
            let isShifting = false, shiftTimer = 0;
            const dt = 0.05, maxTime = 120;
            const timeData=[], speedDataKmh=[], engineRpmData=[], inputTorqueToTransmissionData = [], accelerationGData = [];
            let timeTo100kph = -1, timeTo400m = -1, maxSpeedReached = 0;
            let timeAt80kph = -1, timeTo120kphFrom80 = -1;
            let achieved100kph=false, achieved400m=false, achieved80kph=false, achieved120kphAfter80=false;

            let iterationCount = 0;

            console.log('[runSimulation] 루프 시작 전 초기값: 속도=', speed, '엔진RPM=', engineRpm, '모터RPM=', motorRpm, '기어=', currentGear);

            while (time < maxTime) {
                iterationCount++;
                timeData.push(parseFloat(time.toFixed(3)));
                speedDataKmh.push(parseFloat((speed * 3.6).toFixed(1)));
                engineRpmData.push(Math.round(engineRpm));

                let currentEngineTorque = 0; let currentMotorTorque = 0;
                let clippedCombinedSourceTorque = 0; let totalWheelTorque = 0;
                let acceleration = 0;

                if (isShifting) {
                    shiftTimer -= dt;
                    if (shiftTimer <= 0) { isShifting = false; currentGear++; if (currentGear >= actualGearRatios.length) currentGear = actualGearRatios.length - 1; }
                    engineRpm = speed > 0.1 && actualGearRatios[currentGear] > 0 && tireRadius > 0 ? Math.max(idleRpmEngine, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmEngine;
                    motorRpm = speed > 0.1 && actualGearRatios[currentGear] > 0 && tireRadius > 0 ? Math.max(idleRpmMotor, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmMotor;
                    inputTorqueToTransmissionData.push(0);
                    totalWheelTorque = 0;
                    const resistiveForce = (0.5 * airDensity * frontalArea * dragCoefficient * speed * speed) + (rollingResistanceCoefficient * totalVehicleMass * g) + (totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100)));
                    acceleration = totalVehicleMass > 0 ? -resistiveForce / totalVehicleMass : 0;
                } else {
                    engineRpm = (speed > 0.1 && actualGearRatios[currentGear] > 0 && tireRadius > 0) ? Math.max(idleRpmEngine, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmEngine;
                    motorRpm = (speed > 0.1 && actualGearRatios[currentGear] > 0 && tireRadius > 0) ? Math.max(idleRpmMotor, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmMotor;

                    if (engineRpm > engineRedlineRpm) engineRpm = engineRedlineRpm;
                    if (motorRpm > motorRedlineRpm && motorTorqueCurve && motorTorqueCurve.length > 0) motorRpm = motorRedlineRpm;

                    currentEngineTorque = getTorque(engineTorqueCurve, engineRpm);
                    currentMotorTorque = (simulationMode === "engine_only" || batteryChargeJoules <= 0 || !motorTorqueCurve || motorTorqueCurve.length === 0) ? 0 : getTorque(motorTorqueCurve, motorRpm);

                    let engPowerW = currentEngineTorque * engineRpm * (Math.PI / 30);
                    if (engPowerW > maxEnginePowerW) { currentEngineTorque = (engineRpm > 0 ? maxEnginePowerW / (engineRpm * (Math.PI / 30)) : 0); engPowerW = maxEnginePowerW; }
                    let motPowerW = currentMotorTorque * motorRpm * (Math.PI / 30);
                    if (motPowerW > maxMotorPowerW) { currentMotorTorque = (motorRpm > 0 ? maxMotorPowerW / (motorRpm * (Math.PI / 30)) : 0); motPowerW = maxMotorPowerW; }
                    if (motPowerW > maxBatteryDischargePowerW && simulationMode !== "engine_only") {
                        motPowerW = maxBatteryDischargePowerW; currentMotorTorque = (motorRpm > 0 ? motPowerW / (motorRpm * (Math.PI / 30)) : 0);
                    }

                    if (simulationMode !== "engine_only" && motPowerW > 0 && batteryChargeJoules > 0) {
                        batteryChargeJoules -= motPowerW * dt;
                        if (batteryChargeJoules <= 0) { batteryChargeJoules = 0; currentMotorTorque = 0; motPowerW = 0; }
                    } else if (simulationMode !== "engine_only" && batteryChargeJoules <= 0) {
                        currentMotorTorque = 0; motPowerW = 0;
                    }

                    let combinedSourceTorque = currentEngineTorque + currentMotorTorque;
                    clippedCombinedSourceTorque = combinedSourceTorque;
                    if (simParams.maxTotalTorqueNm > 0) {
                        clippedCombinedSourceTorque = Math.min(combinedSourceTorque, simParams.maxTotalTorqueNm);
                    }
                    inputTorqueToTransmissionData.push(parseFloat(clippedCombinedSourceTorque.toFixed(1)));

                    totalWheelTorque = (actualGearRatios[currentGear] > 0 && tireRadius > 0) ? (clippedCombinedSourceTorque * actualGearRatios[currentGear] * finalDriveRatio * drivetrainEfficiency) : 0;

                    const drivingForce = (tireRadius > 0) ? totalWheelTorque / tireRadius : 0;
                    const airRes = 0.5 * airDensity * frontalArea * dragCoefficient * speed * speed;
                    const rollRes = rollingResistanceCoefficient * totalVehicleMass * g;
                    const gradRes = totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100));
                    const netForce = drivingForce - (airRes + rollRes + gradRes);
                    acceleration = totalVehicleMass > 0 ? netForce / totalVehicleMass : 0;
                }

                accelerationGData.push(parseFloat((acceleration / g).toFixed(2)));

                if (iterationCount < 5 || (iterationCount % 200 === 0 && iterationCount < 4000) || time > maxTime - dt*3 ) {
                    console.log(`[스텝 ${iterationCount}] t=${time.toFixed(2)}s|속도:${(speed*3.6).toFixed(1)}km/h|기어:${currentGear}|RPM(E/M):${engineRpm.toFixed(0)}/${motorRpm.toFixed(0)}|토크(E/M):${currentEngineTorque.toFixed(1)}/${currentMotorTorque.toFixed(1)}|입력TQ:${clippedCombinedSourceTorque.toFixed(1)}|휠TQ:${totalWheelTorque.toFixed(1)}|가속:${acceleration.toFixed(2)}m/s2(${(acceleration/g).toFixed(2)}g)|배터리:${(batteryChargeJoules/3.6e6).toFixed(2)}kWh`);
                }

                speed = Math.max(0, speed + acceleration * dt);
                distance += speed * dt; time += dt; maxSpeedReached = Math.max(maxSpeedReached, speed);
                const currentSpeedKmh = speed * 3.6;
                if (!achieved100kph && currentSpeedKmh >= 100) { timeTo100kph = time; achieved100kph = true; } if (!achieved400m && distance >= 400) { timeTo400m = time; achieved400m = true; }
                if (!achieved80kph && currentSpeedKmh >= 80) { timeAt80kph = time; achieved80kph = true; } if (achieved80kph && !achieved120kphAfter80 && currentSpeedKmh >= 120) { timeTo120kphFrom80 = time - timeAt80kph; achieved120kphAfter80 = true; }

                const nextGearExists = currentGear < actualGearRatios.length - 1 && actualGearRatios[currentGear+1] > 0;
                if (engineRpm >= commonShiftRpmEngine && currentGear > 0 && !isShifting && nextGearExists) { isShifting = true; shiftTimer = shiftTimeSeconds; }

                if (acceleration <= 0.001 && speed > 0.1 && time > 5) { if ((engineRpm < commonShiftRpmEngine && engineRpm > idleRpmEngine + 100) || !nextGearExists ) { console.log(`시뮬레이션 종료: 낮은 가속도 (${acceleration.toFixed(3)} m/s^2) at t=${time.toFixed(1)}s, 속도=${currentSpeedKmh.toFixed(1)}km/h, 기어=${currentGear}, 엔진RPM=${engineRpm.toFixed(0)}`); break;}}
                if (engineRpm >= engineRedlineRpm && currentGear > 0 && actualGearRatios[currentGear] > 0) { if (!nextGearExists) { console.log(`시뮬레이션 종료: 최고 기어에서 엔진 레드라인 도달 at t=${time.toFixed(1)}s`); break; } else if (!isShifting) { isShifting = true; shiftTimer = shiftTimeSeconds; }}
                if (speed < 0.01 && time > 10 && acceleration < 0.01 && netForce < 0) { console.log(`시뮬레이션 종료: 차량 정지/멈춤 at t=${time.toFixed(1)}s (netForce: ${netForce.toFixed(1)}N)`); break; }
            }
            console.log('[runSimulation] 종료, 반환 값 준비.');
            return { timeTo100kph: achieved100kph ? timeTo100kph.toFixed(2) : "N/A", timeTo400m: achieved400m ? timeTo400m.toFixed(2) : "N/A", time80To120kph: achieved120kphAfter80 ? timeTo120kphFrom80.toFixed(2) : "N/A", maxSpeedKmh: (maxSpeedReached * 3.6).toFixed(1), timeData, speedDataKmh, engineRpmData, inputTorqueToTransmissionData, accelerationGData };
        } catch (e) {
            console.error('[runSimulation] 오류 발생:', e, e.stack);
            alert('[runSimulation] 실행 중 오류 발생: ' + e.message);
            // 오류 발생 시 빈 결과 또는 기본 결과 반환
            return { timeTo100kph: "오류", timeTo400m: "오류", time80To120kph: "오류", maxSpeedKmh: "오류", timeData: [], speedDataKmh: [], engineRpmData: [], inputTorqueToTransmissionData: [], accelerationGData: [] };
        }
    }

    // calculatePerformance 함수는 토크 커브 데이터를 인자로 받도록 유지
    function calculatePerformance(engineTorqueCurveData, motorTorqueCurveData) {
        console.log('calculatePerformance 시작됨');
        let resultsToDisplay; // 최종 반환될 객체
        let simParams; // simParams를 try 블록 외부에서도 접근 가능하도록

        try {
            alert('단계 1: 입력 값 유효성 검사 및 파라미터 생성 시작');
            // 입력 값 유효성 검사
            let allInputsValid = true;
            numericFieldsToValidateConfig.forEach(field => {
                const el = document.getElementById(field.id);
                if (el) { // 요소가 실제로 존재하는지 확인
                    if (!validateNumericInput(el, field.min, field.max, false)) {
                        allInputsValid = false;
                        console.warn(`계산 전 유효성 검사 실패 (숫자 필드): ${field.name || field.id}`);
                    }
                } else {
                    console.error(`[calculatePerformance] 필수 숫자 입력 필드 ID '${field.id}'를 찾을 수 없습니다.`);
                    allInputsValid = false;
                }
            });
            if (!validateGearRatiosInput(document.getElementById('gearRatios'), false)) {
                allInputsValid = false; console.warn("계산 전 유효성 검사 실패: gearRatios");
            }

            // 토크 커브 유효성 검사 (이미 파싱된 데이터를 사용)
            if (!engineTorqueCurveData || engineTorqueCurveData.length === 0) {
                allInputsValid = false; updateValidationFeedback(document.getElementById('engine-torque-curve'), false);
                console.warn("계산 전 유효성 검사 실패: engine-torque-curve (파싱 결과 비어있음)");
            } else { updateValidationFeedback(document.getElementById('engine-torque-curve'), true); }

            const motorTorqueEl = document.getElementById('motor-torque-curve');
            if (motorTorqueEl.value.trim() !== "" && (!motorTorqueCurveData || motorTorqueCurveData.length === 0)) {
                allInputsValid = false; updateValidationFeedback(motorTorqueEl, false);
                console.warn("계산 전 유효성 검사 실패: motor-torque-curve (내용 있으나 파싱 결과 비어있음)");
            } else { updateValidationFeedback(motorTorqueEl, true); }

            if (!allInputsValid) {
                alert("일부 입력값이 유효하지 않거나 누락되었습니다. 강조 표시된 필드를 수정한 후 다시 계산해주세요.");
                return { maxSpeed: "N/A", accelerationTime: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", startingGradeability: "N/A", maxTrailerWeight: "N/A", graphData: null };
            }

            // simParams 객체 생성
            simParams = {};
            numericFieldsToValidateConfig.forEach(field => {
                const element = document.getElementById(field.id);
                // 기본값을 fieldConfig에서 가져오도록 수정
                simParams[field.id] = parseFloat(element.value) || field.default || 0;
            });
            simParams.gearRatios = (document.getElementById('gearRatios').value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0 && isFinite(n)));
            simParams.drivetrainEfficiency = (parseFloat(document.getElementById('drivetrainEfficiency').value) || 85) / 100;
            // maxTotalTorqueNm과 maxBatteryDischargePowerKw는 numericFieldsToValidateConfig에 기본값이 있으므로 위 루프에서 처리됨

            console.log('simParams 생성 완료:', simParams);
            alert('단계 1: 입력 값 유효성 검사 및 파라미터 생성 완료');

            // 추가 유효성 검사 (예: 변속 RPM vs 레드라인)
            if (simParams.commonShiftRpmEngine >= simParams.engineRedlineRpm) {
                alert("엔진 변속 RPM은 엔진 레드라인 RPM보다 작아야 합니다.");
                updateValidationFeedback(document.getElementById('commonShiftRpmEngine'), false);
                return { /* ... 빈 결과 ... */ };
            }
            if (simParams.gearRatios.length === 0) {
                alert("기어비가 유효하지 않거나 사용할 수 있는 기어가 없습니다.");
                updateValidationFeedback(document.getElementById('gearRatios'), false);
                return { /* ... 빈 결과 ... */ };
            }
            if ((!motorTorqueCurveData || motorTorqueCurveData.length === 0) && simParams.maxMotorPowerKw > 0) {
                console.warn("모터 최대 파워가 0보다 크지만 모터 토크 커브가 비어있습니다. 모터 토크는 0으로 간주됩니다.");
            }

            alert('단계 2: 시뮬레이션 실행 시작');
            console.log('runSimulation 호출 전 (하이브리드)');
            const hybridResults = runSimulation(simParams, engineTorqueCurveData, motorTorqueCurveData, "hybrid");
            console.log('runSimulation 결과 (하이브리드):', hybridResults);

            console.log('runSimulation 호출 전 (엔진 단독)');
            const engineOnlyTopSpeedResults = runSimulation(simParams, engineTorqueCurveData, [], "engine_only");
            console.log('runSimulation 결과 (엔진 단독):', engineOnlyTopSpeedResults);
            alert('단계 2: 시뮬레이션 실행 완료');

            alert('단계 3: 추가 성능 지표 계산 시작');
            const startingGradeability = calculateStartingGradeability(simParams, engineTorqueCurveData, motorTorqueCurveData);
            const maxTrailerWeight = calculateMaxTrailerWeight(simParams, engineTorqueCurveData, motorTorqueCurveData);
            console.log('등판발진구배:', startingGradeability, '트레일러중량:', maxTrailerWeight);
            alert('단계 3: 추가 성능 지표 계산 완료');

            const electricRange = simParams.batteryCapacityKwh > 0 && simParams.maxMotorPowerKw > 0 ? (simParams.batteryCapacityKwh * 5 + Math.random() * 10).toFixed(1) : "N/A";

            resultsToDisplay = {
                maxSpeed: hybridResults.maxSpeedKmh, accelerationTime: hybridResults.timeTo100kph,
                timeTo400m: hybridResults.timeTo400m, time80To120kph: hybridResults.time80To120kph,
                engineOnlyTopSpeed: engineOnlyTopSpeedResults.maxSpeedKmh,
                electricRange: electricRange,
                startingGradeability: startingGradeability,
                maxTrailerWeight: maxTrailerWeight,
                graphData: {
                    time: hybridResults.timeData, speed: hybridResults.speedDataKmh,
                    engineRpm: hybridResults.engineRpmData,
                    inputTorqueToTransmission: hybridResults.inputTorqueToTransmissionData,
                    accelerationG: hybridResults.accelerationGData
                }
            };
            console.log('displayResults 호출 전, 전달될 results:', resultsToDisplay);
            alert('calculatePerformance 함수 정상 종료 준비. displayResults 호출 예정.');
            return resultsToDisplay;

        } catch (e) {
            alert('calculatePerformance 함수 내 오류 발생: ' + e.message);
            console.error('calculatePerformance 함수 내 오류:', e, e.stack);
            // 오류 발생 시에도 기본 빈 결과 구조 반환하여 UI 깨짐 방지
            return { maxSpeed: "N/A", accelerationTime: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", startingGradeability: "N/A", maxTrailerWeight: "N/A", graphData: null };
        }
    }

    // calculatePerformance를 호출하고 결과를 displayResults에 넘기는 통합 함수
    function calculatePerformanceAndDisplayResults() {
        console.log('calculatePerformanceAndDisplayResults 시작');
        // 토크 커브는 calculatePerformance 내부에서 파싱하지 않고, 여기서 파싱해서 전달
        const engineTorqueCurveData = parseTorqueCurve(document.getElementById('engine-torque-curve').value, true); // 파싱 실패 시 alert 표시
        const motorTorqueCurveData = parseTorqueCurve(document.getElementById('motor-torque-curve').value, true); // 파싱 실패 시 alert 표시

        // 파싱된 토크 커브 데이터의 기본 유효성 확인 (필수 커브)
        if (!engineTorqueCurveData || engineTorqueCurveData.length === 0) {
            alert('오류: 엔진 토크 커브 데이터가 유효하지 않습니다. 입력을 확인해주세요.');
            updateValidationFeedback(document.getElementById('engine-torque-curve'), false);
            // 모든 결과 필드 초기화
            displayResults({ maxSpeed: "N/A", accelerationTime: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", startingGradeability: "N/A", maxTrailerWeight: "N/A", graphData: null }, [], []);
            return;
        } else {
             updateValidationFeedback(document.getElementById('engine-torque-curve'), true);
        }
        // 모터 토크 커브는 비어있어도 경고만 하고 진행 가능 (calculatePerformance 내부에서 처리)

        const results = calculatePerformance(engineTorqueCurveData, motorTorqueCurveData);
        displayResults(results, engineTorqueCurveData, motorTorqueCurveData);
        console.log('calculatePerformanceAndDisplayResults 완료');
    }


    function displayResults(results, engineCurve, motorCurve) {
        console.log('displayResults 시작됨, 받은 results:', results );
        try { // displayResults 전체를 try...catch로 감쌈
            document.getElementById('max-speed').textContent = results.maxSpeed ? results.maxSpeed + ' km/h (하이브리드)' : 'N/A';
            document.getElementById('acceleration-time').textContent = results.accelerationTime ? results.accelerationTime + ' 초 (0-100km/h)' : 'N/A';
            const timeTo400mEl = document.getElementById('time-to-400m'); if(timeTo400mEl) timeTo400mEl.textContent = results.timeTo400m ? results.timeTo400m + ' 초' : 'N/A';
            const time80To120El = document.getElementById('time-80-120'); if(time80To120El) time80To120El.textContent = results.time80To120kph ? results.time80To120kph + ' 초' : 'N/A';
            const engineTopSpeedEl = document.getElementById('engine-only-top-speed'); if(engineTopSpeedEl) engineTopSpeedEl.textContent = results.engineOnlyTopSpeed ? results.engineOnlyTopSpeed + ' km/h' : 'N/A';
            document.getElementById('electric-range').textContent = results.electricRange + ' km';
            const startingGradeabilityEl = document.getElementById('startingGradeabilityResult');
            if(startingGradeabilityEl) startingGradeabilityEl.textContent = results.startingGradeability !== undefined && results.startingGradeability !== "오류" ? results.startingGradeability + ' %' : 'N/A';
            const maxTrailerWeightEl = document.getElementById('maxTrailerWeightResult');
            if(maxTrailerWeightEl) maxTrailerWeightEl.textContent = results.maxTrailerWeight !== undefined && results.maxTrailerWeight !== "오류" ? results.maxTrailerWeight + ' kg' : 'N/A';

            if (results.graphData && results.graphData.time && results.graphData.time.length > 0) {
                console.log("메인 그래프 데이터 사용 가능:", results.graphData);
                initOrUpdateCharts(results.graphData);
            } else {
                console.warn("결과에 메인 그래프 데이터가 없거나 비어있습니다. 메인 차트를 초기화합니다.");
                if(combinedChartInstance) { combinedChartInstance.destroy(); combinedChartInstance = null;}
            }
            displayIndividualTorqueCharts(engineCurve, motorCurve);
            console.log('displayResults 완료.');
        } catch(e) {
            alert('결과 표시 중 오류 발생: ' + e.message);
            console.error('displayResults 오류:', e, e.stack);
        }
    }

    function displayIndividualTorqueCharts(engineTorqueData, motorTorqueData) {
        console.log('[displayIndividualTorqueCharts] 시작됨, 엔진데이터 유효성:', engineTorqueData && engineTorqueData.length > 0, '모터데이터 유효성:', motorTorqueData && motorTorqueData.length > 0);
        try { // displayIndividualTorqueCharts 전체를 try...catch로 감쌈
            if (engineTorqueChartInstance) { engineTorqueChartInstance.destroy(); engineTorqueChartInstance = null;}
            if (motorTorqueChartInstance) { motorTorqueChartInstance.destroy(); motorTorqueChartInstance = null;}
            const commonTorqueChartOptions = { /* ... 이전과 동일 ... */ };
            const engineCanvas = document.getElementById('engineTorqueCurveChartCanvas');
            if (engineCanvas) {
                const ctxEng = engineCanvas.getContext('2d');
                if (engineTorqueData && engineTorqueData.length > 0) {
                    console.log('[displayIndividualTorqueCharts] 엔진 토크 차트 생성 시도.');
                    engineTorqueChartInstance = new Chart(ctxEng, { type: 'line', data: { datasets: [{ label: '엔진 토크', data: engineTorqueData.map(p => ({x: p.rpm, y: p.torque})), borderColor: 'rgba(255, 99, 132, 1)', tension: 0.1, pointRadius: 2 }] }, options: { ...commonTorqueChartOptions, plugins: { ...commonTorqueChartOptions.plugins, title: { display: true, text: '엔진 토크 커브' } } }});
                } else {
                    console.log('[displayIndividualTorqueCharts] 엔진 토크 데이터 없음. 빈 차트 생성.');
                    if(ctxEng) new Chart(ctxEng, {type:'line', data:{datasets:[]}, options: {...commonTorqueChartOptions, plugins: { ...commonTorqueChartOptions.plugins, title: { display: true, text: '엔진 토크 커브 (데이터 없음)'}}}});
                }
            } else { console.warn("엔진 토크 커브 Canvas 요소를 찾을 수 없습니다."); }

            const motorCanvas = document.getElementById('motorTorqueCurveChartCanvas');
            if (motorCanvas) {
                const ctxMot = motorCanvas.getContext('2d');
                if (motorTorqueData && motorTorqueData.length > 0) {
                    console.log('[displayIndividualTorqueCharts] 모터 토크 차트 생성 시도.');
                    motorTorqueChartInstance = new Chart(ctxMot, { type: 'line', data: { datasets: [{ label: '모터 토크', data: motorTorqueData.map(p => ({x: p.rpm, y: p.torque})), borderColor: 'rgba(54, 162, 235, 1)', tension: 0.1, pointRadius: 2 }] }, options: { ...commonTorqueChartOptions, plugins: { ...commonTorqueChartOptions.plugins, title: { display: true, text: '모터 토크 커브' } } }});
                } else {
                    console.log('[displayIndividualTorqueCharts] 모터 토크 데이터 없음. 빈 차트 생성.');
                    if(ctxMot) new Chart(ctxMot, {type:'line', data:{datasets:[]}, options: {...commonTorqueChartOptions, plugins: { ...commonTorqueChartOptions.plugins, title: { display: true, text: '모터 토크 커브 (데이터 없음)'}}}});
                }} else { console.warn("모터 토크 커브 Canvas 요소를 찾을 수 없습니다.");}
            console.log('[displayIndividualTorqueCharts] 완료.');
        } catch (e) {
            console.error('[displayIndividualTorqueCharts] 오류 발생:', e, e.stack);
            alert('[displayIndividualTorqueCharts] 실행 중 오류 발생: ' + e.message);
        }
    }
     // 다른 함수들 (initOrUpdateCharts, calculateStartingGradeability, calculateMaxTrailerWeight 등)도 유사하게 try...catch 추가 가능
});
