/* =========================================================================
   XBOX / STANDARD GAMEPAD CONTROLLER SUPPORT (W3C GAMEPAD API + DUAL-RUMBLE)
   Standard Xbox Layout:
     LS / D-Pad : Move / Navigate Heroes
     A (0)      : Jump / Confirm / Next Comic Panel
     B (1)      : Special Ability / Overdrive / Back / Close Modal
     X (2)      : Projectile Attack (Hold Rapid-Fire) / Open Comics on Menu
     Y (3)      : Open Mission Map on Menu / Restart on Pause
     LB (4)     : Tag-Team Swap Previous Hero / Prev Saga / Prev Comic Panel
     RB (5)     : Tag-Team Swap Next Hero / Next Saga / Next Comic Panel
     View (8)   : Main Menu (when Paused)
     Menu (9)   : Pause / Resume / Launch Level
   ========================================================================= */

const DEADZONE = 0.24;
const TRIGGER_THRESHOLD = 0.35;
const MENU_REPEAT_DELAY = 0.24;

export const gamepadState = {
  connected: false,
  name: '',
  index: -1,
  isXbox: false
};

const prevButtons = new Array(18).fill(false);
const padHeld = { left: false, right: false, up: false, atk: false };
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

function getActiveGamepad() {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  const pads = navigator.getGamepads();
  if (!pads) return null;
  let fallback = null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected) continue;
    const idLower = (p.id || '').toLowerCase();
    if (idLower.includes('xbox') || idLower.includes('xinput') || idLower.includes('microsoft')) {
      return p;
    }
    if (!fallback) fallback = p;
  }
  return fallback;
}

function isBtnPressed(pad, idx) {
  const b = pad.buttons?.[idx];
  if (!b) return false;
  if (idx === 6 || idx === 7) {
    return b.pressed || (b.value || 0) >= TRIGGER_THRESHOLD;
  }
  return Boolean(b.pressed || (b.value || 0) > 0.5);
}

export function rumbleGamepad(durationMs = 70, strong = 0.45, weak = 0.35) {
  try {
    const pad = getActiveGamepad();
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
  if (pollingStarted) return;
  pollingStarted = true;

  const notifyConnection = pad => {
    const wasConnected = gamepadState.connected;
    if (pad) {
      const idStr = pad.id || 'Controller';
      const isXbox = /xbox|xinput|microsoft|045e/i.test(idStr);
      gamepadState.connected = true;
      gamepadState.name = isXbox ? 'Xbox Controller' : 'Gamepad';
      gamepadState.index = pad.index;
      gamepadState.isXbox = isXbox;
      if (!wasConnected && handlers.onConnectionChange) {
        handlers.onConnectionChange(true, gamepadState.name);
      }
    } else if (wasConnected) {
      gamepadState.connected = false;
      gamepadState.name = '';
      gamepadState.index = -1;
      gamepadState.isXbox = false;
      // Release any held pad-driven movement cleanly
      if (handlers.keys) {
        if (padHeld.left) handlers.keys.left = false;
        if (padHeld.right) handlers.keys.right = false;
        if (padHeld.up) handlers.keys.up = false;
        if (padHeld.atk) handlers.keys.atk = false;
      }
      padHeld.left = padHeld.right = padHeld.up = padHeld.atk = false;
      if (handlers.onConnectionChange) {
        handlers.onConnectionChange(false, '');
      }
    }
  };

  window.addEventListener('gamepadconnected', e => notifyConnection(e.gamepad));
  window.addEventListener('gamepaddisconnected', () => notifyConnection(getActiveGamepad()));

  const poll = ts => {
    const dt = Math.min(0.1, (ts - lastPollTs) / 1000 || 0.016);
    lastPollTs = ts;

    const pad = getActiveGamepad();
    if (!pad) {
      if (gamepadState.connected) notifyConnection(null);
      requestAnimationFrame(poll);
      return;
    }

    if (!gamepadState.connected || gamepadState.index !== pad.index) {
      notifyConnection(pad);
    }

    const cur = new Array(18);
    const justPressed = new Array(18);
    for (let i = 0; i < 18; i++) {
      cur[i] = isBtnPressed(pad, i);
      justPressed[i] = cur[i] && !prevButtons[i];
      prevButtons[i] = cur[i];
    }

    const axX = pad.axes?.[0] || 0;
    const axY = pad.axes?.[1] || 0;
    const leftHeld = cur[14] || axX < -DEADZONE;
    const rightHeld = cur[15] || axX > DEADZONE;
    const upHeld = cur[12] || axY < -DEADZONE;
    const downHeld = cur[13] || axY > DEADZONE;
    const dirX = rightHeld ? 1 : leftHeld ? -1 : 0;
    const dirY = downHeld ? 1 : upHeld ? -1 : 0;
    const state = handlers.getGameState ? handlers.getGameState() : 'menu';
    const modalOpen = handlers.isModalOpen ? handlers.isModalOpen() : false;

    // 1. Open Modals (Mission Map / Settings / Assets): D-Pad/LS navigates, A activates, B closes
    if (modalOpen) {
      const stepX = pollAxisStep(dirX, dt, repeatX);
      const stepY = pollAxisStep(dirY, dt, repeatY);
      if (stepX !== 0 || stepY !== 0) {
        handlers.onModalNav?.(stepX, stepY);
      }
      if (justPressed[0]) handlers.onModalSelect?.();
      if (justPressed[1] || justPressed[8]) {
        handlers.onCloseModal?.();
      }
      requestAnimationFrame(poll);
      return;
    }

    // 2. Main Menu Navigation (Heroes, Sagas, Missions, Comics, Start)
    if (state === 'menu') {
      const stepX = pollAxisStep(dirX, dt, repeatX);
      pollAxisStep(0, dt, repeatY);
      if (stepX !== 0) handlers.onMenuHeroStep?.(stepX);

      if (justPressed[4]) handlers.onMenuSagaStep?.(-1); // LB
      if (justPressed[5]) handlers.onMenuSagaStep?.(1);  // RB
      if (justPressed[0] || justPressed[9]) handlers.onMenuStart?.(); // A or Start
      if (justPressed[3]) handlers.onOpenMissions?.();   // Y
      if (justPressed[2]) handlers.onOpenComics?.();     // X
      requestAnimationFrame(poll);
      return;
    }

    // 3. Comic Reader Navigation
    if (state === 'comic') {
      pollAxisStep(0, dt, repeatX);
      pollAxisStep(0, dt, repeatY);
      if (justPressed[0] || justPressed[5] || justPressed[15]) handlers.onComicNext?.();
      if (justPressed[1] || justPressed[4] || justPressed[14]) handlers.onComicPrev?.();
      if (justPressed[9]) handlers.onComicLaunch?.();
      requestAnimationFrame(poll);
      return;
    }

    // 4. Pause Menu (D-Pad / LS Up & Down highlights options, A activates, B / Start resumes)
    if (state === 'paused') {
      pollAxisStep(0, dt, repeatX);
      const stepY = pollAxisStep(dirY, dt, repeatY);
      if (stepY !== 0) handlers.onPauseStep?.(stepY);
      if (justPressed[0]) handlers.onPauseSelect?.();
      if (justPressed[1] || justPressed[9]) handlers.onResume?.();
      if (justPressed[3]) handlers.onRestart?.();
      if (justPressed[8]) handlers.onQuitMenu?.();
      requestAnimationFrame(poll);
      return;
    }

    // 5. Active Gameplay (Merges cleanly with keyboard without overriding keyboard holds!)
    if (state === 'playing') {
      const keys = handlers.keys;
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
        const atkHeld = cur[2]; // X: Projectile Attack
        if (atkHeld !== padHeld.atk) {
          padHeld.atk = atkHeld;
          keys.atk = atkHeld;
        }
      }

      if (justPressed[0]) handlers.onJump?.();    // A: Jump
      if (justPressed[2]) handlers.onAttack?.();  // X: Projectile Attack
      if (justPressed[1]) handlers.onSpecial?.(); // B: Special Ability / Overdrive
      if (justPressed[4]) handlers.onSwap?.(-1);  // LB: previous family hero
      if (justPressed[5]) handlers.onSwap?.(1);   // RB: next family hero
      if (justPressed[9]) handlers.onPause?.();   // Start / Menu
    }

    requestAnimationFrame(poll);
  };

  requestAnimationFrame(poll);
}
