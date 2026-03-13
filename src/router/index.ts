import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: () => import('../views/HomeView.vue')
  },
  {
    path: '/game/snake',
    name: 'SnakeGame',
    component: () => import('../games/SnakeGame.vue')
  },
  {
    path: '/game/eatbean',
    name: 'EatBeanGame',
    component: () => import('../games/EatBeanGame.vue')
  },
  {
    path: '/game/flying',
    name: 'FlyingGame',
    component: () => import('../games/FlyingGame.vue')
  },
  {
    path: '/game/sailing',
    name: 'SailingGame',
    component: () => import('../games/SailingGame.vue')
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('../views/SettingsView.vue')
  },
  {
    path: '/calibration',
    name: 'Calibration',
    component: () => import('../views/CalibrationView.vue')
  },
  {
    path: '/gesture-test',
    name: 'GestureTest',
    component: () => import('../views/GestureTestView.vue')
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

export default router
