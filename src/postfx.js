/**
 * Post-processing chain prototype (task 5.5.2.1, VIS-008).
 *
 * A quality-tiered EffectComposer chain: RenderPass + optional
 * UnrealBloomPass + SMAAPass. The per-tier *plan* is a pure data object
 * (unit-tested here); the composer is built lazily from it so the render
 * path stays a single call whether or not post-processing is enabled.
 *
 * This is a prototype: bloom is tuned conservatively and the chain is
 * built behind the existing quality tiers so the default render path is
 * unchanged at 'low' and the cost is measurable per tier.
 */
'use strict';

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

/** Bloom/SMAA plan per render-quality tier. */
export const POSTFX_PLANS = {
  high: {
    enabled: true,
    bloom: { strength: 0.55, radius: 0.4, threshold: 0.82 },
    smaa: true,
  },
  medium: {
    enabled: true,
    bloom: { strength: 0.4, radius: 0.35, threshold: 0.85 },
    smaa: true,
  },
  low: {
    enabled: false,
    bloom: null,
    smaa: false,
  },
};

/**
 * Resolve the post-processing plan for a quality tier. Returns a fresh
 * copy so callers can mutate safely. Unknown tiers fall back to the
 * 'low' (disabled) plan.
 */
export function postfxPlan(quality) {
  const p = POSTFX_PLANS[quality] || POSTFX_PLANS.low;
  return {
    enabled: p.enabled,
    bloom: p.bloom ? { ...p.bloom } : null,
    smaa: p.smaa,
  };
}

/**
 * Build the composer from a plan. Returns null when the plan disables
 * post-processing (so the caller can fall back to a direct render).
 * `size` is [width, height] in device pixels; defaults to the renderer's
 * current drawing-buffer size.
 */
export function createPostFX(renderer, scene, camera, plan, size) {
  if (!plan || !plan.enabled) return null;
  const w = size ? size[0] : renderer.domElement.width;
  const h = size ? size[1] : renderer.domElement.height;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (plan.bloom) {
    composer.addPass(new UnrealBloomPass(
      new THREE.Vector2(w, h),
      plan.bloom.strength,
      plan.bloom.radius,
      plan.bloom.threshold,
    ));
  }
  if (plan.smaa) {
    composer.addPass(new SMAAPass());
  }
  return {
    composer,
    render() { composer.render(); },
    setSize(width, height) { composer.setSize(width, height); },
    dispose() { composer.dispose(); },
  };
}
