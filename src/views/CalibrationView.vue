<template>
  <div class="calibration-view">
    <div class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h1>🎯 校准</h1>
    </div>

    <div class="calibration-content">
      <div class="card">
        <div class="camera-preview-container" v-if="showCamera">
          <video ref="videoRef" class="camera-preview" autoplay playsinline muted></video>
          <canvas
            ref="canvasRef"
            class="camera-canvas"
            :width="640"
            :height="480"
          ></canvas>
        </div>
        <div class="no-camera-placeholder" v-else>
          <div class="placeholder-icon">📷</div>
          <p>摄像头预览已关闭</p>
        </div>

        <div class="error-message" v-if="errorMessage">
          {{ errorMessage }}
        </div>

        <div class="debug-panel" v-if="debugInfo">
          <h4>🔍 调试信息</h4>
          <pre>{{ JSON.stringify(debugInfo, null, 2) }}</pre>
        </div>

        <div class="calibration-status">
          <div v-if="!isCalibrating && !isCalibrated">
            <p class="instruction">请正对摄像头保持坐姿</p>
            <button class="btn btn-primary" @click="handleStartCalibration">开始校准</button>
          </div>

          <div v-else-if="isCalibrating">
            <p class="instruction">请保持不动...</p>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: calibrationProgress + '%' }"></div>
            </div>
            <p class="progress-text">{{ Math.round(calibrationProgress) }}%</p>
          </div>

          <div v-else-if="isCalibrated">
            <div class="success-icon">✅</div>
            <p class="success-text">校准完成！</p>
            <div class="calibration-actions">
              <button class="btn btn-secondary" @click="handleStartCalibration">重新校准</button>
              <button class="btn btn-primary" @click="goToHome">去玩游戏</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card tips-card">
        <h3>💡 校准提示</h3>
        <ul>
          <li>确保光线充足，面部清晰可见</li>
          <li>保持自然的坐姿，正对摄像头</li>
          <li>校准过程中请保持头部不动</li>
          <li>如果更换位置或坐姿，建议重新校准</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore } from '@/stores/settingsStore'
import { useGestureRecognition } from '@/composables/useGestureRecognition'

const router = useRouter()
const settingsStore = useSettingsStore()
const {
  setupCamera,
  startCalibration,
  isCalibrating,
  calibrationProgress,
  errorMessage,
  debugInfo
} = useGestureRecognition()

const videoRef = ref<HTMLVideoElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const showCamera = ref(settingsStore.showCameraPreview)
const isCalibrated = computed(() => settingsStore.isCalibrated)

async function handleStartCalibration() {
  console.log('Handle start calibration clicked')
  if (showCamera.value && videoRef.value && canvasRef.value) {
    console.log('Setting up camera...')
    await setupCamera(videoRef.value, canvasRef.value)
    await nextTick()
  }
  console.log('Calling startCalibration...')
  startCalibration()
}

function goBack() {
  router.push('/')
}

function goToHome() {
  router.push('/')
}

onMounted(() => {
  console.log('CalibrationView mounted')
  if (showCamera.value && videoRef.value && canvasRef.value) {
    console.log('Auto-setup camera on mount')
    setupCamera(videoRef.value, canvasRef.value)
  }
})

watch(() => settingsStore.showCameraPreview, (newVal) => {
  showCamera.value = newVal
})
</script>

<style scoped>
.calibration-view {
  padding: 24px;
  max-width: 700px;
  margin: 0 auto;
}

.header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.back-btn {
  background: none;
  border: none;
  font-size: 1.2rem;
  cursor: pointer;
  padding: 8px;
  color: var(--text-dark);
}

.header h1 {
  font-size: 1.5rem;
  color: var(--text-dark);
}

.calibration-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card {
  background: white;
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.camera-preview-container {
  position: relative;
  width: 100%;
  max-width: 640px;
  margin: 0 auto 24px;
  border-radius: 16px;
  overflow: hidden;
  background: #000;
  aspect-ratio: 4/3;
}

.camera-preview,
.camera-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.camera-preview {
  transform: scaleX(-1);
}

.no-camera-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px;
  background: #f5f5f5;
  border-radius: 16px;
  margin-bottom: 24px;
}

.placeholder-icon {
  font-size: 3rem;
  margin-bottom: 12px;
}

.error-message {
  background: #FFE4E1;
  color: #CD5C5C;
  padding: 12px;
  border-radius: 12px;
  margin-bottom: 16px;
  text-align: center;
  word-break: break-all;
}

.debug-panel {
  background: #f0f0f0;
  padding: 12px;
  border-radius: 12px;
  margin-bottom: 16px;
  text-align: left;
}

.debug-panel h4 {
  margin: 0 0 8px;
  font-size: 0.9rem;
}

.debug-panel pre {
  margin: 0;
  font-size: 0.75rem;
  overflow-x: auto;
  max-height: 200px;
  overflow-y: auto;
}

.calibration-status {
  text-align: center;
}

.instruction {
  font-size: 1.1rem;
  margin-bottom: 20px;
  color: var(--text-dark);
}

/* Progress bar */
.progress-bar {
  width: 100%;
  max-width: 300px;
  height: 16px;
  background: #e0e0e0;
  border-radius: 8px;
  overflow: hidden;
  margin: 0 auto 8px;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--primary), #FF69B4);
  border-radius: 8px;
  transition: width 0.1s;
}

.progress-text {
  font-weight: 600;
  color: var(--primary);
}

.success-icon {
  font-size: 4rem;
  margin-bottom: 12px;
}

.success-text {
  font-size: 1.3rem;
  font-weight: 600;
  color: #4CAF50;
  margin-bottom: 24px;
}

.calibration-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
}

/* Tips card */
.tips-card h3 {
  margin-bottom: 16px;
  color: var(--text-dark);
}

.tips-card ul {
  list-style: none;
  padding: 0;
}

.tips-card li {
  padding: 8px 0;
  padding-left: 24px;
  position: relative;
  color: var(--text-light);
}

.tips-card li::before {
  content: '•';
  position: absolute;
  left: 8px;
  color: var(--primary);
}
</style>
