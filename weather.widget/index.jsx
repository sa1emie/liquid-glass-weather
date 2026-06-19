// Weather — collapsed glass card (shared renderer); click opens a big
// Discovery-style glass panel (v2) with the full forecast. Plus Jakarta Sans.
import { css, React } from "uebersicht";

const WDIR = "$HOME/Library/Application Support/Übersicht/widgets/weather.widget";
export const command = `bash "${WDIR}/fetch.sh"`;
export const refreshFrequency = 15 * 60 * 1000;

function iconFor(cond, isDay) {
  var c = String(cond || "").toLowerCase();
  if (c.indexOf("thunder") >= 0) return "⛈";
  if (c.indexOf("snow") >= 0 && c.indexOf("rain") >= 0) return "🌨";
  if (c.indexOf("snow") >= 0 || c.indexOf("sleet") >= 0 || c.indexOf("flurr") >= 0) return "❄️";
  if (c.indexOf("freezing") >= 0) return "🌨";
  if (c.indexOf("shower") >= 0 || c.indexOf("rain") >= 0 || c.indexOf("drizzle") >= 0) return "🌧";
  if (c.indexOf("fog") >= 0 || c.indexOf("haze") >= 0 || c.indexOf("mist") >= 0) return "🌫";
  if (c.indexOf("wind") >= 0) return "💨";
  if (c.indexOf("partly sunny") >= 0 || c.indexOf("partly cloudy") >= 0) return isDay ? "⛅" : "☁️";
  if (c.indexOf("mostly cloudy") >= 0 || c.indexOf("cloudy") >= 0 || c.indexOf("overcast") >= 0) return "☁️";
  if (c.indexOf("mostly sunny") >= 0 || c.indexOf("mostly clear") >= 0) return isDay ? "🌤" : "🌙";
  if (c.indexOf("sunny") >= 0 || c.indexOf("clear") >= 0) return isDay ? "☀️" : "🌙";
  return "🌡";
}
function fmtHour(iso) {
  var d = new Date(iso); var h = d.getHours();
  if (h === 0) return "12a"; if (h === 12) return "12p";
  return h < 12 ? h + "a" : (h - 12) + "p";
}

// ---------- glass shader for the v2 modal panel (same as feed) ----------
const VERT = "attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }";
const FRAG = `
precision highp float;
uniform vec3 iRes; uniform vec2 uImg; uniform vec2 uPos; uniform vec2 uHalf;
uniform float uRadius; uniform float uWhite; uniform float uBlur; uniform float uDark; uniform float uPx;
uniform sampler2D tex;
vec2 cover(vec2 uv){ float ca=iRes.x/iRes.y, ia=uImg.x/uImg.y; vec2 s=ca>ia?vec2(1.0,ia/ca):vec2(ca/ia,1.0); return (uv-0.5)*s+0.5; }
float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return min(max(q.x,q.y),0.0) + length(max(q,0.0)) - r; }
void main(){
  vec2 fc = gl_FragCoord.xy; vec2 uv = fc/iRes.xy;
  vec2 p = fc - uPos;
  float d = sdRound(p, uHalf, uRadius);
  float fillMask = 1.0 - smoothstep(0.0, 1.5*uPx, d);
  float dsh = sdRound(p - vec2(0.0, -14.0*uPx), uHalf, uRadius);
  float shadow = (1.0 - smoothstep(0.0, 34.0*uPx, dsh)) * (1.0 - fillMask) * 0.45;
  if (fillMask <= 0.002 && shadow <= 0.002) { gl_FragColor = vec4(0.0); return; }
  if (fillMask <= 0.002) { gl_FragColor = vec4(0.01, 0.01, 0.05, shadow); return; }
  float depth = -d;
  float edge = 1.0 - smoothstep(0.0, 55.0*uPx, depth);
  vec2 dir = (uPos - fc) / (length(uPos - fc) + 1e-4);
  vec2 base = uv + dir * (edge*edge * 28.0*uPx / iRes.xy);
  vec4 acc = vec4(0.0); float tot = 0.0;
  for (float ix=-2.0; ix<=2.0; ix++) for (float iy=-2.0; iy<=2.0; iy++) {
    acc += texture2D(tex, cover(base + vec2(ix,iy)*uBlur/iRes.xy)); tot += 1.0;
  }
  acc /= tot;
  float caAmt = edge*edge * 0.012;
  float rC = texture2D(tex, cover(base + dir*caAmt)).r;
  float bC = texture2D(tex, cover(base - dir*caAmt)).b;
  vec3 col = vec3(mix(acc.r,rC,edge*0.85), acc.g, mix(acc.b,bC,edge*0.85));
  float lum = dot(col, vec3(0.299,0.587,0.114));
  col = mix(vec3(lum), col, 1.12);
  col *= uDark;
  col = mix(col, vec3(0.05,0.055,0.10), 0.12);
  float top = clamp(p.y/uHalf.y * 0.5 + 0.5, 0.0, 1.0);
  col += vec3(0.05) * (1.0-edge) * pow(top, 1.4);
  float rim = smoothstep(2.6*uPx, 0.0, abs(d));
  col += vec3(rim) * (0.30 + 0.40*top);
  col = mix(col, vec3(1.0), uWhite*0.5);
  gl_FragColor = vec4(clamp(col,0.0,1.0), max(fillMask, shadow));
}`;
function mkShader(gl, t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error("weather glass:", gl.getShaderInfoLog(o)); return o; }
function initGL(canvas) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: false, alpha: true });
  if (!gl) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, mkShader(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, mkShader(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(pl); gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0,0,0,0);
  const U = { res:gl.getUniformLocation(prog,"iRes"), img:gl.getUniformLocation(prog,"uImg"), pos:gl.getUniformLocation(prog,"uPos"),
              half:gl.getUniformLocation(prog,"uHalf"), radius:gl.getUniformLocation(prog,"uRadius"), white:gl.getUniformLocation(prog,"uWhite"),
              blur:gl.getUniformLocation(prog,"uBlur"), dark:gl.getUniformLocation(prog,"uDark"), px:gl.getUniformLocation(prog,"uPx"), tex:gl.getUniformLocation(prog,"tex") };
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20,22,48,255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { gl, U, tex, imgRes: [1,1] };
}

const errLabel = {
  no_location: "Enable Location Services for CoreLocationCLI",
  no_grid: "NWS grid lookup failed (outside US?)",
  no_response: "NWS unreachable — VPN issue?",
  parse_failed: "Couldn't parse NWS response",
};

function Weather({ output }) {
  const cardRef = React.useRef(null);
  const panelRef = React.useRef(null);
  const canvasRef = React.useRef(null);
  const [expanded, setExpanded] = React.useState(false);
  const expandedRef = React.useRef(false);
  expandedRef.current = expanded;

  // collapsed card uses the shared glass renderer
  React.useEffect(() => {
    const item = { getEl: () => cardRef.current, radius: 28 };
    window.__glassRects = window.__glassRects || [];
    window.__glassRects.push(item);
    return () => { const a = window.__glassRects; const i = a.indexOf(item); if (i >= 0) a.splice(i, 1); };
  }, []);

  // own glass canvas for the v2 modal panel
  React.useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = initGL(canvas); if (!ctx) return;
    const { gl, U, tex } = ctx;
    let tries = 0;
    const loadTex = () => {
      const im = new Image();
      im.onload = () => { ctx.imgRes = [im.naturalWidth, im.naturalHeight]; gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); };
      im.onerror = () => { if (tries++ < 8) setTimeout(loadTex, 1500); };
      im.src = "../glass.widget/bg.jpg?ts=" + Date.now();
    };
    loadTex();
    let raf, last = 0;
    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 33) return; last = t;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = window.innerWidth, H = window.innerHeight;
      const cw = Math.round(W*dpr), ch = Math.round(H*dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0,0,cw,ch); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!expandedRef.current || !panelRef.current) return;   // only render glass when open
      const r = panelRef.current.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const cx = (r.left + r.width/2)*dpr, cy = ch - (r.top + r.height/2)*dpr;
      gl.uniform3f(U.res, cw, ch, 1.0); gl.uniform2f(U.img, ctx.imgRes[0], ctx.imgRes[1]);
      gl.uniform2f(U.pos, cx, cy); gl.uniform2f(U.half, (r.width/2)*dpr, (r.height/2)*dpr);
      gl.uniform1f(U.radius, 30*dpr); gl.uniform1f(U.white, 0.18); gl.uniform1f(U.blur, 6.0*dpr); gl.uniform1f(U.dark, 0.98); gl.uniform1f(U.px, dpr);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.tex, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  React.useEffect(() => {
    if (!expanded) return;
    const onKey = (e) => { if (e.key === "Escape") setExpanded(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  if (!output) return <div className={errCss}>Loading weather…</div>;
  var d;
  try { d = JSON.parse(output); } catch (e) { return <div className={errCss}>Bad output: {String(output).slice(0, 140)}</div>; }
  if (d.error) {
    return (<div className={errCss}>{errLabel[d.error] || d.error}{d.detail ? <div style={{opacity:0.6, marginTop:6, fontSize:10, fontWeight:500}}>{String(d.detail).slice(0,160)}</div> : null}</div>);
  }

  var icon = iconFor(d.condition, d.isDay);
  var willRain = (d.rainSoon || 0) >= 30;
  var nowHour = new Date().getHours();
  var ampm = nowHour === 0 ? "12 AM" : nowHour < 12 ? nowHour + " AM" : nowHour === 12 ? "12 PM" : (nowHour - 12) + " PM";
  var hourly = (d.hourly || []).slice(1, 13);

  return (
    <div>
      {/* collapsed card */}
      <div className={cardCss} ref={cardRef} onClick={() => setExpanded(true)} title="Open forecast">
        <div className={headRowCss}>
          <div className={locCss}>{d.city}{d.state ? ", " + d.state : ""}</div>
          <div className={hourLabelCss}>{ampm}</div>
        </div>
        <div className={mainCss}>
          <div className={iconCss}>{icon}</div>
          <div>
            <div><span className={tempCss}>{Math.round(d.temp)}</span><span className={tempUnitCss}>{d.unit}</span></div>
            <div className={condCss}>{d.condition}</div>
          </div>
        </div>
        <div className={statsRowCss}>
          <div className={statCss}><div className="l">Humidity</div><div className="v">{d.humidity != null ? d.humidity + "%" : "—"}</div></div>
          <div className={statCss}><div className="l">Wind</div><div className="v">{d.wind || "—"}</div></div>
          <div className={statCss}><div className="l">Rain</div><div className="v">{(d.precipProb || 0) + "%"}</div></div>
        </div>
        {willRain ? <div className={rainBannerCss}>🌧 Rain likely in 6h (max {d.rainSoon}%)</div> : null}
      </div>

      {/* v2 modal */}
      <canvas ref={canvasRef} className={canvasCss} />
      <div className={expanded ? scrimOnCss : scrimCss} onClick={() => setExpanded(false)} />
      <div ref={panelRef} className={expanded ? panelOnCss : panelCss} onClick={(e) => e.stopPropagation()}>
        <div className={pheadCss}>
          <div><span className={ptitleCss}>{d.city}{d.state ? ", " + d.state : ""}</span><span className={psubCss}>{d.condition}</span></div>
          <span className={closeCss} onClick={() => setExpanded(false)}>Close</span>
        </div>
        <div className={curRowCss}>
          <div className={bigIconCss}>{icon}</div>
          <div className={bigTempCss}>{Math.round(d.temp)}<span className={bigUnitCss}>{d.unit}</span></div>
          <div className={curStatsCss}>
            <div><span className="l">Humidity</span><span className="v">{d.humidity != null ? d.humidity + "%" : "—"}</span></div>
            <div><span className="l">Wind</span><span className="v">{d.wind || "—"}</span></div>
            <div><span className="l">Rain</span><span className="v">{(d.precipProb || 0) + "%"}</span></div>
          </div>
        </div>
        {willRain ? <div className={rainBannerCss} style={{marginTop:0, marginBottom:18}}>🌧 Rain likely in the next 6h (max {d.rainSoon}%)</div> : null}
        <div className={hSecCss}>Next 12 hours</div>
        <div className={hGridCss}>
          {hourly.map(function(h, i) {
            return (
              <div key={i} className={hCellCss}>
                <div className="h">{fmtHour(h.time)}</div>
                <div className="e">{iconFor(h.cond, h.isDay)}</div>
                <div className="t">{Math.round(h.temp)}°</div>
                <div className="p">{h.precipProb > 0 ? h.precipProb + "%" : ""}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const render = ({ output }) => <Weather output={output} />;

// --------------------------------------------------------------------------- //
// styles
// --------------------------------------------------------------------------- //
export const className = css`
  @import url("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap");
  position: fixed; inset: 0; pointer-events: none; z-index: 9999;
  font-family: "Plus Jakarta Sans", -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased; color: #fff; user-select: none;
`;

const cardCss = css`
  position: absolute; top: 24px; right: 24px;
  display: inline-flex; flex-direction: column;
  padding: 20px 24px; border-radius: 28px; min-width: 220px;
  pointer-events: auto; cursor: pointer;
  transition: transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  &:hover { transform: translateY(-3px) scale(1.015); }
`;
const headRowCss = css` display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px; `;
const locCss = css` font-size: 10px; font-weight: 800; opacity: 0.7; letter-spacing: 1.4px; text-transform: uppercase; `;
const hourLabelCss = css` font-size: 10px; font-weight: 600; opacity: 0.55; letter-spacing: 0.3px; `;
const mainCss = css` display: flex; align-items: center; gap: 18px; `;
const iconCss = css` font-size: 56px; line-height: 1; filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.4)); `;
const tempCss = css` font-size: 56px; font-weight: 800; letter-spacing: -2px; line-height: 1; `;
const tempUnitCss = css` font-size: 20px; font-weight: 700; opacity: 0.55; margin-left: 4px; letter-spacing: -0.4px; `;
const condCss = css` font-size: 13px; font-weight: 600; opacity: 0.88; margin-top: 8px; letter-spacing: -0.1px; max-width: 200px; `;
const statsRowCss = css` display: flex; gap: 14px; margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(255, 255, 255, 0.16); `;
const statCss = css` flex: 1; display: flex; flex-direction: column; gap: 3px;
  & .l { font-size: 9px; font-weight: 700; opacity: 0.55; text-transform: uppercase; letter-spacing: 0.8px; }
  & .v { font-size: 13px; font-weight: 700; letter-spacing: -0.2px; } `;
const rainBannerCss = css` margin-top: 12px; padding: 9px 12px; border-radius: 14px; background: rgba(120, 180, 255, 0.18); border: 1px solid rgba(255, 255, 255, 0.22); font-size: 11px; font-weight: 700; display: flex; align-items: center; gap: 6px; `;

// modal
const canvasCss = css` position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 9998; `;
const scrimCss = css` position: fixed; inset: 0; z-index: 9997; background: rgba(6,7,16,0.30); opacity: 0; pointer-events: none; transition: opacity .4s ease; `;
const scrimOnCss = css` position: fixed; inset: 0; z-index: 9997; background: rgba(6,7,16,0.30); opacity: 1; pointer-events: auto; transition: opacity .4s ease; `;
const panelBase = `
  position: fixed; left: 50%; top: 50%; width: min(620px, 82vw); max-height: 76vh; z-index: 9999; color: #fff;
  display: flex; flex-direction: column; padding: 26px 30px 24px; transform-origin: center; overflow-y: auto;
  transition: transform .52s cubic-bezier(0.32, 0.72, 0, 1), opacity .34s ease;
`;
const panelCss = css` ${panelBase} transform: translate(-50%, -50%) scale(0.92); opacity: 0; pointer-events: none; `;
const panelOnCss = css` ${panelBase} transform: translate(-50%, -50%) scale(1); opacity: 1; pointer-events: auto; `;
const pheadCss = css` display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 16px; margin-bottom: 18px; border-bottom: 0.5px solid rgba(255,255,255,0.14); `;
const ptitleCss = css` font-size: 22px; font-weight: 800; letter-spacing: -0.02em; `;
const psubCss = css` font-size: 13px; font-weight: 500; color: rgba(255,255,255,0.55); margin-left: 12px; `;
const closeCss = css` font-size: 12px; font-weight: 600; color: rgba(255,255,255,0.62); cursor: pointer; padding: 7px 15px; border-radius: 100px; background: rgba(255,255,255,0.08); border: 0.5px solid rgba(255,255,255,0.18); &:hover { background: rgba(255,255,255,0.16); } `;
const curRowCss = css` display: flex; align-items: center; gap: 20px; margin-bottom: 18px; `;
const bigIconCss = css` font-size: 76px; line-height: 1; filter: drop-shadow(0 3px 8px rgba(0,0,0,0.4)); `;
const bigTempCss = css` font-size: 76px; font-weight: 800; letter-spacing: -3px; line-height: 1; `;
const bigUnitCss = css` font-size: 26px; font-weight: 700; opacity: 0.55; margin-left: 4px; `;
const curStatsCss = css` margin-left: auto; display: flex; flex-direction: column; gap: 8px;
  & > div { display: flex; justify-content: space-between; gap: 18px; }
  & .l { font-size: 11px; font-weight: 600; opacity: 0.55; text-transform: uppercase; letter-spacing: 0.6px; }
  & .v { font-size: 13px; font-weight: 700; } `;
const hSecCss = css` font-size: 11px; font-weight: 700; letter-spacing: 0.13em; text-transform: uppercase; color: rgba(255,255,255,0.6); margin-bottom: 12px; `;
const hGridCss = css` display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; `;
const hCellCss = css`
  text-align: center; padding: 12px 4px; border-radius: 14px;
  background: rgba(255,255,255,0.05); border: 0.5px solid rgba(255,255,255,0.10);
  & .h { font-size: 10px; font-weight: 700; opacity: 0.55; margin-bottom: 6px; }
  & .e { font-size: 22px; line-height: 1; margin-bottom: 5px; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.35)); }
  & .t { font-size: 14px; font-weight: 700; letter-spacing: -0.2px; }
  & .p { font-size: 9px; font-weight: 700; margin-top: 3px; color: #9cc8ff; height: 11px; } `;
const errCss = css`
  position: absolute; top: 24px; right: 24px; pointer-events: auto;
  padding: 16px 20px; border-radius: 22px;
  background: rgba(255, 80, 80, 0.18); border: 1px solid rgba(255, 255, 255, 0.32);
  backdrop-filter: blur(22px) saturate(1.2); -webkit-backdrop-filter: blur(22px) saturate(1.2);
  font-size: 12px; font-weight: 600; max-width: 280px; line-height: 1.45; color: #fff;
`;
