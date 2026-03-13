// MediaPipe Facemesh landmark indices
export const FACE_MESH_LANDMARKS = {
  NOSE_TIP: 1,
  FOREHEAD: 10,
  CHIN: 152,
  LEFT_EYE_OUTER: 33,
  RIGHT_EYE_OUTER: 263,
  LEFT_EAR: 234,
  RIGHT_EAR: 454,
  MOUTH_TOP: 13,
  MOUTH_BOTTOM: 14,
  MOUTH_LEFT: 78,
  MOUTH_RIGHT: 308,
  LEFT_EYE_INNER: 133,
  RIGHT_EYE_INNER: 362,
  NOSE_BRIDGE: 168
}

export interface HeadPose {
  pitch: number    // Up/down (normalized)
  yaw: number      // Left/right turn (normalized)
  roll: number     // Tilt left/right (normalized)
}

export interface GestureState {
  lookingUp: boolean
  lookingDown: boolean
  lookingLeft: boolean
  lookingRight: boolean
  tiltingLeft: boolean
  tiltingRight: boolean
  nodding: boolean
  shaking: boolean
  mouthOpen: boolean
}

// Calculate 3D head pose from face landmarks
export function calculateHeadPose(landmarks: any[]): HeadPose {
  // Get key landmark positions
  const forehead = landmarks[FACE_MESH_LANDMARKS.FOREHEAD]
  const chin = landmarks[FACE_MESH_LANDMARKS.CHIN]
  const leftEyeOuter = landmarks[FACE_MESH_LANDMARKS.LEFT_EYE_OUTER]
  const rightEyeOuter = landmarks[FACE_MESH_LANDMARKS.RIGHT_EYE_OUTER]
  const leftEyeInner = landmarks[FACE_MESH_LANDMARKS.LEFT_EYE_INNER]
  const rightEyeInner = landmarks[FACE_MESH_LANDMARKS.RIGHT_EYE_INNER]
  const nose = landmarks[FACE_MESH_LANDMARKS.NOSE_TIP]
  const noseBridge = landmarks[FACE_MESH_LANDMARKS.NOSE_BRIDGE]

  // Calculate eye centers
  const leftEyeCenter = {
    x: (leftEyeOuter.x + leftEyeInner.x) / 2,
    y: (leftEyeOuter.y + leftEyeInner.y) / 2
  }
  const rightEyeCenter = {
    x: (rightEyeOuter.x + rightEyeInner.x) / 2,
    y: (rightEyeOuter.y + rightEyeInner.y) / 2
  }

  // Midpoint between eyes
  const eyeMidX = (leftEyeCenter.x + rightEyeCenter.x) / 2
  const eyeMidY = (leftEyeCenter.y + rightEyeCenter.y) / 2

  // Face dimensions for normalization
  const faceWidth = Math.abs(rightEyeOuter.x - leftEyeOuter.x)
  const faceHeight = Math.abs(chin.y - forehead.y)

  // PITCH (up/down): Track nose bridge position relative to face center
  // When looking UP: nose moves up in the frame (lower y coordinate)
  // When looking DOWN: nose moves down in the frame (higher y coordinate)
  // We calculate the vertical position of the nose within the face
  const faceCenterY = (forehead.y + chin.y) / 2
  // Normalize nose position relative to face height
  // Positive = nose is above center (looking up)
  // Negative = nose is below center (looking down)
  const pitch = (faceCenterY - noseBridge.y) / (faceHeight || 1)

  // YAW (left/right turn): Compare nose position relative to eye center
  // Positive = looking right, Negative = looking left
  const yaw = (nose.x - eyeMidX) / (faceWidth || 1)

  // ROLL (tilt left/right): Angle of the eyes line
  // Positive = tilt right, Negative = tilt left
  const roll = Math.atan2(
    rightEyeCenter.y - leftEyeCenter.y,
    rightEyeCenter.x - leftEyeCenter.x
  )

  return { pitch, yaw, roll }
}

// Calculate mouth openness
export function calculateMouthOpenness(landmarks: any[]): number {
  const mouthTop = landmarks[FACE_MESH_LANDMARKS.MOUTH_TOP]
  const mouthBottom = landmarks[FACE_MESH_LANDMARKS.MOUTH_BOTTOM]
  const mouthLeft = landmarks[FACE_MESH_LANDMARKS.MOUTH_LEFT]
  const mouthRight = landmarks[FACE_MESH_LANDMARKS.MOUTH_RIGHT]

  const verticalDistance = Math.abs(mouthBottom.y - mouthTop.y)
  const horizontalDistance = Math.abs(mouthRight.x - mouthLeft.x)

  // Normalize by mouth width to make it scale-invariant
  return verticalDistance / (horizontalDistance + 0.001)
}

export interface GestureDetectorOptions {
  sensitivityMultiplier: number
  mouthOpenThreshold: number
}

export class GestureDetector {
  private options: GestureDetectorOptions
  private neutralPose: HeadPose = { pitch: 0, yaw: 0, roll: 0 }
  private lastActions: { [key: string]: number } = {}
  private readonly cooldownMs = 300
  private currentActiveActions: Set<string> = new Set()

  constructor(options: GestureDetectorOptions) {
    this.options = options
  }

  setNeutralPose(pose: HeadPose) {
    this.neutralPose = { ...pose }
    console.log('Neutral pose set:', this.neutralPose)
  }

  setOptions(options: Partial<GestureDetectorOptions>) {
    this.options = { ...this.options, ...options }
  }

  detectGestures(landmarks: any[]): { state: GestureState; actions: string[] } {
    const pose = calculateHeadPose(landmarks)
    const mouthOpenness = calculateMouthOpenness(landmarks)

    // Calculate relative to neutral
    const relPitch = pose.pitch - this.neutralPose.pitch
    const relYaw = pose.yaw - this.neutralPose.yaw
    const relRoll = pose.roll - this.neutralPose.roll

    // Thresholds
    const baseThreshold = 0.035 / this.options.sensitivityMultiplier
    const tiltThreshold = 0.08 / this.options.sensitivityMultiplier

    // Log detailed info for debugging (less verbose)
    if (Math.random() < 0.02) {
      console.log('Pose:', {
        relPitch: relPitch.toFixed(4),
        relYaw: relYaw.toFixed(4),
        relRoll: relRoll.toFixed(4),
        threshold: baseThreshold.toFixed(4),
        mouth: mouthOpenness.toFixed(4)
      })
    }

    // Find the strongest direction (only one can be active)
    interface DirectionCandidate {
      key: string
      value: number
      isActive: boolean
    }

    const candidates: DirectionCandidate[] = [
      {
        key: 'lookUp',
        value: Math.abs(relPitch),
        isActive: relPitch > baseThreshold
      },
      {
        key: 'lookDown',
        value: Math.abs(relPitch),
        isActive: relPitch < -baseThreshold
      },
      {
        key: 'lookLeft',
        value: Math.abs(relYaw),
        isActive: relYaw > baseThreshold
      },
      {
        key: 'lookRight',
        value: Math.abs(relYaw),
        isActive: relYaw < -baseThreshold
      }
    ]

    // Filter to only active candidates
    const activeCandidates = candidates.filter(c => c.isActive)

    let selectedDirection: string | null = null
    if (activeCandidates.length > 0) {
      // Sort by strength and pick the strongest
      activeCandidates.sort((a, b) => b.value - a.value)
      selectedDirection = activeCandidates[0].key
    }

    // Build state
    const state: GestureState = {
      lookingUp: selectedDirection === 'lookUp',
      lookingDown: selectedDirection === 'lookDown',
      lookingLeft: selectedDirection === 'lookLeft',
      lookingRight: selectedDirection === 'lookRight',
      tiltingLeft: relRoll < -tiltThreshold,
      tiltingRight: relRoll > tiltThreshold,
      nodding: false,
      shaking: false,
      mouthOpen: mouthOpenness > this.options.mouthOpenThreshold
    }

    // Determine which actions to trigger (with cooldown)
    const actions = this.determineActions(state)

    return { state, actions }
  }

  private determineActions(state: GestureState): string[] {
    const now = Date.now()
    const actions: string[] = []
    const newActiveActions = new Set<string>()

    // Direction actions (only one can be active)
    if (state.lookingUp) {
      newActiveActions.add('lookUp')
      if (this.canTrigger('lookUp', now)) {
        actions.push('lookUp')
        this.lastActions['lookUp'] = now
      }
    }
    if (state.lookingDown) {
      newActiveActions.add('lookDown')
      if (this.canTrigger('lookDown', now)) {
        actions.push('lookDown')
        this.lastActions['lookDown'] = now
      }
    }
    if (state.lookingLeft) {
      newActiveActions.add('lookLeft')
      if (this.canTrigger('lookLeft', now)) {
        actions.push('lookLeft')
        this.lastActions['lookLeft'] = now
      }
    }
    if (state.lookingRight) {
      newActiveActions.add('lookRight')
      if (this.canTrigger('lookRight', now)) {
        actions.push('lookRight')
        this.lastActions['lookRight'] = now
      }
    }
    if (state.tiltingLeft) {
      newActiveActions.add('tiltLeft')
      if (this.canTrigger('tiltLeft', now)) {
        actions.push('tiltLeft')
        this.lastActions['tiltLeft'] = now
      }
    }
    if (state.tiltingRight) {
      newActiveActions.add('tiltRight')
      if (this.canTrigger('tiltRight', now)) {
        actions.push('tiltRight')
        this.lastActions['tiltRight'] = now
      }
    }
    if (state.mouthOpen) {
      newActiveActions.add('mouthOpen')
      if (this.canTrigger('mouthOpen', now)) {
        actions.push('mouthOpen')
        this.lastActions['mouthOpen'] = now
      }
    }

    this.currentActiveActions = newActiveActions
    return actions
  }

  private canTrigger(action: string, now: number): boolean {
    const lastTime = this.lastActions[action] || 0
    return now - lastTime > this.cooldownMs
  }

  getActiveActions(): string[] {
    return Array.from(this.currentActiveActions)
  }

  clearHistory() {
    this.lastActions = {}
    this.currentActiveActions.clear()
  }
}
