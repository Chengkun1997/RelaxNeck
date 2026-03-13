<template>
  <div class="snake-game">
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
      </div>
    </div>

    <!-- Hidden video/canvas for gesture detection (always present) -->
    <div class="hidden-camera-elements" v-if="settingsStore.showCameraPreview">
      <video ref="videoRef" class="hidden-video" autoplay playsinline muted></video>
      <canvas
        ref="canvasRef"
        class="hidden-canvas"
        :width="320"
        :height="240"
      ></canvas>
    </div>

    <!-- Start Screen -->
    <div class="start-screen" v-if="!isPlaying && !gameOver">
      <div class="card">
        <h1>🐍 贪吃蛇</h1>
        <div class="camera-section" v-if="settingsStore.showCameraPreview">
          <div class="camera-preview-container-small">
            <video class="camera-preview" autoplay playsinline muted ref="startVideoRef"></video>
          </div>
          <p class="camera-status" v-if="errorMessage">{{ errorMessage }}</p>
          <div class="debug-panel-small" v-if="debugInfo">
            <pre>{{ formatDebugInfo(debugInfo) }}</pre>
          </div>
        </div>

        <!-- 校准提示 -->
        <div class="calibration-warning" v-if="!settingsStore.isCalibrated">
          <p>⚠️ 尚未校准，建议先去"动作测试"页面完成校准！</p>
          <button class="btn btn-small" @click="goToGestureTest">前往校准</button>
        </div>

        <div class="game-rules">
          <h3>游戏规则</h3>
          <ul>
            <li>头部上下左右偏控制蛇的移动方向</li>
            <li>张嘴触发技能（清除障碍物）</li>
            <li v-if="difficulty === 'easy'">简单模式：无障碍物，撞墙不死</li>
            <li v-if="difficulty === 'medium'">中等模式：有固定障碍物</li>
            <li v-if="difficulty === 'hard'">困难模式：障碍物会移动</li>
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

    <!-- Game Area -->
    <div class="game-area-container" v-if="isPlaying || gameOver">
      <div class="game-layout">
        <!-- 游戏画布 -->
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

          <!-- Skill cooldown indicator -->
          <div class="skill-indicator" v-if="skillCooldown > 0">
            <div class="skill-icon">🎯</div>
            <div class="skill-cooldown">{{ Math.ceil(skillCooldown / 1000) }}s</div>
          </div>
          <div class="skill-ready" v-else-if="isPlaying">
            <div class="skill-icon">🎯</div>
            <div class="skill-label">技能就绪</div>
          </div>
        </div>

        <!-- 侧边栏：摄像头和动作检测 -->
        <div class="side-panel" v-if="settingsStore.showCameraPreview">
          <!-- 摄像头画面 - 复用主视频元素 -->
          <div class="camera-section-game">
            <h3>📷 摄像头</h3>
            <div class="camera-preview-container-game">
              <video ref="videoRefGame" class="camera-preview-game" autoplay playsinline muted></video>
            </div>
          </div>

          <!-- 当前动作显示 -->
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

          <!-- 调试信息 -->
          <div class="debug-section" v-if="debugInfo">
            <h3>🔧 调试信息</h3>
            <pre class="debug-pre">{{ formatDebugInfo(debugInfo) }}</pre>
          </div>
        </div>
      </div>

      <!-- Control hints for keyboard -->
      <div class="control-hints">
        <span>🗣️ 头部控制 | ⌨️ 方向键 | 空格/双击使用技能</span>
      </div>
    </div>

    <!-- Game Over Screen -->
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

    <!-- Pause overlay -->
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
  debugInfo,
  bindToVideoElement,
  requestCameraPermission
} = useGestureRecognition()

// Action list for display
const actionList = [
  { key: 'lookUp', name: '抬头', icon: '👆' },
  { key: 'lookDown', name: '低头', icon: '👇' },
  { key: 'lookLeft', name: '左转', icon: '👈' },
  { key: 'lookRight', name: '右转', icon: '👉' },
  { key: 'mouthOpen', name: '张嘴', icon: '👄' }
]

// Game constants
const GRID_SIZE = 20
const CELL_SIZE = 18

// Video and canvas for gesture detection
const videoRef = ref<HTMLVideoElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const videoRefGame = ref<HTMLVideoElement | null>(null)
const startVideoRef = ref<HTMLVideoElement | null>(null)

// Game Canvas
const gameCanvas = ref<HTMLCanvasElement | null>(null)
const canvasWidth = ref(400)
const canvasHeight = ref(400)

// Game state
const gridCols = computed(() => Math.floor(canvasWidth.value / GRID_SIZE))
const gridRows = computed(() => Math.floor(canvasHeight.value / GRID_SIZE))

type Direction = 'up' | 'down' | 'left' | 'right'
type Position = { x: number; y: number }

const snake = ref<Position[]>([])
const direction = ref<Direction>('right')
const nextDirection = ref<Direction>('right')
const food = ref<Position | null>(null)
const obstacles = ref<Position[]>([])
const skillCooldown = ref(0)
const difficulty = ref<Difficulty>(settingsStore.difficulty)

// Game engine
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

const statsSummary = computed(() => getStatsSummary())
const highScore = ref(settingsStore.highScores.snake)
const showRestReminder = ref(false)

// Toast
const showToast = ref(false)
const toastMessage = ref('')

// Touch controls
let touchStartX = 0
let touchStartY = 0
let lastTapTime = 0

// Game loop
let animationFrameId: number | null = null
let lastUpdateTime = 0
let lastSkillTime = 0
const SKILL_INTERNAL_COOLDOWN = 10000 // 10 seconds for actual skill

// Track last direction change to prevent rapid switching
let lastDirectionChangeTime = 0
const DIRECTION_CHANGE_COOLDOWN = 100 // ms between direction changes (faster response)
let lastSkillGestureTime = 0
const SKILL_GESTURE_COOLDOWN = 800 // ms between skill gesture triggers

// Format debug info
function formatDebugInfo(info: any): string {
  if (!info) return '{}'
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

// Process active actions continuously
function processActiveGestures() {
  if (!isPlaying.value || gameOver.value || isPaused.value) return

  const now = Date.now()

  // Process direction from activeActions
  if (activeActions.value && activeActions.value.length > 0) {
    for (const action of activeActions.value) {
      switch (action) {
        case 'lookUp':
          if (direction.value !== 'down' && now - lastDirectionChangeTime > DIRECTION_CHANGE_COOLDOWN) {
            nextDirection.value = 'up'
            lastDirectionChangeTime = now
            recordGesture('lookUp')
          }
          break
        case 'lookDown':
          if (direction.value !== 'up' && now - lastDirectionChangeTime > DIRECTION_CHANGE_COOLDOWN) {
            nextDirection.value = 'down'
            lastDirectionChangeTime = now
            recordGesture('lookDown')
          }
          break
        case 'lookLeft':
          if (direction.value !== 'right' && now - lastDirectionChangeTime > DIRECTION_CHANGE_COOLDOWN) {
            nextDirection.value = 'left'
            lastDirectionChangeTime = now
            recordGesture('lookLeft')
          }
          break
        case 'lookRight':
          if (direction.value !== 'left' && now - lastDirectionChangeTime > DIRECTION_CHANGE_COOLDOWN) {
            nextDirection.value = 'right'
            lastDirectionChangeTime = now
            recordGesture('lookRight')
          }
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
  // Calculate canvas size based on screen
  const maxSize = Math.min(window.innerWidth - 48, 500)
  canvasWidth.value = Math.floor(maxSize / GRID_SIZE) * GRID_SIZE
  canvasHeight.value = canvasWidth.value

  // Initialize snake
  const startX = Math.floor(gridCols.value / 4)
  const startY = Math.floor(gridRows.value / 2)
  snake.value = [
    { x: startX, y: startY },
    { x: startX - 1, y: startY },
    { x: startX - 2, y: startY }
  ]
  direction.value = 'right'
  nextDirection.value = 'right'

  // Spawn food and obstacles
  spawnFood()
  spawnObstacles()

  skillCooldown.value = 0
}

function spawnFood() {
  let newFood: Position
  do {
    newFood = {
      x: Math.floor(Math.random() * gridCols.value),
      y: Math.floor(Math.random() * gridRows.value)
    }
  } while (
    snake.value.some(seg => seg.x === newFood.x && seg.y === newFood.y) ||
    obstacles.value.some(obs => obs.x === newFood.x && obs.y === newFood.y)
  )
  food.value = newFood
}

function spawnObstacles() {
  obstacles.value = []
  let count = 0

  if (difficulty.value === 'medium') count = 5
  if (difficulty.value === 'hard') count = 10

  for (let i = 0; i < count; i++) {
    let obstacle: Position
    let attempts = 0
    do {
      obstacle = {
        x: Math.floor(Math.random() * gridCols.value),
        y: Math.floor(Math.random() * gridRows.value)
      }
      attempts++
    } while (
      attempts < 100 && (
        snake.value.some(seg => Math.abs(seg.x - obstacle.x) < 3 && Math.abs(seg.y - obstacle.y) < 3) ||
        obstacles.value.some(obs => obs.x === obstacle.x && obs.y === obstacle.y) ||
        (food.value && food.value.x === obstacle.x && food.value.y === obstacle.y)
      )
    )
    if (attempts < 100) {
      obstacles.value.push(obstacle)
    }
  }
}

function useSkill() {
  const now = Date.now()
  if (now - lastSkillTime < SKILL_INTERNAL_COOLDOWN) return

  lastSkillTime = now
  skillCooldown.value = SKILL_INTERNAL_COOLDOWN
  obstacles.value = []
  showToastMessage('💥 技能释放！障碍物已清除！')
}

function update(deltaTime: number) {
  if (isPaused.value || gameOver.value) return

  // Check for gestures on every update
  processActiveGestures()

  // Update skill cooldown
  if (skillCooldown.value > 0) {
    skillCooldown.value = Math.max(0, skillCooldown.value - deltaTime)
  }

  // Update direction
  direction.value = nextDirection.value

  // Move snake
  const head = { ...snake.value[0] }
  switch (direction.value) {
    case 'up': head.y--; break
    case 'down': head.y++; break
    case 'left': head.x--; break
    case 'right': head.x++; break
  }

  // Handle wall collision
  if (difficulty.value === 'easy') {
    if (head.x < 0) head.x = gridCols.value - 1
    if (head.x >= gridCols.value) head.x = 0
    if (head.y < 0) head.y = gridRows.value - 1
    if (head.y >= gridRows.value) head.y = 0
  } else {
    if (
      head.x < 0 || head.x >= gridCols.value ||
      head.y < 0 || head.y >= gridRows.value
    ) {
      finishGame()
      return
    }
  }

  // Self collision
  if (snake.value.some(seg => seg.x === head.x && seg.y === head.y)) {
    if (difficulty.value !== 'easy') {
      finishGame()
      return
    }
  }

  // Obstacle collision
  if (obstacles.value.some(obs => obs.x === head.x && obs.y === head.y)) {
    if (difficulty.value !== 'easy') {
      finishGame()
      return
    }
  }

  // Move obstacles in hard mode
  if (difficulty.value === 'hard') {
    obstacles.value = obstacles.value.map(obs => {
      if (Math.random() < 0.1) {
        const dirs = [
          { x: 1, y: 0 }, { x: -1, y: 0 },
          { x: 0, y: 1 }, { x: 0, y: -1 }
        ]
        const dir = dirs[Math.floor(Math.random() * dirs.length)]
        const newObs = { x: obs.x + dir.x, y: obs.y + dir.y }
        if (
          newObs.x >= 0 && newObs.x < gridCols.value &&
          newObs.y >= 0 && newObs.y < gridRows.value
        ) {
          return newObs
        }
      }
      return obs
    })
  }

  // Add new head
  snake.value.unshift(head)

  // Check food collision
  if (food.value && head.x === food.value.x && head.y === food.value.y) {
    addScore(difficulty.value === 'easy' ? 10 : difficulty.value === 'medium' ? 15 : 20)
    spawnFood()
  } else {
    snake.value.pop()
  }
}

function render() {
  const canvas = gameCanvas.value
  if (!canvas) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Clear canvas
  ctx.fillStyle = '#FFF5EE'
  ctx.fillRect(0, 0, canvasWidth.value, canvasHeight.value)

  // Draw grid
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.05)'
  ctx.lineWidth = 1
  for (let x = 0; x <= canvasWidth.value; x += GRID_SIZE) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, canvasHeight.value)
    ctx.stroke()
  }
  for (let y = 0; y <= canvasHeight.value; y += GRID_SIZE) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(canvasWidth.value, y)
    ctx.stroke()
  }

  // Draw obstacles
  ctx.fillStyle = '#FFA07A'
  for (const obs of obstacles.value) {
    drawRoundedRect(ctx, obs.x * GRID_SIZE + 1, obs.y * GRID_SIZE + 1, CELL_SIZE, CELL_SIZE, 6)
    ctx.fill()
  }

  // Draw food
  if (food.value) {
    ctx.fillStyle = '#FF6B6B'
    const foodX = food.value.x * GRID_SIZE + 1
    const foodY = food.value.y * GRID_SIZE + 1
    drawRoundedRect(ctx, foodX, foodY, CELL_SIZE, CELL_SIZE, 9)
    ctx.fill()

    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
    drawRoundedRect(ctx, foodX + 4, foodY + 4, CELL_SIZE / 3, CELL_SIZE / 3, 3)
    ctx.fill()
  }

  // Draw snake
  snake.value.forEach((segment, index) => {
    const isHead = index === 0
    const x = segment.x * GRID_SIZE + 1
    const y = segment.y * GRID_SIZE + 1

    const gradient = ctx.createLinearGradient(x, y, x + CELL_SIZE, y + CELL_SIZE)
    if (isHead) {
      gradient.addColorStop(0, '#4CAF50')
      gradient.addColorStop(1, '#388E3C')
    } else {
      const alpha = 1 - (index / snake.value.length) * 0.3
      gradient.addColorStop(0, `rgba(129, 199, 132, ${alpha})`)
      gradient.addColorStop(1, `rgba(76, 175, 80, ${alpha})`)
    }

    ctx.fillStyle = gradient
    drawRoundedRect(ctx, x, y, CELL_SIZE, CELL_SIZE, isHead ? 8 : 6)
    ctx.fill()

    if (isHead) {
      ctx.fillStyle = 'white'
      let eye1X, eye1Y, eye2X, eye2Y

      switch (direction.value) {
        case 'right':
          eye1X = x + CELL_SIZE - 6; eye1Y = y + 4
          eye2X = x + CELL_SIZE - 6; eye2Y = y + CELL_SIZE - 8
          break
        case 'left':
          eye1X = x + 2; eye1Y = y + 4
          eye2X = x + 2; eye2Y = y + CELL_SIZE - 8
          break
        case 'up':
          eye1X = x + 4; eye1Y = y + 2
          eye2X = x + CELL_SIZE - 8; eye2Y = y + 2
          break
        case 'down':
          eye1X = x + 4; eye1Y = y + CELL_SIZE - 6
          eye2X = x + CELL_SIZE - 8; eye2Y = y + CELL_SIZE - 6
          break
      }

      ctx.beginPath()
      ctx.arc(eye1X + 2, eye1Y + 2, 3, 0, Math.PI * 2)
      ctx.arc(eye2X + 2, eye2Y + 2, 3, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = 'black'
      ctx.beginPath()
      ctx.arc(eye1X + 2, eye1Y + 2, 1.5, 0, Math.PI * 2)
      ctx.arc(eye2X + 2, eye2Y + 2, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
  })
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

function gameLoop(timestamp: number) {
  if (!isPlaying.value) return

  animationFrameId = requestAnimationFrame(gameLoop)

  const deltaTime = timestamp - lastRenderTime
  if (deltaTime < FRAME_TIME) return

  lastRenderTime = timestamp

  const updateInterval = difficulty.value === 'easy' ? 300 : difficulty.value === 'medium' ? 200 : 120
  if (timestamp - lastUpdateTime > updateInterval) {
    update(timestamp - lastUpdateTime)
    lastUpdateTime = timestamp
  }

  render()
}

async function handleStartGame() {
  console.log('=== STARTING GAME ===')

  // Always set up camera with main video element first
  if (settingsStore.showCameraPreview) {
    console.log('Setting up camera...')
    // Request permission first (needs user interaction on mobile)
    try {
      await requestCameraPermission()
    } catch (e) {
      console.log('Permission request might have failed, continuing anyway...')
    }
    // Wait for refs to be ready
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
    console.log('Starting detection...')
    startDetection()
  }

  showToastMessage('游戏中注意动作幅度不要太大，避免拉伤哦~')
  animationFrameId = requestAnimationFrame(gameLoop)
  console.log('=== GAME STARTED ===')
}

function finishGame() {
  endGame()
  stopDetection()
  settingsStore.updateHighScore('snake', score.value)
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

// Keyboard controls
function handleKeyDown(e: KeyboardEvent) {
  if (!isPlaying.value || gameOver.value) return

  switch (e.key) {
    case 'ArrowUp':
      if (direction.value !== 'down') {
        nextDirection.value = 'up'
        recordGesture('lookUp')
      }
      e.preventDefault()
      break
    case 'ArrowDown':
      if (direction.value !== 'up') {
        nextDirection.value = 'down'
        recordGesture('lookDown')
      }
      e.preventDefault()
      break
    case 'ArrowLeft':
      if (direction.value !== 'right') {
        nextDirection.value = 'left'
        recordGesture('lookLeft')
      }
      e.preventDefault()
      break
    case 'ArrowRight':
      if (direction.value !== 'left') {
        nextDirection.value = 'right'
        recordGesture('lookRight')
      }
      e.preventDefault()
      break
    case ' ':
      useSkill()
      recordGesture('mouthOpen')
      e.preventDefault()
      break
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

// Touch controls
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
  const deltaX = touchX - touchStartX
  const deltaY = touchY - touchStartY

  const threshold = 30

  if (Math.abs(deltaX) > Math.abs(deltaY)) {
    if (deltaX > threshold && direction.value !== 'left') {
      nextDirection.value = 'right'
      recordGesture('lookRight')
      touchStartX = touchX
      touchStartY = touchY
    } else if (deltaX < -threshold && direction.value !== 'right') {
      nextDirection.value = 'left'
      recordGesture('lookLeft')
      touchStartX = touchX
      touchStartY = touchY
    }
  } else {
    if (deltaY > threshold && direction.value !== 'up') {
      nextDirection.value = 'down'
      recordGesture('lookDown')
      touchStartX = touchX
      touchStartY = touchY
    } else if (deltaY < -threshold && direction.value !== 'down') {
      nextDirection.value = 'up'
      recordGesture('lookUp')
      touchStartX = touchX
      touchStartY = touchY
    }
  }
}

function handleTouchEnd() {
}

function showToastMessage(msg: string) {
  toastMessage.value = msg
  showToast.value = true
  setTimeout(() => {
    showToast.value = false
  }, 1000)
}

function handleResize() {
  if (isPlaying.value) {
    return
  }
  initGame()
}

onMounted(async () => {
  console.log('SnakeGame mounted')
  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('resize', handleResize)
  initGame()
  render()

  // Auto-setup camera on mount
  if (settingsStore.showCameraPreview) {
    console.log('Auto-setup camera on mount')
    // Wait for next tick to ensure refs are available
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

// Watch gameOver from engine
watch(gameOver, (newVal) => {
  if (newVal) {
    finishGame()
  }
})

// Bind stream to all video elements when available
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

// Watch isPlaying and bind stream to game video when it becomes available
watch(isPlaying, async (playing) => {
  if (playing && videoRefGame.value && settingsStore.showCameraPreview) {
    console.log('Binding stream to game video element...')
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

.snake-game {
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
}

.score-display,
.time-display {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.score-display .label,
.time-display .label {
  font-size: 0.8rem;
  color: var(--text-light);
}

.score-display .value,
.time-display .value {
  font-size: 1.4rem;
  font-weight: 700;
  color: var(--primary);
}

/* Start screen */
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

.debug-panel-small {
  background: #f0f0f0;
  padding: 8px;
  border-radius: 8px;
  margin-bottom: 12px;
  text-align: left;
}

.debug-panel-small pre {
  margin: 0;
  font-size: 0.7rem;
  overflow-x: auto;
  max-height: 100px;
  overflow-y: auto;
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

/* Game area */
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

/* Side panel */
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
  border-color: #4CAF50;
  background: #E8F5E9;
}

.action-item-game .action-icon {
  font-size: 1.3rem;
}

.action-item-game .action-name {
  font-size: 0.9rem;
  font-weight: 500;
}

.debug-section {
  text-align: left;
}

.debug-pre {
  background: #2d2d2d;
  color: #f8f8f2;
  padding: 10px;
  border-radius: 8px;
  font-size: 0.7rem;
  margin: 0;
  max-height: 120px;
  overflow: auto;
}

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

.skill-ready {
  background: rgba(76, 175, 80, 0.9);
}

.skill-icon {
  font-size: 1.2rem;
}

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

/* Game over screen */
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

/* Responsive */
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
  .current-actions-section,
  .debug-section {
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
