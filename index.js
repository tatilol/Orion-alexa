
const Alexa = require("ask-sdk-core");
const { ExpressAdapter } = require("ask-sdk-express-adapter");
const express = require("express");

const app = express();

// Log every incoming request so we can diagnose Alexa's connection.
app.use((req, res, next) => {
  console.log("REQUEST RECEIVED:", req.method, req.url);
  next();
});

// Test page
app.get("/", (req, res) => {
  res.send("Orion is online.");
});

// Alexa launch request
const LaunchHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === "LaunchRequest";
  },
  handle(handlerInput) {
    return handlerInput.responseBuilder
      .speak("Hello! Orion is online. What would you like to talk about?")
      .reprompt("What would you like to ask?")
      .getResponse();
  }
};

// Handle questions sent to Orion
const IntentHandler = {
  canHandle(handlerInput) {
    return Alexa.getRequestType(handlerInput.requestEnvelope) === "IntentRequest";
  },

  async handle(handlerInput) {
    const slots = handlerInput.requestEnvelope.request.intent.slots || {};

    const question = Object.values(slots)
      .map(slot => slot.value)
      .filter(Boolean)
      .join(" ");

    if (!question) {
      return handlerInput.responseBuilder
        .speak("I didn't catch that. Could you repeat your question?")
        .getResponse();
    }

    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
          process.env.GEMINI_API_KEY,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: question }] }]
          })
        }
      );

      const data = await response.json();

      const answer =
        data.candidates?.[0]?.content?.parts?.[0]?.text ||
        "I'm sorry, I couldn't generate an answer.";

      return handlerInput.responseBuilder
        .speak(answer.slice(0, 850))
        .getResponse();

    } catch (error) {
      console.error("GEMINI ERROR:", error);

      return handlerInput.responseBuilder
        .speak("I'm having trouble connecting right now.")
        .getResponse();
    }
  }
};

// Build Alexa skill
const skill = Alexa.SkillBuilders.custom()
  .addRequestHandlers(LaunchHandler, IntentHandler)
  .create();

const adapter = new ExpressAdapter(skill, true, true);

// Receive Alexa requests
app.post("/", adapter.getRequestHandlers());

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("ORION SERVER STARTED ON PORT:", PORT);
});
