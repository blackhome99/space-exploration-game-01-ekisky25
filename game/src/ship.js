// The salvage ship Kestrel. One job: state and Newtonian flight.
//
// Thrust costs fuel, boost costs more, braking costs a little. The ship
// drifts: there is only a whisper of drag, so a burn keeps carrying you.

import { CONFIG } from './config.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    thrusting: false,
    boosting: false,
    braking: false,
  };
}

// input: { thrust, brake, turn (-1..1), boost } — already merged from keys
// and the mouse autopilot. Returns events for sound/particles.
export function stepShip(ship, input, dt) {
  const events = { burned: false, bumped: false };
  ship.thrusting = false;
  ship.boosting = false;
  ship.braking = false;

  ship.angle += input.turn * CONFIG.turnRate * dt;

  const hasFuel = ship.fuel > 0;
  if (input.thrust && hasFuel) {
    const power = CONFIG.thrustAccel * (input.boost ? CONFIG.boostMult : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(
      0,
      ship.fuel - (input.boost ? CONFIG.fuelBoostPerSec : CONFIG.fuelThrustPerSec) * dt,
    );
    ship.thrusting = true;
    ship.boosting = !!input.boost;
    events.burned = true;
  }
  if (input.brake && hasFuel) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const k = Math.max(0, speed - CONFIG.brakeAccel * dt) / speed;
      ship.vx *= k;
      ship.vy *= k;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBrakePerSec * dt);
      ship.braking = true;
    }
  }

  // A whisper of drag keeps the ship tame without killing the drift.
  const dragK = Math.max(0, 1 - CONFIG.drag * dt);
  ship.vx *= dragK;
  ship.vy *= dragK;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return events;
}

// Keep the ship inside the sector; bounce softly off the edge.
export function clampToSector(ship, width, height) {
  const m = 30;
  let hit = false;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; hit = true; }
  if (ship.x > width - m) { ship.x = width - m; ship.vx = -Math.abs(ship.vx) * 0.5; hit = true; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; hit = true; }
  if (ship.y > height - m) { ship.y = height - m; ship.vy = -Math.abs(ship.vy) * 0.5; hit = true; }
  return hit;
}

// Asteroid collision: dent the hull and bounce off the rock.
export function collideRocks(ship, rocks) {
  for (const r of rocks) {
    const d = Math.hypot(ship.x - r.x, ship.y - r.y);
    if (d < r.r + 14 && d > 0.01) {
      const nx = (ship.x - r.x) / d;
      const ny = (ship.y - r.y) / d;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 2 * into * nx;
        ship.vy -= 2 * into * ny;
        ship.vx *= 0.6;
        ship.vy *= 0.6;
      }
      ship.x = r.x + nx * (r.r + 15);
      ship.y = r.y + ny * (r.r + 15);
      return r;
    }
  }
  return null;
}
