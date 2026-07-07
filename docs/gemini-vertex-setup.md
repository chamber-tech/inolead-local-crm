# Gemini / Vertex Setup Guide

The backend is configured by default for Vertex AI:

```js
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  vertexai: true,
  project: "inductive-choir-500422-r7",
  location: "global",
});
```

## Environment Values

`.env.example` already includes:

```bash
GOOGLE_GENAI_USE_VERTEXAI=true
GOOGLE_CLOUD_PROJECT=inductive-choir-500422-r7
GOOGLE_CLOUD_LOCATION=global
```

## Local Authentication

Vertex AI usually needs local Google authentication.

Run:

```bash
gcloud auth application-default login
```

Then restart the app.

## Optional API Key Fallback

If you want to use Gemini API key mode instead:

```bash
GOOGLE_GENAI_USE_VERTEXAI=false
GEMINI_API_KEY=your-key
```

The key stays in the backend `.env` file and is never exposed to the frontend.

## InoLead Standards

Gemini prompts load the local standards from:

`backend/standards`

These files define the required P3, B3, InoFit, outreach, evidence, ethics, salutation, and InoFamily positioning rules.
