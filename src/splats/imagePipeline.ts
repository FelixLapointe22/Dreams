import * as THREE from 'three';
import { neutralGrade, type Focus, type FogVolume, type SceneVisuals } from '../quality.ts';
import type { HybridSplatRenderer } from './splatRenderer.ts';
import * as shaders from './shaders/image.ts';

type Pass = Exclude<keyof typeof shaders, 'fullScreen'>;
export type Diagnostic = 'sources' | 'focus' | 'bounce';
const nearest = THREE.NearestFilter;
const half = THREE.HalfFloatType;
const vectorArray = () => Array.from({ length: 4 }, () => new THREE.Vector4());

/** The view and the gallery share the same colour, coverage and optical path.
 * A target is retained only as long as at least one pass consumes it. */
export class ImagePipeline {
  private readonly targets = new Map<string, THREE.WebGLRenderTarget>();
  private readonly used = new Set<string>();
  private readonly programs = new Map<Pass,THREE.ShaderMaterial>();
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial());
  private readonly camera = new THREE.OrthographicCamera();
  private readonly dimensions = new THREE.Vector2();
  private readonly frustum = new THREE.Frustum();
  private readonly clip = new THREE.Matrix4();
  private readonly uniforms = {
    point: { value: new THREE.Vector2() },
    pixel: { value: new THREE.Vector2() }, shortSide: { value: 1 },
    inverseProjection: { value: new THREE.Matrix4() }, eyeToWorld: { value: new THREE.Matrix4() },
    normals: { value: null as THREE.Texture | null }, depthMap: { value: null as THREE.Texture | null },
    image: { value: null as THREE.Texture | null }, glow: { value: null as THREE.Texture | null },
    grade: { value: new THREE.Vector4() }, highlights: { value: 0 },
    threshold: { value: 1 }, bloom: { value: 0 }, sources: { value: false },
    level: { value: 0 }, direction: { value: new THREE.Vector2() },
    reach: { value: .25 }, lens: { value: new THREE.Vector2() }, showFocus: { value: false },
    localSpace: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) },
    settings: { value: vectorArray() }, tint: { value: vectorArray() },
    volumeCount: { value: 0 }, clipNear: { value: .08 },
  };
  private hdr?: boolean;
  private failed = false;
  passes = 0;
  bytes = 0;
  warning = '';
  constructor() { this.quad.frustumCulled = false; }

  private target(renderer: THREE.WebGLRenderer, key: string, w: number, h: number, floating = false) {
    this.used.add(key);
    let rt = this.targets.get(key);
    const surface = key === 'surface', mip = key === 'bright';
    if (rt && (rt.width !== w || rt.height !== h || (rt.texture.type === half) !== floating)) {
      rt.dispose();
      this.targets.delete(key);
      rt = undefined;
    }
    if (!rt) {
      rt = new THREE.WebGLRenderTarget(w,h,{
        depthBuffer: surface || key === 'scene', type: floating ? half : THREE.UnsignedByteType,
        minFilter: surface ? nearest : mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
        magFilter: surface ? nearest : THREE.LinearFilter, generateMipmaps: mip,
      });
      if (surface) rt.depthTexture = new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
      rt.texture.name = 'Image · ' + key;
      this.targets.set(key,rt);
      renderer.setRenderTarget(rt);
      const gl = renderer.getContext();
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Cible indisponible');
    }
    this.bytes += w*h*((floating ? 8 : 4)*(mip ? 4/3 : 1)+(rt.depthBuffer ? 4 : 0));
    return rt;
  }

  private release() {
    for (const [key,target] of this.targets) if (!this.used.has(key)) {
      target.dispose();
      this.targets.delete(key);
    }
  }

  private draw(renderer: THREE.WebGLRenderer, name: Pass, splats: HybridSplatRenderer,
    target: THREE.WebGLRenderTarget | null, source?: THREE.WebGLRenderTarget) {
    let program = this.programs.get(name);
    if (!program) {
      program = new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, ...splats.finishLighting }, vertexShader: shaders.fullScreen,
        fragmentShader: shaders[name], blending: THREE.NoBlending,
        depthTest: name === 'outputWithDepth', depthWrite: name === 'outputWithDepth', depthFunc: THREE.AlwaysDepth,
      });
      this.programs.set(name,program);
    }
    this.uniforms.image.value = source?.texture ?? null;
    this.quad.material = program;
    renderer.setRenderTarget(target);
    renderer.render(this.quad, this.camera);
    this.passes++;
  }

  private volumes(fog: FogVolume[] | undefined, camera: THREE.PerspectiveCamera, splats: HybridSplatRenderer) {
    const u = this.uniforms;
    u.volumeCount.value = 0;
    if (!fog?.length) return;
    this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // Keep integration order deterministic even with coincident planes.
    const ordered = fog.slice().sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    for (const volume of ordered) {
      if (volume.hidden || !volume.density) continue;
      const pos = new THREE.Vector3(...volume.position), size = new THREE.Vector3(...volume.size).multiplyScalar(.5);
      if (!this.frustum.intersectsSphere(new THREE.Sphere(pos, size.length()))) continue;
      const i = u.volumeCount.value++;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...volume.rotation));
      u.localSpace.value[i].compose(pos, q, size).invert();
      const c = new THREE.Color(volume.color);
      u.tint.value[i].set(c.r,c.g,c.b,-Math.log(Math.max(1e-9,1-volume.density)));
      const source = splats.lighting.activeLights.indexOf(volume.source ?? '');
      const id = volume.source === 'sun' ? -1 : source < 0 ? -2 : source;
      u.settings.value[i].set(Number(volume.shape === 'ellipsoid'),volume.fade,id,volume.scatter);
    }
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera,
    splats: HybridSplatRenderer, helpers: THREE.Object3D[], options: SceneVisuals, lens?: Focus, diagnostic?: Diagnostic,
    playMarkers = false) {
    this.used.clear();
    this.passes = this.bytes = 0;
    if (!this.failed) this.warning = '';
    const lighting = splats.finishLighting, u = this.uniforms;
    const disabled = !!lighting.uStudioLighting.value || this.failed;
    const v = disabled ? {} : options;
    const depthOfField = !disabled && lens?.enabled && (lens.blur || diagnostic === 'focus');
    const halo = v.bloom?.intensity || diagnostic === 'sources' && v.bloom;
    const contact = v.contact?.strength;
    this.volumes(v.fog, camera, splats);
    const g = v.grade;
    const graded = g && (g.exposure || g.temperature || g.highlights || g.contrast !== 1 || g.saturation !== 1);
    const linear = !!(graded || halo || depthOfField || u.volumeCount.value);
    const needsSurface = !!(contact || depthOfField || u.volumeCount.value || (linear && playMarkers));
    splats.setReflectionVisibility(!lighting.uBounceOnly.value);
    if (!linear && !needsSurface) {
      this.release();
      renderer.render(scene,camera);
      return;
    }
    const previous = renderer.getRenderTarget(), auto = renderer.autoClear;
    const visible = scene.children.map(o => o.visible);
    const restore = () => scene.children.forEach((o,i) => { o.visible = visible[i]; });
    const mat = splats.mesh.material as THREE.ShaderMaterial;
    const blend = mat.blending, write = mat.depthWrite;
    const { x: width, y: height } = renderer.getDrawingBufferSize(this.dimensions);
    // Keep the optical buffers below about 64 MiB on a Retina display.
    // Upscale only the finished image, so guides keep their native resolution.
    const scale = linear ? Math.min(1, Math.sqrt(2_100_000 / (width * height))) : 1;
    const w = Math.ceil(width * scale), h = Math.ceil(height * scale);
    const ow = Math.ceil(w/2), oh = Math.ceil(h/2);
    u.pixel.value.set(1/w,1/h);
    u.shortSide.value = Math.min(w,h);
    u.inverseProjection.value.copy(camera.projectionMatrixInverse);
    u.eyeToWorld.value.copy(camera.matrixWorld);
    u.clipNear.value = camera.near;
    u.glow.value = u.normals.value = u.depthMap.value = null;
    try {
      if (needsSurface) {
        const surface = this.target(renderer,'surface',ow,oh);
        helpers.forEach(o => o.visible = false);
        splats.skyDome.visible = false;
        splats.setReflectionVisibility(false);
        lighting.uSurfacePass.value = true;
        mat.blending = THREE.NoBlending;
        mat.depthWrite = true;
        renderer.setRenderTarget(surface);
        renderer.render(scene,camera);
        this.passes++;
        restore();
        mat.blending = blend;
        mat.depthWrite = write;
        lighting.uSurfacePass.value = false;
        splats.setReflectionVisibility(!lighting.uBounceOnly.value);
        u.depthMap.value = surface.depthTexture;
        u.normals.value = surface.texture;
        if (contact) {
          u.reach.value = v.contact!.radius;
          const map = this.target(renderer,'contacts',ow,oh);
          this.draw(renderer,'contacts',splats,map);
          lighting.uContactMap.value = map.texture;
          lighting.uContactStrength.value = contact;
          lighting.uPixel.value.copy(u.pixel.value);
        }
      }
      if (!linear) {
        renderer.setRenderTarget(previous);
        renderer.render(scene,camera);
        return;
      }
      this.hdr ??= renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
      if (!this.hdr) this.warning = 'Image réduite · Halo et hautes lumières HDR suspendus';
      else if (scale < 1) this.warning = 'Image réduite · ' + w + ' × ' + h + ' px pour les effets';
      const hdr = this.hdr;
      helpers.forEach(o => o.visible = false);
      lighting.uLinear.value = true;
      const first = this.target(renderer,'scene',w,h,hdr);
      let image = first;
      renderer.setRenderTarget(image);
      renderer.render(scene,camera);
      lighting.uLinear.value = false;
      if (u.volumeCount.value) {
        const fog = this.target(renderer,'intermediate',w,h,hdr);
        this.draw(renderer,'mist',splats,fog,image);
        image = fog;
      }
      if (depthOfField && lens) {
        u.lens.value.set(lens.distance,lens.blur);
        u.showFocus.value = diagnostic === 'focus';
        const focus = image === first ? this.target(renderer,'intermediate',w,h,hdr) : first;
        this.draw(renderer,'focus',splats,focus,image);
        image = focus;
      }
      u.bloom.value = 0;
      u.sources.value = false;
      if (halo && v.bloom && hdr) {
        const source = this.target(renderer,'bright',ow,oh,true);
        u.threshold.value = v.bloom.threshold;
        this.draw(renderer,'bright',splats,source,image);
        if (diagnostic === 'sources') {
          u.glow.value = source.texture;
          u.sources.value = true;
        } else {
          const sigma = v.bloom.extent * u.shortSide.value / 2.146;
          const lod = Math.max(0,Math.log2(Math.max(1,sigma/4)));
          const divisor = 2 ** Math.floor(lod);
          const a = this.target(renderer,'horizontal',Math.ceil(ow/divisor),Math.ceil(oh/divisor),true);
          const b = this.target(renderer,'vertical',a.width,a.height,true);
          u.level.value = lod;
          u.direction.value.set(sigma/w,0);
          this.draw(renderer,'blur',splats,a,source);
          u.level.value = 0;
          u.direction.value.set(0,sigma/h);
          this.draw(renderer,'blur',splats,b,a);
          u.glow.value = b.texture;
          u.bloom.value = v.bloom.intensity;
        }
      }
      const grade = v.grade ?? neutralGrade;
      u.grade.value.set(grade.exposure,grade.temperature,grade.contrast,grade.saturation);
      u.highlights.value = grade.highlights;
      // A full-screen grade discards scene depth. Restore it for the
      // native-resolution prizes and checkpoints, so the player and scenery
      // can hide them. Editor tools still draw freely over the composition.
      this.draw(renderer,playMarkers ? 'outputWithDepth' : 'output',splats,previous,image);
      restore();
      if (helpers.some(o => o.visible)) {
        renderer.autoClear = false;
        for (const o of scene.children) if (!helpers.includes(o)) o.visible = false;
        renderer.render(scene,camera);
        this.passes++;
      }
    } catch (error) {
      console.warn('Rendu réduit',error);
      this.warning = 'Effets d’image suspendus sur cet appareil';
      this.failed = true;
      this.used.clear();
    } finally {
      restore();
      mat.blending = blend;
      mat.depthWrite = write;
      renderer.autoClear = auto;
      renderer.setRenderTarget(previous);
      lighting.uSurfacePass.value = lighting.uLinear.value = false;
      splats.setReflectionVisibility(!lighting.uBounceOnly.value);
      lighting.uContactStrength.value = 0;
      lighting.uContactMap.value = null;
      this.release();
    }
    if (this.failed) renderer.render(scene,camera);
  }

  /** A single synchronous read on an explicit focus tap, never during orbit. */
  depthAt(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, splats: HybridSplatRenderer, uv: THREE.Vector2) {
    const surface = this.targets.get('surface');
    if (!surface?.depthTexture) return;
    const previous = renderer.getRenderTarget();
    try {
      this.uniforms.depthMap.value = surface.depthTexture;
      this.uniforms.point.value.copy(uv);
      const probe = this.target(renderer,'pixel',1,1);
      this.draw(renderer,'probe',splats,probe);
      const pixel = new Uint8Array(4);
      renderer.readRenderTargetPixels(probe,0,0,1,1,pixel);
      if (!pixel[3]) return;
      const z = (pixel[0]+(pixel[1]+pixel[2]/255)/255)/255;
      return -new THREE.Vector3(0,0,2*z-1).applyMatrix4(camera.projectionMatrixInverse).z;
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  reset() {
    this.failed = false;
    this.hdr = undefined;
    this.warning = '';
    this.used.clear();
    this.release();
  }

  dispose() {
    this.reset();
    for (const material of this.programs.values()) material.dispose();
    this.quad.geometry.dispose();
  }
}
