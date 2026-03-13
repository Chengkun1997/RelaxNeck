<template>
  <div class="home-view">
    <div class="header">
      <h1>🎮 头颈放松小游戏</h1>
      <p class="subtitle">动一动脖子，放松一下~</p>
    </div>

    <div class="games-grid">
      <div class="game-card snake-card" @click="startGame('snake')">
        <div class="game-icon">🐍</div>
        <h3>贪吃蛇</h3>
        <p class="game-desc">头部控制蛇的方向</p>
        <div class="high-score" v-if="highScores.snake > 0">
          最高分: {{ highScores.snake }}
        </div>
      </div>

      <div class="game-card eatbean-card" @click="startGame('eatbean')">
        <div class="game-icon">🫘</div>
        <h3>吃豆豆</h3>
        <p class="game-desc">躲避敌人吃豆子</p>
        <div class="high-score" v-if="highScores.eatBean > 0">
          最高分: {{ highScores.eatBean }}
        </div>
      </div>

      <div class="game-card flying-card" @click="startGame('flying')">
        <div class="game-icon">✈️</div>
        <h3>飞行避障</h3>
        <p class="game-desc">驾驶飞机穿越障碍</p>
        <div class="high-score" v-if="highScores.flying > 0">
          最高分: {{ highScores.flying }}
        </div>
      </div>

      <div class="game-card sailing-card" @click="startGame('sailing')">
        <div class="game-icon">⛵</div>
        <h3>航海避障</h3>
        <p class="game-desc">驾驶帆船躲避礁石</p>
        <div class="high-score" v-if="highScores.sailing > 0">
          最高分: {{ highScores.sailing }}
        </div>
      </div>
    </div>

    <div class="actions">
      <button class="btn btn-secondary" @click="goToSettings">⚙️ 设置</button>
      <button class="btn btn-secondary" @click="goToCalibration" v-if="!isCalibrated">🎯 校准</button>
      <button class="btn btn-secondary" @click="goToGestureTest">🧪 动作测试</button>
    </div>

    <div class="toast" v-if="showToast">
      {{ toastMessage }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useSettingsStore } from '@/stores/settingsStore'

const router = useRouter()
const settingsStore = useSettingsStore()

const highScores = ref(settingsStore.highScores)
const isCalibrated = ref(settingsStore.isCalibrated)
const showToast = ref(false)
const toastMessage = ref('')

function startGame(game: string) {
  if (!settingsStore.isCalibrated) {
    showToastMessage('请先完成校准再开始游戏哦~')
    router.push('/calibration')
    return
  }
  showToastMessage('游戏中注意动作幅度不要太大，避免拉伤哦~')
  setTimeout(() => {
    if (game === 'snake') {
      router.push('/game/snake')
    } else if (game === 'eatbean') {
      router.push('/game/eatbean')
    } else if (game === 'flying') {
      router.push('/game/flying')
    } else if (game === 'sailing') {
      router.push('/game/sailing')
    }
  }, 1500)
}

function goToSettings() {
  router.push('/settings')
}

function goToCalibration() {
  router.push('/calibration')
}

function goToGestureTest() {
  router.push('/gesture-test')
}

function showToastMessage(msg: string) {
  toastMessage.value = msg
  showToast.value = true
  setTimeout(() => {
    showToast.value = false
  }, 2000)
}

onMounted(() => {
  showToastMessage('游戏中注意动作幅度不要太大，避免拉伤哦~')
})
</script>

<style scoped>
.home-view {
  padding: 24px;
  max-width: 800px;
  margin: 0 auto;
}

.header {
  text-align: center;
  margin-bottom: 32px;
}

.header h1 {
  font-size: 2rem;
  margin-bottom: 8px;
  color: var(--text-dark);
}

.subtitle {
  color: var(--text-light);
  font-size: 1rem;
}

.games-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
  margin-bottom: 32px;
}

.game-card {
  background: white;
  border-radius: 24px;
  padding: 24px 16px;
  text-align: center;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
}

.game-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.snake-card {
  background: linear-gradient(135deg, #98FB98 0%, #90EE90 100%);
}

.eatbean-card {
  background: linear-gradient(135deg, #87CEEB 0%, #6BB3D9 100%);
}

.flying-card {
  background: linear-gradient(135deg, #FFDAB9 0%, #FFB6C1 100%);
}

.sailing-card {
  background: linear-gradient(135deg, #E6E6FA 0%, #DDA0DD 100%);
}

.game-icon {
  font-size: 3rem;
  margin-bottom: 12px;
}

.game-card h3 {
  font-size: 1.2rem;
  margin-bottom: 8px;
  color: var(--text-dark);
}

.game-desc {
  font-size: 0.9rem;
  color: var(--text-light);
  margin-bottom: 8px;
}

.high-score {
  font-size: 0.85rem;
  color: #4CAF50;
  font-weight: 600;
}

.actions {
  display: flex;
  gap: 16px;
  justify-content: center;
  flex-wrap: wrap;
}

@media (max-width: 480px) {
  .games-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .header h1 {
    font-size: 1.6rem;
  }
}
</style>
