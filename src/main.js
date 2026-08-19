import kaplay from "kaplay";
import "./style.css";

const k = kaplay({
  global: false,
  background: [18, 20, 24],
});

const NOISE_MAX = 100;
const NOISE_THRESHOLD = 60;
const NOISE_RISE_PER_SECOND = 180;
const NOISE_DECAY_PER_SECOND = 100;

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
    const isMakingNoise = isMoving && k.isKeyDown("shift");

    if (isMoving) {
      player.move(
        (moveX / moveLength) * PLAYER_SPEED,
        (moveY / moveLength) * PLAYER_SPEED,
      );
    }

    const noiseDelta = (
      isMakingNoise ? NOISE_RISE_PER_SECOND : -NOISE_DECAY_PER_SECOND
    ) * k.dt();

    noiseMeter = k.clamp(noiseMeter + noiseDelta, 0, NOISE_MAX);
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

k.go("level1");
