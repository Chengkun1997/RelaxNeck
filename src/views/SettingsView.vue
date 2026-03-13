<template>
  <div class="settings-view">
    <div class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <h1>⚙️ 设置</h1>
    </div>

    <div class="settings-content">
      <!-- Mobile HTTPS Warning -->
      <div class="card warning-card" v-if="showHttpsWarning">
        <h3>⚠️ 移动端访问提示</h3>
        <p class="warning-text">手机浏览器访问摄像头需要 HTTPS 连接。</p>
        <p class="hint">如果您在手机上无法使用摄像头，请：</p>
        <ul class="hint-list">
          <li>使用 HTTPS 协议访问（https://...）</li>
          <li>或者使用电脑浏览器测试</li>
          <li>确保已允许摄像头权限</li>
        </ul>
      </div>

      <div class="card">
        <h3>🎯 灵敏度调节</h3>
        <div class="slider-container">
          <label>不灵敏</label>
          <input
            type="range"
            min="0"
            max="100"
            :value="sensitivity"
            @input="onSensitivityChange"
            class="slider"
          />
          <label>灵敏</label>
        </div>
        <div class="slider-value">{{ sensitivity }}</div>
        <p class="hint">数值越高，需要的动作幅度越小</p>
      </div>

      <div class="card">
        <h3>🎮 难度选择</h3>
        <div class="difficulty-buttons">
          <button
            class="difficulty-btn easy"
            :class="{ active: difficulty === 'easy' }"
            @click="setDifficulty('easy')"
          >
            简单
          </button>
          <button
            class="difficulty-btn medium"
            :class="{ active: difficulty === 'medium' }"
            @click="setDifficulty('medium')"
          >
            中等
          </button>
          <button
            class="difficulty-btn hard"
            :class="{ active: difficulty === 'hard' }"
            @click="setDifficulty('hard')"
          >
            困难
          </button>
        </div>
      </div>

      <div class="card">
        <h3>📷 摄像头设置</h3>
        <div class="toggle-container">
          <span>显示摄像头预览</span>
          <div class="toggle" :class="{ active: showCameraPreview }" @click="toggleCameraPreview">
            <div class="toggle-handle"></div>
          </div>
        </div>
        <button class="btn btn-small" @click="requestCameraPermission" v-if="showCameraPreview">
          🔄 重新请求摄像头权限
        </button>
      </div>

      <div class="card" @click="goToCalibration">
        <h3>🔄 重新校准</h3>
        <p class="hint">点击重新进行基准位校准</p>
      </div>

      <div class="card">
        <h3>⌨️ 备用控制</h3>
        <div class="controls-info">
          <div class="control-item">
            <span class="key">↑↓←→</span>
            <span>方向控制</span>
          </div>
          <div class="control-item">
            <span class="key">空格</span>
            <span>确认</span>
          </div>
          <div class="control-item">
            <span class="key">Enter</span>
            <span>技能</span>
          </div>
          <div class="control-item">
            <span class="key">ESC</span>
            <span>退出</span>
          </div>
        </div>
        <p class="hint mt">移动端：滑动控制方向，单击确认，双击技能</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore, type Difficulty } from '@/stores/settingsStore'
import { useGestureRecognition } from '@/composables/useGestureRecognition'

const router = useRouter()
const settingsStore = useSettingsStore()
const { requestCameraPermission: requestCamPerm, errorMessage } = useGestureRecognition()

const sensitivity = ref(settingsStore.sensitivity)
const showCameraPreview = ref(settingsStore.showCameraPreview)
const difficulty = ref(settingsStore.difficulty)
const showHttpsWarning = ref(false)

// Check if we need to show HTTPS warning
function checkHttpsWarning() {
  const isSecure = location.protocol === 'https:' ||
                   location.hostname === 'localhost' ||
                   location.hostname === '127.0.0.1'
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

  showHttpsWarning.value = isMobile && !isSecure
}

function goBack() {
  router.push('/')
}

function goToCalibration() {
  router.push('/calibration')
}

function onSensitivityChange(event: Event) {
  const target = event.target as HTMLInputElement
  const value = parseInt(target.value)
  sensitivity.value = value
  settingsStore.setSensitivity(value)
}

function setDifficulty(newDifficulty: Difficulty) {
  difficulty.value = newDifficulty
  settingsStore.setDifficulty(newDifficulty)
}

function toggleCameraPreview() {
  showCameraPreview.value = !showCameraPreview.value
  settingsStore.setShowCameraPreview(showCameraPreview.value)
}

async function requestCameraPermission() {
  await requestCamPerm()
}

onMounted(() => {
  checkHttpsWarning()
})
</script>

<style scoped>
.settings-view {
  padding: 24px;
  max-width: 600px;
  margin: 0 auto;
}

.warning-card {
  background: #FFF3CD;
  border: 2px solid #FFC107;
}

.warning-card h3 {
  color: #856404;
}

.warning-text {
  color: #856404;
  font-weight: 600;
  margin-bottom: 8px;
}

.hint-list {
  margin: 0;
  padding-left: 20px;
  color: var(--text-light);
  font-size: 0.85rem;
}

.hint-list li {
  padding: 4px 0;
}

.btn-small {
  margin-top: 12px;
  padding: 8px 16px;
  border-radius: 12px;
  border: none;
  background: linear-gradient(135deg, var(--primary), #FF69B4);
  color: white;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s;
}

.btn-small:hover {
  transform: scale(1.02);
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

.settings-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card {
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
  cursor: pointer;
}

.card h3 {
  margin-bottom: 16px;
  color: var(--text-dark);
}

.hint {
  font-size: 0.85rem;
  color: var(--text-light);
  margin-top: 8px;
}

.hint.mt {
  margin-top: 12px;
}

/* Slider */
.slider-container {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.slider {
  flex: 1;
  height: 8px;
  border-radius: 4px;
  background: #e0e0e0;
  outline: none;
  -webkit-appearance: none;
  cursor: pointer;
}

.slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--primary), #FF69B4);
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(255, 105, 180, 0.4);
}

.slider-value {
  text-align: center;
  font-weight: 600;
  font-size: 1.2rem;
  color: var(--primary);
}

/* Difficulty buttons */
.difficulty-buttons {
  display: flex;
  gap: 12px;
}

.difficulty-btn {
  flex: 1;
  padding: 12px 16px;
  border-radius: 16px;
  border: 2px solid transparent;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.difficulty-btn.easy {
  background: #FFFACD;
  color: #8B7500;
}

.difficulty-btn.medium {
  background: #FFDAB9;
  color: #CD6600;
}

.difficulty-btn.hard {
  background: #E6E6FA;
  color: #6A5ACD;
}

.difficulty-btn.active {
  border-color: var(--text-dark);
  transform: scale(1.05);
}

/* Toggle */
.toggle-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toggle {
  width: 52px;
  height: 28px;
  background: #ccc;
  border-radius: 14px;
  position: relative;
  cursor: pointer;
  transition: background 0.3s;
}

.toggle.active {
  background: linear-gradient(135deg, var(--primary), #FF69B4);
}

.toggle-handle {
  width: 22px;
  height: 22px;
  background: white;
  border-radius: 50%;
  position: absolute;
  top: 3px;
  left: 3px;
  transition: transform 0.3s;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.toggle.active .toggle-handle {
  transform: translateX(24px);
}

/* Controls info */
.controls-info {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.control-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
}

.key {
  background: #f0f0f0;
  padding: 4px 8px;
  border-radius: 6px;
  font-family: monospace;
  font-weight: 600;
}
</style>
