# Class IX AI-Based Coding Projects

A self-contained collection of **four interactive, explainable AI coding projects** designed for Class IX students to explore, compare, and choose one for their school project.

Everything runs locally on `localhost` using **plain HTML, CSS, and JavaScript**—no accounts, no API keys, no internet connection, and no external libraries required.

> **Important Note:** All inputs, sensors, predictions, and outputs in these projects are **simulated** for educational purposes. None of these apps connect to real hardware, cameras, smart meters, or traffic controllers.

---

## Included Projects

| # | Project | Folder | AI / Learning Method | Key Concept |
|---|---------|--------|----------------------|-------------|
| 1 | **Smart Energy Management** | `01-smart-energy-management/` | k-Nearest Neighbors ($k=3$) + Linear Savings Estimator | Calculates $E = P \times t$ (Wh & kWh) and estimates savings from labelled usage examples |
| 2 | **AI-Powered Chatbot** | `02-ai-powered-chatbot/` | TF-IDF Bag-of-Words + Cosine Similarity Intent Matcher | Matches student questions to labelled intent examples with an honest low-confidence fallback |
| 3 | **Waste Segregation** | `03-waste-segregation/` | k-Nearest Neighbors ($k=3$) Feature Classifier | Classifies simulated waste items using 5 physical features (no camera recognition) |
| 4 | **Intelligent Traffic Management** | `04-intelligent-traffic-management/` | Weighted Linear Priority Model + k-NN Traffic Snapshot Matcher | Simulates 4-way lane queues and explains suggested green-signal time allocation |

---

## How to Run Locally

### Option 1: Using Python (Built-in on macOS / Linux / Windows)
Open Terminal in this folder (`~/Documents/Skydive/Class-IX-AI-Projects`) and run:

```bash
python3 -m http.server 8090
```

Then open your browser to:
`http://localhost:8090/`

### Option 2: Using the included helper script (macOS / Linux)
```bash
chmod +x start.sh
./start.sh
```

---

## Accessibility & Reduced Motion
All four projects and the landing page support:
- Keyboard navigation (`Tab`, `Enter`, `Space`, arrow keys on sliders)
- Screen-reader friendly labels and live regions (`aria-live="polite"`)
- `prefers-reduced-motion: reduce` support to disable decorative animations automatically
