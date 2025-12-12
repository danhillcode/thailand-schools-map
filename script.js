// Initialize map
const map = L.map("map", {
  center: [13.7563, 100.5018],
  zoom: 6,
  scrollWheelZoom: true,
});

let constellationLayer = null;
let constellationVisible = false;
let overlayToggleButton = null;

const majorCities = {
  Bangkok: { name: "Bangkok", lat: 13.7563, lng: 100.5018 },
  "Chiang Mai": { name: "Chiang Mai", lat: 18.7883, lng: 98.9853 },
  Pattaya: { name: "Pattaya", lat: 12.9236, lng: 100.8825 },
  Rayong: { name: "Rayong", lat: 12.6829, lng: 101.258 },
  Phuket: { name: "Phuket", lat: 7.8804, lng: 98.3923 }
};

// Add tile layer with a playful neon style (attribution removed)
L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
  attribution: false,
  maxZoom: 19,
}).addTo(map);

// Remove attribution control completely
map.attributionControl.remove();

// Create a marker cluster group for better performance
const markers = L.markerClusterGroup({
  chunkedLoading: true,
  spiderfyOnMaxZoom: true,
  showCoverageOnHover: false,
  zoomToBoundsOnClick: true,
});

const overlayControl = L.control({ position: 'topright' });
overlayControl.onAdd = function () {
  const container = L.DomUtil.create('div', 'overlay-control');
  overlayToggleButton = L.DomUtil.create('button', 'control-btn', container);
  overlayToggleButton.type = 'button';
  overlayToggleButton.textContent = 'Show Connections';
  overlayToggleButton.disabled = true;
  overlayToggleButton.addEventListener('click', (event) => {
    event.preventDefault();
    toggleConstellation();
  });
  L.DomEvent.disableClickPropagation(container);
  return container;
};
overlayControl.addTo(map);

// Create a marker cluster group for job postings
// const jobMarkers = L.markerClusterGroup({
//   chunkedLoading: true,
//   spiderfyOnMaxZoom: true,
//   showCoverageOnHover: false,
//   zoomToBoundsOnClick: true,
// });

// Custom icon for schools
const schoolIcon = L.divIcon({
  className: 'school-marker',
  html: `
    <div class="smiley-wrapper">
      <div class="smiley-face">
        <span class="smiley-eye left-eye"></span>
        <span class="smiley-eye right-eye"></span>
        <span class="smiley-mouth"></span>
      </div>
      <div class="smiley-shadow"></div>
    </div>
  `,
  iconSize: [60, 60],
  iconAnchor: [30, 45],
});

const pulseIcon = L.divIcon({
  className: 'pulse-marker',
  html: '<span class="pulse-dot"></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const cityIcon = L.divIcon({
  className: 'city-marker',
  html: '<div class="city-node"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

// Custom pink icon for job postings
// const jobIcon = L.divIcon({
//   className: 'job-marker',
//   html: '<div class="marker-pin-pink"></div>',
//   iconSize: [20, 20],
//   iconAnchor: [10, 20],
// });

async function loadSchools() {
  try {
    const response = await fetch("data/international_schools.json");
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const schools = await response.json();
    renderSchools(schools);
    renderCityConnections(schools);
  } catch (error) {
    console.error("Unable to load thailand_international_schools.json", error);
    showError("Failed to load school data. Please check the console for details.");
  }
}

// Store pending school data for email capture
let pendingSchoolData = null;
let pendingMarker = null;

// Check if email is already stored
function getStoredEmail() {
  return localStorage.getItem('userEmail');
}

// Store email
function storeEmail(email) {
  localStorage.setItem('userEmail', email);
  // Send email to Google Sheet
  logEmailToSheet(email);
}

function storeTeacherProfile(profile) {
  const enrichedProfile = {
    ...profile,
    timestamp: new Date().toISOString()
  };
  localStorage.setItem('teacherProfile', JSON.stringify(enrichedProfile));
  logTeacherProfileToSheet(enrichedProfile);
}

// Log email to Google Sheet
async function logEmailToSheet(email) {
  const webhookURL = 'https://script.google.com/macros/s/AKfycbw9_DvYfG2Ul-WjBNH61BLtDpDa8ZYkc1WW0tJHW2FkTIBkI_Hq-9FyE7g9kh0qKwO-/exec';

  try {
    await fetch(webhookURL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'email',
        email: email,
        timestamp: new Date().toISOString()
      })
    });
  } catch (error) {
    console.log('Email logging failed:', error);
    // Fail silently - don't interrupt user experience
  }
}

async function logTeacherProfileToSheet(profile) {
  const webhookURL = 'https://script.google.com/macros/s/AKfycbw9_DvYfG2Ul-WjBNH61BLtDpDa8ZYkc1WW0tJHW2FkTIBkI_Hq-9FyE7g9kh0qKwO-/exec';

  try {
    await fetch(webhookURL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'teacher_profile',
        timestamp: new Date().toISOString(),
        ...profile
      })
    });
  } catch (error) {
    console.log('Teacher profile logging failed:', error);
  }
}

// Show email capture modal
function showEmailCapture(school, marker) {
  pendingSchoolData = school;
  pendingMarker = marker;
  
  const emailModal = document.createElement('div');
  emailModal.className = 'email-modal';
  emailModal.innerHTML = `
    <div class="email-modal-content">
      <h2>Unlock the school map</h2>
      <p>Share a couple of details so we can keep the map free for teachers like you.</p>
      <form id="email-form" class="email-form">
        <div class="form-grid">
          <label class="form-field">
            <span>Your name</span>
            <input 
              type="text" 
              id="teacher-name" 
              placeholder="e.g. A. Smith" 
              required
              autofocus
            />
          </label>
          <label class="form-field">
            <span>Best contact email</span>
            <input 
              type="email" 
              id="email-input" 
              placeholder="name@gmail.com" 
              required
            />
          </label>
          <label class="form-field">
            <span>Your role</span>
            <select id="teacher-role" required>
              <option value="">Choose one</option>
              <option>Primary teacher</option>
              <option>Secondary teacher</option>
              <option>Head of department</option>
              <option>SLT / Principal</option>
              <option>Edtech / Innovation lead</option>
              <option>Other</option>
            </select>
          </label>
          <label class="form-field">
            <span>School / organisation</span>
            <input 
              type="text" 
              id="teacher-school" 
              placeholder="Current school name" 
              required
            />
          </label>
        </div>
        <label class="form-field">
          <span>What are you hoping to improve this year?</span>
          <textarea 
            id="teacher-priority" 
            rows="3" 
            placeholder="e.g. Boost IGCSE science results, introduce AI literacy..." 
            required
          ></textarea>
        </label>
        <label class="form-field">
          <span>When would you like support?</span>
          <select id="teacher-timeline" required>
            <option value="">Select a timeframe</option>
            <option>Immediately</option>
            <option>This term</option>
            <option>This school year</option>
            <option>Just exploring options</option>
          </select>
        </label>
        <label class="checkbox-field">
          <input type="checkbox" id="teacher-updates" checked />
          <span>Send me curriculum + AI resources when they drop.</span>
        </label>
        <div class="email-form-buttons">
          <button type="submit" class="btn-submit">Continue</button>
          <button type="button" class="btn-cancel" onclick="this.closest('.email-modal').remove()">Cancel</button>
        </div>
        <p class="privacy-hint">We only use this to tailor future resources. No spam and you can opt out anytime.</p>
      </form>
    </div>
  `;
  
  document.body.appendChild(emailModal);
  
  // Focus on input
  setTimeout(() => {
    const nameInput = document.getElementById('teacher-name');
    if (nameInput) {
      nameInput.focus();
    }
  }, 100);
  
  // Handle form submission
  document.getElementById('email-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('email-input').value.trim();
    const name = document.getElementById('teacher-name').value.trim();
    const role = document.getElementById('teacher-role').value;
    const schoolName = document.getElementById('teacher-school').value.trim();
    const priority = document.getElementById('teacher-priority').value.trim();
    const timeline = document.getElementById('teacher-timeline').value;
    const wantsUpdates = document.getElementById('teacher-updates').checked;
    
    if (!name || !role || !schoolName || !priority || !timeline) {
      alert('Please complete every field so we can personalise resources.');
      return;
    }

    if (email && isValidEmail(email)) {
      const profile = {
        name,
        email,
        role,
        organisation: schoolName,
        priority,
        timeline,
        wantsUpdates
      };

      storeEmail(email);
      storeTeacherProfile(profile);
      emailModal.remove();
      showSchoolPopup(pendingSchoolData, pendingMarker);
      pendingSchoolData = null;
      pendingMarker = null;
    } else {
      alert('Please enter a valid email address');
    }
  });
}

// Validate email
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Show school popup after email capture
function showSchoolPopup(school, marker) {
  const schoolName = school?.name || "Unknown School";
  const safeSchoolName = encodeURIComponent(schoolName);

  const popupContent = `
    <div class="school-popup" data-school="${safeSchoolName}">
      <h3>${schoolName}</h3>
      <p class="cta-text subtle">Thanks for sharing your details — explore the school info below.</p>
      <div class="school-details">
        ${school.city ? `<p class="province"><strong>City/Region:</strong> ${school.city}</p>` : ""}
        ${school.curriculum ? `<p class="address"><strong>Curriculum:</strong> ${school.curriculum}</p>` : ""}
        ${school.website ? `<a href="${school.website}" target="_blank" class="review-link">Visit Website →</a>` : ""}
      </div>
    </div>
  `;

  marker
    .bindPopup(popupContent, {
      maxWidth: 320,
      className: "school-popup-container",
    })
    .openPopup();
}

function renderSchools(schools) {
  schools.forEach(school => {
    if (school.lat && school.lng) {
      const marker = L.marker([school.lat, school.lng], {
        icon: schoolIcon
      });
      
      // Handle marker click - check for email first
      marker.on('click', () => {
        const storedEmail = getStoredEmail();
        if (storedEmail) {
          // Email already stored, show popup directly
          showSchoolPopup(school, marker);
        } else {
          // Need to capture email first
          showEmailCapture(school, marker);
        }
      });
      
      markers.addLayer(marker);
    }
  });
  
  map.addLayer(markers);
}

function renderCityConnections(schools) {
  if (constellationLayer) {
    if (map.hasLayer(constellationLayer)) {
      map.removeLayer(constellationLayer);
    }
    constellationLayer = null;
  }

  const cityMarkers = {};
  const elements = [];
  const cityList = Object.values(majorCities);

  schools.forEach((school) => {
    if (!school.lat || !school.lng || !school.city) return;
    const cityData = majorCities[school.city];
    if (!cityData) return;

    const schoolPoint = L.latLng(school.lat, school.lng);
    const cityPoint = L.latLng(cityData.lat, cityData.lng);
    const distanceKm = haversineDistance(schoolPoint, cityPoint);
    const travelTime = formatTravelTime(distanceKm);

    const secondaryCity = findNearestCity(cityList, schoolPoint, cityData.name);

    const line = L.polyline([cityPoint, schoolPoint], {
      color: '#ff9ac4',
      weight: 2,
      opacity: 0.5,
      dashArray: '8 8',
      pane: 'overlayPane',
    });

    const midLat = (cityPoint.lat + schoolPoint.lat) / 2;
    const midLng = (cityPoint.lng + schoolPoint.lng) / 2;
    const label = L.marker([midLat, midLng], {
      icon: L.divIcon({
        className: 'connection-label',
        html: `<span>${cityData.name} · ${travelTime}</span>`,
      }),
      interactive: false,
      keyboard: false,
    });

    elements.push(line, label);

    if (secondaryCity) {
      const secondaryPoint = L.latLng(secondaryCity.lat, secondaryCity.lng);
      const secondaryDistance = haversineDistance(schoolPoint, secondaryPoint);
      const secondaryTime = formatTravelTime(secondaryDistance);

      const secondaryLine = L.polyline([secondaryPoint, schoolPoint], {
        color: '#8be9fd',
        weight: 2,
        opacity: 0.45,
        dashArray: '4 12',
        pane: 'overlayPane',
      });

      const secMidLat = (secondaryPoint.lat + schoolPoint.lat) / 2;
      const secMidLng = (secondaryPoint.lng + schoolPoint.lng) / 2;
      const secondaryLabel = L.marker([secMidLat, secMidLng], {
        icon: L.divIcon({
          className: 'connection-label secondary',
          html: `<span>${secondaryCity.name} · ${secondaryTime}</span>`,
        }),
        interactive: false,
        keyboard: false,
      });

      elements.push(secondaryLine, secondaryLabel);
    }

    if (!cityMarkers[cityData.name]) {
      cityMarkers[cityData.name] = L.marker([cityPoint.lat, cityPoint.lng], {
        icon: cityIcon,
        interactive: false,
      });
      elements.push(cityMarkers[cityData.name]);
    }

    if (secondaryCity && !cityMarkers[secondaryCity.name]) {
      cityMarkers[secondaryCity.name] = L.marker([secondaryCity.lat, secondaryCity.lng], {
        icon: cityIcon,
        interactive: false,
      });
      elements.push(cityMarkers[secondaryCity.name]);
    }
  });

  if (!elements.length) {
    if (overlayToggleButton) overlayToggleButton.disabled = true;
    return;
  }

  constellationLayer = L.layerGroup(elements);
  overlayToggleButton.disabled = false;
  overlayToggleButton.textContent = constellationVisible ? 'Hide Connections' : 'Show Connections';

  if (constellationVisible) {
    constellationLayer.addTo(map);
  }
}

function toggleConstellation() {
  if (!constellationLayer) return;

  constellationVisible = !constellationVisible;
  if (constellationVisible) {
    constellationLayer.addTo(map);
    if (overlayToggleButton) overlayToggleButton.textContent = 'Hide Connections';
  } else {
    map.removeLayer(constellationLayer);
    if (overlayToggleButton) overlayToggleButton.textContent = 'Show Connections';
  }
}

function haversineDistance(pointA, pointB) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(pointB.lat - pointA.lat);
  const dLng = toRad(pointB.lng - pointA.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(pointA.lat)) *
      Math.cos(toRad(pointB.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatTravelTime(distanceKm) {
  const avgSpeed = 60;
  const hours = distanceKm / avgSpeed;
  if (hours < 1) {
    return `${Math.round(hours * 60)} min`;
  }
  return `${hours.toFixed(1)} hr`;
}

function findNearestCity(allCities, schoolPoint, excludeName) {
  let nearest = null;
  let shortest = Infinity;

  allCities.forEach((city) => {
    if (city.name === excludeName) return;
    const distance = haversineDistance(schoolPoint, city);
    if (distance < shortest) {
      shortest = distance;
      nearest = city;
    }
  });

  return nearest;
}

function showError(message) {
  const errorDiv = document.createElement('div');
  errorDiv.className = 'error-message';
  errorDiv.textContent = message;
  document.body.appendChild(errorDiv);
  
  setTimeout(() => {
    errorDiv.remove();
  }, 5000);
}

// Load TES jobs
// async function loadTESJobs() {
//   try {
//     const response = await fetch("tes_jobs_thailand.json");
//     if (!response.ok) {
//       throw new Error(`HTTP error! status: ${response.status}`);
//     }
//     const jobs = await response.json();
//     renderTESJobs(jobs);
//   } catch (error) {
//     console.error("Unable to load tes_jobs_thailand.json", error);
//     // Don't show error to user, just log it
//   }
// }

// Render TES job postings with pink markers
// function renderTESJobs(jobs) {
//   jobs.forEach(job => {
//     if (job.lat && job.lng) {
//       const marker = L.marker([job.lat, job.lng], {
//         icon: jobIcon
//       });
//
//       // Create popup content for job
//       let popupContent = `<div class="job-popup">`;
//       popupContent += `<h3>${job.school_name || 'Unknown School'}</h3>`;
//       popupContent += `<p class="job-role"><strong>Role:</strong> ${job.role || 'Teaching Position'}</p>`;
//       if (job.apply_by) {
//         popupContent += `<p class="apply-by"><strong>Apply by:</strong> ${job.apply_by}</p>`;
//       }
//       if (job.job_start) {
//         popupContent += `<p class="job-start"><strong>Start date:</strong> ${job.job_start}</p>`;
//       }
//       if (job.job_url) {
//         popupContent += `<a href="${job.job_url}" target="_blank" class="job-link">View Job on TES →</a>`;
//       }
//       popupContent += `</div>`;
//
//       marker.bindPopup(popupContent, {
//         maxWidth: 300,
//         className: 'job-popup-container'
//       });
//
//       // Handle marker click - no email required for job postings
//       marker.on('click', () => {
//         marker.openPopup();
//       });
//
//       jobMarkers.addLayer(marker);
//     }
//   });
//
//   map.addLayer(jobMarkers);
// }

// Load schools when page loads
loadSchools();
// loadTESJobs();
