// === SUPABASE SETUP ===
const SUPABASE_URL = "https://oybbsrrmggexrvkzzayf.supabase.co";
const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95YmJzcnJtZ2dleHJ2a3p6YXlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk5MTEyMjQsImV4cCI6MjA3NTQ4NzIyNH0.5whFAXrEFtFICWC6SZ0pBU6-WxmLMHidBfHFKcaTlc8";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// === GEMINI SETUP ===
const GEMINI_API_KEY = "AIzaSyCMCVB5mQa6L30GymKpmqzKJ1N4M8ambNI"; // <-- replace this!

async function askGemini(promptText) {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
        }),
      }
    );
    const data = await response.json();
    if (data.error) {
      console.error("Gemini API Error:", data.error);
      return `⚠️ Gemini API error: ${data.error.message}`;
    }
    return (
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Sorry, I couldn’t generate a response."
    );
  } catch (err) {
    console.error("Gemini connection error:", err);
    return "⚠️ Connection issue with Gemini. Please try again.";
  }
}

// === ELEMENTS ===
const startBtn = document.getElementById("startBtn");
const landing = document.getElementById("landing");
const chatbot = document.getElementById("chatbot");
const sendBtn = document.getElementById("sendBtn");
const userInput = document.getElementById("userInput");
const chatContainer = document.getElementById("chat-container");

// === STATE ===
let conversationHistory = [];
let userData = { name: "", education: "", skills: "", interests: "" };

// === FUNCTIONS ===
function appendMessage(sender, text) {
  const msg = document.createElement("div");
  msg.classList.add(sender === "user" ? "user-message" : "bot-message");
  msg.innerHTML = text.replace(/\n/g, "<br>");
  chatContainer.appendChild(msg);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

startBtn.addEventListener("click", async () => {
  landing.classList.add("hidden");
  chatbot.classList.remove("hidden");

  const greeting =
    "👋 Hi there! I’m your AI Career Guide. Let’s get to know you! Please tell me your name.";
  appendMessage("bot", greeting);

  conversationHistory.push({ role: "model", text: greeting });
});

sendBtn.addEventListener("click", handleSend);
userInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") handleSend();
});

async function handleSend() {
  const input = userInput.value.trim();
  if (!input) return;

  appendMessage("user", input);
  userInput.value = "";

  conversationHistory.push({ role: "user", text: input });

  // --- Build conversation context ---
  const fullPrompt = `
You are a friendly AI career guidance chatbot for South African youth. 
Your goal is to collect the user's:
- Name
- Education level
- Skills
- Career interests

Once you have all four, summarize their details and provide exactly 3 personalized, realistic, and in-demand career suggestions for South Africa. 

Each response should be *short*, friendly, and in this format:
1. Career — short reason  
   Skills/Industry: ...

Use a conversational style. Continue the conversation naturally until all information is collected.

Conversation so far:
${conversationHistory.map((m) => `${m.role}: ${m.text}`).join("\n")}
`;

  appendMessage("bot", "🤔 Thinking...");

  const aiReply = await askGemini(fullPrompt);

  // --- Show reply ---
  chatContainer.lastChild.textContent = ""; // clear "Thinking..."
  appendMessage("bot", aiReply);

  conversationHistory.push({ role: "model", text: aiReply });

  // --- Try to extract user info ---
  extractUserData(aiReply, input);
}

// === Extract user data heuristically from conversation ===
function extractUserData(aiText, lastInput) {
  // Try to detect if Gemini has enough info
  if (!userData.name && /\bname is\b|\bI am\b|\bI'm\b/i.test(lastInput))
    userData.name = lastInput.replace(/.*(name is|I am|I'm)/i, "").trim();

  if (
    !userData.education &&
    /\bDegree|Diploma|High School|Certificate|Matric/i.test(lastInput)
  )
    userData.education = lastInput.trim();

  if (!userData.skills && /\bskills\b/i.test(aiText) && /,/.test(lastInput))
    userData.skills = lastInput.trim();

  if (!userData.interests && /\binterests\b/i.test(aiText))
    userData.interests = lastInput.trim();

  // When all data fields filled → save
  if (
    userData.name &&
    userData.education &&
    userData.skills &&
    userData.interests
  ) {
    saveUserAndRecommendation();
  }
}

// === Save to Supabase once data collected ===
async function saveUserAndRecommendation() {
  appendMessage("bot", "💾 Saving your profile and AI suggestions...");

  const { data, error } = await supabase
    .from("users")
    .insert([
      {
        full_name: userData.name,
        education_level: userData.education,
        skills: userData.skills,
        interests: userData.interests,
      },
    ])
    .select();

  if (error) {
    console.error("Error saving user:", error);
    appendMessage("bot", "⚠️ Could not save your info.");
    return;
  }

  const newUser = data[0];
  localStorage.setItem("career_user_id", newUser.id);

  // Save final AI recommendation
  const aiResponse = conversationHistory
    .map((m) => (m.role === "model" ? m.text : ""))
    .join("\n");

  await supabase.from("recommendations").insert([
    {
      user_id: newUser.id,
      suggested_career: "Gemini Full Chat",
      reasoning: aiResponse,
    },
  ]);

  appendMessage(
    "bot",
    "✅ Profile saved! You can return anytime to continue exploring careers."
  );
}
