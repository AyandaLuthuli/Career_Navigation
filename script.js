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
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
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

// === CHAT STATE ===
let step = 0;
let userData = { name: "", education: "", skills: "", interests: "" };

// === Check for saved user on load ===
window.addEventListener("load", async () => {
  const savedUserId = localStorage.getItem("career_user_id");
  if (savedUserId) {
    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("id", savedUserId)
      .single();

    if (data) {
      landing.classList.add("hidden");
      chatbot.classList.remove("hidden");
      appendMessage(
        "bot",
        `👋 Welcome back, ${data.full_name}! Would you like to explore new careers or view your past suggestions?`
      );
    }
  }
});

// === FUNCTIONS ===
function appendMessage(sender, text) {
  const msg = document.createElement("div");
  msg.classList.add(sender === "user" ? "user-message" : "bot-message");
  msg.textContent = text;
  chatContainer.appendChild(msg);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

// === CHAT FLOW ===
startBtn.addEventListener("click", () => {
  landing.classList.add("hidden");
  chatbot.classList.remove("hidden");
  appendMessage(
    "bot",
    "👋 Hi there! I'm your AI Career Guide. What’s your name?"
  );
});

sendBtn.addEventListener("click", handleSend);
userInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") handleSend();
});

async function handleSend() {
  const text = userInput.value.trim();
  if (!text) return;

  appendMessage("user", text);
  userInput.value = "";
  await handleConversation(text);
}

async function handleConversation(input) {
  switch (step) {
    case 0:
      userData.name = input;
      appendMessage("bot", `Nice to meet you, ${userData.name}! 🎉`);
      setTimeout(
        () =>
          appendMessage(
            "bot",
            "What’s your highest education level? (e.g., High School, Diploma, Degree)"
          ),
        800
      );
      step++;
      break;

    case 1:
      userData.education = input;
      appendMessage("bot", "Cool! What are your top skills? 💪");
      step++;
      break;

    case 2:
      userData.skills = input;
      appendMessage("bot", "Awesome. What kind of work interests you most? 💼");
      step++;
      break;

    case 3:
      userData.interests = input;
      appendMessage("bot", "Analyzing your profile using AI... 🤔");
      step++;

      // === Save user data to Supabase ===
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
        appendMessage(
          "bot",
          "⚠️ Could not save your info. Please try again later."
        );
        return;
      }

      const newUser = data[0];
      localStorage.setItem("career_user_id", newUser.id);

      // === Call Gemini for career advice ===
      await showCareerSuggestions(newUser.id);
      break;

    default:
      appendMessage(
        "bot",
        "If you'd like to restart, refresh the page or type 'restart'."
      );
  }
}

// === CAREER RECOMMENDATION (via Gemini) ===
async function showCareerSuggestions(userId) {
  const { education, skills, interests } = userData;

  const prompt = `
You are an AI Career Advisor helping South African youth discover their ideal career paths.

Based on the following profile, suggest *exactly three* realistic and in-demand careers in South Africa.
For each career, include:
<<<<<<< Updated upstream
1️⃣ The career title (bold if possible)
=======
1️⃣ The career title
>>>>>>> Stashed changes
2️⃣ A one-sentence explanation of why it’s a good fit
3️⃣ Mention key matching skills or relevant industries

Format your answer clearly like this:

<<<<<<< Updated upstream
1. Career Title — short explanation
   Skills/Industry: ...
=======
1. Career Title — short explanation  
   Skills/Industry: ...

>>>>>>> Stashed changes
Profile:
Education: ${education}
Skills: ${skills}
Interests: ${interests}
<<<<<<< Updated upstream
Return a short, clear list with explanations.
=======

Keep the response short, friendly, and motivational.
>>>>>>> Stashed changes
`;

  appendMessage("bot", "💡 Thinking with Gemini... please wait.");

  const aiResponse = await askGemini(prompt);

<<<<<<< Updated upstream
  appendMessage("bot", aiResponse);
=======
  // --- Format Gemini’s response for cleaner display ---
  const formattedResponse = aiResponse
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") // handle bold text
    .replace(/\n/g, "<br>") // handle line breaks
    .replace(/\d\./g, "🔹"); // replace "1.", "2.", "3." with bullets

  // --- Create message container with HTML ---
  const msg = document.createElement("div");
  msg.classList.add("bot-message");
  msg.innerHTML = formattedResponse; // allow HTML rendering
  chatContainer.appendChild(msg);
  chatContainer.scrollTop = chatContainer.scrollHeight;
>>>>>>> Stashed changes

  // === Save AI recommendations ===
  await supabase.from("recommendations").insert([
    {
      user_id: userId,
      suggested_career: "Gemini AI Response",
      reasoning: aiResponse,
    },
  ]);
}
