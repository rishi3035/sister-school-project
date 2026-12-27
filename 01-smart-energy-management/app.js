// Smart Energy Management — Simulated Educational App
// Physics: E = P * t (Wh), kWh = Wh / 1000
// Local AI: 3-Nearest Neighbors (k=3) over 12 labelled illustrative room profiles

const TRAINING_EXAMPLES = [
  { name: "Eco Study Desk", kwh: 1.8, avgHours: 4.5, highLoadShare: 0.05, label: "Efficient", cutPct: 8 },
  { name: "LED Dorm Room", kwh: 2.4, avgHours: 5.0, highLoadShare: 0.10, label: "Efficient", cutPct: 10 },
  { name: "Minimalist Bedroom", kwh: 3.1, avgHours: 6.0, highLoadShare: 0.15, label: "Efficient", cutPct: 10 },
  { name: "Cool-Climate Living Room", kwh: 4.2, avgHours: 5.5, highLoadShare: 0.25, label: "Efficient", cutPct: 12 },
  { name: "Standard Study + Fan", kwh: 6.0, avgHours: 6.5, highLoadShare: 0.45, label: "Moderate", cutPct: 18 },
  { name: "Afternoon AC + PC", kwh: 7.8, avgHours: 6.0, highLoadShare: 0.62, label: "Moderate", cutPct: 20 },
  { name: "Evening Family Hall", kwh: 9.2, avgHours: 7.5, highLoadShare: 0.68, label: "Moderate", cutPct: 22 },
  { name: "Weekend Work-From-Home", kwh: 10.4, avgHours: 8.5, highLoadShare: 0.65, label: "Moderate", cutPct: 22 },
  { name: "All-Day Split AC", kwh: 14.5, avgHours: 9.5, highLoadShare: 0.82, label: "High-Waste", cutPct: 30 },
  { name: "AC + Geyser Peak", kwh: 17.8, avgHours: 8.0, highLoadShare: 0.88, label: "High-Waste", cutPct: 32 },
  { name: "Overnight Cooling + Standby", kwh: 20.5, avgHours: 11.0, highLoadShare: 0.85, label: "High-Waste", cutPct: 35 },
  { name: "Unattended Heavy Load", kwh: 23.0, avgHours: 12.0, highLoadShare: 0.90, label: "High-Waste", cutPct: 38 }
];

const INITIAL_APPLIANCES = [
  { id: "led", name: "LED Study Lamp & Room Lights", watts: 24, hours: 6, enabled: true, maxW: 120 },
  { id: "fan", name: "Ceiling Fan", watts: 75, hours: 8, enabled: true, maxW: 120 },
  { id: "pc", name: "Laptop / Study PC", watts: 120, hours: 4, enabled: true, maxW: 450 },
  { id: "ac", name: "Split Air Conditioner", watts: 1500, hours: 4, enabled: true, maxW: 2500 },
  { id: "geyser", name: "Electric Water Heater", watts: 2000, hours: 0.5, enabled: false, maxW: 3000 }
];

const PRESETS = {
  efficient: [
    { id: "led", watts: 18, hours: 5, enabled: true },
    { id: "fan", watts: 65, hours: 7, enabled: true },
    { id: "pc", watts: 65, hours: 3, enabled: true },
    { id: "ac", watts: 1500, hours: 1, enabled: false },
    { id: "geyser", watts: 2000, hours: 0.5, enabled: false }
  ],
  moderate: [
    { id: "led", watts: 24, hours: 6, enabled: true },
    { id: "fan", watts: 75, hours: 8, enabled: true },
    { id: "pc", watts: 150, hours: 5, enabled: true },
    { id: "ac", watts: 1500, hours: 4, enabled: true },
    { id: "geyser", watts: 2000, hours: 0.5, enabled: true }
  ],
  high: [
    { id: "led", watts: 40, hours: 10, enabled: true },
    { id: "fan", watts: 85, hours: 12, enabled: true },
    { id: "pc", watts: 250, hours: 8, enabled: true },
    { id: "ac", watts: 1800, hours: 9, enabled: true },
    { id: "geyser", watts: 2200, hours: 1.5, enabled: true }
  ]
};

let appliances = INITIAL_APPLIANCES.map(a => ({ ...a }));

const listEl = document.getElementById("applianceList");
const tariffEl = document.getElementById("tariffInput");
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

function renderAppliances() {
  listEl.innerHTML = "";
  appliances.forEach((app, idx) => {
    const wh = app.enabled ? app.watts * app.hours : 0;
    const row = document.createElement("div");
    row.className = "app-row";
    row.innerHTML = `
      <div class="app-top">
        <label class="app-check">
          <input type="checkbox" ${app.enabled ? "checked" : ""} data-idx="${idx}" data-field="enabled" />
          <span>${app.name}</span>
        </label>
        <span class="app-wh" id="wh-${app.id}">${wh.toFixed(0)} Wh (${(wh / 1000).toFixed(3)} kWh)</span>
      </div>
      <div class="app-controls">
        <div class="ctrl-group">
          <label for="w-${app.id}"><span>Power (P)</span><strong id="wval-${app.id}">${app.watts} W</strong></label>
          <input id="w-${app.id}" type="range" min="5" max="${app.maxW}" step="5" value="${app.watts}" data-idx="${idx}" data-field="watts" />
        </div>
        <div class="ctrl-group">
          <label for="h-${app.id}"><span>Time (t)</span><strong id="hval-${app.id}">${app.hours} h/day</strong></label>
          <input id="h-${app.id}" type="range" min="0" max="24" step="0.5" value="${app.hours}" data-idx="${idx}" data-field="hours" />
        </div>
      </div>
    `;
    listEl.appendChild(row);
  });
}

function classifyUsageKNN(kwh, avgHours, highLoadShare) {
  const scored = TRAINING_EXAMPLES.map(ex => {
    const dKwh = (kwh - ex.kwh) / 24;
    const dHrs = (avgHours - ex.avgHours) / 12;
    const dHigh = highLoadShare - ex.highLoadShare;
    const distance = Math.sqrt(dKwh * dKwh + dHrs * dHrs + dHigh * dHigh);
    return { ...ex, distance };
  }).sort((a, b) => a.distance - b.distance);

  const k3 = scored.slice(0, 3);
  const counts = {};
  k3.forEach(n => { counts[n.label] = (counts[n.label] || 0) + 1; });
  const predictedLabel = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const avgCutPct = k3.reduce((s, n) => s + n.cutPct, 0) / 3;

  return { predictedLabel, avgCutPct, neighbors: k3 };
}

function updateCalculations() {
  const tariff = Math.max(1, parseFloat(tariffEl.value) || 7);
  let totalWh = 0;
  let highLoadWh = 0;
  let activeCount = 0;
  let sumHours = 0;
  const parts = [];

  appliances.forEach(app => {
    const wh = app.enabled ? app.watts * app.hours : 0;
    const whLabel = document.getElementById(`wh-${app.id}`);
    if (whLabel) whLabel.textContent = `${wh.toFixed(0)} Wh (${(wh / 1000).toFixed(3)} kWh)`;
    if (app.enabled && app.hours > 0) {
      totalWh += wh;
      sumHours += app.hours;
      activeCount += 1;
      if (app.watts >= 500) highLoadWh += wh;
      parts.push(`${app.name.split(" ")[0]}: ${app.watts}W &times; ${app.hours}h = ${wh.toFixed(0)} Wh`);
    }
  });

  const totalKwh = totalWh / 1000;
  const monthlyKwh = totalKwh * 30;
  const monthlyCost = monthlyKwh * tariff;
  const avgHours = activeCount ? sumHours / activeCount : 0;
  const highLoadShare = totalWh > 0 ? highLoadWh / totalWh : 0;

  document.getElementById("totalWh").textContent = `${totalWh.toLocaleString("en-IN", { maximumFractionDigits: 0 })} Wh`;
  document.getElementById("totalKwh").textContent = `${totalKwh.toFixed(3)} kWh`;
  document.getElementById("monthlyCost").textContent = `₹${Math.round(monthlyCost).toLocaleString("en-IN")}`;
  document.getElementById("monthlyKwh").textContent = `${monthlyKwh.toFixed(1)} kWh / 30 days`;

  const meterWidth = Math.min(328, Math.max(8, (totalKwh / 25) * 328));
  document.getElementById("meterFill").setAttribute("width", meterWidth.toFixed(1));

  document.getElementById("formulaBreakdown").innerHTML = parts.length
    ? `<strong>E = P &times; t:</strong> ${parts.join(" + ")} = <strong>${totalWh.toFixed(0)} Wh</strong> (&divide; 1,000 = <strong>${totalKwh.toFixed(3)} kWh</strong>)`
    : `<strong>E = P &times; t:</strong> No active appliances selected (0 Wh = 0.000 kWh).`;

  const { predictedLabel, avgCutPct, neighbors } = classifyUsageKNN(totalKwh, avgHours, highLoadShare);
  const classTag = document.getElementById("classTag");
  classTag.textContent = predictedLabel;
  classTag.className = "class-tag " + (
    predictedLabel === "Efficient" ? "tag-efficient" :
    predictedLabel === "Moderate" ? "tag-moderate" : "tag-high"
  );

  const estSavedKwhDay = totalKwh * (avgCutPct / 100);
  const estSavedMonthKwh = estSavedKwhDay * 30;
  const estSavedCost = estSavedMonthKwh * tariff;

  document.getElementById("aiSummary").textContent =
    `Based on ${totalKwh.toFixed(2)} kWh/day and ${(highLoadShare * 100).toFixed(0)}% high-power appliance share, the 3-Nearest Neighbors model classifies this simulated profile as "${predictedLabel}".`;

  document.getElementById("savingsBox").innerHTML = totalKwh > 0
    ? `<strong>Explainable Savings Estimate:</strong> The 3 nearest labelled examples suggest a <strong>${avgCutPct.toFixed(1)}%</strong> realistic reduction (e.g., trimming high-wattage runtime or standby).<br>
       <code>${totalKwh.toFixed(2)} kWh/day &times; ${avgCutPct.toFixed(1)}% = ${estSavedKwhDay.toFixed(2)} kWh/day</code> &rarr; <strong>${estSavedMonthKwh.toFixed(1)} kWh/month</strong> (~₹${Math.round(estSavedCost).toLocaleString("en-IN")}/month saved).`
    : `Turn on at least one simulated appliance to compute an explainable savings estimate.`;

  const neighborList = document.getElementById("neighborList");
  neighborList.innerHTML = neighbors.map(n =>
    `<li><strong>${n.name}</strong> (${n.label}) — ${n.kwh} kWh/day, ${(n.highLoadShare * 100).toFixed(0)}% heavy load, distance = ${n.distance.toFixed(3)}</li>`
  ).join("");

  const barsEl = document.getElementById("shareBars");
  barsEl.innerHTML = appliances.map(app => {
    const kwh = app.enabled ? (app.watts * app.hours) / 1000 : 0;
    const pct = totalKwh > 0 ? (kwh / totalKwh) * 100 : 0;
    return `
      <div class="bar-row">
        <div class="bar-label"><span>${app.name}</span><span>${kwh.toFixed(2)} kWh (${pct.toFixed(0)}%)</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
      </div>
    `;
  }).join("");
}

listEl.addEventListener("input", (e) => {
  const idx = e.target.dataset.idx;
  const field = e.target.dataset.field;
  if (idx === undefined || !field) return;
  const app = appliances[Number(idx)];
  if (field === "enabled") {
    app.enabled = e.target.checked;
  } else {
    app[field] = parseFloat(e.target.value);
    const valEl = document.getElementById(`${field === "watts" ? "wval" : "hval"}-${app.id}`);
    if (valEl) valEl.textContent = field === "watts" ? `${app.watts} W` : `${app.hours} h/day`;
  }
  updateCalculations();
});

document.querySelectorAll(".chip-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const preset = PRESETS[btn.dataset.preset];
    if (!preset) return;
    preset.forEach(p => {
      const target = appliances.find(a => a.id === p.id);
      if (target) Object.assign(target, p);
    });
    renderAppliances();
    updateCalculations();
  });
});

tariffEl.addEventListener("input", updateCalculations);

renderAppliances();
updateCalculations();
