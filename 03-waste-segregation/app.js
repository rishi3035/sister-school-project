// EcoSort Waste Segregation — 3-Nearest Neighbors (k=3) over 5 Simulated Physical Features

const FEATURES = [
  { key: "moisture", label: "Moisture Content", hint: "0 = bone dry, 100 = wet food/leaves" },
  { key: "metallic", label: "Metallic / Circuit Cue", hint: "0 = none, 100 = metal/battery/PCB" },
  { key: "rigidity", label: "Rigidity / Hardness", hint: "0 = soft/flexible, 100 = hard/rigid" },
  { key: "biodeg", label: "Biodegradability", hint: "0 = persists centuries, 100 = composts fast" },
  { key: "recyclable", label: "Recyclable Material Score", hint: "0 = contaminated/mixed, 100 = clean paper/PET/alu" }
];

const BIN_COLORS = {
  "Wet Organic": "#0e9e81",
  "Dry Recyclable": "#245cd2",
  "E-Waste / Hazardous": "#be500d",
  "Non-Recyclable": "#51535a"
};

const TRAINING_ITEMS = [
  { name: "Banana Peel", bin: "Wet Organic", moisture: 85, metallic: 0, rigidity: 15, biodeg: 95, recyclable: 5 },
  { name: "Vegetable Scraps", bin: "Wet Organic", moisture: 80, metallic: 0, rigidity: 20, biodeg: 92, recyclable: 5 },
  { name: "Used Tea Leaves", bin: "Wet Organic", moisture: 90, metallic: 0, rigidity: 5, biodeg: 95, recyclable: 0 },
  { name: "Leftover Cooked Rice", bin: "Wet Organic", moisture: 75, metallic: 0, rigidity: 10, biodeg: 90, recyclable: 0 },

  { name: "Clean PET Bottle", bin: "Dry Recyclable", moisture: 5, metallic: 5, rigidity: 65, biodeg: 5, recyclable: 95 },
  { name: "Cardboard Box", bin: "Dry Recyclable", moisture: 10, metallic: 0, rigidity: 60, biodeg: 70, recyclable: 90 },
  { name: "Aluminum Soda Can", bin: "Dry Recyclable", moisture: 5, metallic: 90, rigidity: 75, biodeg: 0, recyclable: 95 },
  { name: "Glass Jam Jar", bin: "Dry Recyclable", moisture: 5, metallic: 0, rigidity: 95, biodeg: 0, recyclable: 90 },

  { name: "Old Phone Battery", bin: "E-Waste / Hazardous", moisture: 0, metallic: 95, rigidity: 90, biodeg: 0, recyclable: 20 },
  { name: "Broken USB Charger", bin: "E-Waste / Hazardous", moisture: 0, metallic: 85, rigidity: 85, biodeg: 0, recyclable: 15 },
  { name: "LED Bulb Circuit", bin: "E-Waste / Hazardous", moisture: 0, metallic: 80, rigidity: 80, biodeg: 0, recyclable: 15 },
  { name: "Expired AA Cell", bin: "E-Waste / Hazardous", moisture: 5, metallic: 95, rigidity: 95, biodeg: 0, recyclable: 10 },

  { name: "Soiled Paper Tissue", bin: "Non-Recyclable", moisture: 45, metallic: 0, rigidity: 10, biodeg: 55, recyclable: 5 },
  { name: "Multi-Layer Chip Wrapper", bin: "Non-Recyclable", moisture: 5, metallic: 25, rigidity: 20, biodeg: 0, recyclable: 10 },
  { name: "Broken Ceramic Cup", bin: "Non-Recyclable", moisture: 5, metallic: 0, rigidity: 95, biodeg: 0, recyclable: 5 },
  { name: "Foam Takeout Tray", bin: "Non-Recyclable", moisture: 15, metallic: 0, rigidity: 35, biodeg: 0, recyclable: 5 }
];

const PRESETS = {
  banana: { moisture: 82, metallic: 0, rigidity: 15, biodeg: 94, recyclable: 5 },
  bottle: { moisture: 5, metallic: 5, rigidity: 65, biodeg: 5, recyclable: 92 },
  battery: { moisture: 0, metallic: 92, rigidity: 90, biodeg: 0, recyclable: 15 },
  wrapper: { moisture: 8, metallic: 22, rigidity: 18, biodeg: 2, recyclable: 10 }
};

let current = { ...PRESETS.banana };

const sliderList = document.getElementById("sliderList");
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

function renderSliders() {
  sliderList.innerHTML = "";
  FEATURES.forEach(f => {
    const div = document.createElement("div");
    div.className = "slider-card";
    div.innerHTML = `
      <label for="feat-${f.key}">
        <span>${f.label}</span>
        <span id="val-${f.key}">${current[f.key]}%</span>
      </label>
      <input id="feat-${f.key}" type="range" min="0" max="100" step="1" value="${current[f.key]}" data-key="${f.key}" />
      <span class="slider-hint">${f.hint}</span>
    `;
    sliderList.appendChild(div);
  });
}

function classifyKNN() {
  const ranked = TRAINING_ITEMS.map(item => {
    let sumSq = 0;
    FEATURES.forEach(f => {
      const diff = (current[f.key] - item[f.key]) / 100;
      sumSq += diff * diff;
    });
    return { ...item, distance: Math.sqrt(sumSq) };
  }).sort((a, b) => a.distance - b.distance);

  const k3 = ranked.slice(0, 3);
  const votes = {};
  k3.forEach(n => { votes[n.bin] = (votes[n.bin] || 0) + 1; });
  const winner = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
  return { winner, votes, neighbors: k3 };
}

function renderMap(neighbors) {
  const svg = document.getElementById("featureMap");
  const padL = 36, padR = 16, padT = 16, padB = 28;
  const w = 360 - padL - padR;
  const h = 220 - padT - padB;

  const toX = m => padL + (m / 100) * w;
  const toY = b => padT + h - (b / 100) * h;

  let parts = [
    `<rect x="${padL}" y="${padT}" width="${w}" height="${h}" fill="#f7f8fa" stroke="#e4e5e8" rx="8"/>`,
    `<text x="${padL + w / 2}" y="212" text-anchor="middle" font-size="10" fill="#6b6b70" font-weight="600">Simulated Moisture Content (%)</text>`,
    `<text x="12" y="${padT + h / 2}" text-anchor="middle" font-size="10" fill="#6b6b70" font-weight="600" transform="rotate(-90 12 ${padT + h / 2})">Biodegradability (%)</text>`
  ];

  const ux = toX(current.moisture);
  const uy = toY(current.biodeg);

  neighbors.forEach(n => {
    parts.push(`<line x1="${ux}" y1="${uy}" x2="${toX(n.moisture)}" y2="${toY(n.biodeg)}" stroke="#121214" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.65"/>`);
  });

  TRAINING_ITEMS.forEach(item => {
    const cx = toX(item.moisture);
    const cy = toY(item.biodeg);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="5" fill="${BIN_COLORS[item.bin]}" opacity="0.85"><title>${item.name} (${item.bin})</title></circle>`);
  });

  parts.push(`<circle cx="${ux}" cy="${uy}" r="8" fill="none" stroke="#121214" stroke-width="2.2"/>`);
  parts.push(`<circle cx="${ux}" cy="${uy}" r="3.5" fill="#f66b11"/>`);

  svg.innerHTML = parts.join("");
}

function updatePrediction() {
  const { winner, votes, neighbors } = classifyKNN();

  document.querySelectorAll(".bin-card").forEach(card => {
    card.classList.toggle("active", card.dataset.bin === winner);
  });

  document.getElementById("predConf").textContent = `${votes[winner]}/3 Neighbors`;

  document.getElementById("explainBox").innerHTML =
    `<strong>Simulated Prediction: ${winner}</strong> (${votes[winner]} of 3 nearest labelled examples). ` +
    `Your simulated item has <strong>${current.moisture}% moisture</strong>, <strong>${current.metallic}% metallic cue</strong>, ` +
    `<strong>${current.biodeg}% biodegradability</strong>, and <strong>${current.recyclable}% recyclability</strong>.`;

  document.getElementById("neighborList").innerHTML = neighbors.map(n =>
    `<li><strong>${n.name}</strong> &rarr; <em>${n.bin}</em> (5D distance = ${n.distance.toFixed(3)})</li>`
  ).join("");

  renderMap(neighbors);
}

sliderList.addEventListener("input", (e) => {
  const key = e.target.dataset.key;
  if (!key) return;
  current[key] = Number(e.target.value);
  document.getElementById(`val-${key}`).textContent = `${current[key]}%`;
  updatePrediction();
});

document.querySelectorAll(".chip-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    current = { ...p };
    renderSliders();
    updatePrediction();
  });
});

renderSliders();
updatePrediction();
