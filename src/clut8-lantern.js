/**
 * src/clut8-lantern.js
 * Deterministic 480x272 CLUT8 Lantern Relief & Grain Zoom Micro-Sandbox
 * Implements Appendix A (Q16.16 Substrate) & Appendix B (Soft Derivative nabla_h H).
 * Zero external dependencies.
 */

export const VIEW_W = 480;
export const VIEW_H = 272;

// Q16.16 Fixed-Point Helpers (Appendix A)
export const Q16 = Object.freeze({
  ONE: 1 << 16,
  fromFloat(f) { return (f * 65536) | 0; },
  toFloat(q) { return q / 65536; },
  clamp(v, min, max) { return v < min ? min : v > max ? max : v; },
});

// 480x272 Indexed CLUT8 Software Framebuffer (130,560 bytes)
class CLUT8Framebuffer {
  constructor(width = VIEW_W, height = VIEW_H) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height);
    this.palette = new Uint32Array(256);
    this._buildGothicPalette();
  }

  _buildGothicPalette() {
    // Bank 0 (0..63): Deep Harbor Fog & Night Slate
    for (let i = 0; i < 64; i++) {
      const r = (8 + (i * 22) / 63) | 0;
      const g = (12 + (i * 30) / 63) | 0;
      const b = (22 + (i * 48) / 63) | 0;
      this.palette[i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
    // Bank 1 (64..127): Warm Oil-Lantern Amber & Brick Highlights
    for (let i = 0; i < 64; i++) {
      const r = (45 + (i * 210) / 63) | 0;
      const g = (24 + (i * 155) / 63) | 0;
      const b = (12 + (i * 65) / 63) | 0;
      this.palette[64 + i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
    // Bank 2 (128..191): Soft Meadow Teal (Grain Grid & Horizon Marker)
    for (let i = 0; i < 64; i++) {
      const r = (16 + (i * 78) / 63) | 0;
      const g = (40 + (i * 155) / 63) | 0;
      const b = (44 + (i * 140) / 63) | 0;
      this.palette[128 + i] = (255 << 24) | (b << 16) | (g << 8) | r;
    }
    // Bank 3 (192..255): Lantern Core & Belfry Brass
    for (let i = 0; i < 64; i++) {
      const v = (60 + (i * 195) / 63) | 0;
      this.palette[192 + i] = (255 << 24) | (v << 16) | (v << 8) | v;
    }
  }

  pset(x, y, colorIndex) {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
      this.pixels[y * this.width + x] = colorIndex & 0xff;
    }
  }

  presentToRGBA32(targetUint32) {
    for (let i = 0; i < this.pixels.length; i++) {
      targetUint32[i] = this.palette[this.pixels[i]];
    }
  }
}

// Height-Map Relief Surface (Appendix B: Central Finite-Difference Coboundary nabla_h H)
class LanternReliefDiorama {
  constructor(width = VIEW_W, height = VIEW_H) {
    this.width = width;
    this.height = height;
    this.heightMap = new Uint8Array(width * height);
    this._generateCombinedRelief();
  }

  _generateCombinedRelief() {
    const brickW = 16;
    const brickH = 8;
    for (let y = 0; y < this.height; y++) {
      const row = (y / brickH) | 0;
      const offset = (row & 1) * (brickW >> 1);
      const localY = y % brickH;

      // Gentle rolling hill profile in the lower half of the diorama
      const hillCrestY = 172 - ((Math.sin((xNorm(0, this.width)) * Math.PI) * 32) | 0);
      void hillCrestY;

      for (let x = 0; x < this.width; x++) {
        const idx = y * this.width + x;
        const hillY = 176 - ((Math.sin((x / this.width) * Math.PI * 2.0) * 34) | 0);

        if (y < hillY) {
          // Upper backdrop: weathered harbor brick facade
          const localX = (x + offset) % brickW;
          const isMortar = localX === 0 || localY === 0;
          const grain = ((x * 73856093) ^ (y * 19349663)) & 15;
          this.heightMap[idx] = isMortar ? 28 : 165 + grain;
        } else {
          // Lower foreground: smooth-to-steep meadow hill contour
          const depth = Q16.clamp(y - hillY, 0, 96);
          this.heightMap[idx] = Q16.clamp(70 + (depth << 1), 0, 255);
        }
      }
    }
  }

  // Samples discrete Soft Derivative nabla_h H at step size h
  sampleGradient(cx, cy, h) {
    const xL = Q16.clamp(cx - h, 0, this.width - 1);
    const xR = Q16.clamp(cx + h, 0, this.width - 1);
    const yU = Q16.clamp(cy - h, 0, this.height - 1);
    const yD = Q16.clamp(cy + h, 0, this.height - 1);

    const hL = this.heightMap[cy * this.width + xL];
    const hR = this.heightMap[cy * this.width + xR];
    const hU = this.heightMap[yU * this.width + cx];
    const hD = this.heightMap[yD * this.width + cx];

    // Integer scaled difference (2h * nabla_h H)
    const diffX = hR - hL;
    const diffY = hD - hU;
    return { diffX, diffY, hL, hR, hU, hD };
  }

  render(fb, lanternX, lanternY, stepH = 1, radius = 155) {
    const rSqMax = radius * radius;

    for (let y = 0; y < this.height; y++) {
      // Quantize sample coordinate to step grain h to visually reveal discrete blocks
      const qy = ((y / stepH) | 0) * stepH;
      const dy = lanternY - y;
      const dySq = dy * dy;

      for (let x = 0; x < this.width; x++) {
        const qx = ((x / stepH) | 0) * stepH;
        const dx = lanternX - x;
        const distSq = dx * dx + dySq;

        if (distSq >= rSqMax) {
          fb.pset(x, y, 8); // Calm night slate
          continue;
        }

        const { diffX, diffY } = this.sampleGradient(qx, qy, stepH);
        const nx = -diffX;
        const ny = -diffY;

        const atten = (((rSqMax - distSq) * 46) / rSqMax) | 0;
        const bump = (nx * dx + ny * dy) >> 10;
        const shade = Q16.clamp(atten + bump, 0, 63);

        // Highlight step boundaries when Grain Zoom h > 1 for epistemic clarity
        const isStepEdge = stepH > 1 && (x % stepH === 0 || y % stepH === 0);
        if (isStepEdge && distSq < (rSqMax >> 1)) {
          fb.pset(x, y, 128 + (shade >> 1));
        } else {
          fb.pset(x, y, 64 + shade);
        }
      }
    }

    // Draw Evelyn's warm lantern core
    for (let oy = -3; oy <= 3; oy++) {
      for (let ox = -3; ox <= 3; ox++) {
        if (ox * ox + oy * oy <= 9) {
          fb.pset(lanternX + ox, lanternY + oy, 250);
        }
      }
    }
  }
}

function xNorm(x, w) { return x / w; }

// <= 780 Hz Low-Pass Comfort Audio Sanctuary (Zen-Parable-Embodied-Voice-Edition)
class PipComfortAudio {
  constructor() {
    this.ctx = null;
    this.osc = null;
    this.gain = null;
    this.filter = null;
    this.enabled = false;
  }

  toggle() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.osc = this.ctx.createOscillator();
      this.filter = this.ctx.createBiquadFilter();
      this.gain = this.ctx.createGain();

      this.osc.type = "sine";
      this.osc.frequency.value = 196.0; // G3 warm resting pitch

      // Strict <= 780 Hz low-pass sensory ceiling
      this.filter.type = "lowpass";
      this.filter.frequency.value = 720;

      this.gain.gain.value = 0.0;

      this.osc.connect(this.filter);
      this.filter.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc.start();
    }

    this.enabled = !this.enabled;
    if (this.ctx.state === "suspended") this.ctx.resume();

    const now = this.ctx.currentTime;
    this.gain.gain.setTargetAtTime(this.enabled ? 0.045 : 0.0, now, 0.12);
    return this.enabled;
  }

  // Maps local slope magnitude gently to pitch (capped well below 780 Hz)
  updateSlopePitch(slopeMag) {
    if (!this.enabled || !this.ctx) return;
    const clamped = Q16.clamp(slopeMag, 0, 180);
    const targetHz = 196.0 + (clamped / 180) * 130.0; // 196 Hz .. 326 Hz
    this.osc.frequency.setTargetAtTime(targetHz, this.ctx.currentTime, 0.08);
  }
}

// Bootstrap Interactive Sandbox
const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d");
const imgData = ctx.createImageData(VIEW_W, VIEW_H);
const rgba32 = new Uint32Array(imgData.data.buffer);

const fb = new CLUT8Framebuffer(VIEW_W, VIEW_H);
const diorama = new LanternReliefDiorama(VIEW_W, VIEW_H);
const audio = new PipComfortAudio();

const grainSteps =;
let stepH = 1;
let lanternX = 240;
let lanternY = 136;

const grainSlider = document.getElementById("grain-slider");
const grainLabel = document.getElementById("grain-label");
const audioBtn = document.getElementById("audio-btn");
const altitudeBtn = document.getElementById("altitude-btn");
const parallelPanel = document.getElementById("parallel-panel");
const a0Text = document.getElementById("a0-text");
const a7Text = document.getElementById("a7-text");

function updateReadouts() {
  const { diffX, diffY } = diorama.sampleGradient(lanternX, lanternY, stepH);
  const slopeMag = Math.hypot(diffX, diffY) | 0;
  audio.updateSlopePitch(slopeMag);

  if (slopeMag < 18) {
    a0Text.textContent = "Calm flat stone — the lantern light spreads evenly and the hum rests low.";
  } else if (slopeMag < 85) {
    a0Text.textContent = "Gentle slope — warm amber catches the edge and the note rises softly.";
  } else {
    a0Text.textContent = "Steep mortar ridge — bright amber edge highlight! Feel how fast the height changes here.";
  }

  const gradXQ16 = Q16.fromFloat(diffX / (2 * stepH));
  const gradYQ16 = Q16.fromFloat(diffY / (2 * stepH));
  a7Text.textContent =
    `pos=(${lanternX}, ${lanternY}) | h=${stepH}px | ` +
    `gradX_Q16=${gradXQ16} (${Q16.toFloat(gradXQ16).toFixed(2)}) | ` +
    `gradY_Q16=${gradYQ16} (${Q16.toFloat(gradYQ16).toFixed(2)}) | err=O(${stepH * stepH})`;
}

function renderFrame() {
  diorama.render(fb, lanternX, lanternY, stepH);
  fb.presentToRGBA32(rgba32);
  ctx.putImageData(imgData, 0, 0);
  updateReadouts();
}

function moveLanternFromPointer(evt) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width;
  const scaleY = VIEW_H / rect.height;
  lanternX = Q16.clamp(((evt.clientX - rect.left) * scaleX) | 0, 0, VIEW_W - 1);
  lanternY = Q16.clamp(((evt.clientY - rect.top) * scaleY) | 0, 0, VIEW_H - 1);
  renderFrame();
}

let dragging = false;
canvas.addEventListener("pointerdown", (e) => {
  dragging = true;
  canvas.setPointerCapture(e.pointerId);
  moveLanternFromPointer(e);
});
canvas.addEventListener("pointermove", (e) => {
if (dragging || e.pointerType === "mouse") moveLanternFromPointer(e);
});
canvas.addEventListener("pointerup", () => { dragging = false; });
grainSlider.addEventListener("input", () => {
stepH = grainSteps[Number(grainSlider.value)];
grainLabel.textContent = stepH === 1 ? "1 px (Fine)" : ${stepH} px (Coarse Steps);
renderFrame();
});
audioBtn.addEventListener("click", () => {
const on = audio.toggle();
audioBtn.setAttribute("aria-pressed", String(on));
audioBtn.textContent = on
? "🔊 Comfort Soundscape: ON (≤ 780 Hz)"
: "🔇 Comfort Soundscape: OFF (≤ 780 Hz)";
updateReadouts();
});
altitudeBtn.addEventListener("click", () => {
const open = parallelPanel.hasAttribute("hidden");
if (open) {
parallelPanel.removeAttribute("hidden");
} else {
parallelPanel.setAttribute("hidden", "");
}
altitudeBtn.setAttribute("aria-pressed", String(open));
});
renderFrame();
