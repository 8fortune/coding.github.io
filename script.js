// script.js (한국어화, 통합 차트, 입출력 기능, 차트 줌/팬, 변속기 입력 토크 클리핑, 가속도(g) 그래프 복원 완료)
document.addEventListener('DOMContentLoaded', () => {
    const calculateButton = document.getElementById('calculate-button');
    if (calculateButton) {
        calculateButton.addEventListener('click', () => {
            const engineTorqueCurveData = parseTorqueCurve(document.getElementById('engine-torque-curve').value);
            const motorTorqueCurveData = parseTorqueCurve(document.getElementById('motor-torque-curve').value);
            const results = calculatePerformance(engineTorqueCurveData, motorTorqueCurveData);
            displayResults(results);
        });
    }

    let combinedChartInstance = null;

    function updateValidationFeedback(element, isValid) { /* 이전과 동일 */
        if (isValid) { element.classList.remove('border-red-500'); if (!element.classList.contains('border-gray-300')) element.classList.add('border-gray-300'); }
        else { element.classList.remove('border-gray-300'); element.classList.add('border-red-500'); }
    }
    function validateNumericInput(element, minValue = -Infinity, maxValue = Infinity, allowEmpty = false) { /* 이전과 동일 */
        if (allowEmpty && element.value.trim() === "") { updateValidationFeedback(element, true); return true; }
        const value = parseFloat(element.value);
        const isValid = !isNaN(value) && isFinite(value) && value >= minValue && value <= maxValue;
        updateValidationFeedback(element, isValid); return isValid;
    }
    function validateGearRatiosInput(element, allowEmpty = false) { /* 이전과 동일 */
        if (allowEmpty && element.value.trim() === "") { updateValidationFeedback(element, true); return true; }
        const parts = element.value.split(','); if (parts.some(part => part.trim() === "")) { updateValidationFeedback(element, false); return false; }
        const gears = parts.map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0);
        const isValid = gears.length > 0 && gears.length === parts.length;
        updateValidationFeedback(element, isValid); return isValid;
    }
    function validateTorqueCurveInput(elementId, showAlertsOnParseFail = false, allowEmpty = true) { /* 이전과 동일 */
        const textarea = document.getElementById(elementId); if (!textarea) return true;
        const dataString = textarea.value; if (allowEmpty && dataString.trim() === "") { updateValidationFeedback(textarea, true); return true; }
        const curve = parseTorqueCurve(dataString, showAlertsOnParseFail);
        const isValid = curve.length > 0; updateValidationFeedback(textarea, isValid); return isValid;
    }

    const numericFieldsToValidateConfig = [ /* 이전과 동일 */
        { id: 'vehicle-mass', min: 1, name: '차량 질량' }, { id: 'tireRadius', min: 0.1, max: 1, name: '타이어 반경' },
        { id: 'drag-coefficient', min: 0, max: 2, name: '항력 계수' }, { id: 'frontal-area', min: 0.1, max: 5, name: '전면 면적' },
        { id: 'max-engine-power', min: 0, name: '최대 엔진 파워' }, { id: 'max-motor-power', min: 0, name: '최대 모터 파워' },
        { id: 'battery-capacity', min: 0, name: '배터리 용량' }, { id: 'initial-battery-charge', min: 0, max: 100, name: '초기 배터리 충전율' },
        { id: 'road-gradient', min: -100, max: 100, name: '도로 경사도' }, { id: 'rollingResistanceCoefficient', min: 0, max: 0.2, name: '구름 저항 계수' },
        { id: 'finalDriveRatio', min: 0.1, name: '최종 감속비' }, { id: 'commonShiftRpmEngine', min: 1000, name: '엔진 변속 RPM' },
        { id: 'engineRedlineRpm', min: 1000, name: '엔진 레드라인 RPM' }, { id: 'motorRedlineRpm', min: 0, name: '모터 레드라인 RPM' },
        { id: 'shiftTimeSeconds', min: 0, max: 2, name: '변속 시간' }, { id: 'additionalMass', min: 0, name: '추가 질량' },
        { id: 'drivetrainEfficiency', min: 0, max: 100, name: '구동계 효율' }, { id: 'maxTotalTorqueNm', min: 0, name: '변속기 입력 최대 허용 토크' },
        { id: 'maxBatteryDischargePowerKw', min: 0, name: '최대 배터리 방전 파워' }
    ];

    numericFieldsToValidateConfig.forEach(field => { /* 이전과 동일 */
        const el = document.getElementById(field.id);
        if (el) { el.addEventListener('input', () => validateNumericInput(el, field.min, field.max, false)); if (el.value.trim() !== '') validateNumericInput(el, field.min, field.max, false);
        } else { console.warn(`유효성 검사 설정: ID '${field.id}'에 해당하는 요소를 찾을 수 없습니다.`); }
    });
    const gearRatiosEl = document.getElementById('gearRatios');
    if (gearRatiosEl) { gearRatiosEl.addEventListener('input', () => validateGearRatiosInput(gearRatiosEl, false)); if (gearRatiosEl.value.trim() !== '') validateGearRatiosInput(gearRatiosEl, false);
    } else { console.warn("유효성 검사 설정: ID 'gearRatios' 요소를 찾을 수 없습니다.");}
    const engineTorqueEl = document.getElementById('engine-torque-curve');
    if(engineTorqueEl) { engineTorqueEl.addEventListener('input', () => validateTorqueCurveInput('engine-torque-curve', false, false)); if (engineTorqueEl.value.trim() !== '') validateTorqueCurveInput('engine-torque-curve', false, false);
    } else { console.warn("유효성 검사 설정: ID 'engine-torque-curve' 요소를 찾을 수 없습니다.");}
    const motorTorqueEl = document.getElementById('motor-torque-curve');
    if(motorTorqueEl) { motorTorqueEl.addEventListener('input', () => validateTorqueCurveInput('motor-torque-curve', false, true)); if (motorTorqueEl.value.trim() !== '') validateTorqueCurveInput('motor-torque-curve', false, true);
    } else { console.warn("유효성 검사 설정: ID 'motor-torque-curve' 요소를 찾을 수 없습니다.");}

    const loadExampleDataBtn = document.getElementById('loadExampleDataBtn');
    if (loadExampleDataBtn) loadExampleDataBtn.addEventListener('click', loadExampleData);

    const saveInputsBtn = document.getElementById('saveInputsBtn');
    if (saveInputsBtn) saveInputsBtn.addEventListener('click', saveInputsHandler);

    const loadInputsBtn = document.getElementById('loadInputsBtn');
    if (loadInputsBtn) loadInputsBtn.addEventListener('click', loadInputsHandler);

    const exportInputsBtn = document.getElementById('exportInputsBtn');
    if (exportInputsBtn) exportInputsBtn.addEventListener('click', exportInputsHandler);

    const fileInput = document.getElementById('fileInput');
    if (fileInput) fileInput.addEventListener('change', importInputsHandler);

    const exampleData = { /* 이전과 동일 */
        'vehicle-mass': 1650, 'tireRadius': 0.32, 'drag-coefficient': 0.28, 'frontal-area': 2.3,
        'max-engine-power': 140, 'max-motor-power': 85, 'battery-capacity': 12, 'initial-battery-charge': 75,
        'road-gradient': 0, 'rollingResistanceCoefficient': 0.009, 'gearRatios': "3.8,2.2,1.5,1.1,0.85",
        'finalDriveRatio': 3.45, 'commonShiftRpmEngine': 6000, 'engineRedlineRpm': 6800, 'motorRedlineRpm': 16000,
        'shiftTimeSeconds': 0.15, 'additionalMass': 0, 'drivetrainEfficiency': 88,
        'maxTotalTorqueNm': 550, 'maxBatteryDischargePowerKw': 100,
        'engine-torque-curve': `1000,150\n1500,180\n2000,220\n2500,240\n3000,255\n3500,260\n4000,260\n4500,250\n5000,235\n5500,220\n6000,200\n6500,180\n6800,170`,
        'motor-torque-curve': `0,250\n500,250\n1000,245\n1500,240\n2000,230\n3000,220\n4000,210\n5000,200\n6000,185\n8000,160\n10000,140\n12000,120\n14000,100\n16000,80`
    };

    function populateAndValidateForm(dataObject, isExample) { /* 이전과 동일 */
        for (const key in dataObject) {
            const element = document.getElementById(key);
            if (element) {
                element.value = dataObject[key];
                const fieldConfig = numericFieldsToValidateConfig.find(f => f.id === key);
                const allowEmptyForThisField = (key === 'motor-torque-curve' && isExample && (!dataObject[key] || dataObject[key].trim() === ""));
                if (fieldConfig) validateNumericInput(element, fieldConfig.min, fieldConfig.max, allowEmptyForThisField || (!element.value && !isExample) );
                else if (key === 'gearRatios') validateGearRatiosInput(element, allowEmptyForThisField || (!element.value && !isExample));
                else if (key === 'engine-torque-curve' || key === 'motor-torque-curve') validateTorqueCurveInput(key, false, allowEmptyForThisField || (!element.value && !isExample && key === 'motor-torque-curve') );
            } else { console.warn(`[데이터 채우기] ID '${key}'에 해당하는 DOM 요소를 찾을 수 없습니다.`); }
        }
        if (combinedChartInstance) { combinedChartInstance.destroy(); combinedChartInstance = null; }
        document.getElementById('max-speed').textContent = 'N/A';
        document.getElementById('acceleration-time').textContent = 'N/A';
        const timeTo400mEl = document.getElementById('time-to-400m'); if(timeTo400mEl) timeTo400mEl.textContent = 'N/A';
        const time80To120El = document.getElementById('time-80-120'); if(time80To120El) time80To120El.textContent = 'N/A';
        const engineTopSpeedEl = document.getElementById('engine-only-top-speed'); if(engineTopSpeedEl) engineTopSpeedEl.textContent = 'N/A';
        document.getElementById('electric-range').textContent = 'N/A';
    }

    function loadExampleData() { /* 이전과 동일 */
        for (const config of numericFieldsToValidateConfig) { if (exampleData.hasOwnProperty(config.id)) { const value = exampleData[config.id]; if (typeof value !== 'number' || value < (config.min || -Infinity) || value > (config.max || Infinity)) { console.error(`${config.name || config.id}에 대한 예시 데이터(${value})가 정의된 범위[${config.min}-${config.max}]를 벗어났습니다. exampleData를 수정해주세요.`);}}}
        const exampleGearParts = exampleData['gearRatios'].split(','); if (exampleGearParts.some(part => isNaN(parseFloat(part.trim())) || parseFloat(part.trim()) <= 0)) { console.error(`기어비 예시 데이터("${exampleData['gearRatios']}")에 유효하지 않은 항목이 포함되어 있습니다. exampleData를 수정해주세요.`);}
        populateAndValidateForm(exampleData, true);
        alert("예시 값을 성공적으로 불러왔습니다. 필요에 따라 값을 조정한 후 '성능 계산' 버튼을 클릭하세요.");
    }

    function saveInputsHandler() { /* 이전과 동일 */
        const currentInputs = {}; const inputFieldIds = Object.keys(exampleData);
        inputFieldIds.forEach(id => { const element = document.getElementById(id); if (element) currentInputs[id] = element.value; else console.warn(`[입력 값 저장] ID '${id}'에 해당하는 요소를 찾을 수 없습니다.`); });
        try { localStorage.setItem('hybridVehicleParams', JSON.stringify(currentInputs)); alert('입력 값을 브라우저에 저장했습니다.');
        } catch (e) { console.error('[입력 값 저장] 실패:', e); alert('입력 값을 저장하는 데 실패했습니다. 브라우저의 로컬 스토리지 사용 설정을 확인해주세요 (예: 용량 초과 또는 비활성화).');}
    }

    function loadInputsHandler() { /* 이전과 동일 */
        const fileInputElement = document.getElementById('fileInput');
        if (fileInputElement) fileInputElement.click();
        else { console.error("파일 입력 요소를 찾을 수 없습니다."); alert("파일 입력 기능을 초기화하는 데 문제가 발생했습니다.");}
    }

    function importInputsHandler(event) { /* 이전과 동일 */
        const file = event.target.files[0]; if (!file) return;
        if (file.type !== 'application/json') { alert('JSON 파일만 선택해주세요. (.json)'); event.target.value = null; return; }
        const reader = new FileReader();
        reader.onload = function(e) {
            const fileContent = e.target.result; let jsonData;
            try { jsonData = JSON.parse(fileContent); }
            catch (err) { console.error('[파일 불러오기] JSON 파싱 실패:', err); alert('파일 내용을 파싱하는 데 실패했습니다. 유효한 JSON 파일인지 확인해주세요.'); event.target.value = null; return; }
            populateAndValidateForm(jsonData, false);
            alert('파일에서 입력 값을 성공적으로 불러왔습니다.'); event.target.value = null;
        };
        reader.onerror = function() { console.error('[파일 불러오기] 파일 읽기 실패:', reader.error); alert('파일을 읽는 중 오류가 발생했습니다.'); event.target.value = null; };
        reader.readAsText(file);
    }

    function exportInputsHandler() { /* 이전과 동일 */
        const currentInputs = {}; const inputFieldIds = Object.keys(exampleData);
        inputFieldIds.forEach(id => { const element = document.getElementById(id); if (element) currentInputs[id] = element.value; else console.warn(`[파일로 저장] ID '${id}'에 해당하는 DOM 요소를 찾을 수 없습니다.`); });
        try {
            const jsonData = JSON.stringify(currentInputs, null, 2);
            const blob = new Blob([jsonData], { type: 'application/json' });
            const url = URL.createObjectURL(blob); const a = document.createElement('a');
            a.href = url; a.download = 'hybrid_params.json';
            document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
            alert('입력 값을 파일로 저장했습니다 (hybrid_params.json).');
        } catch (e) { console.error('[파일로 저장] JSON 생성 또는 다운로드 실패:', e); alert('입력 값을 파일로 저장하는 데 실패했습니다.');}
    }

    function parseTorqueCurve(dataString, showAlerts = true) { /* 이전과 동일 */
        if (!dataString) return []; const lines = dataString.trim().split('\n'); const curve = [];
        const headerKeywords = ['rpm', 'torque', 'speed', 'value', '속도', '토크'];
        for (const line of lines) { const trimmedLine = line.trim(); if (!trimmedLine) continue;
            let parts = trimmedLine.split(','); if (parts.length < 2) parts = trimmedLine.split(/\s+/);
            if (parts.length === 2) { const firstPart = parts[0].toLowerCase();
                if (headerKeywords.some(keyword => firstPart.includes(keyword)) || isNaN(parseFloat(parts[0]))) { console.log(`헤더 또는 유효하지 않은 줄 건너뜀: "${line}"`); continue; }
                const rpm = parseFloat(parts[0]); const torque = parseFloat(parts[1]);
                if (!isNaN(rpm) && !isNaN(torque)) curve.push({ rpm, torque });
                else console.warn(`파싱 불가 라인: "${line}". 숫자 두 개가 필요합니다.`);
            } else console.warn(`예상치 못한 형식의 라인 건너뜀: "${line}"`);
        }
        if (curve.length === 0 && showAlerts && dataString.trim() !== "") alert(`토크 커브 입력에서 유효한 데이터 포인트를 파싱할 수 없습니다. 데이터 시작: "${dataString.substring(0,100)}...". 형식을 확인해주세요 ('RPM,토크' 또는 탭/공백 구분, 한 줄에 한 항목).`);
        curve.sort((a, b) => a.rpm - b.rpm); return curve;
    }

    function getTorque(targetRpm, torqueCurve) { /* 이전과 동일 */
        if (!torqueCurve || torqueCurve.length === 0) return 0;
        if (targetRpm <= torqueCurve[0].rpm) return torqueCurve[0].torque;
        if (targetRpm >= torqueCurve[torqueCurve.length - 1].rpm) return torqueCurve[torqueCurve.length - 1].torque;
        let lowerPoint = torqueCurve[0], upperPoint = torqueCurve[torqueCurve.length - 1];
        for (let i = 0; i < torqueCurve.length - 1; i++) { if (targetRpm >= torqueCurve[i].rpm && targetRpm <= torqueCurve[i + 1].rpm) { lowerPoint = torqueCurve[i]; upperPoint = torqueCurve[i + 1]; break;}}
        const rpmRange = upperPoint.rpm - lowerPoint.rpm; if (rpmRange === 0) return lowerPoint.torque;
        const torqueRange = upperPoint.torque - lowerPoint.torque; return lowerPoint.torque + (torqueRange * (targetRpm - lowerPoint.rpm) / rpmRange);
    }

    // 차트 초기화 또는 업데이트 함수 (가속도(g) 그래프 복원)
    function initOrUpdateCharts(simulationData) {
        if (!simulationData || !simulationData.time || !simulationData.speed ||
            !simulationData.engineRpm || !simulationData.inputTorqueToTransmission ||
            !simulationData.accelerationG) { // accelerationG 데이터 확인 추가
            console.warn("차트 데이터가 불완전합니다. 차트 업데이트를 건너뜁니다."); return;
        }

        const chartCanvas = document.getElementById('performanceChart');
        if (!chartCanvas) { console.error("성능 차트 Canvas 요소를 찾을 수 없습니다 ('performanceChart'). HTML을 확인해주세요."); return; }
        const ctx = chartCanvas.getContext('2d'); if (combinedChartInstance) combinedChartInstance.destroy();

        combinedChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: simulationData.time,
                datasets: [
                    { label: '차속 (km/h)', data: simulationData.speed, borderColor: 'rgba(54, 162, 235, 1)', yAxisID: 'yLeftSpeed', tension: 0.1, pointRadius: 0 },
                    { label: '엔진 RPM', data: simulationData.engineRpm, borderColor: 'rgba(255, 99, 132, 1)', yAxisID: 'yRightRpm', tension: 0.1, pointRadius: 0 },
                    { label: '변속기 입력 총 토크 (Nm)', data: simulationData.inputTorqueToTransmission, borderColor: 'rgba(153, 102, 255, 1)', yAxisID: 'yRightInputTorque', tension: 0.1, pointRadius: 0, borderDash: [2, 2] },
                    { label: '가속도 (g)', data: simulationData.accelerationG, borderColor: 'rgba(75, 192, 192, 1)', yAxisID: 'yRightAccelG', tension: 0.1, pointRadius: 0, borderDash: [5, 5] }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) label += ': ';
                                if (context.parsed.y !== null) {
                                    if (context.dataset.label === '가속도 (g)') label += context.parsed.y.toFixed(2);
                                    else if (context.dataset.label === '변속기 입력 총 토크 (Nm)') label += context.parsed.y.toFixed(1) + ' Nm';
                                    else label += Math.round(context.parsed.y);
                                }
                                return label;
                            }
                        }
                    },
                    legend: { position: 'top' },
                    zoom: { pan: { enabled: true, mode: 'x', threshold: 5 }, zoom: { wheel: { enabled: true, mode: 'x' }, drag: { enabled: true, mode: 'x', backgroundColor: 'rgba(0,123,255,0.25)' }, pinch: { enabled: true, mode: 'x' }, mode: 'x'} }
                },
                scales: {
                    x: { title: { display: true, text: '시간 (초)' }, ticks: { callback: (v, i, vals) => (i % Math.max(1, Math.floor(simulationData.time.length / 20)) === 0) ? simulationData.time[i].toFixed(1) : '', maxRotation:0, autoSkip:false }},
                    yLeftSpeed: { type: 'linear', position: 'left', title: { display: true, text: '차속 (km/h)', color: 'rgba(54, 162, 235, 1)' }, ticks:{ color: 'rgba(54, 162, 235, 1)'}, beginAtZero: true, grid: { drawOnChartArea: true } },
                    yRightRpm: { type: 'linear', position: 'right', title: { display: true, text: '엔진 RPM', color: 'rgba(255, 99, 132, 1)' }, ticks:{ color: 'rgba(255, 99, 132, 1)'}, beginAtZero: true, grid: { drawOnChartArea: false } },
                    yRightInputTorque: { type: 'linear', position: 'right', title: { display: true, text: '변속기 입력 총 토크 (Nm)', color: 'rgba(153, 102, 255, 1)' }, ticks:{ color: 'rgba(153, 102, 255, 1)'}, beginAtZero: true, grid: { drawOnChartArea: false } },
                    yRightAccelG: { // 가속도(g)를 위한 새로운 Y축
                        type: 'linear',
                        position: 'right',
                        title: { display: true, text: '가속도 (g)', color: 'rgba(75, 192, 192, 1)' },
                        ticks:{ color: 'rgba(75, 192, 192, 1)'},
                        beginAtZero: false,
                        grid: { drawOnChartArea: false }
                    }
                }
            }
        });
    }

    const g = 9.81; const airDensity = 1.225; const idleRpmEngine = 800; const idleRpmMotor = 0;
    function runSimulation(simParams, engineTorqueCurve, motorTorqueCurve, simulationMode = "hybrid") {
        let { vehicleMass, tireRadius, dragCoefficient, frontalArea, maxEnginePowerKw, maxMotorPowerKw, batteryCapacityKwh, initialBatteryChargePercent, roadGradientPercent, rollingResistanceCoefficient, gearRatios, finalDriveRatio, commonShiftRpmEngine, engineRedlineRpm, motorRedlineRpm, shiftTimeSeconds, additionalMass, drivetrainEfficiency, maxTotalTorqueNm, maxBatteryDischargePowerKw } = simParams;
        const totalVehicleMass = vehicleMass + additionalMass; const maxEnginePowerW = maxEnginePowerKw * 1000; const maxMotorPowerW = maxMotorPowerKw * 1000; const maxBatteryDischargePowerW = maxBatteryDischargePowerKw * 1000;
        let time = 0, speed = 0, distance = 0; const actualGearRatios = [0, ...gearRatios.filter(g => g > 0)]; let currentGear = actualGearRatios.length > 1 ? 1 : 0; if(actualGearRatios.length <=1 && currentGear === 1) currentGear = 0;
        let engineRpm = idleRpmEngine, motorRpm = idleRpmMotor; let batteryChargeJoules = batteryCapacityKwh * 3.6e6 * (initialBatteryChargePercent / 100); let isShifting = false, shiftTimer = 0;
        const dt = 0.05, maxTime = 120;
        const timeData=[], speedDataKmh=[], engineRpmData=[], inputTorqueToTransmissionData = [], accelerationGData = [];
        let timeTo100kph = -1, timeTo400m = -1, maxSpeedReached = 0; let timeAt80kph = -1, timeTo120kphFrom80 = -1;
        let achieved100kph=false, achieved400m=false, achieved80kph=false, achieved120kphAfter80=false;

        while (time < maxTime) {
            timeData.push(time); speedDataKmh.push(speed * 3.6); engineRpmData.push(engineRpm);

            let currentEngineTorque = 0; let currentMotorTorque = 0;
            let clippedCombinedSourceTorque = 0; let totalWheelTorque = 0;
            let acceleration = 0;

            if (isShifting) {
                shiftTimer -= dt;
                if (shiftTimer <= 0) { isShifting = false; currentGear++; if (currentGear >= actualGearRatios.length) currentGear = actualGearRatios.length - 1; }
                engineRpm = speed > 0.1 && actualGearRatios[currentGear] > 0 ? Math.max(idleRpmEngine, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmEngine;
                motorRpm = speed > 0.1 ? Math.max(idleRpmMotor, (speed / tireRadius) * finalDriveRatio * (30 / Math.PI)) : idleRpmMotor;
                inputTorqueToTransmissionData.push(0);
                totalWheelTorque = 0;
                const resistiveForce = (0.5 * airDensity * frontalArea * dragCoefficient * speed * speed) + (rollingResistanceCoefficient * totalVehicleMass * g) + (totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100)));
                acceleration = -resistiveForce / totalVehicleMass;
            } else {
                engineRpm = (speed > 0.1 && actualGearRatios[currentGear] > 0) ? Math.max(idleRpmEngine, (speed / tireRadius) * actualGearRatios[currentGear] * finalDriveRatio * (30 / Math.PI)) : idleRpmEngine;
                motorRpm = (speed > 0.1) ? Math.max(idleRpmMotor, (speed / tireRadius) * finalDriveRatio * (30 / Math.PI)) : idleRpmMotor;
                if (engineRpm > engineRedlineRpm) engineRpm = engineRedlineRpm; if (motorRpm > motorRedlineRpm) motorRpm = motorRedlineRpm;

                currentEngineTorque = getTorque(engineRpm, engineTorqueCurve);
                currentMotorTorque = (simulationMode === "engine_only" || batteryChargeJoules <= 0) ? 0 : getTorque(motorRpm, motorTorqueCurve);

                let engPowerW = currentEngineTorque * engineRpm * (Math.PI / 30);
                if (engPowerW > maxEnginePowerW) { currentEngineTorque = (maxEnginePowerW / (engineRpm * (Math.PI / 30))) || 0; engPowerW = maxEnginePowerW; }
                let motPowerW = currentMotorTorque * motorRpm * (Math.PI / 30);
                if (motPowerW > maxMotorPowerW) { currentMotorTorque = (maxMotorPowerW / (motorRpm * (Math.PI / 30))) || 0; motPowerW = maxMotorPowerW; }
                if (motPowerW > maxBatteryDischargePowerW && simulationMode !== "engine_only") { motPowerW = maxBatteryDischargePowerW; currentMotorTorque = (motPowerW / (motorRpm * (Math.PI / 30))) || 0; }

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

                totalWheelTorque = actualGearRatios[currentGear] > 0 ? clippedCombinedSourceTorque * actualGearRatios[currentGear] * finalDriveRatio * drivetrainEfficiency : 0;

                const drivingForce = totalWheelTorque / tireRadius;
                const airRes = 0.5 * airDensity * frontalArea * dragCoefficient * speed * speed;
                const rollRes = rollingResistanceCoefficient * totalVehicleMass * g;
                const gradRes = totalVehicleMass * g * Math.sin(Math.atan(roadGradientPercent / 100));
                const netForce = drivingForce - (airRes + rollRes + gradRes);
                acceleration = netForce / totalVehicleMass;
            }

            accelerationGData.push(parseFloat((acceleration / g).toFixed(2)));

            speed = Math.max(0, speed + acceleration * dt);
            distance += speed * dt; time += dt; maxSpeedReached = Math.max(maxSpeedReached, speed);
            const currentSpeedKmh = speed * 3.6;
            if (!achieved100kph && currentSpeedKmh >= 100) { timeTo100kph = time; achieved100kph = true; } if (!achieved400m && distance >= 400) { timeTo400m = time; achieved400m = true; }
            if (!achieved80kph && currentSpeedKmh >= 80) { timeAt80kph = time; achieved80kph = true; } if (achieved80kph && !achieved120kphAfter80 && currentSpeedKmh >= 120) { timeTo120kphFrom80 = time - timeAt80kph; achieved120kphAfter80 = true; }
            if (engineRpm >= commonShiftRpmEngine && currentGear < actualGearRatios.length - 1 && currentGear > 0 && !isShifting && actualGearRatios[currentGear+1] > 0) { isShifting = true; shiftTimer = shiftTimeSeconds; }
            if (acceleration <= 0.01 && speed > 1 && time > 10) { if ((engineRpm < commonShiftRpmEngine && engineRpm > idleRpmEngine + 100) || currentGear === actualGearRatios.length - 1 || (actualGearRatios[currentGear+1] || 0) === 0) { console.log(`시뮬레이션 종료: 낮은 가속도 (${acceleration.toFixed(2)} m/s^2) at t=${time.toFixed(1)}s, 속도=${currentSpeedKmh.toFixed(1)}km/h, 기어=${currentGear}, 엔진RPM=${engineRpm.toFixed(0)}`); break;}}
            if (engineRpm >= engineRedlineRpm && currentGear > 0 && actualGearRatios[currentGear] > 0) { if (currentGear === actualGearRatios.length - 1 || (actualGearRatios[currentGear+1] || 0) === 0) { console.log(`시뮬레이션 종료: 최고 기어에서 엔진 레드라인 도달 at t=${time.toFixed(1)}s`); break; } else if (!isShifting) { isShifting = true; shiftTimer = shiftTimeSeconds; }}
            if (speed < 0.1 && time > 10 && acceleration < 0) { console.log(`시뮬레이션 종료: 차량 정지/멈춤 at t=${time.toFixed(1)}s`); break; }
        }
        return {
            timeTo100kph: achieved100kph ? timeTo100kph.toFixed(2) : "N/A", timeTo400m: achieved400m ? timeTo400m.toFixed(2) : "N/A",
            time80To120kph: achieved120kphAfter80 ? timeTo120kphFrom80.toFixed(2) : "N/A", maxSpeedKmh: (maxSpeedReached * 3.6).toFixed(1),
            timeData, speedDataKmh, engineRpmData,
            inputTorqueToTransmissionData,
            accelerationGData
        };
    }

    function calculatePerformance(engineTorqueCurveData, motorTorqueCurveData) {
        let allInputsValid = true;
        numericFieldsToValidateConfig.forEach(field => { const el = document.getElementById(field.id); if (el && !validateNumericInput(el, field.min, field.max, false)) { allInputsValid = false; console.warn(`계산 전 유효성 검사 실패 (숫자 필드): ${field.name || field.id}`);}});
        if (!validateGearRatiosInput(document.getElementById('gearRatios'), false)) { allInputsValid = false; console.warn("계산 전 유효성 검사 실패: gearRatios");}
        if (!validateTorqueCurveInput('engine-torque-curve', true, false)) { allInputsValid = false; console.warn("계산 전 유효성 검사 실패: engine-torque-curve");}
        const motorTorqueEl = document.getElementById('motor-torque-curve');
        if (motorTorqueEl.value.trim() !== "" && !validateTorqueCurveInput('motor-torque-curve', true, false)) { allInputsValid = false; console.warn("계산 전 유효성 검사 실패: motor-torque-curve (비어있지 않지만 유효하지 않음)");}
        if (!allInputsValid) { alert("일부 입력값이 유효하지 않거나 누락되었습니다. 강조 표시된 필드를 수정한 후 다시 계산해주세요."); return { maxSpeed: "N/A", accelerationTime: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };}
        const simParams = {
            vehicleMass: parseFloat(document.getElementById('vehicle-mass').value), tireRadius: parseFloat(document.getElementById('tireRadius').value), dragCoefficient: parseFloat(document.getElementById('drag-coefficient').value), frontalArea: parseFloat(document.getElementById('frontal-area').value), maxEnginePowerKw: parseFloat(document.getElementById('max-engine-power').value), maxMotorPowerKw: parseFloat(document.getElementById('max-motor-power').value), batteryCapacityKwh: parseFloat(document.getElementById('battery-capacity').value), initialBatteryChargePercent: parseFloat(document.getElementById('initial-battery-charge').value), roadGradientPercent: parseFloat(document.getElementById('road-gradient').value), rollingResistanceCoefficient: parseFloat(document.getElementById('rollingResistanceCoefficient').value), gearRatios: (document.getElementById('gearRatios').value.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0)), finalDriveRatio: parseFloat(document.getElementById('finalDriveRatio').value), commonShiftRpmEngine: parseInt(document.getElementById('commonShiftRpmEngine').value), engineRedlineRpm: parseInt(document.getElementById('engineRedlineRpm').value), motorRedlineRpm: parseInt(document.getElementById('motorRedlineRpm').value), shiftTimeSeconds: parseFloat(document.getElementById('shiftTimeSeconds').value), additionalMass: parseFloat(document.getElementById('additionalMass').value), drivetrainEfficiency: (parseFloat(document.getElementById('drivetrainEfficiency').value)) / 100, maxTotalTorqueNm: parseFloat(document.getElementById('maxTotalTorqueNm').value), maxBatteryDischargePowerKw: parseFloat(document.getElementById('maxBatteryDischargePowerKw').value),
        };
        if (simParams.commonShiftRpmEngine >= simParams.engineRedlineRpm) { alert("엔진 변속 RPM은 엔진 레드라인 RPM보다 작아야 합니다."); updateValidationFeedback(document.getElementById('commonShiftRpmEngine'), false); return { maxSpeed: "N/A", accelerationTime: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null }; }
        if (simParams.gearRatios.length === 0) { alert("기어비가 유효하지 않거나 사용할 수 있는 기어가 없습니다. 쉼표로 구분된 숫자를 입력해주세요 (예: 3.0,2.0,1.4)."); updateValidationFeedback(document.getElementById('gearRatios'), false); return { maxSpeed: "N/A", accelerationTime: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };}
        if (!engineTorqueCurveData || engineTorqueCurveData.length === 0) { alert("엔진 토크 커브 데이터가 없거나 유효하지 않습니다. 시뮬레이션을 실행할 수 없습니다."); return { maxSpeed: "N/A", accelerationTime: "N/A", electricRange: "N/A", timeTo400m: "N/A", time80To120kph: "N/A", engineOnlyTopSpeed: "N/A", graphData: null };}
        if (!motorTorqueCurveData || motorTorqueCurveData.length === 0) { console.warn("모터 토크 커브가 비어있습니다. 하이브리드 모드 시뮬레이션은 모터 지원 없이 진행되거나, 엔진 단독 모드는 정상적으로 실행됩니다.");}
        const hybridResults = runSimulation(simParams, engineTorqueCurveData, motorTorqueCurveData, "hybrid");
        const engineOnlyTopSpeedResults = runSimulation(simParams, engineTorqueCurveData, [], "engine_only");
        const electricRange = simParams.batteryCapacityKwh > 0 && simParams.maxMotorPowerKw > 0 ? (simParams.batteryCapacityKwh * 5 + Math.random() * 10).toFixed(1) : "N/A";
        return {
            maxSpeed: hybridResults.maxSpeedKmh, accelerationTime: hybridResults.timeTo100kph,
            timeTo400m: hybridResults.timeTo400m, time80To120kph: hybridResults.time80To120kph,
            engineOnlyTopSpeed: engineOnlyTopSpeedResults.maxSpeedKmh,
            electricRange: electricRange,
            graphData: {
                time: hybridResults.timeData,
                speed: hybridResults.speedDataKmh,
                engineRpm: hybridResults.engineRpmData,
                inputTorqueToTransmission: hybridResults.inputTorqueToTransmissionData,
                accelerationG: hybridResults.accelerationGData
            }
        };
    }

    function displayResults(results) {
        document.getElementById('max-speed').textContent = results.maxSpeed ? results.maxSpeed + ' km/h (하이브리드)' : 'N/A';
        document.getElementById('acceleration-time').textContent = results.accelerationTime ? results.accelerationTime + ' 초 (0-100km/h)' : 'N/A';
        const timeTo400mEl = document.getElementById('time-to-400m'); if(timeTo400mEl) timeTo400mEl.textContent = results.timeTo400m ? results.timeTo400m + ' 초' : 'N/A';
        const time80To120El = document.getElementById('time-80-120'); if(time80To120El) time80To120El.textContent = results.time80To120kph ? results.time80To120kph + ' 초' : 'N/A';
        const engineTopSpeedEl = document.getElementById('engine-only-top-speed'); if(engineTopSpeedEl) engineTopSpeedEl.textContent = results.engineOnlyTopSpeed ? results.engineOnlyTopSpeed + ' km/h' : 'N/A';
        document.getElementById('electric-range').textContent = results.electricRange + ' km';
        if (results.graphData) {
            console.log("그래프 데이터 사용 가능 (변속기 입력 토크, g단위 가속도 포함):", results.graphData);
            initOrUpdateCharts(results.graphData);
        } else {
            console.warn("결과에 그래프 데이터가 없습니다.");
        }
    }
});
