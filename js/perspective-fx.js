(function (global) {
  'use strict';

  const InkCraft = (global.InkCraft = global.InkCraft || {});

  /**
   * Solve 8x8 linear system (Gaussian elimination with partial pivoting)
   * to compute projective homography matrix H mapping 4 destination corners (x,y)
   * back to unit square source UV (u,v) in [0,1]x[0,1].
   */
  function computeInverseHomography(dstCorners) {
    // srcCorners: TL(0,0), TR(1,0), BR(1,1), BL(0,1)
    const src = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    const A = [];
    const b = [];

    for (let i = 0; i < 4; i++) {
      const [x, y] = dstCorners[i];
      const [u, v] = src[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
      b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
      b.push(v);
    }

    const n = 8;
    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      let maxVal = Math.abs(A[col][col]);
      for (let row = col + 1; row < n; row++) {
        const val = Math.abs(A[row][col]);
        if (val > maxVal) {
          maxVal = val;
          pivotRow = row;
        }
      }
      if (pivotRow !== col) {
        [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
        [b[col], b[pivotRow]] = [b[pivotRow], b[col]];
      }
      const pivot = A[col][col] || 1e-12;
      for (let j = col; j < n; j++) A[col][j] /= pivot;
      b[col] /= pivot;

      for (let row = 0; row < n; row++) {
        if (row === col) continue;
        const factor = A[row][col];
        for (let j = col; j < n; j++) {
          A[row][j] -= factor * A[col][j];
        }
        b[row] -= factor * b[col];
      }
    }

    // Return 3x3 matrix in column-major order for GLSL mat3
    const h = [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], 1.0];
    return new Float32Array([
      h[0], h[3], h[6],
      h[1], h[4], h[7],
      h[2], h[5], h[8],
    ]);
  }

  let glCtxCache = null;

  function getWebGLPipeline() {
    if (glCtxCache) return glCtxCache;
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true }) ||
      canvas.getContext('experimental-webgl', { preserveDrawingBuffer: true });
    if (!gl) return null;

    const vsSource = `
      attribute vec2 a_pos;
      varying vec2 v_xy;
      void main() {
        v_xy = a_pos * 0.5 + 0.5;
        v_xy.y = 1.0 - v_xy.y;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fsSource = `
      precision highp float;
      uniform sampler2D u_tex;
      uniform mat3 u_invH;
      uniform vec3 u_deskColor;
      uniform float u_noise;
      uniform float u_seed;
      uniform vec2 u_res;
      varying vec2 v_xy;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21) + u_seed);
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 p = u_invH * vec3(v_xy, 1.0);
        vec2 uv = p.xy / p.z;

        // Subtle wooden / matte desk backdrop with directional lighting
        float deskLight = 1.0 - 0.14 * length(v_xy - vec2(0.32, 0.22));
        float woodGrain = sin(v_xy.y * 85.0 + sin(v_xy.x * 14.0) * 1.5) * 0.012;
        vec3 desk = u_deskColor * deskLight + vec3(woodGrain);

        // Soft cast drop shadow from slightly offset paper quad
        vec3 ps = u_invH * vec3(v_xy - vec2(0.008, 0.014), 1.0);
        vec2 uvs = ps.xy / ps.z;
        vec2 dShadow = max(vec2(0.0), max(-uvs, uvs - vec2(1.0)));
        float shadowDist = length(dShadow);
        float shadowAlpha = 0.28 * exp(-shadowDist * 42.0);
        desk *= (1.0 - shadowAlpha);

        // Inside paper bounds with smooth anti-aliased edge
        vec2 edge = min(uv, 1.0 - uv);
        float feather = 1.6 / min(u_res.x, u_res.y);
        float mask = smoothstep(0.0, feather, min(edge.x, edge.y));

        vec3 color = desk;
        if (mask > 0.001) {
          vec2 clampedUv = clamp(uv, 0.0, 1.0);
          vec3 paperCol = texture2D(u_tex, clampedUv).rgb;
          // Subtle paper edge thickness highlight
          float rim = 1.0 - 0.04 * (1.0 - smoothstep(0.0, 0.012, min(edge.x, edge.y)));
          paperCol *= rim;
          color = mix(desk, paperCol, mask);
        }

        // Camera ISO grain
        if (u_noise > 0.001) {
          float n = (hash(gl_FragCoord.xy * 0.5) - 0.5) * u_noise;
          color += vec3(n);
        }

        gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSource);
    const fs = compile(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return null;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    glCtxCache = {
      canvas,
      gl,
      program,
      buf,
      tex,
      maxTexSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096,
      locs: {
        a_pos: gl.getAttribLocation(program, 'a_pos'),
        u_tex: gl.getUniformLocation(program, 'u_tex'),
        u_invH: gl.getUniformLocation(program, 'u_invH'),
        u_deskColor: gl.getUniformLocation(program, 'u_deskColor'),
        u_noise: gl.getUniformLocation(program, 'u_noise'),
        u_seed: gl.getUniformLocation(program, 'u_seed'),
        u_res: gl.getUniformLocation(program, 'u_res'),
      },
    };
    return glCtxCache;
  }

  /**
   * Apply realistic smartphone-photo perspective tilt + desk backdrop onto outputCanvas.
   */
  function applyPerspectiveEffect(srcCanvas, dstCanvas, config, pageIndex) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    dstCanvas.width = w;
    dstCanvas.height = h;

    const strength = (config.perspectiveStrength || 0) / 100;
    const tiltX = config.perspectiveTiltX || 0; // -1..1 (top narrower when >0)
    const tiltY = config.perspectiveTiltY || 0; // -1..1 (slight yaw/rotation)

    // Compute normalized destination quad corners inside [0,1]x[0,1]
    const pad = 0.025 + strength * 0.048;
    const topPinch = strength * (0.04 + Math.max(0, tiltX) * 0.055);
    const botPinch = strength * Math.max(0, -tiltX) * 0.055;
    const skewX = strength * tiltY * 0.05;
    const skewY = strength * tiltY * 0.035;

    const dstCorners = [
      [pad + topPinch + skewX, pad + Math.max(0, skewY)],
      [1 - pad - topPinch + skewX, pad + Math.max(0, -skewY)],
      [1 - pad - botPinch - skewX, 1 - pad - Math.max(0, skewY)],
      [pad + botPinch - skewX, 1 - pad - Math.max(0, -skewY)],
    ];

    const pipe = getWebGLPipeline();
    if (pipe && w <= pipe.maxTexSize && h <= pipe.maxTexSize) {
      const { canvas: glCanvas, gl, program, buf, tex, locs } = pipe;
      if (glCanvas.width !== w || glCanvas.height !== h) {
        glCanvas.width = w;
        glCanvas.height = h;
      }

      gl.viewport(0, 0, w, h);
      gl.useProgram(program);

      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(locs.a_pos);
      gl.vertexAttribPointer(locs.a_pos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
      gl.uniform1i(locs.u_tex, 0);

      const invH = computeInverseHomography(dstCorners);
      gl.uniformMatrix3fv(locs.u_invH, false, invH);

      const deskRgb = InkCraft.utils.hexToRgb(config.deskColor || '#d9d1c3');
      gl.uniform3f(locs.u_deskColor, deskRgb.r / 255, deskRgb.g / 255, deskRgb.b / 255);
      gl.uniform1f(locs.u_noise, ((config.cameraNoise || 0) / 100) * 0.08);
      gl.uniform1f(locs.u_seed, ((config.seed || 1) % 997) * 0.013 + pageIndex * 0.37);
      gl.uniform2f(locs.u_res, w, h);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      const outCtx = dstCanvas.getContext('2d');
      outCtx.clearRect(0, 0, w, h);
      outCtx.drawImage(glCanvas, 0, 0);
      return;
    }

    // Graceful 2D Canvas fallback (for huge 600dpi exceeding WebGL max texture or no WebGL)
    const ctx = dstCanvas.getContext('2d');
    ctx.fillStyle = config.deskColor || '#d9d1c3';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    const angle = strength * tiltY * 0.06;
    const scale = 1 - pad * 1.8;
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = w * 0.025;
    ctx.shadowOffsetX = w * 0.008;
    ctx.shadowOffsetY = h * 0.012;
    ctx.drawImage(srcCanvas, -w / 2, -h / 2);
    ctx.restore();
  }

  InkCraft.perspectiveFx = {
    applyPerspectiveEffect,
  };
})(window);
