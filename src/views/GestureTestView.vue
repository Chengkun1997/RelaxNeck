<template>
  <div class="gesture-test">
    <div class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h1>🎯 头部动作检测测试</h1>
    </div>

    <div class="main-content">
      <!-- 摄像头区域 -->
      <div class="camera-section">
        <div class="camera-container">
          <video
            ref="videoRef"
            class="camera-video"
            autoplay
            playsinline
            muted
          ></video>
          <canvas
            ref="canvasRef"
            class="camera-canvas"
            :width="640"
            :height="480"
          ></canvas>
          <div v-if="!isCameraActive" class="camera-overlay">
            <p>点击"启动摄像头"开始测试</p>
          </div>
          <!-- 校准遮罩 -->
          <div v-if="isCalibrating" class="calibration-overlay">
            <div class="calibration-content">
              <h3>🎯 校准中...</h3>
              <p>请保持头部正对摄像头，不要移动</p>
              <div class="progress-bar">
                <div class="progress-fill" :style="{ width: calibrationProgress + '%' }"></div>
              </div>
              <p class="progress-text">{{ Math.round(calibrationProgress) }}%</p>
            </div>
          </div>
        </div>

        <div class="camera-controls">
          <button
            class="btn btn-primary"
            @click="startCamera"
            :disabled="isCameraActive"
          >
            {{ isCameraActive ? '摄像头已启动' : '启动摄像头' }}
          </button>
          <button
            class="btn btn-calibrate"
            @click="handleStartCalibration"
            :disabled="!isCameraActive || isCalibrating"
          >
            {{ isCalibrating ? '校准中...' : '开始校准' }}
          </button>
          <button
            class="btn btn-secondary"
            @click="stopCamera"
            :disabled="!isCameraActive"
          >
            停止摄像头
          </button>
        </div>

        <!-- 校准状态提示 -->
        <div class="calibration-status" :class="{ calibrated: isCalibrated }">
          <span v-if="isCalibrated" class="status-icon">✅</span>
          <span v-else class="status-icon">⚠️</span>
          <span>{{ isCalibrated ? '已校准' : '未校准，请先校准' }}</span>
        </div>
      </div>

      <!-- 检测结果区域 -->
      <div class="detection-section">
        <h2>📊 实时检测结果</h2>

        <!-- 动作状态 -->
        <div class="status-panel">
          <h3>当前检测到的动作</h3>
          <div class="action-display">
            <div
              v-for="action in actionList"
              :key="action.key"
              class="action-item"
              :class="{ active: activeActions.includes(action.key) }"
            >
              <span class="action-icon">{{ action.icon }}</span>
              <span class="action-name">{{ action.name }}</span>
              <span class="action-status">
                {{ activeActions.includes(action.key) ? '✅ 检测中' : '⭕ 未检测' }}
              </span>
            </div>
          </div>
        </div>

        <!-- 头部姿态数据 -->
        <div class="pose-panel" v-if="debugInfo?.pose">
          <h3>头部姿态数据 (相对于校准位置)</h3>
          <div class="pose-data">
            <div class="pose-item">
              <span class="label">俯仰 (Pitch):</span>
              <span class="value" :class="getRelativePoseClass('pitch')">
                {{ formatNumber(getRelativePose('pitch')) }}
                <span v-if="getRelativePose('pitch') > 0.035" class="direction-hint"> (抬头)</span>
                <span v-else-if="getRelativePose('pitch') < -0.035" class="direction-hint"> (低头)</span>
              </span>
            </div>
            <div class="pose-item">
              <span class="label">偏航 (Yaw):</span>
              <span class="value" :class="getRelativePoseClass('yaw')">
                {{ formatNumber(getRelativePose('yaw')) }}
                <span v-if="getRelativePose('yaw') > 0.035" class="direction-hint"> (左转)</span>
                <span v-else-if="getRelativePose('yaw') < -0.035" class="direction-hint"> (右转)</span>
              </span>
            </div>
            <div class="pose-item">
              <span class="label">翻滚 (Roll):</span>
              <span class="value" :class="getRelativePoseClass('roll')">
                {{ formatNumber(getRelativePose('roll')) }}
              </span>
            </div>
          </div>
        </div>

        <!-- 调试信息 -->
        <div class="debug-panel">
          <h3>调试信息</h3>
          <pre>{{ formatDebugInfo(debugInfo) }}</pre>
        </div>

        <!-- 错误信息 -->
        <div v-if="errorMessage" class="error-panel">
          <h3>❌ 错误信息</h3>
          <p>{{ errorMessage }}</p>
        </div>

        <!-- 检测日志 -->
        <div class="log-panel">
          <h3>📝 检测日志 (最近20条)</h3>
          <div class="log-list">
            <div
              v-for="(log, index) in detectionLogs"
              :key="index"
              class="log-item"
              :class="log.type"
            >
              <span class="log-time">{{ log.time }}</span>
              <span class="log-message">{{ log.message }}</span>
            </div>
          </div>
          <button class="btn btn-small" @click="clearLogs">清空日志</button>
        </div>
      </div>
    </div>

    <!-- 使用说明 -->
    <div class="instructions">
      <h3>📖 使用说明</h3>
      <ol>
        <li>点击"启动摄像头"按钮，允许浏览器访问摄像头</li>
        <li>点击"开始校准"，将脸部对准摄像头保持2秒不动</li>
        <li>校准完成后，尝试以下头部动作：
          <ul>
            <li><strong>抬头</strong> - 头部向后仰</li>
            <li><strong>低头</strong> - 头部向前倾</li>
            <li><strong>左转</strong> - 头部向左转（看左边）</li>
            <li><strong>右转</strong> - 头部向右转（看右边）</li>
            <li><strong>张嘴</strong> - 张大嘴巴</li>
          </ul>
        </li>
        <li>观察"当前检测到的动作"区域，看动作是否被正确识别</li>
        <li>查看"头部姿态数据"了解具体的数值变化</li>
      </ol>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onUnmounted, watch, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useGestureRecognition } from '@/composables/useGestureRecognition'
import { useSettingsStore } from '@/stores/settingsStore'

const router = useRouter()
const settingsStore = useSettingsStore()

const videoRef = ref<HTMLVideoElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)

const {
  setupCamera,
  startDetection,
  stopDetection,
  isCameraActive,
  currentActions,
  activeActions,
  errorMessage,
  debugInfo,
  startCalibration,
  calibrationProgress,
  isCalibrating
} = useGestureRecognition()

const isCalibrated = computed(() => settingsStore.isCalibrated)
const detectionLogs = ref<{ time: string; message: string; type: string }[]>([])

const actionList = [
  { key: 'lookUp', name: '抬头', icon: '👆' },
  { key: 'lookDown', name: '低头', icon: '👇' },
  { key: 'lookLeft', name: '左转', icon: '👈' },
  { key: 'lookRight', name: '右转', icon: '👉' },
  { key: 'mouthOpen', name: '张嘴', icon: '👄' }
]

// 添加日志
function addLog(message: string, type: 'info' | 'success' | 'error' = 'info') {
  const now = new Date()
  const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}.${now.getMilliseconds().toString().padStart(3, '0')}`
  detectionLogs.value.unshift({ time, message, type })
  if (detectionLogs.value.length > 20) {
    detectionLogs.value = detectionLogs.value.slice(0, 20)
  }
}

function clearLogs() {
  detectionLogs.value = []
}

function formatNumber(num: number | undefined | null): string {
  if (num === undefined || num === null) return '0.0000'
  return num.toFixed(4)
}

function formatDebugInfo(info: any): string {
  if (!info) return '{}'
  // 创建一个更易读的格式
  const cleanInfo: any = {}
  for (const key of Object.keys(info)) {
    if (info[key] && typeof info[key] === 'number') {
      cleanInfo[key] = info[key].toFixed(4)
    } else if (info[key] && typeof info[key] === 'object' && !Array.isArray(info[key])) {
      const nested: any = {}
      for (const k of Object.keys(info[key])) {
        if (typeof info[key][k] === 'number') {
          nested[k] = info[key][k].toFixed(4)
        } else {
          nested[k] = info[key][k]
        }
      }
      cleanInfo[key] = nested
    } else {
      cleanInfo[key] = info[key]
    }
  }
  return JSON.stringify(cleanInfo, null, 2)
}

function getRelativePose(type: 'pitch' | 'yaw' | 'roll'): number {
  if (!debugInfo.value?.pose || !debugInfo.value?.neutralPose) {
    return debugInfo.value?.pose?.[type] ?? 0
  }
  return debugInfo.value.pose[type] - debugInfo.value.neutralPose[type]
}

function getPoseClass(type: 'pitch' | 'yaw' | 'roll'): string {
  if (!debugInfo.value?.pose) return ''
  const value = debugInfo.value.pose[type]
  const threshold = type === 'roll' ? 0.08 : 0.035
  if (Math.abs(value) > threshold) {
    return value > 0 ? 'positive' : 'negative'
  }
  return ''
}

function getRelativePoseClass(type: 'pitch' | 'yaw' | 'roll'): string {
  const value = getRelativePose(type)
  const threshold = type === 'roll' ? 0.08 : 0.035
  if (Math.abs(value) > threshold) {
    return value > 0 ? 'positive' : 'negative'
  }
  return ''
}

async function startCamera() {
  addLog('正在启动摄像头...', 'info')
  if (videoRef.value && canvasRef.value) {
    const success = await setupCamera(videoRef.value, canvasRef.value)
    if (success) {
      addLog('摄像头启动成功', 'success')
      startDetection()
      addLog('开始检测头部动作', 'info')
    } else {
      addLog('摄像头启动失败', 'error')
    }
  }
}

function stopCamera() {
  stopDetection()
  addLog('摄像头已停止', 'info')
}

async function handleStartCalibration() {
  addLog('开始校准，请保持头部不动...', 'info')
  await startCalibration()
}

function goBack() {
  stopDetection()
  router.push('/')
}

// 监听校准完成
watch(isCalibrated, (newVal) => {
  if (newVal) {
    addLog('校准完成！', 'success')
  }
})

// 监听动作变化（触发式）
watch(currentActions, (newActions) => {
  if (newActions && newActions.length > 0) {
    const actionNames = newActions.map(key => {
      const action = actionList.find(a => a.key === key)
      return action ? action.name : key
    })
    addLog(`触发动作: ${actionNames.join(', ')}`, 'success')
  }
}, { deep: true })

// 监听错误
watch(errorMessage, (newError) => {
  if (newError) {
    addLog(`错误: ${newError}`, 'error')
  }
})

onUnmounted(() => {
  stopDetection()
})
</script>

<style scoped>
.gesture-test {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 20px;
}

.header {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 20px;
}

.back-btn {
  padding: 10px 20px;
  background: rgba(255, 255, 255, 0.2);
  border: none;
  border-radius: 8px;
  color: white;
  cursor: pointer;
  font-size: 16px;
  transition: background 0.3s;
}

.back-btn:hover {
  background: rgba(255, 255, 255, 0.3);
}

h1 {
  color: white;
  margin: 0;
  font-size: 28px;
}

.main-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 20px;
}

@media (max-width: 1024px) {
  .main-content {
    grid-template-columns: 1fr;
  }
}

.camera-section {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
}

.camera-container {
  position: relative;
  width: 100%;
  max-width: 640px;
  margin: 0 auto 20px;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
  aspect-ratio: 4/3;
}

.camera-video {
  width: 100%;
  height: auto;
  display: block;
  transform: scaleX(-1);
}

.camera-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  transform: scaleX(-1);
  pointer-events: none;
}

.camera-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.7);
  color: white;
  font-size: 18px;
}

.calibration-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.85);
  color: white;
  z-index: 10;
}

.calibration-content {
  text-align: center;
  padding: 20px;
}

.calibration-content h3 {
  margin: 0 0 10px 0;
  font-size: 24px;
}

.calibration-content p {
  margin: 0 0 20px 0;
  opacity: 0.9;
}

.progress-bar {
  width: 200px;
  height: 20px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  overflow: hidden;
  margin: 0 auto 10px;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #4caf50, #8bc34a);
  transition: width 0.1s ease;
}

.progress-text {
  font-size: 18px;
  font-weight: bold;
}

.camera-controls {
  display: flex;
  gap: 10px;
  justify-content: center;
  flex-wrap: wrap;
}

.calibration-status {
  margin-top: 15px;
  padding: 10px 15px;
  background: #fff3cd;
  border-radius: 8px;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.calibration-status.calibrated {
  background: #d4edda;
}

.status-icon {
  font-size: 18px;
}

.btn {
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.3s;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: #667eea;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #5a6fd6;
}

.btn-calibrate {
  background: #ff9800;
  color: white;
}

.btn-calibrate:hover:not(:disabled) {
  background: #f57c00;
}

.btn-secondary {
  background: #e0e0e0;
  color: #333;
}

.btn-secondary:hover:not(:disabled) {
  background: #d0d0d0;
}

.btn-small {
  padding: 6px 12px;
  font-size: 14px;
  background: #f0f0f0;
  margin-top: 10px;
}

.detection-section {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
  max-height: 80vh;
  overflow-y: auto;
}

.detection-section h2 {
  margin-top: 0;
  color: #333;
}

.status-panel,
.pose-panel,
.debug-panel,
.error-panel,
.log-panel {
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
}

.status-panel h3,
.pose-panel h3,
.debug-panel h3,
.error-panel h3,
.log-panel h3 {
  margin-top: 0;
  color: #555;
  font-size: 16px;
}

.action-display {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.action-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  background: white;
  border-radius: 8px;
  border: 2px solid #e0e0e0;
  transition: all 0.3s;
}

.action-item.active {
  border-color: #4caf50;
  background: #e8f5e9;
  transform: scale(1.02);
}

.action-icon {
  font-size: 20px;
}

.action-name {
  flex: 1;
  font-weight: 500;
}

.action-status {
  font-size: 12px;
  color: #999;
}

.action-item.active .action-status {
  color: #4caf50;
  font-weight: bold;
}

.pose-data {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pose-item {
  display: flex;
  justify-content: space-between;
  padding: 8px;
  background: white;
  border-radius: 4px;
}

.pose-item .value {
  font-family: monospace;
  font-weight: bold;
}

.pose-item .value.positive {
  color: #4caf50;
}

.pose-item .value.negative {
  color: #f44336;
}

.direction-hint {
  font-size: 12px;
  font-weight: normal;
  opacity: 0.8;
  margin-left: 5px;
}

.debug-panel pre {
  background: #2d2d2d;
  color: #f8f8f2;
  padding: 10px;
  border-radius: 4px;
  overflow-x: auto;
  font-size: 11px;
  max-height: 200px;
  overflow-y: auto;
}

.error-panel {
  background: #ffebee;
  border: 1px solid #f44336;
}

.error-panel p {
  color: #c62828;
  margin: 0;
}

.log-list {
  max-height: 200px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  gap: 10px;
  padding: 6px;
  font-size: 13px;
  border-bottom: 1px solid #e0e0e0;
}

.log-item:last-child {
  border-bottom: none;
}

.log-time {
  color: #999;
  font-family: monospace;
  font-size: 11px;
  min-width: 70px;
}

.log-item.success {
  background: #e8f5e9;
}

.log-item.error {
  background: #ffebee;
}

.instructions {
  background: white;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
}

.instructions h3 {
  margin-top: 0;
  color: #333;
}

.instructions ol {
  line-height: 1.8;
}

.instructions ul {
  margin-top: 5px;
}

.instructions li {
  margin-bottom: 5px;
}
</style>
