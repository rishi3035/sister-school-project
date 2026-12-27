// StudyBuddy AI Chatbot — Local TF-IDF + Cosine Similarity Intent Matcher
// Honest fallback below 0.25 similarity threshold

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "what", "who", "how", "why",
  "when", "where", "do", "does", "did", "can", "you", "me", "my", "to", "for",
  "of", "in", "on", "with", "and", "or", "give", "tell", "about", "please"
]);

const CONFIDENCE_THRESHOLD = 0.25;

let EXAMPLES = [
  { intent: "greeting", text: "hello hi hey good morning studybuddy", reply: "Hello! I am StudyBuddy, your offline Class IX intent-matching bot. Ask me about photosynthesis, energy formulas, Pythagoras theorem, or exam tips!" },
  { intent: "greeting", text: "good afternoon namaste hi there", reply: "Hi there! Ask me a Class IX science, math, or study question, or teach me a new example on the right." },
  { intent: "photosynthesis", text: "what is photosynthesis how do plants make food", reply: "Photosynthesis is the process where green plants use sunlight, water (H2O), and carbon dioxide (CO2) inside chlorophyll to make glucose and release oxygen." },
  { intent: "photosynthesis", text: "explain chlorophyll sunlight glucose oxygen plants", reply: "Chlorophyll absorbs sunlight energy so plants can convert CO2 and water into glucose (food) and oxygen." },
  { intent: "photosynthesis", text: "reaction equation for photosynthesis", reply: "6CO2 + 6H2O + sunlight -> C6H12O6 (glucose) + 6O2." },
  { intent: "energy_formula", text: "what is energy formula how to calculate kwh watts", reply: "Electrical energy is E = P × t. Multiply Power (in Watts) by Time (in hours) to get Watt-hours (Wh), then divide by 1,000 to get kilowatt-hours (kWh)." },
  { intent: "energy_formula", text: "explain power and energy units joules watt hours", reply: "Power (P) is measured in Watts (W). Energy (E) = P × t. 1 unit on an electricity bill equals 1 kWh = 1,000 Wh." },
  { intent: "energy_formula", text: "convert wh to kwh electricity bill", reply: "Divide Watt-hours (Wh) by 1,000 to get kWh. For example, a 100 W bulb running for 10 hours uses 1,000 Wh = 1 kWh." },
  { intent: "pythagoras", text: "what is pythagoras theorem right triangle formula", reply: "In a right-angled triangle, the square of the hypotenuse (c) equals the sum of the squares of the other two sides: a² + b² = c²." },
  { intent: "pythagoras", text: "hypotenuse base perpendicular a squared plus b squared", reply: "Pythagoras theorem: c = √(a² + b²), where c is the longest side opposite the 90° angle." },
  { intent: "pythagoras", text: "example of pythagorean triplet 3 4 5", reply: "A classic Pythagorean triplet is 3, 4, 5 because 3² + 4² = 9 + 16 = 25 = 5²." },
  { intent: "study_tips", text: "give me study tips how to prepare for exams focus", reply: "Try the 25-5 Pomodoro technique: study with zero distractions for 25 minutes, rest 5 minutes, and test yourself with active recall instead of just re-reading." },
  { intent: "study_tips", text: "pomodoro timetable revision memory tricks", reply: "Break chapters into 3 small goals, practice writing formulas from memory, and review mistakes before sleeping." },
  { intent: "study_tips", text: "how to score good marks in class 9 science math", reply: "Solve NCERT/textbook examples step by step, draw neat labelled diagrams, and check units (like Wh vs kWh) in every numerical." },
  { intent: "bot_identity", text: "how do you work are you chatgpt what ai model", reply: "I am NOT ChatGPT or an LLM. I am a lightweight local TF-IDF + Cosine Similarity matcher running in your browser with labelled examples." },
  { intent: "bot_identity", text: "are you connected to internet api key", reply: "No! I run 100% offline with zero API keys. If a question is outside my labelled examples, I honestly say I don't know." },
  { intent: "coding_ai", text: "what is machine learning supervised learning", reply: "Supervised learning trains a model on labelled examples (input + correct answer) so it can match or predict new inputs." },
  { intent: "coding_ai", text: "explain cosine similarity tf idf", reply: "TF-IDF gives rare important words higher weight, and Cosine Similarity measures how close two text vectors point (0 = unrelated, 1 = identical)." }
];

let model = null;

function tokenize(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOPWORDS.has(w));
}

function buildModel() {
  const N = EXAMPLES.length;
  const docFreq = {};
  const docsTokens = EXAMPLES.map(ex => {
    const tokens = tokenize(ex.text);
    const unique = new Set(tokens);
    unique.forEach(t => { docFreq[t] = (docFreq[t] || 0) + 1; });
    return tokens;
  });

  const idf = {};
  Object.keys(docFreq).forEach(term => {
    idf[term] = Math.log((N + 1) / (docFreq[term] + 1)) + 1;
  });

  const vectors = docsTokens.map(tokens => toTfIdfVector(tokens, idf));
  model = { idf, vectors };
  document.getElementById("exampleCount").textContent = `${EXAMPLES.length} examples`;
}

function toTfIdfVector(tokens, idf) {
  const tf = {};
  tokens.forEach(t => { tf[t] = (tf[t] || 0) + 1; });
  const vec = {};
  let normSq = 0;
  Object.entries(tf).forEach(([term, count]) => {
    const weight = count * (idf[term] || 1);
    vec[term] = weight;
    normSq += weight * weight;
  });
  const norm = Math.sqrt(normSq) || 1;
  Object.keys(vec).forEach(t => { vec[t] /= norm; });
  return vec;
}

function cosineSim(v1, v2) {
  let dot = 0;
  Object.keys(v1).forEach(t => {
    if (v2[t]) dot += v1[t] * v2[t];
  });
  return dot;
}

function matchQuery(query) {
  const tokens = tokenize(query);
  const qVec = toTfIdfVector(tokens, model.idf);
  let bestIdx = -1;
  let bestScore = 0;

  model.vectors.forEach((vec, i) => {
    const score = cosineSim(qVec, vec);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  });

  const matchedExample = bestIdx >= 0 ? EXAMPLES[bestIdx] : null;
  const isConfident = bestScore >= CONFIDENCE_THRESHOLD && matchedExample;

  const sharedTerms = matchedExample
    ? tokens.filter(t => matchedExample.text.toLowerCase().includes(t))
    : [];

  return { tokens, bestScore, matchedExample, isConfident, sharedTerms };
}

const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const brainDetails = document.getElementById("brainDetails");
const confPill = document.getElementById("confPill");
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

function appendMessage(sender, text, meta = "") {
  const div = document.createElement("div");
  div.className = `msg ${sender === "user" ? "msg-user" : "msg-bot"}`;
  div.textContent = text;
  if (meta) {
    const span = document.createElement("span");
    span.className = "msg-meta";
    span.textContent = meta;
    div.appendChild(span);
  }
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
  return div;
}

function handleUserMessage(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  appendMessage("user", trimmed);

  const typing = document.createElement("div");
  typing.className = "msg msg-bot";
  typing.innerHTML = `<div class="typing-dots" aria-label="Thinking"><span></span><span></span><span></span></div>`;
  chatLog.appendChild(typing);
  chatLog.scrollTop = chatLog.scrollHeight;

  const delay = document.body.classList.contains("paused") ? 0 : 280;
  setTimeout(() => {
    typing.remove();
    const res = matchQuery(trimmed);
    const pct = (res.bestScore * 100).toFixed(0);

    if (res.isConfident) {
      appendMessage("bot", res.matchedExample.reply, `Matched intent: ${res.matchedExample.intent} • Confidence: ${pct}%`);
      confPill.textContent = `${pct}% Match`;
    } else {
      appendMessage(
        "bot",
        `I'm not sure about that yet (best similarity: ${pct}%, below my 25% threshold). I only know my labelled Class IX examples and am not connected to the internet or an LLM. Try teaching me on the right!`,
        `Honest fallback • Confidence: ${pct}%`
      );
      confPill.textContent = `${pct}% (Fallback)`;
    }

    brainDetails.innerHTML = `
      <p><strong>Extracted Keywords:</strong></p>
      <div class="token-list">${res.tokens.length ? res.tokens.map(t => `<span class="token-chip">${t}</span>`).join("") : '<span class="muted">No meaningful keywords found</span>'}</div>
      <p><strong>Top Cosine Similarity:</strong> ${pct}% (Threshold: 25%)</p>
      <p><strong>Closest Training Example:</strong> ${res.matchedExample ? `"${res.matchedExample.text}" (${res.matchedExample.intent})` : "None"}</p>
      <p><strong>Shared Terms:</strong> ${res.sharedTerms.length ? res.sharedTerms.join(", ") : "None"}</p>
    `;
  }, delay);
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  handleUserMessage(chatInput.value);
  chatInput.value = "";
});

document.querySelectorAll(".chip-btn").forEach(btn => {
  btn.addEventListener("click", () => handleUserMessage(btn.dataset.q));
});

document.getElementById("trainForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const phrase = document.getElementById("newPhrase").value.trim();
  const reply = document.getElementById("newReply").value.trim();
  if (!phrase || !reply) return;

  EXAMPLES.push({ intent: "custom_student", text: phrase.toLowerCase(), reply });
  buildModel();
  document.getElementById("newPhrase").value = "";
  document.getElementById("newReply").value = "";
  document.getElementById("trainStatus").textContent = `Added example & retrained! Try asking "${phrase}".`;
});

buildModel();
appendMessage("bot", "Hi! I'm StudyBuddy, a local TF-IDF chatbot. Click a sample question below or type your own!", "Simulated local matcher • 18 labelled examples");
