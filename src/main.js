import kaplay from "kaplay";
import "./style.css";

const k = kaplay({
  global: false,
  background: [18, 20, 24],
});

const PLAYER_SPEED = 260;

k.scene("level1", () => {
  const player = k.add([
    k.rect(32, 48),
    k.color(82, 210, 176),
    k.pos(k.center()),
    k.anchor("center"),
    k.area(),
  ]);

  k.onKeyDown("w", () => {
    player.move(0, -PLAYER_SPEED);
  });

  k.onKeyDown("a", () => {
    player.move(-PLAYER_SPEED, 0);
  });

  k.onKeyDown("s", () => {
    player.move(0, PLAYER_SPEED);
  });

  k.onKeyDown("d", () => {
    player.move(PLAYER_SPEED, 0);
  });
});

k.go("level1");
