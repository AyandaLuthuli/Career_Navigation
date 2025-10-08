// === SUPABASE SETUP ===
const SUPABASE_URL = "https://oybbsrrmggexrvkzzayf.supabase.co"; // your project URL
const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95YmJzcnJtZ2dleHJ2a3p6YXlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk5MTEyMjQsImV4cCI6MjA3NTQ4NzIyNH0.5whFAXrEFtFICWC6SZ0pBU6-WxmLMHidBfHFKcaTlc8";

// ✅ Create the Supabase client properly
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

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
    const { data, error } = await supabase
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
      return;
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
      appendMessage("bot", "Analyzing your profile... 🤔");
      step++;

      // ✅ Save user data to Supabase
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
          "Oops! I couldn’t save your info. Please try again later."
        );
        return;
      }

      const newUser = data[0];
      localStorage.setItem("career_user_id", newUser.id); // Remember user

      setTimeout(() => showCareerSuggestions(), 1500);
      break;

    default:
      appendMessage(
        "bot",
        "If you'd like to restart, refresh the page or type 'restart'."
      );
  }
}

// === CAREER RECOMMENDATION ===
async function showCareerSuggestions() {
  const { skills, interests } = userData;
  let matches = [];

  const { data: careers, error } = await supabase.from("careers").select("*");
  if (error) {
    console.error("Error fetching careers:", error);
    appendMessage("bot", "I had trouble fetching careers. Try again later.");
    return;
  }

  // Simple keyword matching
  careers.forEach((career) => {
    const required = career.required_skills.toLowerCase();
    if (
      skills
        .toLowerCase()
        .split(",")
        .some((s) => required.includes(s.trim())) ||
      interests.toLowerCase().includes(career.industry.toLowerCase())
    ) {
      matches.push(career);
    }
  });

  if (matches.length === 0) {
    appendMessage(
      "bot",
      "Hmm, I couldn’t find a perfect match. Maybe try expanding your skill list?"
    );
  } else {
    appendMessage(
      "bot",
      "Based on your skills and interests, here are some great careers for you:"
    );
    matches.slice(0, 3).forEach((m, i) => {
      appendMessage("bot", `${i + 1}. ${m.title} — ${m.industry}`);
    });
  }

  // ✅ Save recommendations to Supabase
  const savedUserId = localStorage.getItem("career_user_id");
  for (const m of matches.slice(0, 3)) {
    await supabase.from("recommendations").insert([
      {
        user_id: savedUserId,
        suggested_career: m.title,
        reasoning: `Matched with skills: ${userData.skills} and interests: ${userData.interests}`,
      },
    ]);
  }
}
