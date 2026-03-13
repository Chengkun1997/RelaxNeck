<template>
  <div class="sailing-game">
    <div class="game-header">
      <button class="back-btn" @click="goBack" v-if="!isPlaying && !gameOver">← 返回</button>
      <div class="game-info" v-if="isPlaying || gameOver">
        <div class="score-display">
          <span class="label">得分</span>
          <span class="value">{{ score }}</span>
        </div>
        <div class="time-display">
          <span class="label">时间</span>
          <span class="value">{{ formattedTimeLeft }}</span>
        </div>
        <div class="speed-display">
          <span class="label">速度</span>
          <span class="value">{{ speedLevel }}</span>
        </div>
      </div>
    </div>

    <div class="hidden-camera-elements" v-if="settingsStore.showCameraPreview">
      <video ref="videoRef" class="hidden-video" autoplay playsinline muted></video>
      <canvas
        ref="canvasRef"
        class="hidden-canvas"
        :width="320"
        :height="240"
      ></canvas>
    </div>

    <div class="start-screen" v-if="!isPlaying && !gameOver">
      <div class="card">
        <h1>⛵ 航海避障</h1>
        <div class="camera-section" v-if="settingsStore.showCameraPreview">
          <div class="camera-preview-container-small">
            <video class="camera-preview" autoplay playsinline muted ref="startVideoRef"></video>
          </div>
          <p class="camera-status" v-if="errorMessage">{{ errorMessage }}</p>
        </div>

        <div class="calibration-warning" v-if="!settingsStore.isCalibrated">
          <p>⚠️ 尚未校准，建议先去"动作测试"页面完成校准！</p>
          <button class="btn btn-small" @click="goToGestureTest">前往校准</button>
        </div>

        <div class="game-rules">
          <h3>游戏规则</h3>
          <ul>
            <li>左右转头控制船的航向</li>
            <li>抬头加速 / 低头减速</li>
            <li>张嘴触发技能（10秒防护罩）</li>
            <li v-if="difficulty === 'easy'">简单模式：礁石固定，海浪小</li>
            <li v-if="difficulty === 'medium'">中等模式：礁石移动，有海浪</li>
            <li v-if="difficulty === 'hard'">困难模式：快速刷新，有宝箱</li>
          </ul>
        </div>
        <div class="difficulty-selector">
          <span>难度：</span>
          <button
            v-for="d in ['easy', 'medium', 'hard']"
            :key="d"
            class="diff-btn"
            :class="[d, { active: difficulty === d }]"
            @click="setDifficulty(d as any)"
          >
            {{ d === 'easy' ? '简单' : d === 'medium' ? '中等' : '困难' }}
          </button>
        </div>
        <button class="btn btn-primary start-btn" @click="handleStartGame">开始游戏</button>
      </div>
    </div>

    <div class="game-area-container" v-if="isPlaying || gameOver">
      <div class="game-layout">
        <div class="game-area-wrapper">
          <canvas
            ref="gameCanvas"
            class="game-canvas"
            :width="canvasWidth"
            :height="canvasHeight"
            @touchstart="handleTouchStart"
            @touchend="handleTouchEnd"
            @touchmove="handleTouchMove"
          ></canvas>

          <div class="shield-indicator" v-if="shieldActive">
            <div class="shield-icon">🛡️</div>
            <div class="shield-time">{{ Math.ceil(shieldTime / 1000) }}s</div>
          </div>
          <div class="skill-indicator" v-if="skillCooldown > 0 && !shieldActive">
            <div class="skill-icon">🛡️</div>
            <div class="skill-cooldown">{{ Math.ceil(skillCooldown / 1000) }}s</div>
          </div>
          <div class="skill-ready" v-else-if="isPlaying && !shieldActive">
            <div class="skill-icon">🛡️</div>
            <div class="skill-label">技能就绪</div>
          </div>
        </div>

        <div class="side-panel" v-if="settingsStore.showCameraPreview">
          <div class="camera-section-game">
            <h3>📷 摄像头</h3>
            <div class="camera-preview-container-game">
              <video ref="videoRefGame" class="camera-preview-game" autoplay playsinline muted></video>
            </div>
          </div>
          <div class="current-actions-section">
            <h3>🎯 检测到的动作</h3>
            <div class="action-display-game">
              <div
                v-for="action in actionList"
                :key="action.key"
                class="action-item-game"
                :class="{ active: activeActions.includes(action.key) }"
              >
                <span class="action-icon">{{ action.icon }}</span>
                <span class="action-name">{{ action.name }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="control-hints">
        <span>🗣️ 头部控制 | ⌨️ 方向键 | 空格/双击使用技能</span>
      </div>
    </div>

    <div class="game-over-screen" v-if="gameOver">
      <div class="card">
        <h1>🎉 游戏结束</h1>
        <div class="final-score">
          <div class="score-item">
            <span class="label">本局得分</span>
            <span class="value">{{ score }}</span>
          </div>
          <div class="score-item">
            <span class="label">历史最高</span>
            <span class="value highlight">{{ highScore }}</span>
          </div>
        </div>
        <div class="stats-summary">
          <p>{{ statsSummary }}</p>
        </div>
        <div class="rest-reminder" v-if="showRestReminder">
          <p>😊 已经放松够啦，休息一会再玩吧</p>
        </div>
        <div class="game-over-actions">
          <button class="btn btn-secondary" @click="goToHome">返回首页</button>
          <button class="btn btn-primary" @click="restartGame" v-if="!showRestReminder">再玩一局</button>
        </div>
      </div>
    </div>

    <div class="pause-overlay" v-if="isPaused">
      <div class="card">
        <h2>⏸️ 暂停</h2>
        <div class="pause-actions">
          <button class="btn btn-secondary" @click="goToHome">退出</button>
          <button class="btn btn-primary" @click="resumeGame">继续</button>
        </div>
      </div>
    </div>

    <div class="toast" v-if="showToast">
      {{ toastMessage }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore, type Difficulty } from '@/stores/settingsStore'
import { useGameEngine } from '@/composables/useGameEngine'
import { useGestureRecognition } from '@/composables/useGestureRecognition'

const router = useRouter()
const settingsStore = useSettingsStore()
const {
  setupCamera,
  startDetection,
  stopDetection,
  currentActions,
  activeActions,
  errorMessage,
  bindToVideoElement,
  requestCameraPermission
} = useGestureRecognition()

const actionList = [
  { key: 'lookUp', name: '抬头', icon: '👆' },
  { key: 'lookDown', name: '低头', icon: '👇' },
  { key: 'lookLeft', name: '左转', icon: '👈' },
  { key: 'lookRight', name: '右转', icon: '👉' },
  { key: 'mouthOpen', name: '张嘴', icon: '👄' }
]

const videoRef = ref<HTMLVideoElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const videoRefGame = ref<HTMLVideoElement | null>(null)
const startVideoRef = ref<HTMLVideoElement | null>(null)

const gameCanvas = ref<HTMLCanvasElement | null>(null)
const canvasWidth = ref(400)
const canvasHeight = ref(600)

interface Position {
  x: number
  y: number
  vx?: number
  vy?: number
  width?: number
  height?: number
  angle?: number
}

const boat = ref<Position>({ x: 0, y: 0, width: 40, height: 50, angle: 0 })
const boatAngle = ref(0)
const boatSpeed = ref(1)
const targetAngle = ref(0)
const targetSpeed = ref(1)
const obstacles = ref<Position[]>([])
const treasures = ref<Position[]>([])
const waves = ref<Position[]>([])
const skillCooldown = ref(0)
const shieldActive = ref(false)
const shieldTime = ref(0)
const difficulty = ref<Difficulty>(settingsStore.difficulty)

const {
  isPlaying,
  isPaused,
  score,
  gameOver,
  formattedTimeLeft,
  startGame: engineStartGame,
  pauseGame,
  resumeGame,
  endGame,
  addScore,
  recordGesture,
  getStatsSummary
} = useGameEngine()

const speedLevel = computed(() => {
  if (boatSpeed.value <= 0.7) return '慢'
  if (boatSpeed.value <= 1.3) return '中'
  return '快'
})

const statsSummary = computed(() => getStatsSummary())
const highScore = ref(settingsStore.highScores.sailing)
const showRestReminder = ref(false)
const showToast = ref(false)
const toastMessage = ref('')

let touchStartX = 0
let touchStartY = 0
let lastTapTime = 0
let animationFrameId: number | null = null
let lastSkillTime = 0
const SKILL_INTERNAL_COOLDOWN = 20000
const SHIELD_DURATION = 10000
let lastSkillGestureTime = 0
const SKILL_GESTURE_COOLDOWN = 800

function processActiveGestures() {
  if (!isPlaying.value || gameOver.value || isPaused.value) return

  const now = Date.now()

  if (activeActions.value && activeActions.value.length > 0) {
    for (const action of activeActions.value) {
      switch (action) {
        case 'lookUp':
          targetSpeed.value = Math.min(2, targetSpeed.value + 0.1)
          recordGesture('lookUp')
          break
        case 'lookDown':
          targetSpeed.value = Math.max(0.5, targetSpeed.value - 0.1)
          recordGesture('lookDown')
          break
        case 'lookLeft':
          targetAngle.value = Math.max(-Math.PI / 3, targetAngle.value - 0.08)
          recordGesture('lookLeft')
          break
        case 'lookRight':
          targetAngle.value = Math.min(Math.PI / 3, targetAngle.value + 0.08)
          recordGesture('lookRight')
          break
        case 'mouthOpen':
          if (now - lastSkillGestureTime > SKILL_GESTURE_COOLDOWN) {
            useSkill()
            lastSkillGestureTime = now
            recordGesture('mouthOpen')
          }
          break
      }
    }
  }
}

function setDifficulty(d: Difficulty) {
  difficulty.value = d
  settingsStore.setDifficulty(d)
}

function initGame() {
  const maxWidth = Math.min(window.innerWidth - 48, 450)
  canvasWidth.value = maxWidth
  canvasHeight.value = Math.min(window.innerHeight - 200, 650)

  boat.value = {
    x: canvasWidth.value / 2 - 20,
    y: canvasHeight.value - 120,
    width: 40,
    height: 50,
    angle: 0
  }
  boatAngle.value = 0
  targetAngle.value = 0
  boatSpeed.value = 1
  targetSpeed.value = 1

  obstacles.value = []
  treasures.value = []
  waves.value = []
  skillCooldown.value = 0
  shieldActive.value = false
  shieldTime.value = 0

  for (let i = 0; i < 5; i++) {
    waves.value.push({
      x: Math.random() * canvasWidth.value,
      y: i * (canvasHeight.value / 5),
      width: canvasWidth.value,
      height: 30,
      vx: (Math.random() - 0.5) * 0.5
    })
  }
}

function spawnObstacle() {
  const obstacle: Position = {
    x: Math.random() * (canvasWidth.value - 45),
    y: -50,
    width: 40,
    height: 40,
    vx: difficulty.value === 'medium' || difficulty.value === 'hard' ? (Math.random() - 0.5) * 1.5 : 0
  }
  obstacles.value.push(obstacle)
}

function spawnTreasure() {
  if (difficulty.value !== 'hard') return
  const treasure: Position = {
    x: Math.random() * (canvasWidth.value - 35),
    y: -40,
    width: 30,
    height: 30
  }
  treasures.value.push(treasure)
}

function useSkill() {
  const now = Date.now()
  if (shieldActive.value) return
  if (now - lastSkillTime < SKILL_INTERNAL_COOLDOWN) return

  lastSkillTime = now
  shieldActive.value = true
  shieldTime.value = SHIELD_DURATION
  showToastMessage('🛡️ 防护罩已激活！10秒免疫碰撞！')
}

function checkCollision(obj1: Position, obj2: Position): boolean {
  const cx1 = obj1.x + obj1.width! / 2
  const cy1 = obj1.y + obj1.height! / 2
  const cx2 = obj2.x + obj2.width! / 2
  const cy2 = obj2.y + obj2.height! / 2
  const dist = Math.sqrt((cx1 - cx2) ** 2 + (cy1 - cy2) ** 2)
  return dist < (obj1.width! + obj2.width!) / 2.5
}

function update(deltaTime: number) {
  if (isPaused.value || gameOver.value) return

  processActiveGestures()

  if (skillCooldown.value > 0) {
    skillCooldown.value = Math.max(0, skillCooldown.value - deltaTime)
  }

  if (shieldActive.value) {
    shieldTime.value -= deltaTime
    if (shieldTime.value <= 0) {
      shieldActive.value = false
      skillCooldown.value = SKILL_INTERNAL_COOLDOWN
      showToastMessage('🛡️ 防护罩已消失')
    }
  }

  const angleDiff = targetAngle.value - boatAngle.value
  boatAngle.value += angleDiff * 0.1
  boat.value.angle = boatAngle.value

  const speedDiff = targetSpeed.value - boatSpeed.value
  boatSpeed.value += speedDiff * 0.05

  const baseSpeed = difficulty.value === 'easy' ? 1.5 : difficulty.value === 'medium' ? 2 : 2.5
  const moveSpeed = baseSpeed * boatSpeed.value

  boat.value.x += Math.sin(boatAngle.value) * moveSpeed
  boat.value.y -= Math.cos(boatAngle.value) * moveSpeed * 0.3

  if (boat.value.x < 0) boat.value.x = 0
  if (boat.value.x > canvasWidth.value - boat.value.width!) boat.value.x = canvasWidth.value - boat.value.width!
  if (boat.value.y < 0) boat.value.y = 0
  if (boat.value.y > canvasHeight.value - boat.value.height!) boat.value.y = canvasHeight.value - boat.value.height!

  const spawnRate = difficulty.value === 'easy' ? 0.02 : difficulty.value === 'medium' ? 0.035 : 0.05
  if (Math.random() < spawnRate) {
    spawnObstacle()
  }

  if (difficulty.value === 'hard' && Math.random() < 0.008) {
    spawnTreasure()
  }

  const obstacleSpeed = difficulty.value === 'easy' ? 1.5 : difficulty.value === 'medium' ? 2.5 : 3.5
  obstacles.value = obstacles.value.filter(obs => {
    obs.y += obstacleSpeed
    if (obs.vx) {
      obs.x += obs.vx
      if (obs.x < 0 || obs.x > canvasWidth.value - obs.width!) {
        obs.vx = -obs.vx
      }
    }
    return obs.y < canvasHeight.value + 50
  })

  treasures.value = treasures.value.filter(treasure => {
    treasure.y += 2
    return treasure.y < canvasHeight.value + 50
  })

  const waveStrength = difficulty.value === 'easy' ? 0.2 : difficulty.value === 'medium' ? 0.5 : 0.8
  waves.value.forEach(wave => {
    wave.y += obstacleSpeed * 0.5
    if (wave.y > canvasHeight.value + 50) {
      wave.y = -50
      wave.x = Math.random() * 50
    }
    if (wave.vx) {
      wave.x += wave.vx
    }
  })

  if (difficulty.value !== 'easy') {
    const waveOffset = Math.sin(Date.now() / 500) * waveStrength
    boat.value.x += waveOffset * 0.3
  }

  if (difficulty.value === 'hard') {
    obstacles.value = obstacles.value.map(obs => {
      if (Math.random() < 0.15) {
        const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }]
        const dir = dirs[Math.floor(Math.random() * dirs.length)]
        obs.vx = (obs.vx || 0) + dir.x * 0.5
      }
      return obs
    })
  }

  if (!shieldActive.value) {
    for (const obs of obstacles.value) {
      if (checkCollision(boat.value, obs)) {
        finishGame()
        return
      }
    }
  }

  treasures.value = treasures.value.filter(treasure => {
    if (checkCollision(boat.value, treasure)) {
      addScore(50)
      showToastMessage('💎 获得宝箱！+50分')
      return false
    }
    return true
  })

  addScore(Math.floor(boatSpeed.value * (difficulty.value === 'easy' ? 1 : difficulty.value === 'medium' ? 2 : 3)))
}

function render() {
  const canvas = gameCanvas.value
  if (!canvas) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const oceanGradient = ctx.createLinearGradient(0, 0, 0, canvasHeight.value)
  oceanGradient.addColorStop(0, '#1E90FF')
  oceanGradient.addColorStop(0.5, '#0077BE')
  oceanGradient.addColorStop(1, '#005A8C')
  ctx.fillStyle = oceanGradient
  ctx.fillRect(0, 0, canvasWidth.value, canvasHeight.value)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)'
  for (const wave of waves.value) {
    drawWave(ctx, wave.x, wave.y, wave.width!, wave.height!)
  }

  for (const treasure of treasures.value) {
    drawTreasure(ctx, treasure.x, treasure.y, treasure.width!, treasure.height!)
  }

  for (const obs of obstacles.value) {
    drawRock(ctx, obs.x, obs.y, obs.width!, obs.height!)
  }

  if (shieldActive.value) {
    ctx.strokeStyle = `rgba(100, 200, 255, ${0.5 + Math.sin(Date.now() / 200) * 0.3})`
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(
      boat.value.x + boat.value.width! / 2,
      boat.value.y + boat.value.height! / 2,
      Math.max(boat.value.width!, boat.value.height!) / 2 + 15,
      0, Math.PI * 2
    )
    ctx.stroke()
    ctx.fillStyle = 'rgba(100, 200, 255, 0.1)'
    ctx.fill()
  }

  drawBoat(ctx, boat.value.x, boat.value.y, boat.value.width!, boat.value.height!, boatAngle.value)
}

function drawWave(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + h / 2)
  for (let i = 0; i <= w; i += 20) {
    ctx.quadraticCurveTo(
      x + i + 10, y + Math.sin((i + Date.now() / 200) / 20) * 10,
      x + i + 20, y + h / 2
    )
  }
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.closePath()
  ctx.fill()
}

function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const rockGradient = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w / 2)
  rockGradient.addColorStop(0, '#8B7355')
  rockGradient.addColorStop(1, '#4A3728')
  ctx.fillStyle = rockGradient

  ctx.beginPath()
  ctx.moveTo(x + w * 0.5, y)
  ctx.lineTo(x + w * 0.85, y + h * 0.25)
  ctx.lineTo(x + w, y + h * 0.6)
  ctx.lineTo(x + w * 0.75, y + h)
  ctx.lineTo(x + w * 0.25, y + h)
  ctx.lineTo(x, y + h * 0.6)
  ctx.lineTo(x + w * 0.15, y + h * 0.25)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(139, 115, 85, 0.5)'
  ctx.beginPath()
  ctx.arc(x + w * 0.4, y + h * 0.35, 4, 0, Math.PI * 2)
  ctx.arc(x + w * 0.65, y + h * 0.55, 3, 0, Math.PI * 2)
  ctx.fill()
}

function drawTreasure(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w)
  glow.addColorStop(0, 'rgba(255, 215, 0, 0.4)')
  glow.addColorStop(1, 'rgba(255, 215, 0, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x + w / 2, y + h / 2, w, 0, Math.PI * 2)
  ctx.fill()

  const treasureGradient = ctx.createLinearGradient(x, y, x + w, y + h)
  treasureGradient.addColorStop(0, '#8B4513')
  treasureGradient.addColorStop(1, '#654321')
  ctx.fillStyle = treasureGradient
  drawRoundedRect(ctx, x, y + h * 0.35, w, h * 0.65, 4)
  ctx.fill()

  ctx.fillStyle = '#A0522D'
  ctx.beginPath()
  ctx.moveTo(x - 2, y + h * 0.4)
  ctx.lineTo(x + w / 2, y)
  ctx.lineTo(x + w + 2, y + h * 0.4)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#FFD700'
  ctx.fillRect(x + w * 0.35, y + h * 0.5, w * 0.3, h * 0.15)
  ctx.beginPath()
  ctx.arc(x + w / 2, y + h * 0.55, w * 0.12, 0, Math.PI * 2)
  ctx.fill()
}

function drawBoat(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, angle: number) {
  ctx.save()
  ctx.translate(x + w / 2, y + h / 2)
  ctx.rotate(angle)
  ctx.translate(-w / 2, -h / 2)

  const boatGradient = ctx.createLinearGradient(0, 0, w, h)
  boatGradient.addColorStop(0, '#8B4513')
  boatGradient.addColorStop(1, '#654321')
  ctx.fillStyle = boatGradient

  ctx.beginPath()
  ctx.moveTo(w * 0.5, 0)
  ctx.lineTo(w * 0.85, h * 0.3)
  ctx.lineTo(w * 0.9, h * 0.7)
  ctx.lineTo(w * 0.5, h)
  ctx.lineTo(w * 0.1, h * 0.7)
  ctx.lineTo(w * 0.15, h * 0.3)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#DEB887'
  ctx.fillRect(w * 0.3, h * 0.35, w * 0.4, h * 0.25)

  ctx.fillStyle = '#8B0000'
  ctx.beginPath()
  ctx.moveTo(w * 0.5, h * 0.1)
  ctx.lineTo(w * 0.75, h * 0.35)
  ctx.lineTo(w * 0.5, h * 0.35)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

let lastRenderTime = 0
const TARGET_FPS = 60
const FRAME_TIME = 1000 / TARGET_FPS
let lastUpdateTime = 0

function gameLoop(timestamp: number) {
  if (!isPlaying.value) return

  animationFrameId = requestAnimationFrame(gameLoop)

  const deltaTime = timestamp - lastRenderTime
  if (deltaTime < FRAME_TIME) return

  lastRenderTime = timestamp

  update(timestamp - lastUpdateTime)
  lastUpdateTime = timestamp

  render()
}

async function handleStartGame() {
  if (settingsStore.showCameraPreview) {
    try {
      await requestCameraPermission()
    } catch (e) {
      console.log('Permission request might have failed, continuing anyway...')
    }
    await nextTick()
    if (videoRef.value && canvasRef.value) {
      await setupCamera(videoRef.value, canvasRef.value)
    }
  }

  initGame()
  lastUpdateTime = performance.now()
  lastRenderTime = performance.now()
  engineStartGame()

  if (settingsStore.showCameraPreview) {
    startDetection()
  }

  showToastMessage('游戏中注意动作幅度不要太大，避免拉伤哦~')
  animationFrameId = requestAnimationFrame(gameLoop)
}

function finishGame() {
  endGame()
  stopDetection()
  settingsStore.updateHighScore('sailing', score.value)
  highScore.value = Math.max(highScore.value, score.value)
  showRestReminder.value = settingsStore.shouldShowRestReminder()
}

function restartGame() {
  handleStartGame()
}

function goBack() {
  router.push('/')
}

function goToGestureTest() {
  router.push('/gesture-test')
}

function goToHome() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId)
  }
  stopDetection()
  endGame()
  router.push('/')
}

function handleKeyDown(e: KeyboardEvent) {
  if (!isPlaying.value || gameOver.value) return

  switch (e.key) {
    case 'ArrowUp':
      targetSpeed.value = Math.min(2, targetSpeed.value + 0.2)
      recordGesture('lookUp')
      e.preventDefault()
      break
    case 'ArrowDown':
      targetSpeed.value = Math.max(0.5, targetSpeed.value - 0.2)
      recordGesture('lookDown')
      e.preventDefault()
      break
    case 'ArrowLeft':
      targetAngle.value = Math.max(-Math.PI / 3, targetAngle.value - 0.15)
      recordGesture('lookLeft')
      e.preventDefault()
      break
    case 'ArrowRight':
      targetAngle.value = Math.min(Math.PI / 3, targetAngle.value + 0.15)
      recordGesture('lookRight')
      e.preventDefault()
      break
    case ' ':
    case 'Enter':
      useSkill()
      recordGesture('mouthOpen')
      e.preventDefault()
      break
    case 'Escape':
      if (isPaused.value) {
        resumeGame()
      } else {
        pauseGame()
      }
      e.preventDefault()
      break
  }
}

function handleTouchStart(e: TouchEvent) {
  touchStartX = e.touches[0].clientX
  touchStartY = e.touches[0].clientY

  const now = Date.now()
  if (now - lastTapTime < 300) {
    useSkill()
    recordGesture('mouthOpen')
  }
  lastTapTime = now
}

function handleTouchMove(e: TouchEvent) {
  if (!isPlaying.value || gameOver.value) return

  const touchX = e.touches[0].clientX
  const touchY = e.touches[0].clientY
  const rect = gameCanvas.value?.getBoundingClientRect()
  if (!rect) return

  const relX = (touchX - rect.left) / canvasWidth.value - 0.5
  const relY = (touchY - rect.top) / canvasHeight.value - 0.5

  targetAngle.value = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, relX * Math.PI / 2))
  targetSpeed.value = Math.max(0.5, Math.min(2, 1.5 - relY))

  if (Math.abs(relX) > 0.1) {
    recordGesture(relX > 0 ? 'lookRight' : 'lookLeft')
  }
  if (Math.abs(relY) > 0.1) {
    recordGesture(relY > 0 ? 'lookDown' : 'lookUp')
  }
}

function handleTouchEnd() {}

function showToastMessage(msg: string) {
  toastMessage.value = msg
  showToast.value = true
  setTimeout(() => {
    showToast.value = false
  }, 2000)
}

function handleResize() {
  if (isPlaying.value) return
  initGame()
}

onMounted(async () => {
  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('resize', handleResize)
  initGame()
  render()

  if (settingsStore.showCameraPreview) {
    await nextTick()
    if (videoRef.value && canvasRef.value) {
      await setupCamera(videoRef.value, canvasRef.value)
    }
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('resize', handleResize)
  stopDetection()
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId)
  }
})

watch(gameOver, (newVal) => {
  if (newVal) {
    finishGame()
  }
})

watch([() => videoRef.value, () => videoRefGame.value, () => startVideoRef.value], async () => {
  await nextTick()
  if (settingsStore.showCameraPreview) {
    if (startVideoRef.value) {
      bindToVideoElement(startVideoRef.value)
    }
    if (videoRefGame.value && isPlaying.value) {
      bindToVideoElement(videoRefGame.value)
    }
  }
})

watch(isPlaying, async (playing) => {
  if (playing && videoRefGame.value && settingsStore.showCameraPreview) {
    await nextTick()
    if (videoRefGame.value) {
      bindToVideoElement(videoRefGame.value)
    }
  }
})
</script>

<style scoped>
.hidden-camera-elements {
  position: fixed;
  top: -1000px;
  left: -1000px;
  width: 320px;
  height: 240px;
  pointer-events: none;
  opacity: 0;
}

.hidden-video,
.hidden-canvas {
  width: 100%;
  height: 100%;
}

.sailing-game {
  padding: 16px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.game-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.back-btn {
  background: none;
  border: none;
  font-size: 1rem;
  cursor: pointer;
  padding: 8px;
  color: var(--text-dark);
}

.game-info {
  display: flex;
  gap: 24px;
  flex: 1;
  justify-content: center;
  flex-wrap: wrap;
}

.score-display,
.time-display,
.speed-display {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.score-display .label,
.time-display .label,
.speed-display .label {
  font-size: 0.8rem;
  color: var(--text-light);
}

.score-display .value,
.time-display .value,
.speed-display .value {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--primary);
}

.start-screen,
.game-over-screen,
.pause-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(255, 245, 238, 0.95);
  z-index: 100;
  overflow-y: auto;
}

.card {
  background: white;
  border-radius: 24px;
  padding: 32px 24px;
  max-width: 450px;
  width: 100%;
  text-align: center;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

.camera-section {
  margin-bottom: 20px;
}

.camera-preview-container-small {
  position: relative;
  width: 100%;
  max-width: 320px;
  margin: 0 auto 12px;
  border-radius: 12px;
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

.camera-status {
  font-size: 0.85rem;
  color: #CD5C5C;
  background: #FFE4E1;
  padding: 8px;
  border-radius: 8px;
}

.calibration-warning {
  background: #fff3cd;
  border: 1px solid #ffc107;
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 16px;
  text-align: center;
}

.calibration-warning p {
  margin: 0 0 10px 0;
  color: #856404;
  font-size: 0.9rem;
}

.start-screen h1,
.game-over-screen h1 {
  font-size: 2rem;
  margin-bottom: 24px;
  color: var(--text-dark);
}

.game-rules {
  text-align: left;
  margin-bottom: 24px;
  background: #f9f9f9;
  padding: 16px;
  border-radius: 16px;
}

.game-rules h3 {
  font-size: 1rem;
  margin-bottom: 12px;
  color: var(--text-dark);
}

.game-rules ul {
  list-style: none;
  padding: 0;
}

.game-rules li {
  padding: 6px 0;
  padding-left: 20px;
  position: relative;
  font-size: 0.9rem;
  color: var(--text-light);
}

.game-rules li::before {
  content: '•';
  position: absolute;
  left: 6px;
  color: var(--primary);
}

.difficulty-selector {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.diff-btn {
  padding: 8px 16px;
  border-radius: 16px;
  border: 2px solid transparent;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.diff-btn.easy {
  background: #FFFACD;
  color: #8B7500;
}

.diff-btn.medium {
  background: #FFDAB9;
  color: #CD6600;
}

.diff-btn.hard {
  background: #E6E6FA;
  color: #6A5ACD;
}

.diff-btn.active {
  border-color: var(--text-dark);
  transform: scale(1.05);
}

.start-btn {
  width: 100%;
  font-size: 1.2rem;
  padding: 16px;
}

.game-area-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.game-layout {
  display: flex;
  gap: 20px;
  align-items: flex-start;
  flex-wrap: wrap;
  justify-content: center;
}

.game-area-wrapper {
  position: relative;
}

.game-canvas {
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  background: white;
  max-width: 100%;
}

.side-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: white;
  padding: 16px;
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.side-panel h3 {
  margin: 0 0 10px 0;
  font-size: 1rem;
  color: var(--text-dark);
}

.camera-section-game {
  text-align: center;
}

.camera-preview-container-game {
  position: relative;
  width: 240px;
  height: 180px;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
  margin: 0 auto;
}

.camera-preview-game {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
}

.current-actions-section {
  text-align: center;
}

.action-display-game {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.action-item-game {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px;
  background: #f5f5f5;
  border-radius: 8px;
  border: 2px solid #e0e0e0;
  transition: all 0.2s;
}

.action-item-game.active {
  border-color: #8B4513;
  background: #F5DEB3;
}

.action-item-game .action-icon {
  font-size: 1.3rem;
}

.action-item-game .action-name {
  font-size: 0.9rem;
  font-weight: 500;
}

.shield-indicator,
.skill-indicator,
.skill-ready {
  position: absolute;
  bottom: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(0, 0, 0, 0.7);
  padding: 8px 12px;
  border-radius: 20px;
}

.shield-indicator {
  background: rgba(100, 200, 255, 0.9);
}

.skill-ready {
  background: rgba(139, 69, 19, 0.9);
}

.shield-icon,
.skill-icon {
  font-size: 1.2rem;
}

.shield-time,
.skill-cooldown,
.skill-label {
  color: white;
  font-weight: 600;
  font-size: 0.9rem;
}

.control-hints {
  margin-top: 12px;
  font-size: 0.8rem;
  color: var(--text-light);
  text-align: center;
}

.final-score {
  display: flex;
  justify-content: center;
  gap: 32px;
  margin-bottom: 20px;
}

.score-item {
  display: flex;
  flex-direction: column;
}

.score-item .label {
  font-size: 0.9rem;
  color: var(--text-light);
}

.score-item .value {
  font-size: 2rem;
  font-weight: 700;
  color: var(--text-dark);
}

.score-item .value.highlight {
  color: var(--primary);
}

.stats-summary {
  background: #f9f9f9;
  padding: 16px;
  border-radius: 16px;
  margin-bottom: 20px;
}

.stats-summary p {
  font-size: 0.95rem;
  color: var(--text-dark);
  line-height: 1.5;
}

.rest-reminder {
  background: #E8F5E9;
  padding: 16px;
  border-radius: 16px;
  margin-bottom: 20px;
}

.rest-reminder p {
  color: #2E7D32;
}

.game-over-actions,
.pause-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.pause-overlay h2 {
  font-size: 1.5rem;
  margin-bottom: 24px;
}

.toast {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 12px 24px;
  border-radius: 24px;
  z-index: 200;
  animation: fadeIn 0.3s;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}

@media (max-width: 900px) {
  .game-layout {
    flex-direction: column;
    align-items: center;
  }

  .side-panel {
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: center;
  }

  .camera-section-game,
  .current-actions-section {
    flex: 1;
    min-width: 200px;
  }
}

@media (max-width: 600px) {
  .side-panel {
    width: 100%;
  }

  .action-display-game {
    grid-template-columns: repeat(5, 1fr);
  }
}
</style>
