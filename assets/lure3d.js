import * as THREE from 'three';

const stage = document.getElementById('lureStage');
const cv = document.getElementById('lureCv');
if (stage && cv) {
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); }
  catch (err) { stage.style.display = 'none'; }
  if (renderer) {
    const INK = 0x17151d;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 0.16, 3.85);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xe8e1c6, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(2.6, 3.2, 3.4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xff6bcb, 1.5); rim.position.set(-3.2, 0.8, -2.8); scene.add(rim);
    const low = new THREE.DirectionalLight(0x8c5bff, 0.55); low.position.set(-1.2, -3, 1.8); scene.add(low);

    const tilt = new THREE.Group(); tilt.rotation.set(0.05, 0, -0.09); scene.add(tilt);
    const rig = new THREE.Group(); tilt.add(rig);
    const lure = new THREE.Group(); lure.position.y = 0.12; rig.add(lure);

    const inkMat = new THREE.MeshToonMaterial({ color: INK });
    const hookMat = new THREE.MeshToonMaterial({ color: 0x35333d });
    const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    const outline = (g, s) => { const m = new THREE.Mesh(g, outlineMat); m.scale.setScalar(s); return m; };

    // ---- 本体：旋转体，侧扁，背深腹浅 ----
    const profile = [
      [0.001, -1.22], [0.07, -1.16], [0.16, -1.02], [0.25, -0.78], [0.33, -0.45],
      [0.385, -0.05], [0.385, 0.22], [0.34, 0.55], [0.26, 0.82], [0.15, 1.02], [0.001, 1.10]
    ].map(p => new THREE.Vector2(p[0], p[1]));
    const bodyGeo = new THREE.LatheGeometry(profile, 64);
    bodyGeo.rotateZ(-Math.PI / 2);
    bodyGeo.scale(1, 1.02, 0.6);
    bodyGeo.computeVertexNormals();

    const pos = bodyGeo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const cBack = new THREE.Color('#4c5a10'), cUpper = new THREE.Color('#a9d21f'),
          cPink = new THREE.Color('#ff6bcb'), cSide = new THREE.Color('#d7ff3f'),
          cBelly = new THREE.Color('#f6f1d6'), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), z = pos.getZ(i);
      const t = y / (Math.hypot(y, z) || 1);
      if (t > 0.66) tmp.copy(cBack);
      else if (t > 0.34) tmp.lerpColors(cUpper, cBack, (t - 0.34) / 0.32);
      else if (t > 0.245) tmp.copy(cPink);
      else if (t > 0.05) tmp.lerpColors(cSide, cUpper, (t - 0.05) / 0.195);
      else if (t > -0.3) tmp.copy(cSide);
      else tmp.lerpColors(cSide, cBelly, Math.min(1, (-0.3 - t) / 0.45));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const body = new THREE.Mesh(bodyGeo, new THREE.MeshToonMaterial({ vertexColors: true }));
    body.add(outline(bodyGeo, 1.04));
    lure.add(body);

    // ---- 舌板 ----
    const lipGeo = new THREE.BoxGeometry(0.56, 0.06, 0.36);
    const lip = new THREE.Mesh(lipGeo, inkMat);
    lip.position.set(1.16, -0.2, 0);
    lip.rotation.z = -0.42;
    lip.add(outline(lipGeo, 1.05));
    lure.add(lip);

    // ---- 眼睛 ----
    const eyeGeo = new THREE.SphereGeometry(0.1, 18, 12);
    const dotGeo = new THREE.SphereGeometry(0.036, 10, 8);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const s of [1, -1]) {
      const eye = new THREE.Mesh(eyeGeo, inkMat);
      eye.position.set(0.66, 0.14, s * 0.16);
      eye.scale.set(0.75, 1, 0.55);
      eye.add(outline(eyeGeo, 1.08));
      lure.add(eye);
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.set(0.7, 0.19, s * 0.205);
      lure.add(dot);
    }

    // ---- 三本钩 ----
    const hookG = new THREE.Group();
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0, -0.07, 0.02),
      new THREE.Vector3(0, -0.16, 0.06), new THREE.Vector3(0, -0.21, -0.01),
      new THREE.Vector3(0, -0.17, -0.08), new THREE.Vector3(0, -0.09, -0.09)
    ]);
    const hookGeo = new THREE.TubeGeometry(hookCurve, 22, 0.011, 5, false);
    for (let i = 0; i < 3; i++) {
      const h = new THREE.Mesh(hookGeo, hookMat);
      h.rotation.y = i * Math.PI * 2 / 3;
      hookG.add(h);
    }
    const ringGeo = new THREE.TorusGeometry(0.062, 0.015, 6, 16);
    function addHook(x, y, s) {
      const ring = new THREE.Mesh(ringGeo, hookMat);
      ring.position.set(x, y, 0);
      ring.rotation.x = Math.PI / 2;
      lure.add(ring);
      const t = hookG.clone();
      t.position.set(x, y - 0.055, 0);
      t.scale.setScalar(s);
      lure.add(t);
    }
    addHook(-0.12, -0.42, 1);
    addHook(-1.02, -0.26, 0.86);

    // ---- 互动 ----
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let spin = -0.65, vel = 0.55, dragging = false, lastX = 0, releaseVel = 0;
    stage.addEventListener('pointerdown', (e) => {
      dragging = true; lastX = e.clientX; releaseVel = 0;
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX; lastX = e.clientX;
      spin += dx * 0.011;
      releaseVel = dx * 1.6;
    });
    const stop = () => {
      if (!dragging) return;
      dragging = false;
      vel = THREE.MathUtils.clamp(releaseVel, -2.6, 2.6);
    };
    stage.addEventListener('pointerup', stop);
    stage.addEventListener('pointercancel', stop);
    stage.addEventListener('pointerleave', stop);

    // ---- 尺寸 ----
    const resize = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

    // ---- 循环 ----
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!reduce) {
        if (!dragging) {
          vel += (0.55 - vel) * Math.min(1, dt * 2.4);
          spin += vel * dt;
        }
        rig.position.y = Math.sin(now * 0.0016) * 0.045;
        rig.rotation.x = Math.sin(now * 0.0011) * 0.05;
      }
      rig.rotation.y = spin;
      if (!document.hidden) renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
}
