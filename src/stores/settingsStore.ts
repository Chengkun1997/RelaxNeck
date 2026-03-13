import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export type Difficulty = 'easy' | 'medium' | 'hard'

export interface HighScores {
  snake: number
  eatBean: number
  flying: number
  sailing: number
}

export interface GameStats {
  totalPlays: number
  consecutivePlays: number
  lastPlayDate: string
}

export const useSettingsStore = defineStore('settings', () => {
  // State
  const sensitivity = ref(50) // 0-100
  const showCameraPreview = ref(true)
  const isCalibrated = ref(false)
  const difficulty = ref<Difficulty>('medium')
  const highScores = ref<HighScores>({
    snake: 0,
    eatBean: 0,
    flying: 0,
    sailing: 0
  })
  const gameStats = ref<GameStats>({
    totalPlays: 0,
    consecutivePlays: 0,
    lastPlayDate: ''
  })

  // Calibration data
  const calibrationData = ref({
    neutralPitch: 0,
    neutralYaw: 0,
    neutralRoll: 0,
    mouthOpenThreshold: 0.3
  })

  // Computed
  const sensitivityMultiplier = computed(() => {
    // Higher sensitivity = smaller movement needed
    return 0.5 + (sensitivity.value / 100) * 1.5
  })

  // Actions
  function setSensitivity(value: number) {
    sensitivity.value = Math.max(0, Math.min(100, value))
    saveToStorage()
  }

  function setShowCameraPreview(value: boolean) {
    showCameraPreview.value = value
    saveToStorage()
  }

  function setCalibrated(value: boolean) {
    isCalibrated.value = value
    saveToStorage()
  }

  function setCalibrationData(data: typeof calibrationData.value) {
    calibrationData.value = data
    setCalibrated(true)
  }

  function setDifficulty(value: Difficulty) {
    difficulty.value = value
    saveToStorage()
  }

  function updateHighScore(game: keyof HighScores, score: number) {
    if (score > highScores.value[game]) {
      highScores.value[game] = score
      saveToStorage()
    }
  }

  function recordGamePlay() {
    const today = new Date().toDateString()
    if (gameStats.value.lastPlayDate === today) {
      gameStats.value.consecutivePlays++
    } else {
      gameStats.value.consecutivePlays = 1
    }
    gameStats.value.totalPlays++
    gameStats.value.lastPlayDate = today
    saveToStorage()
  }

  function shouldShowRestReminder() {
    return gameStats.value.consecutivePlays > 3
  }

  function saveToStorage() {
    try {
      localStorage.setItem('neckGameSettings', JSON.stringify({
        sensitivity: sensitivity.value,
        showCameraPreview: showCameraPreview.value,
        isCalibrated: isCalibrated.value,
        difficulty: difficulty.value,
        calibrationData: calibrationData.value,
        highScores: highScores.value,
        gameStats: gameStats.value
      }))
    } catch (e) {
      console.warn('Failed to save settings:', e)
    }
  }

  function loadFromStorage() {
    try {
      const saved = localStorage.getItem('neckGameSettings')
      if (saved) {
        const data = JSON.parse(saved)
        sensitivity.value = data.sensitivity ?? 50
        showCameraPreview.value = data.showCameraPreview ?? true
        isCalibrated.value = data.isCalibrated ?? false
        difficulty.value = data.difficulty ?? 'medium'
        calibrationData.value = data.calibrationData ?? calibrationData.value
        highScores.value = data.highScores ?? highScores.value
        gameStats.value = data.gameStats ?? gameStats.value
      }
    } catch (e) {
      console.warn('Failed to load settings:', e)
    }
  }

  // Initialize
  loadFromStorage()

  return {
    // State
    sensitivity,
    showCameraPreview,
    isCalibrated,
    difficulty,
    highScores,
    gameStats,
    calibrationData,
    // Computed
    sensitivityMultiplier,
    // Actions
    setSensitivity,
    setShowCameraPreview,
    setCalibrated,
    setCalibrationData,
    setDifficulty,
    updateHighScore,
    recordGamePlay,
    shouldShowRestReminder
  }
})
