import { ref, computed, onUnmounted } from 'vue'
import { useSettingsStore, type Difficulty } from '@/stores/settingsStore'

export interface GameEngineOptions {
  gameDuration: number // in seconds, default 90
  difficultyConfigs: {
    [key in Difficulty]: {
      speed: number
      obstacles: number
      // Add other difficulty-specific configs
    }
  }
}

const DEFAULT_OPTIONS: GameEngineOptions = {
  gameDuration: 90,
  difficultyConfigs: {
    easy: { speed: 300, obstacles: 0 },
    medium: { speed: 200, obstacles: 5 },
    hard: { speed: 120, obstacles: 10 }
  }
}

export interface GameStats {
  upCount: number
  downCount: number
  leftCount: number
  rightCount: number
  tiltLeftCount: number
  tiltRightCount: number
  nodCount: number
  shakeCount: number
  mouthOpenCount: number
}

export function useGameEngine(customOptions?: Partial<GameEngineOptions>) {
  const settingsStore = useSettingsStore()
  const options = { ...DEFAULT_OPTIONS, ...customOptions }

  // Game state
  const isPlaying = ref(false)
  const isPaused = ref(false)
  const score = ref(0)
  const timeLeft = ref(options.gameDuration)
  const gameOver = ref(false)
  const gameStats = ref<GameStats>({
    upCount: 0,
    downCount: 0,
    leftCount: 0,
    rightCount: 0,
    tiltLeftCount: 0,
    tiltRightCount: 0,
    nodCount: 0,
    shakeCount: 0,
    mouthOpenCount: 0
  })

  let gameLoopInterval: number | null = null
  let countdownInterval: number | null = null

  // Computed
  const difficultyConfig = computed(() =>
    options.difficultyConfigs[settingsStore.difficulty]
  )

  const progressPercentage = computed(() =>
    ((options.gameDuration - timeLeft.value) / options.gameDuration) * 100
  )

  const formattedTimeLeft = computed(() => {
    const minutes = Math.floor(timeLeft.value / 60)
    const seconds = timeLeft.value % 60
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  })

  // Actions
  function startGame() {
    isPlaying.value = true
    isPaused.value = false
    gameOver.value = false
    score.value = 0
    timeLeft.value = options.gameDuration
    resetStats()

    startGameLoop()
    startCountdown()
  }

  function pauseGame() {
    isPaused.value = true
    stopGameLoop()
    stopCountdown()
  }

  function resumeGame() {
    isPaused.value = false
    startGameLoop()
    startCountdown()
  }

  function endGame() {
    isPlaying.value = false
    isPaused.value = false
    gameOver.value = true
    stopGameLoop()
    stopCountdown()
    settingsStore.recordGamePlay()
  }

  function addScore(points: number) {
    score.value += points
  }

  function recordGesture(gesture: string) {
    switch (gesture) {
      case 'lookUp':
        gameStats.value.upCount++
        break
      case 'lookDown':
        gameStats.value.downCount++
        break
      case 'lookLeft':
        gameStats.value.leftCount++
        break
      case 'lookRight':
        gameStats.value.rightCount++
        break
      case 'tiltLeft':
        gameStats.value.tiltLeftCount++
        break
      case 'tiltRight':
        gameStats.value.tiltRightCount++
        break
      case 'nod':
        gameStats.value.nodCount++
        break
      case 'shake':
        gameStats.value.shakeCount++
        break
      case 'mouthOpen':
        gameStats.value.mouthOpenCount++
        break
    }
  }

  function resetStats() {
    gameStats.value = {
      upCount: 0,
      downCount: 0,
      leftCount: 0,
      rightCount: 0,
      tiltLeftCount: 0,
      tiltRightCount: 0,
      nodCount: 0,
      shakeCount: 0,
      mouthOpenCount: 0
    }
  }

  function getStatsSummary(): string {
    const stats = gameStats.value
    const totalMoves = stats.upCount + stats.downCount + stats.leftCount + stats.rightCount +
      stats.tiltLeftCount + stats.tiltRightCount

    if (totalMoves === 0) {
      return '今天你的颈椎还没活动哦~'
    }

    const parts: string[] = []
    if (stats.leftCount > 0) parts.push(`左转${stats.leftCount}次`)
    if (stats.rightCount > 0) parts.push(`右转${stats.rightCount}次`)
    if (stats.upCount > 0) parts.push(`抬头${stats.upCount}次`)
    if (stats.downCount > 0) parts.push(`低头${stats.downCount}次`)
    if (stats.tiltLeftCount > 0) parts.push(`左偏头${stats.tiltLeftCount}次`)
    if (stats.tiltRightCount > 0) parts.push(`右偏头${stats.tiltRightCount}次`)

    if (parts.length === 0) {
      return '活动很充分！颈椎各个方向都照顾到啦🥳'
    } else if (parts.length <= 2) {
      return `${parts.join('、')}，下次试试多活动其他方向哦😊`
    } else {
      return `${parts.slice(0, 3).join('、')}，颈椎各个方向都活动到位啦🥳`
    }
  }

  // Game loop
  let onGameLoopCallback: (() => void) | null = null

  function onGameLoop(callback: () => void) {
    onGameLoopCallback = callback
  }

  function startGameLoop() {
    stopGameLoop()
    gameLoopInterval = window.setInterval(() => {
      if (onGameLoopCallback) {
        onGameLoopCallback()
      }
    }, difficultyConfig.value.speed)
  }

  function stopGameLoop() {
    if (gameLoopInterval !== null) {
      clearInterval(gameLoopInterval)
      gameLoopInterval = null
    }
  }

  // Countdown
  function startCountdown() {
    stopCountdown()
    countdownInterval = window.setInterval(() => {
      if (timeLeft.value > 0) {
        timeLeft.value--
      } else {
        endGame()
      }
    }, 1000)
  }

  function stopCountdown() {
    if (countdownInterval !== null) {
      clearInterval(countdownInterval)
      countdownInterval = null
    }
  }

  // Cleanup
  onUnmounted(() => {
    stopGameLoop()
    stopCountdown()
  })

  return {
    // State
    isPlaying,
    isPaused,
    score,
    timeLeft,
    gameOver,
    gameStats,
    // Computed
    difficultyConfig,
    progressPercentage,
    formattedTimeLeft,
    // Actions
    startGame,
    pauseGame,
    resumeGame,
    endGame,
    addScore,
    recordGesture,
    getStatsSummary,
    onGameLoop
  }
}
