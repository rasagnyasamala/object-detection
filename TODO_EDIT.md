# UI "Failed to process image" Fix Plan

**Info:** Backend logs 200, frontend hook timeout/LS baseUrl override.

**Plan:**
1. Edit src/lib/api-config.ts force baseUrl "", timeout 120s
2. Restart frontend npm run dev
3. Browser F12 delete LS yolov8_api_config

**Dependent:** None

**Followup:**
npm run dev output → test upload.
