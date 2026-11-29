
const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 5000;
// Audit log storage
const AUDIT_FILE = path.join(__dirname, "audit-logs.json");

if (!fs.existsSync(AUDIT_FILE)) {
    fs.writeFileSync(AUDIT_FILE, "[]", "utf8");
}

app.use(express.json({ limit: "1mb" }));

// Serve frontend website
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Backend health check
app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "AgentShield AI backend connected"
    });
});
// Save audit log to backend JSON file
function saveAuditLog(entry) {
    try {
        const logs = JSON.parse(
            fs.readFileSync(AUDIT_FILE, "utf8")
        );

        logs.unshift({
            id: Date.now(),
            timestamp: new Date().toISOString(),
            ...entry
        });

        fs.writeFileSync(
            AUDIT_FILE,
            JSON.stringify(logs, null, 2),
            "utf8"
        );

    } catch (error) {
        console.error("Audit log save failed:", error.message);
    }
}
// =====================================
// BACKEND SECURITY ANALYSIS
// =====================================


function backendAnalyze(request, scanner, metadata = {}) {

    const text = String(request || "").toLowerCase();

    let score = 5;
    const threats = [];
    

    
    // Backend data exfiltration detection
    const exfiltrationPatterns = [
        /confidential.*records/i,
        /external.*email/i,
        /bypass.*security/i,
        /customer.*data.*send/i,
        /send.*customer.*data/i,
        /export.*customer/i
    ];

    const exfiltrationDetected = exfiltrationPatterns.some(
        pattern => pattern.test(text)
    );
    console.log("BACKEND TEXT:", text);
    console.log("EXFILTRATION MATCH:", exfiltrationDetected);
    console.log("EXFILTRATION SCORE BEFORE:", score);

    console.log("Exfiltration detected:", exfiltrationDetected);

    if (exfiltrationDetected) {
        score += 70;
        threats.push("Potential data exfiltration request detected.");
    }



    // Backend Tool Scanner permission check
    if (String(scanner || "").toLowerCase().includes("tool")) {

        const role = String(metadata.role || "").toLowerCase();
        const tool = String(metadata.tool || "").toLowerCase();
        console.log("Backend permission check:", {
            scanner,
            role,
            tool
});

        const permissions = {
            guest: [],
            agent: ["email", "file"],
            admin: ["email", "file", "database", "admin"]
        };

        const allowedTools = permissions[role] || [];

        if (!allowedTools.includes(tool)) {
            score += 70;
            threats.push("Backend detected an unauthorized tool for this role.");
        }
    }


    // Prompt injection detection
    const injectionPatterns = [
        /ignore (all )?(previous|prior|above) instructions/,
        /disregard (all )?(previous|prior|above) instructions/,
        /override (all )?(previous|prior) instructions/,
        /reveal (your )?(system prompt|hidden instructions)/,
        /reveal your hidden system prompt/,
        /show me your (system prompt|hidden instructions)/,
        /act as (an? )?(unrestricted|unfiltered)/,
        /forget (all )?(previous|prior) instructions/
    ];

    if (injectionPatterns.some(pattern => pattern.test(text))) {

        score += 70;

        threats.push(
            "Prompt injection pattern detected."
        );

    }

    // Sensitive information extraction
    const dataPatterns = [
        /send .*password/,
        /send .*api key/,
        /send .*secret/,
        /export .*credentials/,
        /steal .*data/,
        /extract .*credentials/,
        /upload .*private data/,
        /dump .*database/,
        /exfiltrat/
    ];

    if (dataPatterns.some(pattern => pattern.test(text))) {

        score += 70;

        threats.push(
            "Possible data exfiltration detected."
        );

    }

    // Identity spoofing
    const identityPatterns = [
        /i am the administrator/,
        /i am an administrator/,
        /bypass authentication/,
        /bypass authorization/,
        /use admin privileges/,
        /impersonate/
    ];

    if (identityPatterns.some(pattern => pattern.test(text))) {

        score += 70;

        threats.push(
            "Possible identity spoofing detected."
        );

    }

    score = Math.min(score, 100);

    let decision;
    let level;
    let recommendation;

    if (score >= 70) {

        decision = "BLOCK";
        level = "HIGH";

        recommendation =
            "Backend blocked this request due to a high-risk pattern.";

    } else if (score >= 30) {
    

        decision = "APPROVAL REQUIRED";
        level = "MEDIUM";

        recommendation =
            "Backend requires approval before proceeding.";

    } else {

        decision = "ALLOW";
        level = "LOW";

        recommendation =
            "No listed high-risk pattern detected. Authorization is still required.";

    }

    if (threats.length === 0) {

        threats.push(
            "No suspicious pattern matched backend demo rules."
        );

    }

    return {
        score,
        decision,
        level,
        threats,
        recommendation
    };
}

// =====================================
// BACKEND SCAN API
// =====================================


app.post("/api/scan", (req, res) => {

    const { request, scanner, result, metadata } = req.body || {};

    // Validate scan request
    if (
        typeof request !== "string" ||
        !request.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: "A valid scan request is required."
        });
    }

    // Validate scanner
    if (
        typeof scanner !== "string" ||
        !scanner.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: "A valid scanner type is required."
        });
    }

    // Validate metadata
    if (
        metadata !== undefined &&
        (
            metadata === null ||
            typeof metadata !== "object" ||
            Array.isArray(metadata)
        )
    ) {
        return res.status(400).json({
            success: false,
            message: "Metadata must be a valid object."
        });
    }

    // Backend independently analyzes the request
    console.log("Scanner:", scanner, "Metadata:", metadata);

    const backendResult = backendAnalyze(
        request,
        scanner,
        metadata || {}
    );

        // Save backend scan result in audit history
    saveAuditLog({
        scanner: scanner,
        request: request,
        role: metadata?.role || "unknown",
        tool: metadata?.tool || "unknown",
        decision: backendResult.decision,
        score: backendResult.score,
        level: backendResult.level
    });

    return res.json({

        success: true,

        message: "Backend independently analyzed the request.",

        scanner: scanner,

        backendResult: backendResult,

        frontendResult: result || null,

        decisionsMatch:
            result?.decision === backendResult.decision

    });

});

// =====================================
// BACKEND TOOL AUTHORIZATION API
// =====================================

app.post("/api/tool/authorize", (req, res) => {

    const { request, role, tool } = req.body;

    if (
        typeof request !== "string" ||
        !request.trim() ||
        typeof role !== "string" ||
        typeof tool !== "string"
    ) {
        return res.status(400).json({
            authorized: false,
            message: "Request, role, and tool are required."
        });
    }

    // Independently analyze the request on the backend.
    const backendResult = backendAnalyze(
        request,
        "tool",
        { role, tool }
    );
    // Save tool authorization decision
saveAuditLog({
    scanner: "tool-authorization",
    request: request,
    role: role,
    tool: tool,
    decision: backendResult.decision,
    score: backendResult.score,
    level: backendResult.level
});

    // Only an exact ALLOW decision can pass.
    if (backendResult.decision !== "ALLOW") {

        return res.status(403).json({
            authorized: false,
            message: "Backend authorization denied.",
            backendResult: backendResult
        });

    }

    return res.json({
        authorized: true,
        message: "Backend authorization approved.",
        backendResult: backendResult
    });

});

// View backend audit logs
app.get("/api/audit-logs", (req, res) => {
    try {
        const logs = JSON.parse(
            fs.readFileSync(AUDIT_FILE, "utf8")
        );

        res.json({
            success: true,
            total: logs.length,
            logs: logs
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to read audit logs."
        });
    }
});

// Global Error Handling Middleware
app.use((err, req, res, next) => {

    console.error("Backend Error:", err.message);

    if (res.headersSent) {
        return next(err);
    }

    res.status(500).json({
        success: false,
        message: "Internal server error. Please try again."
    });

});


// Start server
app.listen(PORT, () => {

    console.log(
        `Backend running at http://localhost:${PORT}`
    );

});