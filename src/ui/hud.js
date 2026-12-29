// DRIVE AMERICA — ui/hud.js
// In-drive heads-up display: speedometer, throttle/brake, surface/speed limit. (UX-003)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DA = root.DA || {}, root.DA.hud = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createHUD(rootEl) {
    const el = document.createElement('div');
    el.className = 'hud';
    el.style.display = 'none';
    rootEl.appendChild(el);
    el.innerHTML =
      '<div class="hud-speed"><span id="hudSpeed">0</span><small>mph</small></div>' +
      '<div class="hud-limit" id="hudLimit"></div>' +
      '<div class="hud-speeding" id="hudSpeeding"></div>' +
      '<div class="hud-offroad" id="hudOffroad"></div>' +
      '<div class="hud-bars"><div class="bar throttle" id="hudThr"></div><div class="bar brake" id="hudBrk"></div>' +
      '<div class="bar rpm" id="hudRpm"></div></div>' +
      '<div class="hud-gear" id="hudGear">P</div>' +
      '<div class="hud-damage" id="hudDmg"></div>' +
      '<div class="hud-hint">W/S throttle & brake · A/D steer · Esc pause</div>';

    const speedEl = el.querySelector('#hudSpeed');
    const limitEl = el.querySelector('#hudLimit');
    const speedingEl = el.querySelector('#hudSpeeding');
    const offroadEl = el.querySelector('#hudOffroad');
    const thrEl = el.querySelector('#hudThr');
    const brkEl = el.querySelector('#hudBrk');
    const rpmEl = el.querySelector('#hudRpm');
    const gearEl = el.querySelector('#hudGear');
    const dmgEl = el.querySelector('#hudDmg');

    const mpsToMph = 2.23694;
    function update(veh) {
      const st = veh.state;
      const mph = st.speed * mpsToMph;
      speedEl.textContent = Math.round(mph);
      limitEl.textContent = st.speedLimit != null ? (st.speedLimit + ' mph limit') : '';
      // speeding warning when over the posted limit
      if (st.speedLimit != null && mph > st.speedLimit) {
        speedingEl.textContent = 'SPEEDING';
        if (speedingEl.classList) speedingEl.classList.add('active');
        else speedingEl.className = (speedingEl.className || '') + ' active';
      } else {
        speedingEl.textContent = '';
        if (speedingEl.classList) speedingEl.classList.remove('active');
        else speedingEl.className = (speedingEl.className || '').replace(' active', '');
      }
      // off-road warning: grip and speed are reduced off the pavement
      if (!st.onRoad) {
        offroadEl.textContent = 'OFF-ROAD';
        if (offroadEl.classList) offroadEl.classList.add('active');
        else offroadEl.className = (offroadEl.className || '') + ' active';
      } else {
        offroadEl.textContent = '';
        if (offroadEl.classList) offroadEl.classList.remove('active');
        else offroadEl.className = (offroadEl.className || '').replace(' active', '');
      }
      thrEl.style.width = Math.round(st.throttle * 100) + '%';
      brkEl.style.width = Math.round(st.brake * 100) + '%';
      // damage warning: warn once past 30% damage
      const dmg = veh.damage || 0;
      dmgEl.textContent = dmg > 0.3 ? ('DAMAGE ' + Math.round(dmg * 100) + '%') : '';
      dmgEl.style.color = dmg > 0.7 ? '#ff5555' : (dmg > 0.3 ? '#ffd27a' : '#fff');
      // RPM bar (redline at the transmission's shift-up RPM)
      const maxRpm = (veh.transmission && veh.transmission.params && veh.transmission.params.shiftUpRpm) ? veh.transmission.params.shiftUpRpm : 7000;
      const rpm = st.rpm || 0;
      rpmEl.style.width = Math.max(0, Math.min(100, (rpm / maxRpm) * 100)) + '%';
      // gear: D when stopped/idling low, otherwise G + gear number
      gearEl.textContent = st.speed < 0.5 && st.throttle <= 0 ? 'P' : ('G' + (st.gear || 1));
    }

    return {
      el: el,
      show: function () { el.style.display = 'block'; },
      hide: function () { el.style.display = 'none'; },
      update: update,
    };
  }

  return { createHUD: createHUD };
});
