import kaplay from "kaplay";
import "./style.css";

const k = kaplay({
  global: false,
  background: [18, 20, 24],
});

const NOISE_MAX = 100;
const NOISE_THRESHOLD = 60;
const MIC_RMS_FLOOR = 0.012;
const MIC_RMS_CEILING = 0.18;
const MIC_SMOOTHING_SAMPLE_COUNT = 8;
const FALLBACK_NOISE_RISE_PER_SECOND = 180;
const FALLBACK_NOISE_DECAY_PER_SECOND = 100;

const PLAYER_SPEED = 260;
const PLAYER_WIDTH = 32;
const PLAYER_HEIGHT = 48;
const PLAYER_START_X_RATIO = 0.18;
const PLAYER_START_Y_RATIO = 0.5;

const GUARD_WIDTH = 36;
const GUARD_HEIGHT = 52;
const GUARD_X_RATIO = 0.62;
const GUARD_Y_RATIO = 0.5;
const GUARD_DETECTION_RADIUS = 170;

const NOISE_BAR_X = 16;
const NOISE_BAR_Y = 16;
const NOISE_BAR_WIDTH = 180;
const NOISE_BAR_HEIGHT = 16;

const micState = {
  available: false,
  fallbackReason: "",
  audioContext: null,
  analyser: null,
  sampleBuffer: null,
  smoothedLevels: [],
  stream: null,
};

function createMicGate() {
  const gate = document.createElement("div");
  gate.id = "mic-gate";

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Click to enable microphone";

  gate.append(button);
  document.body.append(gate);

  button.addEventListener("click", async () => {
    button.disabled = true;

    try {
      await enableMicrophone();
    } catch (error) {
      micState.available = false;
      micState.fallbackReason = "Mic unavailable, using Shift key";
      console.warn("Microphone unavailable, using Shift fallback.", error);
    }

    gate.remove();
    k.go("level1");
  });
}

async function enableMicrophone() {
  const getUserMedia = navigator.mediaDevices?.getUserMedia;

  if (!getUserMedia) {
    throw new Error("getUserMedia is not supported in this browser.");
  }

  const stream = await getUserMedia.call(navigator.mediaDevices, {
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
    video: false,
  });
  const AudioContext = window.AudioContext || window.webkitAudioContext;

  if (!AudioContext) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error("Web Audio API is not supported in this browser.");
  }

  const audioContext = new AudioContext();

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  const analyser = audioContext.createAnalyser();
  const source = audioContext.createMediaStreamSource(stream);

  analyser.fftSize = 1024;
  source.connect(analyser);

  micState.available = true;
  micState.fallbackReason = "";
  micState.audioContext = audioContext;
  micState.analyser = analyser;
  micState.sampleBuffer = new Uint8Array(analyser.fftSize);
  micState.smoothedLevels = [];
  micState.stream = stream;
}

function readMicNoiseLevel() {
  if (!micState.available || !micState.analyser || !micState.sampleBuffer) {
    return null;
  }

  micState.analyser.getByteTimeDomainData(micState.sampleBuffer);

  let sumSquares = 0;

  for (const sample of micState.sampleBuffer) {
    const centeredSample = (sample - 128) / 128;
    sumSquares += centeredSample * centeredSample;
  }

  const rms = Math.sqrt(sumSquares / micState.sampleBuffer.length);
  const mappedLevel = k.clamp(
    ((rms - MIC_RMS_FLOOR) / (MIC_RMS_CEILING - MIC_RMS_FLOOR)) * NOISE_MAX,
    0,
    NOISE_MAX,
  );

  micState.smoothedLevels.push(mappedLevel);

  if (micState.smoothedLevels.length > MIC_SMOOTHING_SAMPLE_COUNT) {
    micState.smoothedLevels.shift();
  }

  const total = micState.smoothedLevels.reduce((sum, level) => sum + level, 0);

  return total / micState.smoothedLevels.length;
}

k.scene("level1", () => {
  let noiseMeter = 0;
  let caught = false;

  const player = k.add([
    k.rect(PLAYER_WIDTH, PLAYER_HEIGHT),
    k.color(82, 210, 176),
    k.pos(
      k.width() * PLAYER_START_X_RATIO,
      k.height() * PLAYER_START_Y_RATIO,
    ),
    k.anchor("center"),
    k.area(),
    k.z(2),
  ]);

  const guardPos = k.vec2(k.width() * GUARD_X_RATIO, k.height() * GUARD_Y_RATIO);

  k.add([
    k.circle(GUARD_DETECTION_RADIUS),
    k.pos(guardPos),
    k.anchor("center"),
    k.color(247, 205, 92),
    k.opacity(0.16),
    k.outline(2, k.rgb(247, 205, 92), 0.45),
    k.z(0),
  ]);

  const guard = k.add([
    k.rect(GUARD_WIDTH, GUARD_HEIGHT),
    k.color(91, 142, 232),
    k.pos(guardPos),
    k.anchor("center"),
    k.area(),
    k.z(1),
  ]);

  k.add([
    k.rect(NOISE_BAR_WIDTH, NOISE_BAR_HEIGHT),
    k.pos(NOISE_BAR_X, NOISE_BAR_Y),
    k.color(40, 44, 52),
    k.outline(2, k.rgb(222, 228, 235)),
    k.fixed(),
    k.z(10),
  ]);

  const noiseFill = k.add([
    k.rect(0, NOISE_BAR_HEIGHT),
    k.pos(NOISE_BAR_X, NOISE_BAR_Y),
    k.color(82, 210, 176),
    k.fixed(),
    k.z(11),
  ]);

  if (!micState.available && micState.fallbackReason) {
    k.add([
      k.text(micState.fallbackReason, { size: 14 }),
      k.pos(NOISE_BAR_X, NOISE_BAR_Y + NOISE_BAR_HEIGHT + 12),
      k.color(222, 228, 235),
      k.fixed(),
      k.z(12),
    ]);
  }

  function triggerCaught() {
    caught = true;
    guard.color = k.rgb(234, 55, 70);

    k.add([
      k.text("CAUGHT - Press R to Restart", { size: 36 }),
      k.pos(k.center()),
      k.anchor("center"),
      k.color(244, 246, 248),
      k.fixed(),
      k.z(20),
    ]);
  }

  k.onUpdate(() => {
    if (caught) {
      return;
    }

    let moveX = 0;
    let moveY = 0;

    if (k.isKeyDown("w")) {
      moveY -= 1;
    }

    if (k.isKeyDown("a")) {
      moveX -= 1;
    }

    if (k.isKeyDown("s")) {
      moveY += 1;
    }

    if (k.isKeyDown("d")) {
      moveX += 1;
    }

    const moveLength = Math.hypot(moveX, moveY);
    const isMoving = moveLength > 0;
    const isFallbackNoiseKeyDown = isMoving && k.isKeyDown("shift");

    if (isMoving) {
      player.move(
        (moveX / moveLength) * PLAYER_SPEED,
        (moveY / moveLength) * PLAYER_SPEED,
      );
    }

    const micNoiseLevel = readMicNoiseLevel();

    if (micNoiseLevel !== null) {
      noiseMeter = micNoiseLevel;
    } else {
      const noiseDelta = (
        isFallbackNoiseKeyDown
          ? FALLBACK_NOISE_RISE_PER_SECOND
          : -FALLBACK_NOISE_DECAY_PER_SECOND
      ) * k.dt();

      noiseMeter = k.clamp(noiseMeter + noiseDelta, 0, NOISE_MAX);
    }

    noiseFill.width = (noiseMeter / NOISE_MAX) * NOISE_BAR_WIDTH;

    const distanceToGuard = Math.hypot(
      player.pos.x - guard.pos.x,
      player.pos.y - guard.pos.y,
    );
    const isInsideDetectionRadius = distanceToGuard <= GUARD_DETECTION_RADIUS;

    if (isInsideDetectionRadius && noiseMeter > NOISE_THRESHOLD) {
      triggerCaught();
    }
  });

  k.onKeyPress("r", () => {
    if (caught) {
      k.go("level1");
    }
  });
});

createMicGate();
