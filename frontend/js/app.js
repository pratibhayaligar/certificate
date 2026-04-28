const API_URL = "http://localhost:5000/api";

async function registerUser() {
  const name = document.getElementById("name")?.value;
  const email = document.getElementById("email")?.value;
  const password = document.getElementById("password")?.value;
  const role = document.getElementById("role")?.value || "user";

  if (!name || !email || !password) {
    showMessage("registerMessage", "Please fill all fields", "error");
    return;
  }

  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, role })
    });

    const data = await res.json();

    if (res.ok) {
      showMessage("registerMessage", "✅ Registration successful! Redirecting...", "success");
      localStorage.setItem("token", data.token || "guest-token");
      localStorage.setItem("user", JSON.stringify(data.user));
      setTimeout(() => window.location.href = "login.html", 1500);
    } else {
      showMessage("registerMessage", "❌ " + (data.error || "Registration failed"), "error");
    }
  } catch (err) {
    showMessage("registerMessage", "❌ Error: " + err.message, "error");
  }
}

async function loginUser() {
  const email = document.getElementById("loginEmail")?.value;
  const password = document.getElementById("loginPassword")?.value;

  if (!email || !password) {
    showMessage("loginMessage", "Please fill all fields", "error");
    return;
  }

  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (res.ok) {
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      showMessage("loginMessage", "✅ Login successful! Redirecting...", "success");
      setTimeout(() => window.location.href = "upload.html", 1000);
    } else {
      showMessage("loginMessage", "❌ " + (data.error || "Login failed"), "error");
    }
  } catch (err) {
    showMessage("loginMessage", "❌ Error: " + err.message, "error");
  }
}

async function uploadCertificate() {
  const studentName = document.getElementById("studentName")?.value;
  const studentId = document.getElementById("studentId")?.value;
  const course = document.getElementById("course")?.value;
  const issueDate = document.getElementById("issueDate")?.value;
  const expiryDate = document.getElementById("expiryDate")?.value;
  const issuer = document.getElementById("issuer")?.value;

  if (!studentName || !course || !studentId) {
    showMessage("uploadMessage", "Please fill all required fields", "error");
    return;
  }

  const token = localStorage.getItem("token");

  try {
    const res = await fetch(`${API_URL}/certificate/add`, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ studentName, studentId, course, issueDate, expiryDate, issuer })
    });

    const data = await res.json();

    if (res.ok) {
      showMessage("uploadMessage", "✅ Certificate uploaded successfully!", "success");
      showResult(data);
    } else {
      showMessage("uploadMessage", "❌ " + (data.error || "Upload failed"), "error");
    }
  } catch (err) {
    showMessage("uploadMessage", "❌ Error: " + err.message, "error");
  }
}

function showResult(data) {
  const container = document.getElementById("resultContainer");
  if (!container) return;
  
  container.innerHTML = `
    <div class="result-box">
      <h3>Certificate Details</h3>
      <div class="result-item">
        <label>Certificate ID:</label>
        <span>${data.certificateId}</span>
      </div>
      <div class="result-item">
        <label>Status:</label>
        <span style="color: #4caf50;">✓ Verified</span>
      </div>
      <div class="result-item">
        <label>Hash:</label>
        <span style="font-size: 11px; word-break: break-all;">${data.certHash}</span>
      </div>
      ${data.qrCode ? `
      <div class="qr-preview">
        <p><strong>QR Code:</strong></p>
        <img src="${data.qrCode}" alt="QR Code">
      </div>
      ` : ''}
    </div>
  `;
  container.style.display = "block";
}

async function verifyCertificate() {
  const hash = document.getElementById("hashInput")?.value?.trim();
  const urlHash = new URLSearchParams(window.location.search).get("hash");

  const certHash = hash || urlHash;
  if (!certHash) {
    showResultDiv(null);
    return;
  }

  try {
    const res = await fetch(`${API_URL}/certificate/verify/${certHash}`);
    const data = await res.json();
    showResultDiv(data);
  } catch (err) {
    showResultDiv({ valid: false, error: err.message });
  }
}

function showResultDiv(data) {
  const result = document.getElementById("result");
  if (!result) return;

  if (!data) {
    result.innerHTML = `
      <div class="result-card invalid">
        <div class="result-icon">⚠️</div>
        <div class="result-status">No Result</div>
        <div class="result-message">Please enter a certificate hash</div>
      </div>
    `;
    return;
  }

  if (data.valid) {
    const cert = data.certificate;
    result.innerHTML = `
      <div class="result-card valid">
        <div class="result-icon">✅</div>
        <div class="result-status">VALID CERTIFICATE</div>
        <div class="result-message">This certificate is verified and authentic</div>
        <div class="result-details">
          <div class="detail-row">
            <span class="detail-label">Student Name</span>
            <span class="detail-value">${cert.studentName}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Course</span>
            <span class="detail-value">${cert.course}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Student ID</span>
            <span class="detail-value">${cert.studentId}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Issue Date</span>
            <span class="detail-value">${cert.issueDate}</span>
          </div>
          ${cert.expiryDate ? `
          <div class="detail-row">
            <span class="detail-label">Expiry Date</span>
            <span class="detail-value">${cert.expiryDate}</span>
          </div>
          ` : ''}
          <div class="detail-row">
            <span class="detail-label">Issuer</span>
            <span class="detail-value">${cert.issuer}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Verified At</span>
            <span class="detail-value">${new Date(cert.verifiedAt).toLocaleString()}</span>
          </div>
        </div>
      </div>
    `;
  } else {
    let message = data.error || "This certificate is not found in the system or has been revoked";
    if (data.status === "expired") message = "This certificate has expired";
    
    result.innerHTML = `
      <div class="result-card invalid">
        <div class="result-icon">❌</div>
        <div class="result-status">INVALID CERTIFICATE</div>
        <div class="result-message">${message}</div>
      </div>
    `;
  }
}

function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "login.html";
}

function checkAuth() {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "login.html";
  }
}

function showMessage(elementId, message, type) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.className = `message ${type}`;
  el.textContent = message;
}

async function loadDashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  document.getElementById("userName").textContent = user.name || "User";
  document.getElementById("userRole").textContent = user.role || "user";

  try {
    const statsRes = await fetch(`${API_URL}/stats`);
    const stats = await statsRes.json();
    
    document.getElementById("totalCerts").textContent = stats.totalCertificates || 0;
    document.getElementById("verifiedCerts").textContent = stats.verified || 0;
    document.getElementById("pendingCerts").textContent = stats.pendingVerifications || 0;
    document.getElementById("totalUsers").textContent = stats.users || 0;
  } catch (err) {
    console.error("Failed to load stats:", err);
  }
}

async function loadCertificates(page = 1) {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch(`${API_URL}/certificate/list?page=${page}&limit=10`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    const data = await res.json();
    
    renderCertificateTable(data.certificates || []);
    renderPagination(data.page, data.totalPages);
  } catch (err) {
    console.error("Failed to load certificates:", err);
  }
}

function renderCertificateTable(certs) {
  const tbody = document.getElementById("certTableBody");
  if (!tbody) return;
  
  if (certs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">No certificates found</td></tr>';
    return;
  }
  
  tbody.innerHTML = certs.map(cert => `
    <tr>
      <td>${cert.studentName}</td>
      <td>${cert.course}</td>
      <td>${cert.studentId}</td>
      <td>${cert.issueDate}</td>
      <td><span class="badge badge-${cert.status === 'verified' ? 'success' : 'warning'}">${cert.status}</span></td>
      <td>
        <button onclick="verifyFromTable('${cert.certHash}')" class="btn-small">Verify</button>
      </td>
    </tr>
  `).join('');
}

function renderPagination(currentPage, totalPages) {
  const pagination = document.getElementById("pagination");
  if (!pagination) return;
  
  let html = '';
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="loadCertificates(${i})">${i}</button>`;
  }
  pagination.innerHTML = html;
}

function verifyFromTable(hash) {
  window.location.href = `verify.html?hash=${hash}`;
}

document.addEventListener("DOMContentLoaded", () => {
  const path = window.location.pathname;
  if (path.includes("upload.html")) {
    checkAuth();
  }
  if (path.includes("dashboard.html")) {
    checkAuth();
    loadDashboard();
    loadCertificates();
  }
});