/** A browser-friendly H.264 matte: color in the left half, grayscale alpha in the right. */
export function createAlphaStage(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', {alpha:true,premultipliedAlpha:false});
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;

  function compile(context: WebGLRenderingContext, type: number, source: string) {
    const shader = context.createShader(type);
    if (!shader) return;
    context.shaderSource(shader, source);
    context.compileShader(shader);
    if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
      context.deleteShader(shader);
      return;
    }
    return shader;
  }

  const vertex = compile(gl, gl.VERTEX_SHADER, `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position * .5 + .5;
      gl_Position = vec4(position, 0., 1.);
    }
  `);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec2 uv;
    uniform sampler2D packedFrame;
    void main() {
      vec2 point = vec2(uv.x * .5, uv.y);
      vec3 color = texture2D(packedFrame, point).rgb;
      float alpha = texture2D(packedFrame, point + vec2(.5, 0.)).r;
      gl_FragColor = vec4(color, clamp((alpha - .012) / .976, 0., 1.));
    }
  `);
  if (!vertex || !fragment) return;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const triangle = gl.createBuffer();
  const texture = gl.createTexture();
  if (!triangle || !texture) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  return {
    paint(video: HTMLVideoElement) {
      if (gl.isContextLost() || video.videoWidth !== 2 * video.videoHeight) return false;
      if (canvas.width !== video.videoHeight || canvas.height !== video.videoHeight) {
        canvas.width = canvas.height = video.videoHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return gl.getError() === gl.NO_ERROR;
      } catch {
        return false;
      }
    },
  };
}
