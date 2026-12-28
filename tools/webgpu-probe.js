// Dev-only WebGPU capability probe for Issue #25.
// This file is served by tools/dev.mjs, not imported by src/main.js or the
// single-file game. The probe does not run unless the page is opened with
// ?run=1. Pure helpers are exported so Node tests can exercise sanitizing
// and flag gating without browser globals.

const ADAPTER_FIELDS = ['vendor', 'architecture', 'device', 'description'];
const LIMIT_FIELDS = [
  'maxTextureDimension2D', 'maxTextureDimension3D', 'maxBufferSize',
  'maxComputeWorkgroupSizeX', 'maxComputeWorkgroupSizeY', 'maxComputeWorkgroupSizeZ',
  'maxComputeWorkgroupsPerDimension', 'maxStorageBuffersPerShaderStage',
  'maxBindGroups', 'maxVertexBuffers', 'maxColorAttachments',
];

export function probeRequested(search = '') {
  try {
    return new URLSearchParams(search).get('run') === '1';
  } catch {
    return false;
  }
}

export function cleanAdapterInfo(info) {
  const out = {};
  for (const key of ADAPTER_FIELDS) {
    const value = info && typeof info[key] === 'string' ? info[key] : '';
    out[key] = value.slice(0, 120);
  }
  return out;
}

export function cleanLimits(limits) {
  const out = {};
  if (!limits || typeof limits !== 'object') return out;
  for (const key of LIMIT_FIELDS) {
    const value = limits[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) out[key] = value;
    else if (typeof value === 'bigint' && value >= 0n) out[key] = value.toString();
  }
  return out;
}

const TRIANGLE_SHADER = /* wgsl */`
  struct VertexOutput {
    @builtin(position) position: vec4f,
  };
  @vertex fn vs_main(@builtin(vertex_index) index: u32) -> VertexOutput {
    var positions = array<vec2f, 3>(
      vec2f(0.0, 0.55),
      vec2f(-0.55, -0.45),
      vec2f(0.55, -0.45),
    );
    var out: VertexOutput;
    out.position = vec4f(positions[index], 0.0, 1.0);
    return out;
  }
  @fragment fn fs_main() -> @location(0) vec4f {
    return vec4f(0.18, 0.55, 0.95, 1.0);
  }
`;

function reportElement(id) {
  return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

function showReport(result) {
  const status = reportElement('probe-status');
  const output = reportElement('probe-report');
  if (status) {
    status.textContent = result.status === 'ok'
      ? 'WebGPU probe completed; inspect the measured report below.'
      : result.status === 'unsupported'
        ? 'WebGPU is unavailable on this browser/device; WebGL2 remains the baseline.'
        : result.status === 'error'
          ? 'WebGPU probe failed cleanly; inspect the error below. WebGL2 remains the baseline.'
          : result.status === 'disabled'
            ? String(result.reason || 'Probe disabled.')
            : 'Probe is running…';
  }
  if (output) output.textContent = JSON.stringify(result, null, 2);
}

async function renderTriangle(device, context, format) {
  const module = device.createShaderModule({ code: TRIANGLE_SHADER });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs_main' },
    fragment: { module, entryPoint: 'fs_main', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  });
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginRenderPass({
    colorAttachments: [{
      view: context.getCurrentTexture().createView(),
      clearValue: { r: 0.04, g: 0.05, b: 0.08, a: 1 },
      loadOp: 'clear',
      storeOp: 'store',
    }],
  });
  pass.setPipeline(pipeline);
  pass.draw(3);
  pass.end();
  device.queue.submit([encoder.finish()]);
  if (typeof device.queue.onSubmittedWorkDone === 'function') {
    await device.queue.onSubmittedWorkDone();
  }
}

export async function runWebGPUProbe() {
  const result = { status: 'running' };
  let device = null;
  try {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav || !nav.gpu) {
      result.status = 'unsupported';
      result.reason = 'navigator.gpu is unavailable';
      return result;
    }
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) {
      result.status = 'unsupported';
      result.reason = 'requestAdapter returned null';
      return result;
    }
    const rawInfo = adapter.info || (typeof adapter.requestAdapterInfo === 'function'
      ? await adapter.requestAdapterInfo() : {});
    const info = rawInfo && typeof rawInfo.then === 'function' ? await rawInfo : rawInfo;
    result.adapter = cleanAdapterInfo(info);
    device = await adapter.requestDevice();
    result.limits = cleanLimits(device.limits);
    if (typeof nav.gpu.getPreferredCanvasFormat !== 'function') {
      throw new Error('getPreferredCanvasFormat is unavailable');
    }
    const format = nav.gpu.getPreferredCanvasFormat();
    result.canvasFormat = format;
    const canvas = reportElement('probe-canvas');
    if (!canvas || typeof canvas.getContext !== 'function') throw new Error('probe canvas is unavailable');
    const context = canvas.getContext('webgpu');
    if (!context) throw new Error('webgpu canvas context is unavailable');
    context.configure({ device, format, alphaMode: 'opaque' });
    await renderTriangle(device, context, format);
    result.triangle = 'rendered';
    result.status = 'ok';
    return result;
  } catch (error) {
    result.status = 'error';
    result.error = error && error.message ? String(error.message) : String(error);
    return result;
  } finally {
    if (device && typeof device.destroy === 'function') {
      try { device.destroy(); } catch { /* best-effort probe cleanup */ }
    }
    showReport(result);
  }
}

// Browser entrypoint. Node imports of the pure helpers do not touch DOM or
// request a GPU adapter. The explicit flag prevents accidental GPU use.
if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (probeRequested(window.location.search)) runWebGPUProbe();
  else showReport({ status: 'disabled', reason: 'Open this page with ?run=1 to run the probe.' });
}
