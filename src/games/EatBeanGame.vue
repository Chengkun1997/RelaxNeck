<template>
  <div class="eatbean-game">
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
        <div class="lives-display">
          <span class="label">生命</span>
          <span class="value">{{ '❤️'.repeat(lives) }}</span>
        </div>
      </div>
    </div>

    <!-- Hidden video/canvas for gesture detection -->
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
        <h1>🫘 吃豆豆</h1>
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
            <li>头部上下左右偏控制角色移动</li>
            <li>张嘴触发技能（清除所有敌人）</li>
            <li v-if="difficulty === 'easy'">简单模式：1个敌人，移动较慢</li>
            <li v-if="difficulty === 'medium'">中等模式：3个敌人，会追踪</li>
            <li v-if="difficulty === 'hard'">困难模式：5个敌人，快速移动</li>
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

          <div class="skill-indicator" v-if="skillCooldown > 0">
            <div class="skill-icon">💫</div>
            <div class="skill-cooldown">{{ Math.ceil(skillCooldown / 1000) }}s</div>
          </div>
          <div class="skill-ready" v-else-if="isPlaying">
            <div class="skill-icon">💫</div>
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

const GRID_SIZE = 24
const CELL_SIZE = 22

const videoRef = ref<HTMLVideoElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const videoRefGame = ref<HTMLVideoElement | null>(null)
const startVideoRef = ref<HTMLVideoElement | null>(null)

const gameCanvas = ref<HTMLCanvasElement | null>(null)
const canvasWidth = ref(480)
const canvasHeight = ref(480)

const gridCols = computed(() => Math.floor(canvasWidth.value / GRID_SIZE))
const gridRows = computed(() => Math.floor(canvasHeight.value / GRID_SIZE))

type Direction = 'up' | 'down' | 'left' | 'right'
type Position = { x: number; y: number }

const player = ref<Position>({ x: 0, y: 0 })
const direction = ref<Direction>('right')
const nextDirection = ref<Direction>('right')
const beans = ref<Position[]>([])
const enemies = ref<Position[]>([])
const obstacles = ref<Position[]>([])
const specialBeans = ref<Position[]>([])
const skillCooldown = ref(0)
const difficulty = ref<Difficulty>(settingsStore.difficulty)
const lives = ref(3)
const invincible = ref(false)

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
const highScore = ref(settingsStore.highScores.eatBean)
const showRestReminder = ref(false)
const showToast = ref(false)
const toastMessage = ref('')

let touchStartX = 0
let touchStartY = 0
let lastTapTime = 0
let animationFrameId: number | null = null
let lastUpdateTime = 0
let lastSkillTime = 0
const SKILL_INTERNAL_COOLDOWN = 15000
let lastDirectionChangeTime = 0
const DIRECTION_CHANGE_COOLDOWN = 100
let lastSkillGestureTime = 0
const SKILL_GESTURE_COOLDOWN = 800

function processActiveGestures() {
  if (!isPlaying.value || gameOver.value || isPaused.value) return

  const now = Date.now()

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
  const maxSize = Math.min(window.innerWidth - 48, 520)
  canvasWidth.value = Math.floor(maxSize / GRID_SIZE) * GRID_SIZE
  canvasHeight.value = canvasWidth.value

  player.value = { x: Math.floor(gridCols.value / 2), y: Math.floor(gridRows.value / 2) }
  direction.value = 'right'
  nextDirection.value = 'right'
  lives.value = 3
  invincible.value = false

  spawnBeans()
  spawnEnemies()
  spawnObstacles()
  spawnSpecialBeans()

  skillCooldown.value = 0
}

function spawnBeans() {
  beans.value = []
  for (let x = 0; x < gridCols.value; x++) {
    for (let y = 0; y < gridRows.value; y++) {
      if (x !== player.value.x || y !== player.value.y) {
        beans.value.push({ x, y })
      }
    }
  }
}

function spawnEnemies() {
  enemies.value = []
  let count = difficulty.value === 'easy' ? 1 : difficulty.value === 'medium' ? 3 : 5
  const corners = [
    { x: 1, y: 1 },
    { x: gridCols.value - 2, y: 1 },
    { x: 1, y: gridRows.value - 2 },
    { x: gridCols.value - 2, y: gridRows.value - 2 },
    { x: Math.floor(gridCols.value / 2), y: 1 }
  ]
  for (let i = 0; i < count && i < corners.length; i++) {
    enemies.value.push({ ...corners[i] })
  }
}

function spawnObstacles() {
  obstacles.value = []
  if (difficulty.value === 'easy') return

  let count = difficulty.value === 'medium' ? 5 : 10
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
        Math.abs(obstacle.x - player.value.x) < 3 && Math.abs(obstacle.y - player.value.y) < 3 ||
        obstacles.value.some(obs => obs.x === obstacle.x && obs.y === obstacle.y)
      )
    )
    if (attempts < 100) {
      obstacles.value.push(obstacle)
      beans.value = beans.value.filter(b => b.x !== obstacle.x || b.y !== obstacle.y)
    }
  }
}

function spawnSpecialBeans() {
  specialBeans.value = []
  if (difficulty.value !== 'hard') return

  for (let i = 0; i < 3; i++) {
    let bean: Position
    let attempts = 0
    do {
      bean = {
        x: Math.floor(Math.random() * gridCols.value),
        y: Math.floor(Math.random() * gridRows.value)
      }
      attempts++
    } while (
      attempts < 100 && (
        (bean.x === player.value.x && bean.y === player.value.y) ||
        specialBeans.value.some(b => b.x === bean.x && b.y === bean.y) ||
        obstacles.value.some(o => o.x === bean.x && o.y === bean.y)
      )
    )
    if (attempts < 100) {
      specialBeans.value.push(bean)
    }
  }
}

function useSkill() {
  const now = Date.now()
  if (now - lastSkillTime < SKILL_INTERNAL_COOLDOWN) return

  lastSkillTime = now
  skillCooldown.value = SKILL_INTERNAL_COOLDOWN
  enemies.value = []
  showToastMessage('💫 技能释放！所有敌人已清除！')

  setTimeout(() => {
    if (isPlaying.value) {
      spawnEnemies()
    }
  }, 5000)
}

function update(deltaTime: number) {
  if (isPaused.value || gameOver.value) return

  processActiveGestures()

  if (skillCooldown.value > 0) {
    skillCooldown.value = Math.max(0, skillCooldown.value - deltaTime)
  }

  direction.value = nextDirection.value

  const newPos = { ...player.value }
  switch (direction.value) {
    case 'up': newPos.y--; break
    case 'down': newPos.y++; break
    case 'left': newPos.x--; break
    case 'right': newPos.x++; break
  }

  if (newPos.x < 0) newPos.x = gridCols.value - 1
  if (newPos.x >= gridCols.value) newPos.x = 0
  if (newPos.y < 0) newPos.y = gridRows.value - 1
  if (newPos.y >= gridRows.value) newPos.y = 0

  const hitObstacle = obstacles.value.some(o => o.x === newPos.x && o.y === newPos.y)
  if (!hitObstacle) {
    player.value = newPos
  }

  const beanIndex = beans.value.findIndex(b => b.x === player.value.x && b.y === player.value.y)
  if (beanIndex !== -1) {
    beans.value.splice(beanIndex, 1)
    addScore(difficulty.value === 'easy' ? 5 : difficulty.value === 'medium' ? 8 : 10)
  }

  const specialBeanIndex = specialBeans.value.findIndex(b => b.x === player.value.x && b.y === player.value.y)
  if (specialBeanIndex !== -1) {
    specialBeans.value.splice(specialBeanIndex, 1)
    addScore(50)
    showToastMessage('⭐ 获得特殊豆子！+50分')
  }

  if (beans.value.length === 0) {
    spawnBeans()
    if (difficulty.value === 'hard') {
      spawnSpecialBeans()
    }
  }

  if (difficulty.value === 'hard' && Math.random() < 0.02) {
    obstacles.value = obstacles.value.map(obs => {
      if (Math.random() < 0.3) {
        const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]
        const dir = dirs[Math.floor(Math.random() * dirs.length)]
        const newObs = { x: obs.x + dir.x, y: obs.y + dir.y }
        if (newObs.x >= 0 && newObs.x < gridCols.value && newObs.y >= 0 && newObs.y < gridRows.value) {
          return newObs
        }
      }
      return obs
    })
  }

  const enemySpeed = difficulty.value === 'easy' ? 0.2 : difficulty.value === 'medium' ? 0.4 : 0.6
  enemies.value = enemies.value.map(enemy => {
    if (Math.random() < enemySpeed) {
      const dirs: Position[] = []
      if (enemy.x < player.value.x) dirs.push({ x: 1, y: 0 })
      if (enemy.x > player.value.x) dirs.push({ x: -1, y: 0 })
      if (enemy.y < player.value.y) dirs.push({ x: 0, y: 1 })
      if (enemy.y > player.value.y) dirs.push({ x: 0, y: -1 })

      if (dirs.length === 0 || (difficulty.value !== 'easy' && Math.random() < 0.3)) {
        dirs.push({ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 })
      }

      const dir = dirs[Math.floor(Math.random() * dirs.length)]
      const newEnemy = { x: enemy.x + dir.x, y: enemy.y + dir.y }

      if (newEnemy.x < 0) newEnemy.x = gridCols.value - 1
      if (newEnemy.x >= gridCols.value) newEnemy.x = 0
      if (newEnemy.y < 0) newEnemy.y = gridRows.value - 1
      if (newEnemy.y >= gridRows.value) newEnemy.y = 0

      const hitObs = obstacles.value.some(o => o.x === newEnemy.x && o.y === newEnemy.y)
      if (!hitObs) {
        return newEnemy
      }
    }
    return enemy
  })

  if (!invincible.value && enemies.value.some(e => e.x === player.value.x && e.y === player.value.y)) {
    lives.value--
    if (lives.value <= 0) {
      finishGame()
      return
    }
    invincible.value = true
    showToastMessage('💔 被抓住了！剩余生命：' + lives.value)
    setTimeout(() => {
      invincible.value = false
    }, 2000)
  }
}

function render() {
  const canvas = gameCanvas.value
  if (!canvas) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.fillStyle = '#2C3E50'
  ctx.fillRect(0, 0, canvasWidth.value, canvasHeight.value)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'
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

  ctx.fillStyle = '#7F8C8D'
  for (const obs of obstacles.value) {
    drawRoundedRect(ctx, obs.x * GRID_SIZE + 1, obs.y * GRID_SIZE + 1, CELL_SIZE, CELL_SIZE, 4)
    ctx.fill()
  }

  ctx.fillStyle = '#F4D03F'
  for (const bean of beans.value) {
    ctx.beginPath()
    ctx.arc(bean.x * GRID_SIZE + GRID_SIZE / 2, bean.y * GRID_SIZE + GRID_SIZE / 2, 3, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const bean of specialBeans.value) {
    ctx.fillStyle = '#E74C3C'
    ctx.beginPath()
    ctx.arc(bean.x * GRID_SIZE + GRID_SIZE / 2, bean.y * GRID_SIZE + GRID_SIZE / 2, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(231, 76, 60, 0.3)'
    ctx.beginPath()
    ctx.arc(bean.x * GRID_SIZE + GRID_SIZE / 2, bean.y * GRID_SIZE + GRID_SIZE / 2, 10, 0, Math.PI * 2)
    ctx.fill()
  }

  for (const enemy of enemies.value) {
    const gradient = ctx.createRadialGradient(
      enemy.x * GRID_SIZE + GRID_SIZE / 2,
      enemy.y * GRID_SIZE + GRID_SIZE / 2,
      0,
      enemy.x * GRID_SIZE + GRID_SIZE / 2,
      enemy.y * GRID_SIZE + GRID_SIZE / 2,
      CELL_SIZE / 2
    )
    gradient.addColorStop(0, '#E74C3C')
    gradient.addColorStop(1, '#C0392B')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(enemy.x * GRID_SIZE + GRID_SIZE / 2, enemy.y * GRID_SIZE + GRID_SIZE / 2, CELL_SIZE / 2 - 2, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.arc(enemy.x * GRID_SIZE + GRID_SIZE / 2 - 4, enemy.y * GRID_SIZE + GRID_SIZE / 2 - 2, 3, 0, Math.PI * 2)
    ctx.arc(enemy.x * GRID_SIZE + GRID_SIZE / 2 + 4, enemy.y * GRID_SIZE + GRID_SIZE / 2 - 2, 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'black'
    ctx.beginPath()
    ctx.arc(enemy.x * GRID_SIZE + GRID_SIZE / 2 - 4, enemy.y * GRID_SIZE + GRID_SIZE / 2 - 2, 1.5, 0, Math.PI * 2)
    ctx.arc(enemy.x * GRID_SIZE + GRID_SIZE / 2 + 4, enemy.y * GRID_SIZE + GRID_SIZE / 2 - 2, 1.5, 0, Math.PI * 2)
    ctx.fill()
  }

  if (invincible.value && Math.floor(Date.now() / 200) % 2 === 0) {
    ctx.globalAlpha = 0.5
  }
  const playerGradient = ctx.createRadialGradient(
    player.value.x * GRID_SIZE + GRID_SIZE / 2,
    player.value.y * GRID_SIZE + GRID_SIZE / 2,
    0,
    player.value.x * GRID_SIZE + GRID_SIZE / 2,
    player.value.y * GRID_SIZE + GRID_SIZE / 2,
    CELL_SIZE / 2
  )
  playerGradient.addColorStop(0, '#3498DB')
  playerGradient.addColorStop(1, '#2980B9')
  ctx.fillStyle = playerGradient
  ctx.beginPath()
  ctx.arc(player.value.x * GRID_SIZE + GRID_SIZE / 2, player.value.y * GRID_SIZE + GRID_SIZE / 2, CELL_SIZE / 2 - 1, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1

  ctx.fillStyle = 'white'
  let eyeOffsetX = 0, eyeOffsetY = 0
  switch (direction.value) {
    case 'right': eyeOffsetX = 2; break
    case 'left': eyeOffsetX = -2; break
    case 'up': eyeOffsetY = -2; break
    case 'down': eyeOffsetY = 2; break
  }
  ctx.beginPath()
  ctx.arc(player.value.x * GRID_SIZE + GRID_SIZE / 2 - 4 + eyeOffsetX, player.value.y * GRID_SIZE + GRID_SIZE / 2 - 2 + eyeOffsetY, 3, 0, Math.PI * 2)
  ctx.arc(player.value.x * GRID_SIZE + GRID_SIZE / 2 + 4 + eyeOffsetX, player.value.y * GRID_SIZE + GRID_SIZE / 2 - 2 + eyeOffsetY, 3, 0, Math.PI * 2)
  ctx.fill()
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

  const updateInterval = difficulty.value === 'easy' ? 200 : difficulty.value === 'medium' ? 150 : 100
  if (timestamp - lastUpdateTime > updateInterval) {
    update(timestamp - lastUpdateTime)
    lastUpdateTime = timestamp
  }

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
  settingsStore.updateHighScore('eatBean', score.value)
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

.eatbean-game {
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
.lives-display {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.score-display .label,
.time-display .label,
.lives-display .label {
  font-size: 0.8rem;
  color: var(--text-light);
}

.score-display .value,
.time-display .value,
.lives-display .value {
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
  border-color: #3498DB;
  background: #E8F4F8;
}

.action-item-game .action-icon {
  font-size: 1.3rem;
}

.action-item-game .action-name {
  font-size: 0.9rem;
  font-weight: 500;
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
  background: rgba(52, 152, 219, 0.9);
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
