const state = {
  cv: null,
  history: [],
  isSending: false,
};

const els = {
  themeToggle: document.getElementById("theme-toggle"),
  themeIcon: document.getElementById("theme-icon"),
  themeLabel: document.getElementById("theme-label"),
  printBtn: document.getElementById("print-btn"),
  openChatHero: document.getElementById("open-chat-hero"),
  chatLauncher: document.getElementById("chat-launcher"),
  chatDrawer: document.getElementById("chat-drawer"),
  chatClose: document.getElementById("chat-close"),
  chatClear: document.getElementById("chat-clear"),
  chatMessages: document.getElementById("chat-messages"),
  chatSuggestions: document.getElementById("chat-suggestions"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatSend: document.getElementById("chat-send"),
};

/* Theme handling */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("cv-theme", theme);
  const isDark = theme === "dark";
  els.themeIcon.textContent = isDark ? "☀️" : "🌙";
  els.themeLabel.textContent = isDark ? "Light" : "Dark";
}

function initTheme() {
  const saved = localStorage.getItem("cv-theme");
  if (saved === "light" || saved === "dark") {
    applyTheme(saved);
    return;
  }
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  applyTheme(prefersDark ? "dark" : "light");
}

/* Safe text/markdown-lite rendering */
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatBotText(text) {
  const escaped = escapeHtml(text);
  const lines = escaped.split(/\r?\n/);
  const htmlParts = [];
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const formatted = (s) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

    if (bulletMatch) {
      if (!inList) {
        htmlParts.push("<ul>");
        inList = true;
      }
      htmlParts.push(`<li>${formatted(bulletMatch[1])}</li>`);
    } else {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      if (line.length > 0) {
        htmlParts.push(`<p style="margin: 0 0 6px;">${formatted(line)}</p>`);
      }
    }
  }

  if (inList) {
    htmlParts.push("</ul>");
  }
  return htmlParts.join("") || `<p style="margin:0;">${escaped}</p>`;
}

/* CV rendering */
function renderCv(cv) {
  document.title = `${cv.name} — CV & AI Assistant`;
  document.getElementById("nav-name").textContent = cv.name;
  document.getElementById("cv-name").textContent = cv.name;
  document.getElementById("cv-headline").textContent = cv.headline;
  document.getElementById("cv-summary").textContent = cv.summary;
  document.getElementById("cv-location").textContent = cv.contact.location;
  document.getElementById("cv-birth").textContent = cv.contact.birthYear;

  const emailEl = document.getElementById("cv-email");
  emailEl.textContent = cv.contact.email;
  emailEl.href = `mailto:${cv.contact.email}`;
  document.getElementById("email-cta").href = `mailto:${cv.contact.email}`;

  document.getElementById("footer-year").textContent = new Date().getFullYear();
  document.getElementById("footer-name").textContent = cv.name;

  const socialWrap = document.getElementById("cv-social-links");
  socialWrap.innerHTML = "";
  const socials = [
    { label: "LinkedIn", url: cv.contact.linkedin },
    { label: "GitHub", url: cv.contact.github },
  ];
  for (const item of socials) {
    if (!item.url) continue;
    const a = document.createElement("a");
    a.className = "social-pill";
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = `${item.label} ↗`;
    socialWrap.appendChild(a);
  }

  // Experience
  const expWrap = document.getElementById("experience-list");
  expWrap.innerHTML = "";
  document.getElementById("exp-count").textContent = `${cv.experience.length} roles`;
  for (const exp of cv.experience) {
    const item = document.createElement("article");
    item.className = "timeline-item";

    const top = document.createElement("div");
    top.className = "item-top";

    const title = document.createElement("h3");
    title.className = "item-title";
    title.textContent = exp.role;

    const period = document.createElement("span");
    period.className = "item-period";
    period.textContent = exp.period;

    top.append(title, period);

    const org = document.createElement("div");
    org.className = "item-org";
    org.textContent = exp.organization;

    item.append(top, org);

    if (Array.isArray(exp.highlights) && exp.highlights.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "item-bullets";
      for (const h of exp.highlights) {
        const li = document.createElement("li");
        li.textContent = h;
        ul.appendChild(li);
      }
      item.appendChild(ul);
    }
    expWrap.appendChild(item);
  }

  // Education
  const eduWrap = document.getElementById("education-list");
  eduWrap.innerHTML = "";
  for (const edu of cv.education) {
    const item = document.createElement("article");
    item.className = "timeline-item";

    const top = document.createElement("div");
    top.className = "item-top";

    const title = document.createElement("h3");
    title.className = "item-title";
    title.textContent = edu.institution;

    const period = document.createElement("span");
    period.className = "item-period";
    period.textContent = edu.period;

    top.append(title, period);

    const degree = document.createElement("div");
    degree.className = "item-org";
    degree.textContent = edu.degree;

    item.append(top, degree);

    if (edu.details) {
      const p = document.createElement("p");
      p.className = "item-desc";
      p.textContent = edu.details;
      item.appendChild(p);
    }
    eduWrap.appendChild(item);
  }

  // Skills
  const skillsWrap = document.getElementById("skills-list");
  skillsWrap.innerHTML = "";
  for (const skill of cv.skills) {
    const span = document.createElement("span");
    span.className = "skill-pill";
    span.textContent = skill;
    skillsWrap.appendChild(span);
  }

  // Languages
  const langWrap = document.getElementById("languages-list");
  langWrap.innerHTML = "";
  for (const lang of cv.languages) {
    const row = document.createElement("div");
    row.className = "stack-row";
    const strong = document.createElement("strong");
    strong.textContent = lang.name;
    const span = document.createElement("span");
    span.textContent = lang.level;
    row.append(strong, span);
    langWrap.appendChild(row);
  }

  // Certificates
  const certWrap = document.getElementById("certificates-list");
  certWrap.innerHTML = "";
  for (const cert of cv.certificates) {
    const card = document.createElement("div");
    card.className = "cert-card";
    const strong = document.createElement("strong");
    strong.textContent = cert.title;
    const span = document.createElement("span");
    span.textContent = `${cert.issuer} · ${cert.date}`;
    card.append(strong, span);
    certWrap.appendChild(card);
  }

  renderSuggestions(cv.suggestedQuestions || []);
}

/* Chatbot UI */
function setChatOpen(isOpen) {
  els.chatDrawer.hidden = !isOpen;
  els.chatLauncher.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) {
    els.chatInput.focus();
  }
}

function appendMessage(role, text, isError = false) {
  const div = document.createElement("div");
  div.className = `msg ${role === "user" ? "msg-user" : "msg-bot"}${isError ? " msg-error" : ""}`;
  if (role === "user") {
    div.textContent = text;
  } else {
    div.innerHTML = formatBotText(text);
  }
  els.chatMessages.appendChild(div);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  return div;
}

function renderSuggestions(questions) {
  els.chatSuggestions.innerHTML = "";
  for (const q of questions) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "suggestion-chip";
    btn.textContent = q;
    btn.addEventListener("click", () => sendQuestion(q));
    els.chatSuggestions.appendChild(btn);
  }
}

function resetChat() {
  state.history = [];
  els.chatMessages.innerHTML = "";
  const firstName = state.cv?.name ? state.cv.name.split(" ")[0] : "Halime";
  appendMessage(
    "model",
    `Hi! I'm **${firstName}'s AI CV Assistant**. Ask me anything about her education at Boğaziçi University, coordination roles, skills, or certificates.`
  );
}

async function sendQuestion(text) {
  const trimmed = text.trim();
  if (!trimmed || state.isSending) return;

  state.isSending = true;
  els.chatSend.disabled = true;
  els.chatInput.value = "";
  appendMessage("user", trimmed);

  const thinkingBubble = appendMessage("model", "Thinking...");

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: trimmed,
        history: state.history,
      }),
    });

    const data = await res.json();
    thinkingBubble.remove();

    if (!res.ok) {
      appendMessage("model", data.error || "Something went wrong. Please try again.", true);
      return;
    }

    appendMessage("model", data.reply);
    state.history.push(
      { role: "user", text: trimmed },
      { role: "model", text: data.reply }
    );
  } catch {
    thinkingBubble.remove();
    appendMessage("model", "Network error while contacting the chatbot server.", true);
  } finally {
    state.isSending = false;
    els.chatSend.disabled = false;
    els.chatInput.focus();
  }
}

async function init() {
  initTheme();

  els.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  els.printBtn.addEventListener("click", () => window.print());
  els.openChatHero.addEventListener("click", () => setChatOpen(true));
  els.chatLauncher.addEventListener("click", () => {
    setChatOpen(els.chatDrawer.hidden);
  });
  els.chatClose.addEventListener("click", () => setChatOpen(false));
  els.chatClear.addEventListener("click", resetChat);

  els.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendQuestion(els.chatInput.value);
  });

  try {
    const res = await fetch("/api/cv");
    if (!res.ok) throw new Error("Failed to fetch CV");
    state.cv = await res.json();
    renderCv(state.cv);
  } catch {
    document.getElementById("cv-summary").textContent =
      "Unable to load CV data. Please refresh the page.";
  }

  resetChat();
}

init();
