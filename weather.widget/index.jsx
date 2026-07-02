// Weather — collapsed glass card (shared renderer); click opens a big
// Discovery-style glass panel (v2) with the full forecast. Plus Jakarta Sans.
import { css, React } from "uebersicht";

const WDIR = "$HOME/Library/Application Support/Übersicht/widgets/weather.widget";
export const command = `bash '${WDIR}/fetch.sh'`;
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

const errLabel = {
  no_location: "Enable Location Services for CoreLocationCLI",
  no_grid: "NWS grid lookup failed (outside US?)",
  no_response: "NWS unreachable — VPN issue?",
  parse_failed: "Couldn't parse NWS response",
};

function Weather({ output }) {
  const rootRef = React.useRef(null);
  const cardRef = React.useRef(null);
  const panelRef = React.useRef(null);
  const [expanded, setExpanded] = React.useState(false);
  const expandedRef = React.useRef(false);
  expandedRef.current = expanded;

  // Both rects are drawn by the shared glass.widget renderer. getEl() is lazy,
  // so it's fine that the card/panel aren't mounted yet while this component
  // still shows the loading/error branch (the old per-widget canvas broke here:
  // its GL effect ran once against the not-yet-mounted canvas and gave up).
  React.useEffect(() => {
    const cardIt = { getEl: () => cardRef.current, radius: 22 };
    const panelIt = { getEl: () => (expandedRef.current ? panelRef.current : null), radius: 30 };
    (window.__glassRects = window.__glassRects || []).push(cardIt);
    (window.__glassModalRects = window.__glassModalRects || []).push(panelIt);
    return () => {
      let a = window.__glassRects, i = a.indexOf(cardIt); if (i >= 0) a.splice(i, 1);
      a = window.__glassModalRects; i = a.indexOf(panelIt); if (i >= 0) a.splice(i, 1);
    };
  }, []);

  // While the modal is open, lift this widget's root above the modal glass
  // canvas (10040) so the scrim dims every other widget beneath it.
  React.useEffect(() => {
    const root = rootRef.current && rootRef.current.parentElement; // Übersicht widget container
    if (root) root.style.zIndex = expanded ? "10050" : "";
    window.__glassBoost = performance.now() + 560; // > 520ms panel transition
  }, [expanded]);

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
    <div ref={rootRef}>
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

      {/* v2 modal — glass drawn by the shared renderer's modal layer */}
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
  position: fixed; inset: 0; pointer-events: none; z-index: 100; /* raised to 10050 while the modal is open (see Weather) */
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased; color: rgba(255,255,255,0.96); user-select: none;
`;

const cardCss = css`
  position: absolute; top: 24px; right: 24px;
  display: inline-flex; flex-direction: column;
  gap: 9px;
  padding: 14px 14px 12px;
  border-radius: 22px;
  width: 274px;
  pointer-events: auto; cursor: pointer;
  animation: weatherCardIn 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
  @keyframes weatherCardIn { from { opacity: 0; transform: translateY(-6px) scale(0.985); } to { opacity: 1; transform: none; } }
`;
const headRowCss = css` display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 2px 6px 0; `;
const locCss = css` min-width: 0; font-size: 11px; font-weight: 700; color: rgba(255,255,255,0.62); letter-spacing: 0.20em; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; `;
const hourLabelCss = css` font-size: 11px; font-weight: 600; color: rgba(255,255,255,0.62); padding: 3px 9px; border-radius: 100px; background: rgba(255,255,255,0.10); border: 0.5px solid rgba(255,255,255,0.22); flex: 0 0 auto; `;
const mainCss = css` display: flex; align-items: center; gap: 11px; padding: 9px 10px; border-radius: 15px; background: rgba(255,255,255,0.02); border: 0.5px solid rgba(255,255,255,0.07); box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.06); `;
const iconCss = css` width: 46px; height: 46px; flex: 0 0 auto; border-radius: 50%; display: grid; place-items: center; font-size: 24px; line-height: 1; background: rgba(255,255,255,0.12); border: 0.5px solid rgba(255,255,255,0.20); box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.35), 0 1px 3px rgba(0,0,0,0.2); `;
const tempCss = css` font-size: 40px; font-weight: 750; letter-spacing: 0; line-height: 0.95; text-shadow: 0 1px 2px rgba(0,0,0,0.25); `;
const tempUnitCss = css` font-size: 16px; font-weight: 650; color: rgba(255,255,255,0.50); margin-left: 3px; letter-spacing: 0; `;
const condCss = css` font-size: 11.5px; font-weight: 500; color: rgba(255,255,255,0.48); margin-top: 4px; letter-spacing: 0; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; `;
const statsRowCss = css` display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; `;
const statCss = css` min-width: 0; display: flex; flex-direction: column; gap: 2px; padding: 7px 8px; border-radius: 12px; background: rgba(255,255,255,0.018); border: 0.5px solid rgba(255,255,255,0.06); box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.05);
  & .l { font-size: 8px; font-weight: 700; color: rgba(255,255,255,0.42); text-transform: uppercase; letter-spacing: 0.10em; }
  & .v { font-size: 11.5px; font-weight: 650; letter-spacing: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } `;
const rainBannerCss = css` padding: 9px 11px; border-radius: 14px; background: rgba(120,180,255,0.14); border: 0.5px solid rgba(255,255,255,0.16); font-size: 11px; font-weight: 650; display: flex; align-items: center; gap: 6px; color: rgba(255,255,255,0.78); `;

// modal
// Transparent click-to-close catcher only; the backdrop dim is painted by the shared renderer's modal layer.
const scrimCss = css` position: fixed; inset: 0; z-index: 2; pointer-events: none; `;
const scrimOnCss = css` position: fixed; inset: 0; z-index: 2; pointer-events: auto; `;
const panelBase = `
  position: fixed; left: 50%; top: 50%; width: min(680px, 82vw); max-height: 76vh; z-index: 4; color: rgba(255,255,255,0.96);
  display: flex; flex-direction: column; padding: 26px 30px 24px; transform-origin: 80% 20%; overflow-y: auto; /* zoom from the top-right card */
  transition: transform .52s cubic-bezier(0.32, 0.72, 0, 1), opacity .34s ease;
`;
const panelCss = css` ${panelBase} transform: translate(-50%, -50%) scale(0.92); opacity: 0; pointer-events: none; `;
const panelOnCss = css` ${panelBase} transform: translate(-50%, -50%) scale(1); opacity: 1; pointer-events: auto; `;
const pheadCss = css` display: flex; align-items: baseline; justify-content: space-between; padding-bottom: 16px; margin-bottom: 18px; border-bottom: 0.5px solid rgba(255,255,255,0.12); `;
const ptitleCss = css` font-size: 26px; font-weight: 700; letter-spacing: 0; text-shadow: 0 1px 4px rgba(0,0,0,0.3); `;
const psubCss = css` font-size: 12px; font-weight: 500; color: rgba(255,255,255,0.40); margin-left: 12px; `;
const closeCss = css` font-size: 12px; font-weight: 600; letter-spacing: 0.04em; color: rgba(255,255,255,0.62); cursor: pointer; padding: 7px 15px; border-radius: 100px; background: rgba(255,255,255,0.08); border: 0.5px solid rgba(255,255,255,0.18); transition: background .2s ease; &:hover { background: rgba(255,255,255,0.16); } `;
const curRowCss = css` display: flex; align-items: center; gap: 20px; margin-bottom: 18px; `;
const bigIconCss = css` font-size: 76px; line-height: 1; filter: drop-shadow(0 3px 8px rgba(0,0,0,0.4)); `;
const bigTempCss = css` font-size: 76px; font-weight: 750; letter-spacing: 0; line-height: 1; `;
const bigUnitCss = css` font-size: 26px; font-weight: 700; color: rgba(255,255,255,0.55); margin-left: 4px; `;
const curStatsCss = css` margin-left: auto; display: flex; flex-direction: column; gap: 8px;
  & > div { display: flex; justify-content: space-between; gap: 18px; }
  & .l { font-size: 11px; font-weight: 600; color: rgba(255,255,255,0.48); text-transform: uppercase; letter-spacing: 0.08em; }
  & .v { font-size: 13px; font-weight: 650; } `;
const hSecCss = css` font-size: 11px; font-weight: 700; letter-spacing: 0.13em; text-transform: uppercase; color: rgba(255,255,255,0.62); margin-bottom: 12px; `;
const hGridCss = css` display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; `;
const hCellCss = css`
  text-align: center; padding: 12px 4px; border-radius: 14px;
  background: rgba(255,255,255,0.05); border: 0.5px solid rgba(255,255,255,0.10); box-shadow: inset 0 0.5px 0 rgba(255,255,255,0.12);
  & .h { font-size: 10px; font-weight: 700; color: rgba(255,255,255,0.48); margin-bottom: 6px; }
  & .e { font-size: 22px; line-height: 1; margin-bottom: 5px; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.35)); }
  & .t { font-size: 14px; font-weight: 650; letter-spacing: 0; }
  & .p { font-size: 9px; font-weight: 700; margin-top: 3px; color: #9cc8ff; height: 11px; } `;
const errCss = css`
  position: absolute; top: 24px; right: 24px; pointer-events: auto;
  padding: 16px 20px; border-radius: 22px;
  background: rgba(255, 80, 80, 0.18); border: 1px solid rgba(255, 255, 255, 0.32);
  backdrop-filter: blur(22px) saturate(1.2); -webkit-backdrop-filter: blur(22px) saturate(1.2);
  font-size: 12px; font-weight: 600; max-width: 280px; line-height: 1.45; color: #fff;
`;
