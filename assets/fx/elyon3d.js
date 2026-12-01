/* Elyon AI — 3D-логотип и сфера частиц (three.js, лежит в assets/vendor, работает без интернета).
   Elyon3D.mount(element, options) -> { destroy } или null, если WebGL недоступен.
   Опции: particles, rings, scrollLink, interactive, logoScale, fov, cameraZ. */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function envMap(renderer) {
    // Студийное окружение из светлых панелей: даёт лепестками мягкие блики без внешних файлов
    var s = new THREE.Scene();
    var dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ color: 0x151515, side: THREE.BackSide }));
    s.add(dome);
    function panel(w, h, x, y, z, i) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    }
    panel(6, 4, -5, 4, 5, 6); panel(4, 6, 6, 1, 3, 3.2); panel(8, 2, 0, 6, -4, 4.5); panel(3, 3, 0, -5, 4, 1.4);
    var pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.04); pm.dispose();
    return rt.texture;
  }

  function mount(el, o) {
    o = o || {};
    if (!window.THREE || !el) return null;
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    if (!renderer || !renderer.getContext()) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    var canvas = renderer.domElement; canvas.className = 'e3d-canvas'; canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    el.appendChild(canvas);

    var scene = new THREE.Scene(), fov = o.fov || 38;
    var camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 60); camera.position.set(0, 0, o.cameraZ || 10.2);
    scene.environment = envMap(renderer);
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    var key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 4, 5); scene.add(key);
    var rim = new THREE.DirectionalLight(0xdcdcdc, 1.4); rim.position.set(4, -2, -4); scene.add(rim);

    /* Логотип: шесть яйцевидных лепестков с закруткой, как в оригинале */
    var logo = new THREE.Group(), petals = [];
    var shades = o.dark ? [0x1a1a1a, 0x303030, 0x242424, 0x3c3c3c, 0x151515, 0x2b2b2b] : [0xffffff, 0xdddad5, 0xf2f0ec, 0xc8c5bf, 0xf9f9f7, 0xb7b4ae];
    var geo = new THREE.SphereGeometry(1, 56, 40);
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3, mat = new THREE.MeshPhysicalMaterial({ color: shades[i], metalness: 0.15, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.25, transparent: true, opacity: 0.93 });
      var p = new THREE.Mesh(geo, mat); p.scale.set(0.40, 0.74, 0.13);
      var dx = -Math.sin(a), dy = Math.cos(a), tx = Math.cos(a), ty = Math.sin(a);
      p.position.set(dx * 0.5 + tx * 0.13, dy * 0.5 + ty * 0.13, (i % 2 ? 1 : -1) * 0.05);
      p.rotation.z = a + 0.22; p.userData = { a: a, bx: p.position.x, by: p.position.y, bz: p.position.z, ph: i * 1.05 };
      logo.add(p); petals.push(p);
    }
    var ls = o.logoScale || 1.25; logo.scale.setScalar(ls); scene.add(logo);

    /* Сфера частиц */
    var world = new THREE.Group(); scene.add(world);
    var uniforms = { uTime: { value: 0 }, uPx: { value: 400 } }, points = null, rings = [], moons = [];
    if (o.particles !== false) {
      var N = el.clientWidth < 420 ? 1100 : 1900, pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N), g = Math.PI * (3 - Math.sqrt(5));
      for (var k = 0; k < N; k++) {
        var y = 1 - (k / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = g * k, R = (k % 9 === 0) ? 2.9 + Math.random() * 0.8 : 2.35 + Math.random() * 0.12;
        pos[k * 3] = Math.cos(th) * rr * R; pos[k * 3 + 1] = y * R; pos[k * 3 + 2] = Math.sin(th) * rr * R;
        sz[k] = 0.045 + Math.random() * 0.075; ph[k] = Math.random() * 6.283;
      }
      var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); pg.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
      var pm = new THREE.ShaderMaterial({
        uniforms: uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute float aSize; attribute float aPh; uniform float uTime; uniform float uPx; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx / -mv.z; float d = clamp((-mv.z - 4.2) / 6.0, 0.0, 1.0); vA = (1.0 - d * 0.85) * (0.55 + 0.45 * sin(uTime * 1.6 + aPh)); }',
        fragmentShader: 'varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vec3(0.95), a * vA * 0.9); }'
      });
      points = new THREE.Points(pg, pm); world.add(points);
    }
    if (o.rings !== false) {
      var rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22 });
      [[3.0, 1.15, 0.2, 0.0026], [3.4, -0.7, 0.9, 0.0022]].forEach(function (c, idx) {
        var r = new THREE.Mesh(new THREE.TorusGeometry(c[0], c[3] * 3, 6, 220), rm); r.rotation.x = Math.PI / 2 + c[1] * 0.35; r.rotation.y = c[2]; r.userData.sp = idx ? -0.18 : 0.14; world.add(r); rings.push(r);
        var m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.userData = { ring: r, R: c[0], ph: idx * 2.4, sp: idx ? -0.5 : 0.42 }; world.add(m); moons.push(m);
      });
    }

    var W = 0, H = 0, mx = 0, my = 0, tx = 0, ty = 0, running = false, visible = true, raf = 0, t0 = performance.now(), sy = 0;
    function resize() {
      W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight);
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
      uniforms.uPx.value = (H * dpr) / (2 * Math.tan(fov * Math.PI / 360));
    }
    resize();
    var ro = ('ResizeObserver' in window) ? new ResizeObserver(function () { resize(); if (!running) draw(performance.now()); }) : null; if (ro) ro.observe(el);

    function draw(now) {
      var t = (now - t0) / 1000;
      mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
      uniforms.uTime.value = t;
      logo.rotation.y = Math.sin(t * 0.5) * 0.32 + mx * 0.55 + (o.scrollLink ? sy * 0.0014 : 0);
      logo.rotation.x = Math.sin(t * 0.37) * 0.1 - my * 0.35;
      logo.rotation.z = t * 0.16;
      logo.position.y = Math.sin(t * 0.9) * 0.06;
      petals.forEach(function (p) { var b = 1 + Math.sin(t * 1.1 + p.userData.ph) * 0.035; p.scale.set(0.40 * b, 0.74 * b, 0.13); p.position.z = p.userData.bz + Math.sin(t * 0.8 + p.userData.ph) * 0.03; });
      world.rotation.y = -t * 0.05 + mx * 0.25; world.rotation.x = 0.28 + my * 0.12;
      rings.forEach(function (r) { r.rotation.z += 0.0016 * (r.userData.sp > 0 ? 1 : -1); });
      moons.forEach(function (m) { var a = t * m.userData.sp + m.userData.ph, r = m.userData.ring; var v = new THREE.Vector3(Math.cos(a) * m.userData.R, Math.sin(a) * m.userData.R, 0); v.applyEuler(r.rotation); m.position.copy(v); });
      renderer.render(scene, camera);
      if (running) raf = requestAnimationFrame(draw);
    }
    function start() { if (running || reduce) return; running = true; raf = requestAnimationFrame(draw); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    var onMove = null, onScroll = null;
    if (!reduce) {
      if (o.interactive !== false) { onMove = function (e) { tx = (e.clientX / innerWidth - 0.5) * 2; ty = (e.clientY / innerHeight - 0.5) * 2; }; window.addEventListener('pointermove', onMove, { passive: true }); }
      if (o.scrollLink) { onScroll = function () { sy = window.scrollY; }; window.addEventListener('scroll', onScroll, { passive: true }); }
      if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; (visible && !document.hidden) ? start() : stop(); }).observe(el);
      document.addEventListener('visibilitychange', function () { document.hidden ? stop() : (visible && start()); });
      start();
    } else { draw(performance.now() + 2500); }
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); stop(); el.classList.add('no-webgl'); });
    return { destroy: function () { stop(); if (ro) ro.disconnect(); if (onMove) removeEventListener('pointermove', onMove); if (onScroll) removeEventListener('scroll', onScroll); renderer.dispose(); canvas.remove(); } };
  }
  window.Elyon3D = { mount: mount };
})();
