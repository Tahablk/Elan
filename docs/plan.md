# Élan implementation plan

The first user journey starts with a private browser session, a Today preview, then a short profile review. Google OpenID Connect links a new account or restores an existing one. The second parent signs in separately. The API owns identity. A PostgreSQL record per owner contains a versioned document with profile, inventory, exclusions, dated plan overrides, workout sets and feedback and weight history. Compare-and-swap prevents silent cross-device overwrites. This keeps small household histories atomic. Revisit normalized event tables before scaling. Use a separate table of expiring, hashed session tokens.

1. Prove a curl with live browser video input, a real model, an elbow-angle cycle, and French or Arabic speech events. Verify lost frames, partial movement, range, slow movement and pause. Keep further exercises experimental until filmed trials.
2. Connect profile, schedule, demonstrations, rest and feedback. Confirm exclusions, pain stop and reduced load with tests.
3. Share only saved activity with family accounts approved by the person training.
4. Test isolated accounts, refresh, mobile navigation, RTL and manual workflows. Run physical phone, live credential and latency checks before rollout.

## Technology decisions

[MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js) has packaged video tracking, visibility and foot landmarks. Use Lite locally, measure inference time and throttle synchronous calls. [MoveNet Lightning and Thunder](https://www.tensorflow.org/hub/tutorials/movenet) provide 17 points without toe detail. TensorFlow.js is a runtime for these models. [ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) offers backend choice but would require a separately sourced model and preprocessing. Selection is provisional until matched trials measure missed/extra repetitions, p50/p95 latency, battery and sustained load on both parents' devices. No hardware performance claim.

Bundled French, English and Arabic audio files explain each movement. [Browser speech](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) handles live counting when available. Keep visual cues in every mode. [Camera permission](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) requires localhost or HTTPS. No video storage. The primary risks are occlusion, device speed, missing voices, and inaccurate counts. Never block manual entry on inference.

Use a [React TypeScript SPA](https://react.dev/learn/build-a-react-app-from-scratch) with a single Node process for static hosting, authentication and private provider calls. No need for server rendering of private sessions. Keys and a deployment domain are external dependencies. Never send account data to obtain a rep count.
