require("dotenv").config();
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const QRCode = require("qrcode");
const { v4: uuidv4 } = require("uuid");
const blockchain = require("./services/blockchainService");

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-in-production";

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads"));
app.use("/generated", express.static("generated"));

if (!fs.existsSync("./uploads")) fs.mkdirSync("./uploads");
if (!fs.existsSync("./generated")) fs.mkdirSync("./generated");
if (!fs.existsSync("./data")) fs.mkdirSync("./data");

const DATA_FILE = "./data/database.json";

let users = [];
let certificates = [];
let pendingVerifications = [];
let loginLogs = [];
let issuedCertificates = [];

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (e) {
    res.status(401).json({ error: "Invalid token" });
  }
};

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(DATA_FILE));
      users = data.users || [];
      certificates = data.certificates || [];
      pendingVerifications = data.pendingVerifications || [];
      loginLogs = data.loginLogs || [];
      issuedCertificates = data.issuedCertificates || [];
      console.log(`Loaded ${certificates.length} certificates from database`);
    }
  } catch (e) {
    console.log("No existing data, starting fresh");
  }
}

function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ users, certificates, pendingVerifications, loginLogs, issuedCertificates }, null, 2));
}

loadData();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
});
const upload = multer({ storage });

const generateHash = (data) => {
  return crypto.createHash("sha256").update(data).digest("hex");
};

app.post("/api/auth/register", async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "All fields are required" });
  }
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ error: "Email already registered" });
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = { id: uuidv4(), name, email, password: hashedPassword, role: role || "user", createdAt: new Date() };
  users.push(user);
  saveData();
  res.json({ message: "Registration successful", user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: "24h" });
  
  // Log login
  loginLogs.push({ userId: user.id, name: user.name, email: user.email, loginAt: new Date() });
  saveData();
  
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.get("/api/auth/me", authMiddleware, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

app.post("/api/certificate/upload", authMiddleware, upload.single("certificate"), async (req, res) => {
  try {
    const { studentName, course, studentId, issueDate, expiryDate, issuer } = req.body;
    if (!req.file) return res.status(400).json({ error: "Certificate file is required" });
    if (!studentName || !course || !studentId) {
      return res.status(400).json({ error: "Student details are required" });
    }

    const fileBuffer = fs.readFileSync(req.file.path);
    const fileHash = generateHash(fileBuffer);
    const certificateId = uuidv4();
    const certData = JSON.stringify({ certificateId, studentName, course, studentId, issueDate, expiryDate, issuer });
    const certHash = generateHash(certData + fileHash);

    // Check if certificate already exists
    const existingCert = certificates.find(c => c.certHash === certHash);
    if (existingCert) {
      return res.status(400).json({ 
        error: "This certificate already exists in the system",
        existingCertificate: {
          studentName: existingCert.studentName,
          course: existingCert.course,
          studentId: existingCert.studentId,
          issueDate: existingCert.issueDate,
          status: existingCert.status
        }
      });
    }

    const qrData = JSON.stringify({
      certificateId,
      hash: certHash,
      verifyUrl: `http://localhost:5000/api/certificate/verify/${certHash}`
    });
    const qrCode = await QRCode.toDataURL(qrData);

    const certificate = {
      id: certificateId,
      studentName,
      course,
      studentId,
      issueDate: issueDate || new Date().toISOString().split("T")[0],
      expiryDate: expiryDate || null,
      issuer: issuer || req.user.name,
      filePath: req.file.path,
      fileHash,
      certHash,
      qrCode,
      status: "pending",
      uploadedBy: req.user.id,
      createdAt: new Date(),
      verifiedAt: null
    };

    pendingVerifications.push(certificate);
    res.json({
      message: "Certificate uploaded successfully",
      certificateId,
      certHash,
      qrCode,
      status: "pending"
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/certificate/add", async (req, res) => {
  try {
    const { studentName, course, studentId, issueDate, expiryDate, issuer, metadata } = req.body;
    if (!studentName || !course || !studentId) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const certificateId = uuidv4();
    const certData = JSON.stringify({ certificateId, studentName, course, studentId, issueDate, expiryDate, issuer, metadata });
    const certHash = generateHash(certData);

    // Check if this certificate already exists
    const existingCert = certificates.find(c => c.certHash === certHash);
    if (existingCert) {
      return res.status(400).json({ 
        error: "Certificate already exists",
        existingCertificate: {
          studentName: existingCert.studentName,
          course: existingCert.course,
          studentId: existingCert.studentId,
          issueDate: existingCert.issueDate,
          issuer: existingCert.issuer,
          status: existingCert.status
        }
      });
    }

    // Check duplicate by student ID + course
    const duplicate = certificates.find(c => c.studentId === studentId && c.course === course);
    if (duplicate) {
      return res.status(400).json({ 
        error: "Certificate with same Student ID and Course already exists",
        existingCertificate: {
          studentName: duplicate.studentName,
          course: duplicate.course,
          studentId: duplicate.studentId
        }
      });
    }

    // QR contains ONLY the hash for easy scanning
    const qrCode = await QRCode.toDataURL(certHash, { width: 300, margin: 2 });

    const certificate = {
      id: certificateId,
      studentName,
      course,
      studentId,
      issueDate: issueDate || new Date().toISOString().split("T")[0],
      expiryDate: expiryDate || null,
      issuer: issuer || (req.user ? req.user.name : "Admin"),
      certHash,
      qrCode,
      metadata: metadata || {},
      status: "verified",
      uploadedBy: req.user ? req.user.id : "system",
      createdAt: new Date(),
      verifiedAt: new Date()
    };

    certificates.push(certificate);
    issuedCertificates.push({
      certificateId,
      studentName,
      course,
      studentId,
      issuedBy: req.user ? req.user.name : "Admin",
      issuedAt: new Date()
    });

    // Store on blockchain
    const blockchainResult = await blockchain.storeOnBlockchain(
      certHash,
      studentName,
      course,
      studentId,
      certificate.issueDate,
      certificate.expiryDate,
      certificate.issuer,
      metadata
    );

    certificate.blockchain = blockchainResult;
    saveData();

    res.json({
      message: blockchainResult.mode === "blockchain" ? "Certificate stored on blockchain" : "Certificate stored (demo mode)",
      certificateId,
      certHash,
      qrCode,
      blockchain: blockchainResult
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/certificate/list", (req, res) => {
  const { status, page = 1, limit = 10 } = req.query;
  let filtered = certificates;
  if (status) filtered = filtered.filter(c => c.status === status);
  const start = (page - 1) * limit;
  res.json({
    certificates: filtered.slice(start, start + parseInt(limit)),
    total: filtered.length,
    page: parseInt(page),
    totalPages: Math.ceil(filtered.length / limit)
  });
});

app.get("/api/certificate/pending", (req, res) => {
  res.json({ certificates: pendingVerifications });
});

app.post("/api/certificate/approve/:id", async (req, res) => {
  const cert = pendingVerifications.find(c => c.id === req.params.id);
  if (!cert) return res.status(404).json({ error: "Certificate not found" });
  
  cert.status = "verified";
  cert.verifiedAt = new Date();
  
  // Store on blockchain
  const blockchainResult = await blockchain.storeOnBlockchain(
    cert.certHash,
    cert.studentName,
    cert.course,
    cert.studentId,
    cert.issueDate,
    cert.expiryDate,
    cert.issuer,
    cert.metadata
  );
  
  cert.blockchain = blockchainResult;
  certificates.push(cert);
  pendingVerifications = pendingVerifications.filter(c => c.id !== cert.id);
  saveData();
  
  res.json({ message: "Certificate approved and stored on blockchain", certificate: cert });
});

app.post("/api/certificate/reject/:id", async (req, res) => {
  const { reason } = req.body;
  const certIndex = pendingVerifications.findIndex(c => c.id === req.params.id);
  if (certIndex === -1) return res.status(404).json({ error: "Certificate not found" });
  
  const cert = pendingVerifications[certIndex];
  cert.status = "rejected";
  cert.rejectedAt = new Date();
  cert.rejectionReason = reason || "Not specified";
  pendingVerifications.splice(certIndex, 1);
  
  res.json({ message: "Certificate rejected", certificate: cert });
});

app.get("/api/certificate/verify/:hash", async (req, res) => {
  const { hash } = req.params;
  const cert = certificates.find(c => c.certHash === hash);
  
  if (!cert) {
    return res.status(200).json({
      valid: false,
      error: "Certificate NOT FOUND in the system"
    });
  }

  if (cert.expiryDate) {
    const today = new Date();
    const expiry = new Date(cert.expiryDate);
    if (today > expiry) {
      return res.status(200).json({
        valid: false,
        status: "expired",
        certificate: {
          studentName: cert.studentName,
          course: cert.course,
          studentId: cert.studentId,
          issueDate: cert.issueDate,
          expiryDate: cert.expiryDate,
          issuer: cert.issuer,
          verifiedAt: cert.verifiedAt
        },
        message: "Certificate has EXPIRED"
      });
    }
  }

  // Verify on blockchain if possible
  const blockchainResult = await blockchain.verifyOnBlockchain(hash);
  if (blockchainResult.verified) {
    console.log("✅ Blockchain verification successful for:", hash);
    cert.blockchainVerified = true;
    cert.blockchainData = blockchainResult.data;
  }

  res.status(200).json({
    valid: true,
    status: "VALID",
    certHash: cert.certHash,
    blockchainVerified: cert.blockchainVerified || false,
    certificate: {
      id: cert.id,
      studentName: cert.studentName,
      course: cert.course,
      studentId: cert.studentId,
      issueDate: cert.issueDate,
      expiryDate: cert.expiryDate,
      issuer: cert.issuer || cert.uploadedBy,
      issuerName: cert.issuer,
      verifiedAt: cert.verifiedAt,
      createdAt: cert.createdAt,
      blockchain: cert.blockchain
    }
  });
});

app.post("/api/certificate/verify", async (req, res) => {
  const { hash } = req.body;
  if (!hash) return res.status(400).json({ error: "Hash is required" });

  const cert = certificates.find(c => c.certHash === hash);
  if (!cert) {
    return res.status(200).json({ valid: false, error: "Certificate NOT FOUND" });
  }

  res.status(200).json({
    valid: true,
    status: "VALID",
    certHash: cert.certHash,
    certificate: {
      studentName: cert.studentName,
      course: cert.course,
      studentId: cert.studentId,
      issueDate: cert.issueDate,
      expiryDate: cert.expiryDate,
      issuer: cert.issuer,
      verifiedAt: cert.verifiedAt
    }
  });
});

app.post("/api/certificate/verify", async (req, res) => {
  const { hash } = req.body;
  if (!hash) return res.status(400).json({ error: "Hash is required" });

  const cert = certificates.find(c => c.certHash === hash);
  if (!cert) {
    return res.json({
      valid: false,
      error: "Certificate not found in the system"
    });
  }

  if (cert.expiryDate) {
    const today = new Date();
    const expiry = new Date(cert.expiryDate);
    if (today > expiry) {
      return res.json({
        valid: false,
        status: "expired",
        certificate: cert,
        message: "Certificate has expired"
      });
    }
  }

  res.json({
    valid: true,
    status: cert.status,
    certificate: {
      id: cert.id,
      studentName: cert.studentName,
      course: cert.course,
      studentId: cert.studentId,
      issueDate: cert.issueDate,
      expiryDate: cert.expiryDate,
      issuer: cert.issuer,
      verifiedAt: cert.verifiedAt
    }
  });
});

app.get("/api/certificate/:id", async (req, res) => {
  const cert = certificates.find(c => c.id === req.params.id);
  if (!cert) return res.status(404).json({ error: "Certificate not found" });
  res.json({ certificate: cert });
});

app.get("/api/stats", (req, res) => {
  res.json({
    totalCertificates: certificates.length,
    pendingVerifications: pendingVerifications.length,
    verified: certificates.filter(c => c.status === "verified").length,
    expired: certificates.filter(c => c.status === "expired").length,
    users: users.length,
    totalLogins: loginLogs.length,
    totalIssued: issuedCertificates.length
  });
});

app.get("/api/logs", (req, res) => {
  res.json({ 
    logins: loginLogs.slice(-50).reverse(),
    total: loginLogs.length 
  });
});

app.get("/api/issued", (req, res) => {
  res.json({ 
    certificates: issuedCertificates.slice(-50).reverse(),
    total: issuedCertificates.length 
  });
});

app.get("/api/users/list", (req, res) => {
  res.json({ 
    users: users.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt })),
    total: users.length 
  });
});

app.get("/", (req, res) => {
  res.json({ message: "Certificate Verification API", version: "2.0.0" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});