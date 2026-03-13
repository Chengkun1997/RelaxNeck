import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useSettingsStore } from '@/stores/settingsStore'
import { GestureDetector, type HeadPose, calculateHeadPose } from '@/utils/gestureCalculation'
import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision'

export function useGestureRecognition() {
  const settingsStore = useSettingsStore()

  const isCameraActive = ref(false)
  const isDetecting = ref(false)
  const hasPermission = ref<boolean | null>(null)
  const gestureState = ref<any>(null)
  const currentActions = ref<string[]>([])
  const activeActions = ref<string[]>([])
  const errorMessage = ref<string | null>(null)
  const calibrationProgress = ref(0)
  const isCalibrating = ref(false)
  const debugInfo = ref<any>(null)

  let videoElement: HTMLVideoElement | null = null
  let canvasElement: HTMLCanvasElement | null = null
  let mediaStream: MediaStream | null = null
  let animationFrameId: number | null = null
  let gestureDetector: GestureDetector | null = null
  let calibrationSamples: HeadPose[] = []
  let faceLandmarker: FaceLandmarker | null = null
  let lastGestureDetectionTime = 0
  const GESTURE_DETECTION_INTERVAL = 100 // 更快的检测频率，100ms

  // Initialize gesture detector
  function initGestureDetector() {
    console.log('Initializing gesture detector...')
    gestureDetector = new GestureDetector({
      sensitivityMultiplier: settingsStore.sensitivityMultiplier,
      mouthOpenThreshold: settingsStore.calibrationData.mouthOpenThreshold
    })

    if (settingsStore.isCalibrated) {
      gestureDetector.setNeutralPose({
        pitch: settingsStore.calibrationData.neutralPitch,
        yaw: settingsStore.calibrationData.neutralYaw,
        roll: settingsStore.calibrationData.neutralRoll
      })
    }
    console.log('Gesture detector initialized!')
  }

  // Load MediaPipe FaceLandmarker
  async function loadMediaPipeModel(): Promise<boolean> {
    try {
      console.log('Loading MediaPipe model...')
      errorMessage.value = '正在加载面部识别模块...'

      // Add timeout for network requests
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('网络请求超时')), 15000)
      })

      const vision = await Promise.race([
        FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
        ),
        timeoutPromise
      ])
      console.log('Vision fileset resolver loaded!')

      faceLandmarker = await Promise.race([
        FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'CPU'
          },
          outputFaceBlendshapes: false,
          runningMode: 'VIDEO',
          numFaces: 1
        }),
        timeoutPromise
      ])

      console.log('FaceLandmarker loaded successfully!')
      errorMessage.value = null
      return true
    } catch (err) {
      console.error('Failed to load MediaPipe FaceLandmarker:', err)
      errorMessage.value = '加载识别模块失败，将使用备用控制方式: ' + (err as Error).message
      return false
    }
  }

  // Request camera permission
  async function requestCameraPermission(): Promise<boolean> {
    try {
      console.log('Requesting camera permission...')

      // Check if mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('您的浏览器不支持摄像头访问，请使用现代浏览器（Chrome/Safari/Edge）')
      }

      // Check if using HTTPS or localhost (required for camera access)
      const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1'
      if (!isSecure) {
        throw new Error('摄像头访问需要 HTTPS 连接，请确保使用 HTTPS 访问')
      }

      await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 },
          facingMode: 'user'
        }
      })

      hasPermission.value = true
      errorMessage.value = null
      console.log('Camera permission granted!')
      return true
    } catch (err) {
      hasPermission.value = false
      const error = err as Error
      if (error.name === 'NotAllowedError') {
        errorMessage.value = '请允许访问摄像头权限'
      } else if (error.name === 'NotFoundError') {
        errorMessage.value = '未找到摄像头设备'
      } else if (error.name === 'NotReadableError') {
        errorMessage.value = '摄像头被其他应用占用'
      } else if (error.name === 'OverconstrainedError') {
        errorMessage.value = '无法满足摄像头配置要求'
      } else {
        errorMessage.value = '无法访问摄像头: ' + error.message
      }
      console.error('Camera permission error:', err)
      return false
    }
  }

  // Setup video element
  async function setupCamera(videoEl: HTMLVideoElement, canvasEl: HTMLCanvasElement) {
    console.log('Setting up camera...')
    videoElement = videoEl
    canvasElement = canvasEl

    try {
      // Check if mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('您的浏览器不支持摄像头访问')
      }

      // Check secure context
      const isSecure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1'
      if (!isSecure) {
        throw new Error('摄像头访问需要 HTTPS 连接')
      }

      if (!mediaStream) {
        // Try with simpler constraints first for better compatibility
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
              width: { ideal: 640, max: 1280 },
              height: { ideal: 480, max: 720 },
              facingMode: 'user'
            }
          })
        } catch (firstErr) {
          console.log('First camera attempt failed, trying simpler constraints...')
          // Fallback to simpler constraints
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user' }
          })
        }
      }

      // Set video element properties for mobile compatibility
      videoElement.srcObject = mediaStream
      videoElement.playsInline = true
      videoElement.autoplay = true
      videoElement.muted = true

      // Play with error handling
      try {
        await videoElement.play()
      } catch (playErr) {
        console.log('Auto-play failed, will try again on user interaction:', playErr)
        // For iOS, sometimes play() needs user interaction
      }

      isCameraActive.value = true
      hasPermission.value = true
      errorMessage.value = null
      console.log('Camera setup complete!')

      // Load MediaPipe model
      await loadMediaPipeModel()

      return true
    } catch (err) {
      hasPermission.value = false
      const error = err as Error
      if (error.name === 'NotAllowedError') {
        errorMessage.value = '请允许访问摄像头权限'
      } else if (error.name === 'NotFoundError') {
        errorMessage.value = '未找到摄像头设备'
      } else if (error.name === 'NotReadableError') {
        errorMessage.value = '摄像头被其他应用占用'
      } else {
        errorMessage.value = '无法访问摄像头: ' + error.message
      }
      console.error('Camera setup error:', err)
      return false
    }
  }

  // Bind media stream to another video element
  function bindToVideoElement(videoEl: HTMLVideoElement) {
    if (mediaStream && videoEl) {
      videoEl.srcObject = mediaStream
      videoEl.play().catch(e => console.log('Video play error:', e))
    }
  }

  // Predict face landmarks and detect gestures
  function predictGestures() {
    if (!videoElement || !gestureDetector) return

    if (!faceLandmarker) {
      debugInfo.value = { message: 'FaceLandmarker not loaded' }
      return
    }

    const now = Date.now()

    try {
      const results = faceLandmarker.detectForVideo(
        videoElement,
        performance.now()
      )

      if (results.faceLandmarks && results.faceLandmarks.length > 0) {
        const landmarks = results.faceLandmarks[0]

        // Update current pose continuously for debug
        const currentPose = calculateHeadPose(landmarks)

        // Detect gestures at interval
        if (now - lastGestureDetectionTime >= GESTURE_DETECTION_INTERVAL) {
          const { state, actions } = gestureDetector.detectGestures(landmarks)
          gestureState.value = state

          // Update active actions (continuous state)
          activeActions.value = gestureDetector.getActiveActions()

          // Update triggered actions (edge detection)
          if (actions.length > 0) {
            currentActions.value = [...actions]
            console.log('Triggered actions:', actions)
          }

          lastGestureDetectionTime = now
        }

        debugInfo.value = {
          pose: currentPose,
          neutralPose: settingsStore.isCalibrated ? {
            pitch: settingsStore.calibrationData.neutralPitch,
            yaw: settingsStore.calibrationData.neutralYaw,
            roll: settingsStore.calibrationData.neutralRoll
          } : null,
          state: gestureState.value,
          activeActions: activeActions.value,
          triggeredActions: currentActions.value,
          landmarkCount: landmarks.length,
          faceDetected: true,
          isCalibrated: settingsStore.isCalibrated
        }

        // If calibrating, collect samples
        if (isCalibrating.value) {
          const pose = calculateHeadPose(landmarks)
          calibrationSamples.push(pose)
          calibrationProgress.value = Math.min(100, (calibrationSamples.length / 60) * 100)

          debugInfo.value.calibrationSamples = calibrationSamples.length

          if (calibrationSamples.length >= 60) {
            finishCalibration()
          }
        }

        // Draw on canvas
        if (canvasElement && settingsStore.showCameraPreview) {
          drawCanvas(landmarks)
        }
      } else {
        debugInfo.value = { message: 'No face detected', faceDetected: false }
        activeActions.value = []
      }
    } catch (err) {
      console.error('Error in predictGestures:', err)
      debugInfo.value = { error: String(err) }
    }
  }

  // Draw camera preview and landmarks on canvas
  function drawCanvas(landmarks: any[]) {
    if (!canvasElement || !videoElement) return
    const ctx = canvasElement.getContext('2d')
    if (!ctx) return

    const width = canvasElement.width
    const height = canvasElement.height

    // Clear canvas
    ctx.clearRect(0, 0, width, height)

    // Draw video frame (mirrored)
    ctx.save()
    ctx.scale(-1, 1)
    ctx.drawImage(videoElement, -width, 0, width, height)
    ctx.restore()

    // Draw face mesh points
    ctx.fillStyle = '#32CD32'
    for (let i = 0; i < landmarks.length; i++) {
      const landmark = landmarks[i]
      const x = landmark.x * width
      const y = landmark.y * height
      ctx.beginPath()
      ctx.arc(x, y, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }

    // Draw key landmarks in different colors
    const keyIndices = [1, 10, 152, 33, 263, 13, 14] // nose, forehead, chin, eyes, mouth
    ctx.fillStyle = '#FF6B6B'
    for (const idx of keyIndices) {
      const landmark = landmarks[idx]
      if (landmark) {
        const x = landmark.x * width
        const y = landmark.y * height
        ctx.beginPath()
        ctx.arc(x, y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // Start detection
  async function startDetection() {
    console.log('STARTING DETECTION...')
    if (!videoElement || !canvasElement) {
      errorMessage.value = '请先设置摄像头'
      console.log('No video/canvas element')
      return
    }

    if (!faceLandmarker) {
      console.log('Loading model first...')
      const loaded = await loadMediaPipeModel()
      if (!loaded) {
        return
      }
    }

    initGestureDetector()
    isDetecting.value = true
    isCalibrating.value = false
    calibrationSamples = []

    // Start the render loop
    startRenderLoop()
    console.log('DETECTION STARTED!')
  }

  // Start render loop
  function startRenderLoop() {
    console.log('Starting render loop...')
    const loop = () => {
      if (isDetecting.value || isCalibrating.value) {
        predictGestures()
        animationFrameId = requestAnimationFrame(loop)
      }
    }
    loop()
  }

  // Stop detection
  function stopDetection() {
    console.log('Stopping detection...')
    isDetecting.value = false
    activeActions.value = []
    currentActions.value = []
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }
  }

  // Start calibration
  async function startCalibration() {
    console.log('Starting calibration...')
    isCalibrating.value = true
    calibrationProgress.value = 0
    calibrationSamples = []
    errorMessage.value = null
    currentActions.value = []
    activeActions.value = []
    debugInfo.value = { message: 'Calibration started' }

    if (!faceLandmarker) {
      await loadMediaPipeModel()
    }

    if (!isCameraActive.value || !faceLandmarker) {
      console.log('Using simulated calibration...')
      // Simulate calibration if no camera/mediapipe
      let count = 0
      const interval = setInterval(() => {
        count++
        calibrationSamples.push({ pitch: 0, yaw: 0, roll: 0 })
        calibrationProgress.value = Math.min(100, (count / 60) * 100)
        debugInfo.value = { calibrationSamples: count, simulated: true }
        if (count >= 60) {
          clearInterval(interval)
          finishCalibration()
        }
      }, 33)
    } else {
      startRenderLoop()
    }
  }

  // Finish calibration
  function finishCalibration() {
    console.log('Finishing calibration...')
    isCalibrating.value = false

    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }

    // Calculate average neutral pose
    if (calibrationSamples.length > 0) {
      const avgPitch = calibrationSamples.reduce((sum, s) => sum + s.pitch, 0) / calibrationSamples.length
      const avgYaw = calibrationSamples.reduce((sum, s) => sum + s.yaw, 0) / calibrationSamples.length
      const avgRoll = calibrationSamples.reduce((sum, s) => sum + s.roll, 0) / calibrationSamples.length

      console.log('Calibration result:', { avgPitch, avgYaw, avgRoll })

      settingsStore.setCalibrationData({
        neutralPitch: avgPitch,
        neutralYaw: avgYaw,
        neutralRoll: avgRoll,
        mouthOpenThreshold: 0.25 // Slightly lower threshold
      })

      if (gestureDetector) {
        gestureDetector.setNeutralPose({
          pitch: avgPitch,
          yaw: avgYaw,
          roll: avgRoll
        })
        gestureDetector.clearHistory()
      }

      debugInfo.value = {
        message: 'Calibration complete!',
        neutralPose: { avgPitch, avgYaw, avgRoll }
      }
    }

    calibrationProgress.value = 100
    console.log('Calibration complete!')
  }

  // Trigger gesture manually (for fallback controls)
  function triggerGesture(action: string) {
    currentActions.value = [action]
    setTimeout(() => {
      currentActions.value = []
    }, 100)
  }

  // Watch for sensitivity changes
  watch(() => settingsStore.sensitivityMultiplier, () => {
    if (gestureDetector) {
      gestureDetector.setOptions({
        sensitivityMultiplier: settingsStore.sensitivityMultiplier
      })
    }
  })

  onMounted(() => {
    initGestureDetector()
  })

  onUnmounted(() => {
    stopDetection()
    if (mediaStream) {
      const tracks = mediaStream.getTracks()
      tracks.forEach(track => track.stop())
      mediaStream = null
    }
  })

  return {
    isCameraActive,
    isDetecting,
    hasPermission,
    gestureState,
    currentActions,
    activeActions,
    errorMessage,
    calibrationProgress,
    isCalibrating,
    debugInfo,
    requestCameraPermission,
    setupCamera,
    bindToVideoElement,
    loadMediaPipeModel,
    startDetection,
    stopDetection,
    startCalibration,
    finishCalibration,
    triggerGesture
  }
}
