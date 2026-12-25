# No Cap Chef

A hands-free cooking app: paste a YouTube cooking video, get short steps with every amount on screen, and move between steps by waving at the phone's front camera.

Designed by Tunu. Coded with AI help.

- `index.html`, `app.js`: the app
- `api/steps.js`: sends a YouTube link to Google's Gemini and returns the steps
- `mp/`: hand tracking (MediaPipe Hands, Apache 2.0)

Needs one environment variable in Vercel: `GEMINI_API_KEY`.
Demo recipe video: Home Cooking Show, used for prototype testing.
