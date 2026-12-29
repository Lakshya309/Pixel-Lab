// Shader modules (common prelude + one file per category) and lazily-created render pipelines.
import { TEX_FORMAT } from './texture-manager.js';

const files = import.meta.glob('./shaders/*.wgsl', { query: '?raw', import: 'default', eager: true });
const SRC = {};
for (const [path, text] of Object.entries(files)) SRC[path.match(/shaders\/(.+)\.wgsl$/)[1]] = text;

export const SHADER_NAMES = Object.keys(SRC).filter((n) => n !== 'common');

export class Pipelines {
  constructor(device) {
    this.device = device;
    this.modules = new Map();
    this.pipes = new Map();
    this.bgl = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      ],
    });
    this.layout = device.createPipelineLayout({ bindGroupLayouts: [this.bgl] });
  }

  module(name) {
    let m = this.modules.get(name);
    if (!m) {
      if (!SRC[name]) throw new Error('Unknown shader: ' + name);
      m = this.device.createShaderModule({ label: name, code: SRC.common + '\n' + SRC[name] });
      this.modules.set(name, m);
    }
    return m;
  }

  get(name, format = TEX_FORMAT) {
    const key = name + ':' + format;
    let p = this.pipes.get(key);
    if (!p) {
      const module = this.module(name);
      p = this.device.createRenderPipeline({
        label: key,
        layout: this.layout,
        vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format }] },
        primitive: { topology: 'triangle-list' },
      });
      this.pipes.set(key, p);
    }
    return p;
  }

  /** Compile every shader and report WGSL diagnostics (used at start-up and in tests). */
  async validate() {
    const problems = [];
    for (const name of SHADER_NAMES) {
      const info = await this.module(name).getCompilationInfo();
      for (const m of info.messages) {
        if (m.type === 'error') problems.push(`${name}.wgsl: line ${m.lineNum - SRC.common.split('\n').length - 1}: ${m.message}`);
      }
    }
    return problems;
  }
}
