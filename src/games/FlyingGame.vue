<template>
  <div class="flying-game">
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
        <h1>✈️ 飞行避障</h1>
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
            <li>左右偏头控制飞机左右移动</li>
            <li>抬头/低头控制飞机升降</li>
            <li>张嘴触发技能（清除所有障碍物）</li>
            <li v-if="difficulty === 'easy'">简单模式：障碍物固定，移动较慢</li>
            <li v-if="difficulty === 'medium'">中等模式：障碍物移动，有敌机</li>
            <li v-if="difficulty === 'hard'">困难模式：障碍物快速刷新，有金币</li>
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

          <div class="skill-indicator" v-if="skillCooldown > 0">
            <div class="skill-icon">💥</div>
            <div class="skill-cooldown">{{ Math.ceil(skillCooldown / 1000) }}s</div>
          </div>
          <div class="skill-ready" v-else-if="isPlaying">
            <div class="skill-icon">💥</div>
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
}

const plane = ref<Position>({ x: 0, y: 0, width: 40, height: 40 })
const obstacles = ref<Position[]>([])
const enemies = ref<Position[]>([])
const coins = ref<Position[]>([])
const skillCooldown = ref(0)
const difficulty = ref<Difficulty>(settingsStore.difficulty)
const invincible = ref(false)
const targetY = ref(0)
const targetX = ref(0)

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
const highScore = ref(settingsStore.highScores.flying)
const showRestReminder = ref(false)
const showToast = ref(false)
const toastMessage = ref('')

let touchStartX = 0
let touchStartY = 0
let lastTapTime = 0
let animationFrameId: number | null = null
let lastSkillTime = 0
const SKILL_INTERNAL_COOLDOWN = 10000
let lastSkillGestureTime = 0
const SKILL_GESTURE_COOLDOWN = 800

function processActiveGestures() {
  if (!isPlaying.value || gameOver.value || isPaused.value) return

  const now = Date.now()

  if (activeActions.value && activeActions.value.length > 0) {
    for (const action of activeActions.value) {
      switch (action) {
        case 'lookUp':
          targetY.value = Math.max(0, targetY.value - 8)
          recordGesture('lookUp')
          break
        case 'lookDown':
          targetY.value = Math.min(canvasHeight.value - plane.value.height!, targetY.value + 8)
          recordGesture('lookDown')
          break
        case 'lookLeft':
          targetX.value = Math.max(0, targetX.value - 8)
          recordGesture('lookLeft')
          break
        case 'lookRight':
          targetX.value = Math.min(canvasWidth.value - plane.value.width!, targetX.value + 8)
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

  plane.value = {
    x: canvasWidth.value / 2 - 20,
    y: canvasHeight.value - 100,
    width: 40,
    height: 40
  }
  targetX.value = plane.value.x
  targetY.value = plane.value.y

  obstacles.value = []
  enemies.value = []
  coins.value = []
  invincible.value = false
  skillCooldown.value = 0
}

function spawnObstacle() {
  const obstacle: Position = {
    x: Math.random() * (canvasWidth.value - 40),
    y: -50,
    width: 35,
    height: 35,
    vx: difficulty.value === 'medium' || difficulty.value === 'hard' ? (Math.random() - 0.5) * 2 : 0
  }
  obstacles.value.push(obstacle)
}

function spawnEnemy() {
  if (difficulty.value === 'easy') return
  const enemy: Position = {
    x: Math.random() * (canvasWidth.value - 30),
    y: -40,
    width: 30,
    height: 30,
    vy: difficulty.value === 'hard' ? 3 : 2
  }
  enemies.value.push(enemy)
}

function spawnCoin() {
  if (difficulty.value !== 'hard') return
  const coin: Position = {
    x: Math.random() * (canvasWidth.value - 25),
    y: -30,
    width: 25,
    height: 25
  }
  coins.value.push(coin)
}

function useSkill() {
  const now = Date.now()
  if (now - lastSkillTime < SKILL_INTERNAL_COOLDOWN) return

  lastSkillTime = now
  skillCooldown.value = SKILL_INTERNAL_COOLDOWN
  obstacles.value = []
  enemies.value = []
  showToastMessage('💥 技能释放！所有障碍物已清除！')
}

function checkCollision(obj1: Position, obj2: Position): boolean {
  return obj1.x < obj2.x + obj2.width! &&
         obj1.x + obj1.width! > obj2.x &&
         obj1.y < obj2.y + obj2.height! &&
         obj1.y + obj1.height! > obj2.y
}

function update(deltaTime: number) {
  if (isPaused.value || gameOver.value) return

  processActiveGestures()

  if (skillCooldown.value > 0) {
    skillCooldown.value = Math.max(0, skillCooldown.value - deltaTime)
  }

  const moveSpeed = 5
  const dx = targetX.value - plane.value.x
  const dy = targetY.value - plane.value.y
  if (Math.abs(dx) > 1) {
    plane.value.x += Math.sign(dx) * Math.min(Math.abs(dx), moveSpeed)
  }
  if (Math.abs(dy) > 1) {
    plane.value.y += Math.sign(dy) * Math.min(Math.abs(dy), moveSpeed)
  }

  const spawnRate = difficulty.value === 'easy' ? 0.02 : difficulty.value === 'medium' ? 0.035 : 0.05
  if (Math.random() < spawnRate) {
    spawnObstacle()
  }

  if (difficulty.value !== 'easy' && Math.random() < 0.01) {
    spawnEnemy()
  }

  if (difficulty.value === 'hard' && Math.random() < 0.008) {
    spawnCoin()
  }

  const obstacleSpeed = difficulty.value === 'easy' ? 2 : difficulty.value === 'medium' ? 3 : 4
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

  enemies.value = enemies.value.filter(enemy => {
    enemy.y += enemy.vy || 2
    return enemy.y < canvasHeight.value + 50
  })

  coins.value = coins.value.filter(coin => {
    coin.y += 2
    return coin.y < canvasHeight.value + 50
  })

  if (!invincible.value) {
    for (const obs of obstacles.value) {
      if (checkCollision(plane.value, obs)) {
        finishGame()
        return
      }
    }
    for (const enemy of enemies.value) {
      if (checkCollision(plane.value, enemy)) {
        finishGame()
        return
      }
    }
  }

  coins.value = coins.value.filter(coin => {
    if (checkCollision(plane.value, coin)) {
      addScore(30)
      showToastMessage('⭐ 获得金币！+30分')
      return false
    }
    return true
  })

  addScore(difficulty.value === 'easy' ? 1 : difficulty.value === 'medium' ? 2 : 3)
}

function render() {
  const canvas = gameCanvas.value
  if (!canvas) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const skyGradient = ctx.createLinearGradient(0, 0, 0, canvasHeight.value)
  skyGradient.addColorStop(0, '#87CEEB')
  skyGradient.addColorStop(0.5, '#B0E0E6')
  skyGradient.addColorStop(1, '#E0F7FA')
  ctx.fillStyle = skyGradient
  ctx.fillRect(0, 0, canvasWidth.value, canvasHeight.value)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
  const time = Date.now() / 1000
  for (let i = 0; i < 5; i++) {
    const cloudX = ((time * 20 + i * 100) % (canvasWidth.value + 100)) - 50
    const cloudY = 50 + i * 80
    drawCloud(ctx, cloudX, cloudY)
  }

  for (const coin of coins.value) {
    ctx.fillStyle = '#FFD700'
    ctx.beginPath()
    ctx.arc(coin.x + coin.width! / 2, coin.y + coin.height! / 2, coin.width! / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 215, 0, 0.3)'
    ctx.beginPath()
    ctx.arc(coin.x + coin.width! / 2, coin.y + coin.height! / 2, coin.width! / 2 + 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#FFA500'
    ctx.font = 'bold 14px Arial'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('$', coin.x + coin.width! / 2, coin.y + coin.height! / 2)
  }

  for (const obs of obstacles.value) {
    const obsGradient = ctx.createRadialGradient(
      obs.x + obs.width! / 2, obs.y + obs.height! / 2, 0,
      obs.x + obs.width! / 2, obs.y + obs.height! / 2, obs.width! / 2
    )
    obsGradient.addColorStop(0, '#696969')
    obsGradient.addColorStop(1, '#2F4F4F')
    ctx.fillStyle = obsGradient
    drawRock(ctx, obs.x, obs.y, obs.width!, obs.height!)
  }

  for (const enemy of enemies.value) {
    drawEnemyPlane(ctx, enemy.x, enemy.y, enemy.width!, enemy.height!)
  }

  if (invincible.value && Math.floor(Date.now() / 200) % 2 === 0) {
    ctx.globalAlpha = 0.5
  }
  drawPlane(ctx, plane.value.x, plane.value.y, plane.value.width!, plane.value.height!)
  ctx.globalAlpha = 1
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath()
  ctx.arc(x, y, 20, 0, Math.PI * 2)
  ctx.arc(x + 25, y - 10, 25, 0, Math.PI * 2)
  ctx.arc(x + 50, y, 20, 0, Math.PI * 2)
  ctx.arc(x + 25, y + 10, 18, 0, Math.PI * 2)
  ctx.fill()
}

function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.beginPath()
  ctx.moveTo(x + w * 0.5, y)
  ctx.lineTo(x + w, y + h * 0.3)
  ctx.lineTo(x + w * 0.85, y + h)
  ctx.lineTo(x + w * 0.15, y + h)
  ctx.lineTo(x, y + h * 0.3)
  ctx.closePath()
  ctx.fill()
}

function drawPlane(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const planeGradient = ctx.createLinearGradient(x, y, x + w, y + h)
  planeGradient.addColorStop(0, '#3498DB')
  planeGradient.addColorStop(1, '#2980B9')
  ctx.fillStyle = planeGradient

  ctx.beginPath()
  ctx.moveTo(x + w / 2, y)
  ctx.lineTo(x + w, y + h * 0.7)
  ctx.lineTo(x + w * 0.7, y + h * 0.7)
  ctx.lineTo(x + w * 0.7, y + h)
  ctx.lineTo(x + w * 0.3, y + h)
  ctx.lineTo(x + w * 0.3, y + h * 0.7)
  ctx.lineTo(x, y + h * 0.7)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#E74C3C'
  ctx.beginPath()
  ctx.arc(x + w / 2, y + h * 0.5, 5, 0, Math.PI * 2)
  ctx.fill()
}

function drawEnemyPlane(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const enemyGradient = ctx.createLinearGradient(x, y, x + w, y + h)
  enemyGradient.addColorStop(0, '#E74C3C')
  enemyGradient.addColorStop(1, '#C0392B')
  ctx.fillStyle = enemyGradient

  ctx.save()
  ctx.translate(x + w / 2, y + h / 2)
  ctx.rotate(Math.PI)
  ctx.translate(-w / 2, -h / 2)

  ctx.beginPath()
  ctx.moveTo(w / 2, 0)
  ctx.lineTo(w, h * 0.7)
  ctx.lineTo(w * 0.7, h * 0.7)
  ctx.lineTo(w * 0.7, h)
  ctx.lineTo(w * 0.3, h)
  ctx.lineTo(w * 0.3, h * 0.7)
  ctx.lineTo(0, h * 0.7)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#2C3E50'
  ctx.beginPath()
  ctx.arc(w / 2, h * 0.5, 4, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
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
  settingsStore.updateHighScore('flying', score.value)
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

  const moveAmount = 20
  switch (e.key) {
    case 'ArrowUp':
      targetY.value = Math.max(0, targetY.value - moveAmount)
      recordGesture('lookUp')
      e.preventDefault()
      break
    case 'ArrowDown':
      targetY.value = Math.min(canvasHeight.value - plane.value.height!, targetY.value + moveAmount)
      recordGesture('lookDown')
      e.preventDefault()
      break
    case 'ArrowLeft':
      targetX.value = Math.max(0, targetX.value - moveAmount)
      recordGesture('lookLeft')
      e.preventDefault()
      break
    case 'ArrowRight':
      targetX.value = Math.min(canvasWidth.value - plane.value.width!, targetX.value + moveAmount)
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

  targetX.value = Math.max(0, Math.min(canvasWidth.value - plane.value.width!, touchX - rect.left - plane.value.width! / 2))
  targetY.value = Math.max(0, Math.min(canvasHeight.value - plane.value.height!, touchY - rect.top - plane.value.height! / 2))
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

.flying-game {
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
