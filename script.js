const navButtons = document.getElementById('navButtons');
const main = document.getElementById('main');

navButtons.addEventListener('click', e => {
  if (e.target.tagName === 'BUTTON') {
    const route = e.target.dataset.route;
    if (route) location.hash = route;
  }
});

window.addEventListener('hashchange', renderRoute);
window.addEventListener('load', renderRoute);

function setActiveNav(route) {
  navButtons.querySelectorAll('button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.route === route);
  });
}

function renderRoute() {
  const route = (location.hash || '#home').substring(1);
  setActiveNav(route);
  switch (route) {
    case 'home': renderHome(); break;
    case 'planner': renderPlanner(); break;
    case 'saved': renderSaved(); break;
    default: renderHome();
  }
}

function getSaved() {
  return JSON.parse(localStorage.getItem('trips') || '[]');
}

function setSaved(data) {
  localStorage.setItem('trips', JSON.stringify(data));
}

function renderHome() {
  main.innerHTML = `
    <section class="home-hero">
      <h1>Craft Unforgettable Itineraries</h1>
      <p>Generate itineraries and save your favorite trips in one place.</p>
      <button class="btn" onclick="location.hash='planner'">Start Planning</button>
    </section>
  `;
}

function renderPlanner() {
  main.innerHTML = `
    <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;">
      <form id="plannerForm" style="
        width:100%;
        max-width:400px;
        text-align:left;
        background:#eef6ff;
        padding:20px 24px;
        border-radius:12px;
        box-shadow:0 4px 16px rgba(0,0,0,0.05);
      ">
        <label>Destination 
          <input name="dest" required placeholder="Enter destination">
        </label>
        <label>Days 
          <input type="number" name="days" min="1" required placeholder="Enter number of days">
        </label>
        <label>Budget (₹)
          <input type="number" name="budget" required placeholder="Enter your total budget">
        </label>
        <label>Interests
          <select name="interests" multiple style="height:70px;">
            <option>Heritage & Culture</option>
            <option>Outdoors & Nature</option>
            <option>Food & Markets</option>
            <option>Adventure</option>
            <option>Spiritual</option>
          </select>
        </label>
        <div style="margin-top:18px; text-align:center;">
          <button type="submit" class="btn">Generate Itinerary</button>
        </div>
      </form>

      <div class="itinerary" id="itResult" style="margin-top:20px; width:100%; max-width:600px;"></div>

      <div class="panel" style="width:100%; max-width:600px; text-align:left;">
        <b>Map preview</b>
        <div class="map-box">
          <iframe id="mapFrame" src="about:blank" width="100%" height="100%" style="border:0"></iframe>
        </div>
      </div>
    </div>
  `;

  document.getElementById('plannerForm').onsubmit = e => {
    e.preventDefault();
    const formData = new FormData(e.target);
    let data = {
      dest: formData.get('dest'),
      days: Math.max(1, parseInt(formData.get('days')) || 3),
      budget: parseFloat(formData.get('budget')) || 0,
      interests: Array.from(e.target.interests.selectedOptions).map(o => o.value)
    };
    const plan = simulatedGenerate(data);
    showItinerary(plan);
    setMap(data.dest);
    window.lastPlan = plan;
  };
}

function simulatedGenerate({ dest, days, budget, interests }) {
  const pool = {
    "Heritage & Culture": ["Fort", "Palace", "Temple", "Bazaar"],
    "Outdoors & Nature": ["Lake", "Garden", "Hillwalk", "Sunset Point"],
    "Food & Markets": ["Food Street", "Tea House", "Night Market"],
    "Adventure": ["Zipline", "Hike", "Rafting"],
    "Spiritual": ["Main Temple", "Ashram", "Walking Tour"],
  };

  const totalActivities = days * 3;
  const perActivityBudget = budget / totalActivities;

  let itinerary = [];
  let totalEstimated = 0;
  let dayTotals = [];

  for (let d = 1; d <= days; d++) {
    let activities = [];
    let daySum = 0;
    for (let a = 0; a < 3; a++) {
      let cat = interests.length
        ? interests[(d + a) % interests.length]
        : Object.keys(pool)[(d + a) % Object.keys(pool).length];
      let title = pool[cat][(d + a) % pool[cat].length];
      let estCost = Math.max(100, Math.round(perActivityBudget * (0.8 + Math.random() * 0.4)));
      activities.push({ time: `${9 + a * 2}:00`, title, est_cost: estCost });
      daySum += estCost;
      totalEstimated += estCost;
    }
    itinerary.push({ day: d, items: activities });
    dayTotals.push(daySum);
  }

  if (totalEstimated > budget) {
    const ratio = budget / totalEstimated;
    totalEstimated = 0;
    dayTotals = [];
    itinerary.forEach(day => {
      let dsum = 0;
      day.items.forEach(item => {
        item.est_cost = Math.round(item.est_cost * ratio);
        totalEstimated += item.est_cost;
        dsum += item.est_cost;
      });
      dayTotals.push(dsum);
    });
  }

  const avgPerDay = Math.round(dayTotals.reduce((a, b) => a + b, 0) / dayTotals.length);
  return { destination: dest, days, budget, itinerary, estimatedCost: totalEstimated, perDay: avgPerDay };
}

function showItinerary(data) {
  const itResult = document.getElementById('itResult');
  itResult.innerHTML = `
    <div class="panel"><b>${data.destination}</b> — ${data.days} day(s)<br/>
    <span class="info">Budget: ₹${data.budget.toLocaleString()} • Est: ₹${data.estimatedCost.toLocaleString()} (₹${data.perDay.toLocaleString()}/day)</span></div>
    ${data.itinerary.map(day => `
      <div style="margin-bottom:10px;"><b>Day ${day.day}</b>
        <ul style="margin:6px 0;">
          ${day.items.map(it => `<li>${it.time} — ${it.title} <span style="color:#2563eb;">₹${it.est_cost}</span></li>`).join('')}
        </ul>
      </div>
    `).join('')}
    <button class="btn" onclick="saveTrip()">Save Trip</button>
    <button class="btn ghost" onclick="exportTrip()">Export</button>
  `;
}

function saveTrip() {
  if (!window.lastPlan) return alert('Generate an itinerary first');
  let trips = getSaved();
  trips.unshift({ id: Date.now(), name: `Trip to ${window.lastPlan.destination}`, createdAt: new Date().toISOString(), data: window.lastPlan });
  setSaved(trips);
  alert('Trip saved!');
}

function exportTrip() {
  if (!window.lastPlan) return alert('Generate an itinerary first');
  let blob = new Blob([JSON.stringify(window.lastPlan, null, 2)], { type: 'application/json' });
  let a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `trip_${window.lastPlan.destination.replace(/[^a-z0-9]/gi, '_')}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function renderSaved() {
  let trips = getSaved();
  main.innerHTML = `
    <div><b>Saved Trips</b> <button class="btn ghost" onclick="clearAll()">Clear all</button></div>
    <div class="saved-list">
      ${trips.length ? trips.map(t => `
        <div class="saved-item">
          <div><b>${t.name}</b><div class="info">${new Date(t.createdAt).toLocaleString()}</div></div>
          <div>
            <button class="btn ghost" onclick="loadSaved(${t.id})">Load</button>
            <button class="btn ghost" onclick="deleteSaved(${t.id})">Delete</button>
          </div>
        </div>
      `).join('') : '<div class="info">No saved trips</div>'}
    </div>
    <div class="itinerary" id="itResult"></div>
    <div class="panel">
      <b>Map preview</b>
      <div class="map-box"><iframe id="mapFrame" src="about:blank" width="100%" height="100%" style="border:0"></iframe></div>
    </div>
  `;
}

function loadSaved(id) {
  let trip = getSaved().find(t => t.id === id);
  if (!trip) return alert('Trip not found');
  window.lastPlan = trip.data;

  renderPlanner();

  setTimeout(() => {
    showItinerary(window.lastPlan);
    setMap(window.lastPlan.destination);
  }, 50);
}

function deleteSaved(id) {
  let trips = getSaved().filter(t => t.id !== id);
  setSaved(trips);
  alert('Deleted saved trip');
  renderSaved();
}

function clearAll() {
  if (confirm('Clear all saved trips?')) {
    localStorage.removeItem('trips');
    renderSaved();
  }
}

function setMap(destination) {
  const mapFrame = document.getElementById('mapFrame');
  mapFrame.src = `https://www.google.com/maps?q=${encodeURIComponent(destination)}&output=embed`;
}
