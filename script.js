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

    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Sorry, I couldn’t generate a response.";
    return text;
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

// === HELPER ===
function appendMessage(sender, text) {
  const msg = document.createElement("div");
  msg.classList.add(sender === "user" ? "user-message" : "bot-message");
  msg.innerHTML = text.replace(/\n/g, "<br>");
  chatContainer.appendChild(msg);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

// === LOAD EXISTING USER MEMORY ===
window.addEventListener("load", async () => {
  const savedUserId = localStorage.getItem("career_user_id");

  if (savedUserId) {
    const { data: userDataRow } = await supabase
      .from("users")
      .select("*")
      .eq("id", savedUserId)
      .single();

    const { data: recData } = await supabase
      .from("recommendations")
      .select("reasoning")
      .eq("user_id", savedUserId)
      .order("id", { ascending: false })
      .limit(1);

    if (userDataRow) {
      landing.classList.add("hidden");
      chatbot.classList.remove("hidden");

      const memoryPrompt = `
You are resuming a chat with a returning user.
Here is their previous profile:

- Name: ${userDataRow.full_name}
- Education: ${userDataRow.education_level}
- Skills: ${userDataRow.skills}
- Interests: ${userDataRow.interests}

Their last AI recommendation:
${recData?.[0]?.reasoning || "None"}

Greet them warmly by name and ask if they’d like to explore new career paths or continue from where they left off.
if not lets start from the begining.
`;

      appendMessage("bot", "💡 Retrieving your last session...");
      const aiMemoryGreeting = await askGemini(memoryPrompt);
      appendMessage("bot", aiMemoryGreeting);

      conversationHistory.push({ role: "model", text: aiMemoryGreeting });
      return;
    }
  }
});

// === START CHAT ===
startBtn.addEventListener("click", async () => {
  landing.classList.add("hidden");
  chatbot.classList.remove("hidden");
  const greeting =
    "👋 Hi there! I’m your AI Career Guide. Let’s get started — please tell me your name.";
  appendMessage("bot", greeting);
  conversationHistory.push({ role: "model", text: greeting });
});

// === USER SEND ===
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

  const fullPrompt = `
You are a friendly AI Career Advisor for South African youth.

Your job is to help users discover suitable career paths by asking simple, conversational questions — one at a time.

During the chat, collect these 4 details naturally:
1. Name  
2. Education level  
3. Top skills  
4. Career interests  

Ask short and clear follow-up questions (one per message).  
Once all 4 details are collected, briefly summarize the profile and suggest exactly 3 realistic, in-demand careers in South Africa.

Format like this:
1. Career — short reason  
   Skills/Industry: ...

If you already have all the details, go straight to the recommendations.  
If some are missing, just ask politely for the next piece of information.  

Keep your tone warm, supportive, and professional — but concise.

Conversation so far:
${conversationHistory.map((m) => `${m.role}: ${m.text}`).join("\n")}
`;

  appendMessage("bot", "🤔 Thinking...");

  const aiReply = await askGemini(fullPrompt);

  chatContainer.lastChild.textContent = "";
  appendMessage("bot", aiReply);

  conversationHistory.push({ role: "model", text: aiReply });

  extractUserData(aiReply, input);
}

// === SMART DATA EXTRACTION ===
function extractUserData(aiText, lastInput) {
  const lower = lastInput.toLowerCase();

  // --- Detect Name ---
  if (!userData.name && /\b(i am|i'm|name is)\b/i.test(lower)) {
    userData.name = lastInput.replace(/.*(i am|i'm|name is)\b/i, "").trim();
  }

  // --- Detect Education ---
  if (
    !userData.education &&
    /(high school|matric|diploma|degree|bachelor|certificate)/i.test(lower)
  ) {
    userData.education = lastInput.trim();
  }

  // --- Detect Skills ---
  if (
    !userData.skills &&
    /(skills|can|good at|excel at|proficient in)/i.test(aiText + " " + lower)
  ) {
    userData.skills = lastInput.trim();
  }

  // --- Detect Interests ---
  if (
    !userData.interests &&
    /(interested in|want to|passionate about|love|enjoy)/i.test(
      aiText + " " + lower
    )
  ) {
    userData.interests = lastInput.trim();
  }

  // --- Ask for missing info ---
  //   const missing = Object.keys(userData).filter((k) => !userData[k]);
  //   if (missing.length > 0) {
  //     askGemini(
  //       `You are collecting user data for career guidance. The user has not yet provided their ${missing.join(
  //         ", "
  //       )}. Ask them politely to share it.`
  //     ).then((reply) => {
  //       appendMessage("bot", reply);
  //       conversationHistory.push({ role: "model", text: reply });
  //     });
  //   }

  // --- Save once all filled ---
  if (
    userData.name &&
    userData.education &&
    userData.skills &&
    userData.interests
  ) {
    saveUserAndRecommendation();
  }
}

// === SAVE USER + AI OUTPUT TO SUPABASE ===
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
    "✅ Your profile and recommendations have been saved! You can return anytime to explore more careers."
  );
}
