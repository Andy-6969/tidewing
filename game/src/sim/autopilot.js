// A simple approach coupler: flies the 3-degree glide path to a runway threshold, holds the
// centreline with rudder, flares at 6 m and brakes on the ground. Used by the attract-mode demo,
// the screenshot stager and the self-test to fly real approaches through the real flight model.
import { runwayFrame } from '../world/islands.js';

export function approachPilot(field) {
  const a = (field.heading * Math.PI) / 180;
  return (p) => {
    const r = runwayFrame(field, p.pos.x, p.pos.z);
    const toThreshold = -field.length / 2 - r.along; // metres still to fly to the near end
    const want = field.elev + p.spec.gearHeight + Math.max(0, toThreshold) * Math.tan((3 * Math.PI) / 180) + 1;
    const err = want - p.pos.y;
    const flare = p.agl < 6;
    let hdgErr = p.heading - a;
    hdgErr = Math.atan2(Math.sin(hdgErr), Math.cos(hdgErr));
    return {
      throttle: flare || p.onGround ? 0 : Math.min(0.7, Math.max(0, 0.32 + err * 0.03)),
      pitch: flare ? 0.3 - p.vel.y * 0.1 : Math.max(-0.4, Math.min(0.4, err * 0.02 - p.vel.y * 0.05)),
      roll: -p.bank * 1.5,
      yaw: Math.max(-0.5, Math.min(0.5, -r.across * 0.03 - hdgErr * 2)),
      brake: p.onGround,
    };
  };
}
