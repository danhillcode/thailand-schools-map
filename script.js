// Initialize map
const map = L.map("map", {
  center: [13.7563, 100.5018],
  zoom: 6,
  scrollWheelZoom: true,
});

// Add tile layer with a modern style (attribution removed)
L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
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
  html: '<div class="marker-pin"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 20],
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
    const response = await fetch("thailand_international_schools.json");
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const schools = await response.json();
    renderSchools(schools);
    renderHeatmap(schools);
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

// Log email to Google Sheet
async function logEmailToSheet(email) {
  const webhookURL = 'https://script.google.com/macros/s/AKfycbxk73okuJ7YOdkZeRr7glZQjCa2F1KUHy9t72C1i800Wyz3C5tILEidlVhtGznBAsMCrA/exec';

  try {
    await fetch(webhookURL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email,
        timestamp: new Date().toISOString()
      })
    });
  } catch (error) {
    console.log('Email logging failed:', error);
    // Fail silently - don't interrupt user experience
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
      <h2>Get School Details</h2>
      <p>Enter your email to view detailed information about this school.</p>
      <form id="email-form" class="email-form">
        <input 
          type="email" 
          id="email-input" 
          placeholder="Enter your email address" 
          required 
          autofocus
        />
        <div class="email-form-buttons">
          <button type="submit" class="btn-submit">Continue</button>
          <button type="button" class="btn-cancel" onclick="this.closest('.email-modal').remove()">Cancel</button>
        </div>
      </form>
    </div>
  `;
  
  document.body.appendChild(emailModal);
  
  // Focus on input
  setTimeout(() => {
    document.getElementById('email-input').focus();
  }, 100);
  
  // Handle form submission
  document.getElementById('email-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('email-input').value.trim();
    
    if (email && isValidEmail(email)) {
      storeEmail(email);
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
  // Create popup content
  let popupContent = `<div class="school-popup">`;
  popupContent += `<h3>${school.name || 'Unknown School'}</h3>`;
  if (school.province) {
    popupContent += `<p class="province"><strong>Province:</strong> ${school.province}</p>`;
  }
  if (school.address) {
    popupContent += `<p class="address"><strong>Address:</strong> ${school.address}</p>`;
  }
  if (school.level) {
    popupContent += `<p class="level"><strong>Level:</strong> ${school.level}</p>`;
  }
  if (school.reviewUrl) {
    popupContent += `<a href="${school.reviewUrl}" target="_blank" class="review-link">View Reviews →</a>`;
  }
  popupContent += `</div>`;
  
  marker.bindPopup(popupContent, {
    maxWidth: 300,
    className: 'school-popup-container'
  }).openPopup();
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

function renderHeatmap(schools) {
  const heatPoints = schools
    .filter(school => school.lat && school.lng)
    .map(school => [school.lat, school.lng, 0.6]);
  
  if (heatPoints.length > 0) {
    L.heatLayer(heatPoints, {
      radius: 30,
      blur: 20,
      maxZoom: 17,
      gradient: {
        0.0: 'blue',
        0.5: 'yellow',
        1.0: 'red'
      }
    }).addTo(map);
  }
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
