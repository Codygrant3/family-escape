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
  isNintendo: false,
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
let preferredP1Index = -1;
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

function getRawGamepads() {
  if (typeof navigator === 'undefined') return null;
  try {
    if (typeof navigator.getGamepads === 'function') return navigator.getGamepads();
    if (typeof navigator.webkitGetGamepads === 'function') return navigator.webkitGetGamepads();
  } catch (_) {}
  return null;
}

function getConnectedGamepads() {
  const pads = getRawGamepads();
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

function isNintendoId(id = '') {
  return /nintendo|switch|joy-?con|pro controller|057e|snes|nes controller/i.test(id);
}

function isJoyConLeft(id = '') {
  return /joy-?con/i.test(id) && /\(l\)|\bleft\b|\bl\b/i.test(id) && !/\(l\/r\)|l\+r|combined/i.test(id);
}

function isJoyConRight(id = '') {
  return /joy-?con/i.test(id) && /\(r\)|\bright\b|\br\b/i.test(id) && !/\(l\/r\)|l\+r|combined/i.test(id);
}

function hasAnyPadActivity(pad) {
  if (!pad) return false;
  const btns = pad.buttons || [];
  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    if (b && (b.pressed || (b.value || 0) > 0.5)) return true;
  }
  const ax = pad.axes || [];
  if (Math.abs(ax[0] || 0) > DEADZONE || Math.abs(ax[1] || 0) > DEADZONE) return true;
  return false;
}

function mergeSplitJoyCons(leftPad, rightPad) {
  const len = Math.max(18, leftPad.buttons?.length || 0, rightPad.buttons?.length || 0);
  const buttons = new Array(len);
  for (let i = 0; i < len; i++) {
    const bl = leftPad.buttons?.[i];
    const br = rightPad.buttons?.[i];
    const pressed = Boolean(bl?.pressed || br?.pressed);
    const value = Math.max(Number(bl?.value) || 0, Number(br?.value) || 0);
    buttons[i] = { pressed, value };
  }
  const lax0 = leftPad.axes?.[0] || 0;
  const lax1 = leftPad.axes?.[1] || 0;
  const rax0 = rightPad.axes?.[0] || 0;
  const rax1 = rightPad.axes?.[1] || 0;
  return {
    id: 'Nintendo Joy-Con (L+R)',
    index: leftPad.index,
    connected: true,
    mapping: 'standard',
    buttons,
    axes: [lax0, lax1, rax0, rax1],
    vibrationActuator: rightPad.vibrationActuator || leftPad.vibrationActuator || null,
    _mergedIndices: [leftPad.index, rightPad.index]
  };
}

function getActiveGamepad(allowAutoPromote = true) {
  const connected = getConnectedGamepads();
  if (connected.length === 0) {
    preferredP1Index = -1;
    return null;
  }

  // On iOS Safari, paired Joy-Con (L) + Joy-Con (R) can appear as 2 separate pads unless fused
  const jcL = connected.find(p => isJoyConLeft(p.id || ''));
  const jcR = connected.find(p => isJoyConRight(p.id || ''));
  if (jcL && jcR) {
    return mergeSplitJoyCons(jcL, jcR);
  }

  // Auto-promote whichever connected pad is actually receiving input (prevents ghost HID at pads[0] from blocking!)
  if (allowAutoPromote && connected.length > 1) {
    const active = connected.find(p => hasAnyPadActivity(p));
    if (active) {
      preferredP1Index = active.index;
      return active;
    }
  }

  if (preferredP1Index >= 0) {
    const pref = connected.find(p => p.index === preferredP1Index);
    if (pref) return pref;
  }

  const known = connected.find(p => isXboxId(p.id) || isNintendoId(p.id));
  return known || connected[0];
}

function getSecondGamepad(p1Pad) {
  const connected = getConnectedGamepads();
  if (connected.length < 2) return null;
  const excluded = new Set(p1Pad?._mergedIndices || (p1Pad ? [p1Pad.index] : []));
  const others = connected.filter(p => !excluded.has(p.index));
  return others[0] || null;
}

function readPadDirections(pad, cur) {
  const axX = pad.axes?.[0] || 0;
  const axY = pad.axes?.[1] || 0;
  let leftHeld = cur[14] || axX < -DEADZONE;
  let rightHeld = cur[15] || axX > DEADZONE;
  let upHeld = cur[12] || axY < -DEADZONE;
  let downHeld = cur[13] || axY > DEADZONE;

  // Non-standard 3rd-party Switch / HID controllers sometimes encode D-Pad as a HAT axis on axes[9]
  if (pad.mapping !== 'standard' && (pad.axes?.length || 0) > 9) {
    const hat = Number(pad.axes[9]);
    if (Number.isFinite(hat) && hat >= -1.05 && hat <= 1.05) {
      if (hat < -0.75) upHeld = true;
      else if (hat < -0.25) { rightHeld = true; if (hat < -0.55) upHeld = true; }
      else if (hat < 0.3) { downHeld = true; if (hat < 0.0) rightHeld = true; }
      else if (hat < 0.85) { leftHeld = true; if (hat < 0.55) downHeld = true; }
      else { leftHeld = true; upHeld = true; }
    }
  }

  return { axX, axY, leftHeld, rightHeld, upHeld, downHeld };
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
      const isNintendo = isNintendoId(idStr);
      gamepadState.connected = true;
      gamepadState.name = isXbox
        ? 'Xbox Controller'
        : isNintendo
        ? (/joy-?con/i.test(idStr) ? 'Switch Joy-Con' : 'Switch Controller')
        : 'Gamepad';
      gamepadState.index = pad.index;
      gamepadState.isXbox = isXbox;
      gamepadState.isNintendo = isNintendo;
      if (!wasConnected) {
        setInputDevice('xbox');
        activeHandlers?.onConnectionChange?.(true, gamepadState.name);
      }
    } else if (wasConnected) {
      gamepadState.connected = false;
      gamepadState.name = '';
      gamepadState.index = -1;
      gamepadState.isXbox = false;
      gamepadState.isNintendo = false;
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
    const p1 = getActiveGamepad(true) || e.gamepad;
    notifyConnection(p1);
    notifyP2Connection(getSecondGamepad(p1));
  });
  window.addEventListener('gamepaddisconnected', () => {
    preferredP1Index = -1;
    const p1 = getActiveGamepad(false);
    notifyConnection(p1);
    notifyP2Connection(getSecondGamepad(p1));
  });
  // iOS Safari: re-check connected Bluetooth controllers immediately on tab return / focus
  const resyncOnFocus = () => {
    const p1 = getActiveGamepad(true);
    if (p1) notifyConnection(p1);
  };
  window.addEventListener('focus', resyncOnFocus, { passive: true });
  window.addEventListener('pageshow', resyncOnFocus, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resyncOnFocus();
  });

  const poll = ts => {
    const dt = Math.min(0.1, (ts - lastPollTs) / 1000 || 0.016);
    lastPollTs = ts;

    const state = activeHandlers?.getGameState ? activeHandlers.getGameState() : 'menu';
    const modalOpen = activeHandlers?.isModalOpen ? activeHandlers.isModalOpen() : false;

    const pad = getActiveGamepad(state !== 'playing' || modalOpen);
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

    const isSwitch = Boolean(gamepadState.isNintendo);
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

    const { axY, leftHeld, rightHeld, upHeld, downHeld } = readPadDirections(pad, cur);
    const dirX = rightHeld ? 1 : leftHeld ? -1 : 0;
    const dirY = downHeld ? 1 : upHeld ? -1 : 0;

    if (anyInput || dirX !== 0 || dirY !== 0) {
      setInputDevice('xbox');
      if (anyInput) activeHandlers?.onAnyGamepadPress?.();
    }

    // Reset free-aim and release pad-driven holds cleanly when not in active gameplay
    if (modalOpen || state !== 'playing') {
      resetAim();
      releasePadHeld();
    }

    // Nintendo Switch swaps printed A (1) / B (0) in menus, modals, pause & comics while keeping Xbox locked!
    const menuConfirm = isSwitch ? (justPressed[1] || justPressed[0]) : justPressed[0];
    const modalConfirm = isSwitch ? justPressed[1] : justPressed[0];
    const modalBack = isSwitch ? (justPressed[0] || justPressed[8]) : (justPressed[1] || justPressed[8]);

    // 1. Open Modals (Mission Map / Settings / Upgrades / Scorecard / Assets)
    if (modalOpen) {
      const stepX = pollAxisStep(dirX, dt, repeatX);
      const stepY = pollAxisStep(dirY, dt, repeatY);
      if (stepX !== 0 || stepY !== 0) {
        activeHandlers?.onModalNav?.(stepX, stepY);
      }
      if (modalConfirm) activeHandlers?.onModalSelect?.();
      if (modalBack) {
        activeHandlers?.onCloseModal?.();
      }
      requestAnimationFrame(poll);
      return;
    }

    // 2. Main Menu Navigation (Heroes, Sagas, Missions, Comics, Start)
    if (state === 'menu') {
      const stepX = pollAxisStep(dirX, dt, repeatX);
      const stepY = pollAxisStep(dirY, dt, repeatY);
      if (stepX !== 0) activeHandlers?.onMenuHeroStep?.(stepX);
      if (stepY !== 0) activeHandlers?.onMenuSagaStep?.(stepY);

      if (justPressed[4]) activeHandlers?.onMenuSagaStep?.(-1); // LB / L
      if (justPressed[5]) activeHandlers?.onMenuSagaStep?.(1);  // RB / R
      if (menuConfirm || justPressed[9] || (isSwitch && justPressed[8])) activeHandlers?.onMenuStart?.(); // A / Switch A / Start / +
      if (justPressed[3]) activeHandlers?.onOpenMissions?.();   // Xbox Y / Switch X
      if (justPressed[2]) activeHandlers?.onOpenComics?.();     // Xbox X / Switch Y
      requestAnimationFrame(poll);
      return;
    }

    // 3. Comic Reader Navigation
    if (state === 'comic') {
      pollAxisStep(0, dt, repeatX);
      pollAxisStep(0, dt, repeatY);
      const comicNext = isSwitch ? (justPressed[1] || justPressed[5] || justPressed[15]) : (justPressed[0] || justPressed[5] || justPressed[15]);
      const comicPrev = isSwitch ? (justPressed[0] || justPressed[4] || justPressed[14]) : (justPressed[1] || justPressed[4] || justPressed[14]);
      if (comicNext) activeHandlers?.onComicNext?.();
      if (comicPrev) activeHandlers?.onComicPrev?.();
      if (justPressed[9] || (isSwitch && justPressed[8])) activeHandlers?.onComicLaunch?.();
      requestAnimationFrame(poll);
      return;
    }

    // 4. Pause Menu (D-Pad / LS Up & Down highlights options, A activates, B / Start resumes)
    if (state === 'paused') {
      pollAxisStep(0, dt, repeatX);
      const stepY = pollAxisStep(dirY, dt, repeatY);
      if (stepY !== 0) activeHandlers?.onPauseStep?.(stepY);
      if (modalConfirm) activeHandlers?.onPauseSelect?.();
      if ((isSwitch ? justPressed[0] : justPressed[1]) || justPressed[9]) activeHandlers?.onResume?.();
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

      if (justPressed[9] || (isSwitch && justPressed[8])) activeHandlers?.onPause?.(); // Start / Menu / + / -
    }

    requestAnimationFrame(poll);
  };

  requestAnimationFrame(poll);
}
