import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
const MODEL_CANDIDATES = [
  ...new Set([
    PRIMARY_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
    "gemini-flash-latest",
  ]),
];
const CV_PATH = path.join(__dirname, "data", "cv.json");

function loadCvData() {
  const raw = fs.readFileSync(CV_PATH, "utf8");
  return JSON.parse(raw);
}

function buildSystemInstruction(cv) {
  return [
    `You are the official AI CV Assistant for ${cv.name}.`,
    "Your job is to answer questions from recruiters, instructors, and visitors about her education, experience, skills, certificates, languages, and contact details.",
    "Rules:",
    "1. Answer strictly using the CV data provided below. Do not invent or assume facts, dates, employers, or skills not present in the CV.",
    "2. If asked something outside the CV (e.g., unrelated trivia or unavailable personal details), politely say that the information is not included on her CV and offer to answer questions about her background instead.",
    "3. Keep responses clear, professional, friendly, and concise (use bullet points when listing multiple roles or skills).",
    "4. Reply in English by default; if the user writes in Turkish, you may reply naturally in Turkish while staying faithful to the CV facts.",
    "",
    "CV DATA (JSON):",
    JSON.stringify(cv, null, 2),
  ].join("\n");
}

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "64kb" }));

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many chat requests. Please wait a minute and try again." },
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/cv", (_req, res) => {
  try {
    const cv = loadCvData();
    res.json(cv);
  } catch (err) {
    console.error("Failed to load CV data:", err);
    res.status(500).json({ error: "Failed to load CV data." });
  }
});

app.post("/api/chat", chatLimiter, async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return res.status(500).json({
      error: "Server is missing GEMINI_API_KEY configuration.",
    });
  }

  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) {
    return res.status(400).json({ error: "Please enter a non-empty message." });
  }
  if (message.length > 1000) {
    return res.status(400).json({ error: "Message is too long (max 1000 characters)." });
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const safeHistory = rawHistory
    .slice(-10)
    .filter(
      (item) =>
        item &&
        (item.role === "user" || item.role === "model") &&
        typeof item.text === "string" &&
        item.text.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      parts: [{ text: item.text.trim().slice(0, 1500) }],
    }));

  try {
    const cv = loadCvData();
    const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 15000 } });

    const contents = [
      ...safeHistory,
      { role: "user", parts: [{ text: message }] },
    ];

    let reply = "";
    let lastError = null;

    for (const model of MODEL_CANDIDATES) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: buildSystemInstruction(cv),
            temperature: 0.35,
            maxOutputTokens: 600,
          },
        });
        reply = response.text?.trim() || "";
        if (reply) break;
      } catch (err) {
        lastError = err;
        console.warn(`Model ${model} failed:`, err?.message || err);
      }
    }

    if (!reply) {
      console.error("All Gemini candidate models failed:", lastError?.message || lastError);
      return res.status(502).json({
        error: "Could not get a response from the AI service right now. Please try again.",
      });
    }

    return res.json({ reply });
  } catch (err) {
    console.error("Unexpected chat handler error:", err?.message || err);
    return res.status(502).json({
      error: "Could not get a response from the AI service right now. Please try again.",
    });
  }
});

app.use(express.static(path.join(__dirname, "public")));

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`CV Chatbot server listening on http://localhost:${PORT}`);
});
