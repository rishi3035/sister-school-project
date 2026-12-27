// FlowGrid Traffic Simulator — Simulated 4-Way Queues + Priority Allocator + k-NN Snapshots

const SNAPSHOTS = [
  { name: "Quiet Midnight", ns: 2, ew: 2, level: "Low" },
  { name: "Early Morning", ns: 4, ew: 3, level: "Low" },
  { name: "Balanced Midday", ns: 6, ew: 6, level: "Moderate" },
  { name: "School Drop-off", ns: 9, ew: 5, level: "Moderate" },
  { name: "Market Cross-Traffic", ns: 5, ew: 9, level: "Moderate" },
  { name: "Normal Evening", ns: 8, ew: 7, level: "Moderate" },
  { name: "Morning N-S Rush", ns: 16, ew: 5, level: "High" },
  { name: "Highway Exit Surge", ns: 18, ew: 6, level: "High" },
  { name: "East-West Bottleneck", ns: 5, ew: 16, level: "High" },
  { name: "Stadium Dispersal", ns: 14, ew: 14, level: "Severe" },
  { name: "Rainy Hour Gridlock", ns: 18, ew: 16, level: "Severe" },
  { name: "Festival Peak", ns: 20, ew: 18, level: "Severe" }
];

const CYCLE_SEC = 60;
const MIN_GREEN = 15;
const MAX_GREEN = 45;

let queues = { N: 4, S: 5, E: 3, W: 2 };
let rates = { NS: 18, EW: 12 }; // vehicles per minute
let phase = "NS"; // "NS" or "EW"
let phaseElapsed = 0;
let autoRun = true;
let timerId = null;

const rateNS = document.getElementById("rateNS");
const rateEW = document.getElementById("rateEW");
const runBtn = document.getElementById("runBtn");
const stepBtn = document.getElementById("stepBtn");
const resetBtn = document.getElementById("resetBtn");
const motionToggle = document.getElementById("motionToggle");

if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.body.classList.add("paused");
  motionToggle.setAttribute("aria-pressed", "true");
  motionToggle.textContent = "Resume motion";
}
motionToggle.addEventListener("click", () => {
  const paused = document.body.classList.toggle("paused");
  motionToggle.setAttribute("aria-pressed", String(paused));
  motionToggle.textContent = paused ? "Resume motion" : "Pause motion";
});

function computeAllocation(nsQ, ewQ) {
  const total = nsQ + ewQ;
  let nsGreen = 30;
  if (total > 0) {
    nsGreen = Math.round((nsQ / total) * CYCLE_SEC);
    nsGreen = Math.max(MIN_GREEN, Math.min(MAX_GREEN, nsGreen));
  }
  const ewGreen = CYCLE_SEC - nsGreen;

  const ranked = SNAPSHOTS.map(s => {
    const d = Math.sqrt(Math.pow((nsQ - s.ns) / 20, 2) + Math.pow((ewQ - s.ew) / 20, 2));
    return { ...s, distance: d };
  }).sort((a, b) => a.distance - b.distance);

  const k3 = ranked.slice(0, 3);
  const counts = {};
  k3.forEach(n => { counts[n.level] = (counts[n.level] || 0) + 1; });
  const congLevel = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];

  return { nsGreen, ewGreen, congLevel, neighbors: k3 };
}

function drawIntersection() {
  const svg = document.getElementById("roadSvg");
  const nsColor = phase === "NS" ? "#0e9e81" : "#ef4444";
  const ewColor = phase === "EW" ? "#0e9e81" : "#ef4444";

  let out = [
    `<rect width="360" height="300" fill="#f7f8fa" rx="12"/>`,
    `<rect x="140" y="0" width="80" height="300" fill="#334155"/>`,
    `<rect x="0" y="110" width="360" height="80" fill="#334155"/>`,
    `<line x1="180" y1="0" x2="180" y2="110" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="6 6"/>`,
    `<line x1="180" y1="190" x2="180" y2="300" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="6 6"/>`,
    `<line x1="0" y1="150" x2="140" y2="150" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="6 6"/>`,
    `<line x1="220" y1="150" x2="360" y2="150" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="6 6"/>`,
    `<circle cx="132" cy="102" r="7" fill="${nsColor}"/>`,
    `<circle cx="228" cy="198" r="7" fill="${nsColor}"/>`,
    `<circle cx="228" cy="102" r="7" fill="${ewColor}"/>`,
    `<circle cx="132" cy="198" r="7" fill="${ewColor}"/>`
  ];

  // Draw queued vehicles (up to 8 visible per lane)
  const drawCars = (count, fn) => {
    const n = Math.min(8, Math.round(count));
    for (let i = 0; i < n; i++) out.push(fn(i));
  };

  drawCars(queues.N, i => `<rect x="152" y="${92 - i * 12}" width="16" height="9" rx="2" fill="#60a5fa"/>`);
  drawCars(queues.S, i => `<rect x="192" y="${199 + i * 12}" width="16" height="9" rx="2" fill="#60a5fa"/>`);
  drawCars(queues.W, i => `<rect x="${122 - i * 14}" y="158" width="11" height="16" rx="2" fill="#a78bfa"/>`);
  drawCars(queues.E, i => `<rect x="${227 + i * 14}" y="126" width="11" height="16" rx="2" fill="#a78bfa"/>`);

  out.push(`<text x="180" y="18" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="700">N (${Math.round(queues.N)})</text>`);
  out.push(`<text x="180" y="292" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="700">S (${Math.round(queues.S)})</text>`);
  out.push(`<text x="26" y="154" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="700">W (${Math.round(queues.W)})</text>`);
  out.push(`<text x="334" y="154" text-anchor="middle" font-size="11" fill="#ffffff" font-weight="700">E (${Math.round(queues.E)})</text>`);

  svg.innerHTML = out.join("");
}

function renderUI() {
  const nsQ = Math.round(queues.N + queues.S);
  const ewQ = Math.round(queues.E + queues.W);
  const { nsGreen, ewGreen, congLevel, neighbors } = computeAllocation(nsQ, ewQ);

  document.getElementById("qNS").textContent = `${nsQ} vehicles`;
  document.getElementById("qEW").textContent = `${ewQ} vehicles`;
  document.getElementById("congLabel").textContent = congLevel;

  const nsPct = Math.round((nsGreen / CYCLE_SEC) * 100);
  document.getElementById("barNS").style.width = `${nsPct}%`;
  document.getElementById("barEW").style.width = `${100 - nsPct}%`;
  document.getElementById("txtNS").textContent = `N-S Green: ${nsGreen}s`;
  document.getElementById("txtEW").textContent = `E-W Green: ${ewGreen}s`;

  const activeTarget = phase === "NS" ? nsGreen : ewGreen;
  document.getElementById("phasePill").textContent = `${phase} GREEN (${phaseElapsed}s / ${activeTarget}s)`;

  document.getElementById("allocExplain").innerHTML =
    `Formula: <code>${nsQ} / (${nsQ} + ${ewQ || 1}) &times; 60s</code> (clamped 15s–45s). ` +
    `Because N-S has <strong>${nsQ}</strong> queued vehicles vs. <strong>${ewQ}</strong> on E-W, ` +
    `the model suggests <strong>${nsGreen}s</strong> for N-S and <strong>${ewGreen}s</strong> for E-W.`;

  document.getElementById("neighborList").innerHTML = neighbors.map(n =>
    `<li><strong>${n.name}</strong> (${n.level}) — N-S: ${n.ns}, E-W: ${n.ew}, distance = ${n.distance.toFixed(3)}</li>`
  ).join("");

  drawIntersection();
}

function stepSim(seconds = 3) {
  const nsArr = (rates.NS / 60) * seconds;
  const ewArr = (rates.EW / 60) * seconds;
  queues.N = Math.min(20, queues.N + nsArr * 0.52);
  queues.S = Math.min(20, queues.S + nsArr * 0.48);
  queues.E = Math.min(20, queues.E + ewArr * 0.5);
  queues.W = Math.min(20, queues.W + ewArr * 0.5);

  const discharge = 0.65 * seconds;
  if (phase === "NS") {
    queues.N = Math.max(0, queues.N - discharge * 0.5);
    queues.S = Math.max(0, queues.S - discharge * 0.5);
  } else {
    queues.E = Math.max(0, queues.E - discharge * 0.5);
    queues.W = Math.max(0, queues.W - discharge * 0.5);
  }

  phaseElapsed += seconds;
  const { nsGreen, ewGreen } = computeAllocation(Math.round(queues.N + queues.S), Math.round(queues.E + queues.W));
  const limit = phase === "NS" ? nsGreen : ewGreen;
  if (phaseElapsed >= Math.round(limit / 2)) {
    phase = phase === "NS" ? "EW" : "NS";
    phaseElapsed = 0;
  }

  renderUI();
}

function startLoop() {
  if (timerId) clearInterval(timerId);
  timerId = setInterval(() => {
    if (autoRun) stepSim(3);
  }, 1500);
}

runBtn.addEventListener("click", () => {
  autoRun = !autoRun;
  runBtn.textContent = autoRun ? "Pause Auto-Sim" : "Resume Auto-Sim";
});

stepBtn.addEventListener("click", () => stepSim(3));
resetBtn.addEventListener("click", () => {
  queues = { N: 4, S: 5, E: 3, W: 2 };
  phase = "NS";
  phaseElapsed = 0;
  renderUI();
});

rateNS.addEventListener("input", () => {
  rates.NS = Number(rateNS.value);
  document.getElementById("valNS").textContent = `${rates.NS} veh/min`;
});
rateEW.addEventListener("input", () => {
  rates.EW = Number(rateEW.value);
  document.getElementById("valEW").textContent = `${rates.EW} veh/min`;
});

const PRESETS = {
  balanced: { ns: 16, ew: 16, q: { N: 4, S: 4, E: 4, W: 4 } },
  nsRush: { ns: 34, ew: 10, q: { N: 9, S: 8, E: 2, W: 2 } },
  ewRush: { ns: 10, ew: 34, q: { N: 2, S: 2, E: 9, W: 8 } }
};

document.querySelectorAll(".chip-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    rates.NS = p.ns;
    rates.EW = p.ew;
    rateNS.value = p.ns;
    rateEW.value = p.ew;
    document.getElementById("valNS").textContent = `${p.ns} veh/min`;
    document.getElementById("valEW").textContent = `${p.ew} veh/min`;
    queues = { ...p.q };
    phaseElapsed = 0;
    renderUI();
  });
});

renderUI();
startLoop();
