/* =========================================================================
   DUAL XBOX / STANDARD GAMEPAD SUPPORT (W3C GAMEPAD API + DUAL-RUMBLE)
   + AUTO-DETECTING INPUT DEVICE PROMPTS (#2, #3, #20)

   Standard Xbox Layout (Player 1):
     LS / D-Pad : Move / Navigate Heroes
     A (0)      : Jump / Confirm / Next Comic Panel
     B (1)      : Special Ability / Overdrive / Back / Close Modal
     X (2)      : Projectile Attack (Tap / Hold to Charge Shot) / Open Comics on Menu
     Y (3)      : Family Ultimate (Playing) / Mission Map (Menu) / Restart (Pause)
     LB (4)     : Tag-Team Swap Prev Hero / Prev Saga / Prev Comic Panel
     RB (5)     : Tag-Team Swap Next Hero / Next Saga / Next Comic Panel
     LB + RB    : Family Ultimate (Playing)
     LT (6)     : Comic Dodge Roll / Close Call Evade (Playing)
     RS         : 360° Free-Aim (Playing)
     View (8)   : Main Menu (when Paused) / Close Modal
     Menu (9)   : Pause / Resume / Launch Level

   Player 2 Co-Op (Gamepad #2 / pads[1]):
     LS / D-Pad : Move (`gamepadState.p2AxisX`)
     A (0)      : Jump (`onP2Jump` / `onP2JumpRelease`)
     X (2)      : Attack (`onP2Attack`)
     B (1)      : Special (`onP2Special`)
     Y (3) / LB+RB : Ultimate (`onP2Ultimate`)
   ========================================================================= */

const DEADZONE = 0.24;
const AIM_DEADZONE = 0.32;
const TRIGGER_THRESHOLD = 0.35;
const MENU_REPEAT_DELAY = 0.24;
const VALID_DEVICES = new Set(['keyboard', 'xbox', 'touch']);

export const gamepadState = {
  connected: false,
  name: '',
  index: -1,
  isXbox: false,
  aimX: 0,
  aimY: 0,
  aimActive: false,
  aimAngle: 0,
  p2Connected: false,
  p2Name: '',
  p2Index: -1,
  p2AxisX: 0,
  p2AtkHeld: false
};

let lastInputDevice = 'keyboard';
let activeHandlers = null;
let deviceListenersAttached = false;

export function getLastInputDevice() {
  return lastInputDevice;
}

export function setInputDevice(dev) {
  if (!VALID_DEVICES.has(dev)) return lastInputDevice;
  if (dev !== lastInputDevice) {
    lastInputDevice = dev;
    activeHandlers?.onInputDeviceChange?.(dev);
  }
  return lastInputDevice;
}

const prevButtons = new Array(18).fill(false);
const prevP2Buttons = new Array(18).fill(false);
const padHeld = { left: false, right: false, up: false, down: false, atk: false };
let rsNeutralSeen = false;
const repeatX = { prev: 0, timer: 0 };
const repeatY = { prev: 0, timer: 0 };
let lastPollTs = 0;
let pollingStarted = false;

function pollAxisStep(dir, dt, tracker) {
  let step = 0;
  if (dir !== 0) {
    if (dir !== tracker.prev) {
      step = dir;
      tracker.timer = MENU_REPEAT_DELAY;
    } else {
      tracker.timer -= dt;
      if (tracker.timer <= 0) {
        step = dir;
        tracker.timer = 0.16;
      }
    }
  } else {
    tracker.timer = 0;
  }
  tracker.prev = dir;
  return step;
}

function getConnectedGamepads() {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return [];
  const pads = navigator.getGamepads();
  if (!pads) return [];
  const list = [];
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected) list.push(p);
  }
  return list;
}

function isXboxId(id = '') {
  return /xbox|xinput|microsoft|045e/i.test(id);
}

function getActiveGamepad() {
  const connected = getConnectedGamepads();
  if (connected.length === 0) return null;
  const xbox = connected.find(p => isXboxId(p.id));
  return xbox || connected[0];
}

function getSecondGamepad(p1Pad) {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  const pads = navigator.getGamepads();
  if (!pads) return null;
  // Prefer pads[1] directly when distinct from P1, otherwise any other connected pad
  const slot1 = pads[1];
  if (slot1 && slot1.connected && (!p1Pad || slot1.index !== p1Pad.index)) {
    return slot1;
  }
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected && (!p1Pad || p.index !== p1Pad.index)) {
      return p;
    }
  }
  return null;
}

function isBtnPressed(pad, idx) {
  const b = pad.buttons?.[idx];
  if (!b) return false;
  if (idx === 6 || idx === 7) {
    return b.pressed || (b.value || 0) >= TRIGGER_THRESHOLD;
  }
  return Boolean(b.pressed || (b.value || 0) > 0.5);
}

export function rumbleGamepad(durationMs = 70, strong = 0.45, weak = 0.35, target = 'p1') {
  try {
    const p1 = getActiveGamepad();
    const pad = target === 'p2' ? getSecondGamepad(p1) : p1;
    const act = pad?.vibrationActuator;
    if (!act || typeof act.playEffect !== 'function') return;
    act.playEffect('dual-rumble', {
      startDelay: 0,
      duration: Math.max(20, Math.min(400, Number(durationMs) || 70)),
      weakMagnitude: Math.max(0, Math.min(1, weak)),
      strongMagnitude: Math.max(0, Math.min(1, strong))
    }).catch?.(() => {});
  } catch (_) {}
}

export function initGamepad(handlers = {}) {
  activeHandlers = handlers;

  if (!deviceListenersAttached && typeof window !== 'undefined') {
    deviceListenersAttached = true;
    window.addEventListener('keydown', () => setInputDevice('keyboard'), { passive: true });
    window.addEventListener('touchstart', () => setInputDevice('touch'), { passive: true });
  }

  if (pollingStarted) return;
  pollingStarted = true;

  const resetAim = () => {
    gamepadState.aimX = 0;
    gamepadState.aimY = 0;
    gamepadState.aimActive = false;
    gamepadState.aimAngle = 0;
  };

  const releasePadHeld = () => {
    const wasAtkHeld = padHeld.atk;
    if (activeHandlers?.keys) {
      if (padHeld.left) activeHandlers.keys.left = false;
      if (padHeld.right) activeHandlers.keys.right = false;
      if (padHeld.up) activeHandlers.keys.up = false;
      if (padHeld.down) activeHandlers.keys.down = false;
      if (padHeld.atk) activeHandlers.keys.atk = false;
    }
    padHeld.left = padHeld.right = padHeld.up = padHeld.down = padHeld.atk = false;
    return wasAtkHeld;
  };

  const notifyConnection = pad => {
    const wasConnected = gamepadState.connected;
    if (pad) {
      const idStr = pad.id || 'Controller';
      const isXbox = isXboxId(idStr);
      gamepadState.connected = true;
      gamepadState.name = isXbox ? 'Xbox Controller' : 'Gamepad';
      gamepadState.index = pad.index;
      gamepadState.isXbox = isXbox;
      if (!wasConnected) {
        setInputDevice('xbox');
        activeHandlers?.onConnectionChange?.(true, gamepadState.name);
      }
    } else if (wasConnected) {
      gamepadState.connected = false;
      gamepadState.name = '';
      gamepadState.index = -1;
      gamepadState.isXbox = false;
      resetAim();
      prevButtons.fill(false);
      // Release any held pad-driven movement cleanly
      const wasAtkHeld = releasePadHeld();
      if (wasAtkHeld) activeHandlers?.onAttackRelease?.();
      activeHandlers?.onConnectionChange?.(false, '');
    }
  };

  const notifyP2Connection = pad2 => {
    const wasConnected = gamepadState.p2Connected;
    if (pad2) {
      const isXbox = isXboxId(pad2.id || '');
      gamepadState.p2Connected = true;
      gamepadState.p2Name = isXbox ? 'Xbox Controller P2' : 'Gamepad P2';
      gamepadState.p2Index = pad2.index;
      if (!wasConnected) {
        activeHandlers?.onP2ConnectionChange?.(true, gamepadState.p2Name);
      }
    } else if (wasConnected) {
      gamepadState.p2Connected = false;
      gamepadState.p2Name = '';
      gamepadState.p2Index = -1;
      gamepadState.p2AxisX = 0;
      gamepadState.p2AtkHeld = false;
      prevP2Buttons.fill(false);
      activeHandlers?.onP2ConnectionChange?.(false, '');
    }
  };

  const pollPlayer2 = (pad2, state, modalOpen) => {
    if (!pad2) {
      if (gamepadState.p2Connected) notifyP2Connection(null);
      return;
    }
    if (!gamepadState.p2Connected || gamepadState.p2Index !== pad2.index) {
      notifyP2Connection(pad2);
    }

    const cur2 = new Array(18);
    const justPressed2 = new Array(18);
    const justReleased2 = new Array(18);
    let anyInput2 = false;

    for (let i = 0; i < 18; i++) {
      cur2[i] = isBtnPressed(pad2, i);
      justPressed2[i] = cur2[i] && !prevP2Buttons[i];
      justReleased2[i] = !cur2[i] && prevP2Buttons[i];
      prevP2Buttons[i] = cur2[i];
      if (justPressed2[i]) anyInput2 = true;
    }

    const axX2 = pad2.axes?.[0] || 0;
    const left2 = cur2[14] || axX2 < -DEADZONE;
    const right2 = cur2[15] || axX2 > DEADZONE;
    if (right2) {
      gamepadState.p2AxisX = axX2 > DEADZONE ? Math.min(1, axX2) : 1;
      anyInput2 = true;
    } else if (left2) {
      gamepadState.p2AxisX = axX2 < -DEADZONE ? Math.max(-1, axX2) : -1;
      anyInput2 = true;
    } else {
      gamepadState.p2AxisX = 0;
    }
    gamepadState.p2AtkHeld = cur2[2];

    if (anyInput2) setInputDevice('xbox');

    if (state === 'playing' && !modalOpen) {
      if (justPressed2[0]) activeHandlers?.onP2Jump?.();
      if (justReleased2[0]) activeHandlers?.onP2JumpRelease?.();
      if (justPressed2[2]) activeHandlers?.onP2Attack?.();
      if (justPressed2[1]) activeHandlers?.onP2Special?.();
      const p2BothBumpers = cur2[4] && cur2[5] && (justPressed2[4] || justPressed2[5]);
      if (justPressed2[3] || p2BothBumpers) activeHandlers?.onP2Ultimate?.();
    }
  };

  window.addEventListener('gamepadconnected', e => {
    const p1 = getActiveGamepad() || e.gamepad;
    notifyConnection(p1);
    notifyP2Connection(getSecondGamepad(p1));
  });
  window.addEventListener('gamepaddisconnected', () => {
    const p1 = getActiveGamepad();
    notifyConnection(p1);
    notifyP2Connection(getSecondGamepad(p1));
  });

  const poll = ts => {
    const dt = Math.min(0.1, (ts - lastPollTs) / 1000 || 0.016);
    lastPollTs = ts;

    const state = activeHandlers?.getGameState ? activeHandlers.getGameState() : 'menu';
    const modalOpen = activeHandlers?.isModalOpen ? activeHandlers.isModalOpen() : false;

    const pad = getActiveGamepad();
    const pad2 = getSecondGamepad(pad);

    // Always poll P2 Co-Op controller when connected
    pollPlayer2(pad2, state, modalOpen);

    if (!pad) {
      rsNeutralSeen = false;
      if (gamepadState.connected) notifyConnection(null);
      requestAnimationFrame(poll);
      return;
    }

    if (!gamepadState.connected || gamepadState.index !== pad.index) {
      notifyConnection(pad);
    }

    const cur = new Array(18);
    const justPressed = new Array(18);
    const justReleased = new Array(18);
    let anyInput = false;

    for (let i = 0; i < 18; i++) {
      cur[i] = isBtnPressed(pad, i);
      justPressed[i] = cur[i] && !prevButtons[i];
      justReleased[i] = !cur[i] && prevButtons[i];
      prevButtons[i] = cur[i];
      if (justPressed[i]) anyInput = true;
    }

    const axX = pad.axes?.[0] || 0;
    const axY = pad.axes?.[1] || 0;
    const leftHeld = cur[14] || axX < -DEADZONE;
    const rightHeld = cur[15] || axX > DEADZONE;
    const upHeld = cur[12] || axY < -DEADZONE;
    const downHeld = cur[13] || axY > DEADZONE;
    const dirX = rightHeld ? 1 : leftHeld ? -1 : 0;
    const dirY = downHeld ? 1 : upHeld ? -1 : 0;

    if (anyInput || dirX !== 0 || dirY !== 0) {
      setInputDevice('xbox');
    }

    // Reset free-aim and release pad-driven holds cleanly when not in active gameplay
    if (modalOpen || state !== 'playing') {
      resetAim();
      releasePadHeld();
    }

    // 1. Open Modals (Mission Map / Settings / Upgrades / Scorecard / Assets)
    if (modalOpen) {
      const stepX = pollAxisStep(dirX, dt, repeatX);
      const stepY = pollAxisStep(dirY, dt, repeatY);
      if (stepX !== 0 || stepY !== 0) {
        activeHandlers?.onModalNav?.(stepX, stepY);
      }
      if (justPressed[0]) activeHandlers?.onModalSelect?.();
      if (justPressed[1] || justPressed[8]) {
        activeHandlers?.onCloseModal?.();
      }
      requestAnimationFrame(poll);
      return;
    }

    // 2. Main Menu Navigation (Heroes, Sagas, Missions, Comics, Start)
    if (state === 'menu') {
      const stepX = pollAxisStep(dirX, dt, repeatX);
      pollAxisStep(0, dt, repeatY);
      if (stepX !== 0) activeHandlers?.onMenuHeroStep?.(stepX);

      if (justPressed[4]) activeHandlers?.onMenuSagaStep?.(-1); // LB
      if (justPressed[5]) activeHandlers?.onMenuSagaStep?.(1);  // RB
      if (justPressed[0] || justPressed[9]) activeHandlers?.onMenuStart?.(); // A or Start
      if (justPressed[3]) activeHandlers?.onOpenMissions?.();   // Y
      if (justPressed[2]) activeHandlers?.onOpenComics?.();     // X
      requestAnimationFrame(poll);
      return;
    }

    // 3. Comic Reader Navigation
    if (state === 'comic') {
      pollAxisStep(0, dt, repeatX);
      pollAxisStep(0, dt, repeatY);
      if (justPressed[0] || justPressed[5] || justPressed[15]) activeHandlers?.onComicNext?.();
      if (justPressed[1] || justPressed[4] || justPressed[14]) activeHandlers?.onComicPrev?.();
      if (justPressed[9]) activeHandlers?.onComicLaunch?.();
      requestAnimationFrame(poll);
      return;
    }

    // 4. Pause Menu (D-Pad / LS Up & Down highlights options, A activates, B / Start resumes)
    if (state === 'paused') {
      pollAxisStep(0, dt, repeatX);
      const stepY = pollAxisStep(dirY, dt, repeatY);
      if (stepY !== 0) activeHandlers?.onPauseStep?.(stepY);
      if (justPressed[0]) activeHandlers?.onPauseSelect?.();
      if (justPressed[1] || justPressed[9]) activeHandlers?.onResume?.();
      if (justPressed[3]) activeHandlers?.onRestart?.();
      if (justPressed[8]) activeHandlers?.onQuitMenu?.();
      requestAnimationFrame(poll);
      return;
    }

    // 5. Active Gameplay (Merges cleanly with keyboard without overriding keyboard holds!)
    if (state === 'playing') {
      // Right Stick 360° Free-Aim (only on standard-mapped controllers after neutral calibration so unmapped axes never stick UP)
      const rx = pad.axes?.[2] || 0;
      const ry = pad.axes?.[3] || 0;
      const rMag = Math.hypot(rx, ry);
      if (pad.mapping === 'standard' && rMag < 0.2) {
        rsNeutralSeen = true;
      }
      if (pad.mapping === 'standard' && rsNeutralSeen && rMag >= AIM_DEADZONE) {
        gamepadState.aimActive = true;
        gamepadState.aimX = rx;
        gamepadState.aimY = ry;
        gamepadState.aimAngle = Math.atan2(ry, rx);
        setInputDevice('xbox');
      } else {
        resetAim();
      }

      const keys = activeHandlers?.keys;
      if (keys) {
        if (leftHeld !== padHeld.left) {
          padHeld.left = leftHeld;
          keys.left = leftHeld;
        }
        if (rightHeld !== padHeld.right) {
          padHeld.right = rightHeld;
          keys.right = rightHeld;
        }
        const jumpHeld = cur[0]; // A: Jump
        if (jumpHeld !== padHeld.up) {
          padHeld.up = jumpHeld;
          keys.up = jumpHeld;
        }
        const downHold = axY > 0.55 || cur[13]; // Down / Drop-through / Fast-fall
        if (downHold !== padHeld.down) {
          padHeld.down = downHold;
          keys.down = downHold;
        }
        const atkHeld = cur[2]; // X: Projectile Attack
        if (atkHeld !== padHeld.atk) {
          padHeld.atk = atkHeld;
          keys.atk = atkHeld;
        }
      }

      if (justPressed[0]) activeHandlers?.onJump?.();            // A: Jump
      if (justReleased[0]) activeHandlers?.onJumpRelease?.();    // A release: variable jump cut
      if (justPressed[2]) activeHandlers?.onAttack?.();          // X: Projectile Attack / Start Hold Charge
      if (justReleased[2]) activeHandlers?.onAttackRelease?.();  // X release: fire Charged Shot
      if (justPressed[1]) activeHandlers?.onSpecial?.();         // B: Special Ability / Overdrive
      if (justPressed[6]) activeHandlers?.onDodgeRoll?.();       // LT: Comic Dodge Roll & Close Call Evade

      // Y (button 3) or simultaneous LB + RB triggers Family Overdrive Ultimate
      const bothBumpers = cur[4] && cur[5] && (justPressed[4] || justPressed[5]);
      if (justPressed[3] || bothBumpers) {
        activeHandlers?.onUltimate?.();
      } else {
        if (justPressed[4]) activeHandlers?.onSwap?.(-1);        // LB: previous family hero
        if (justPressed[5]) activeHandlers?.onSwap?.(1);         // RB: next family hero
      }

      if (justPressed[9]) activeHandlers?.onPause?.();           // Start / Menu
    }

    requestAnimationFrame(poll);
  };

  requestAnimationFrame(poll);
}
