# Camera tracking at home and in the gym

## Try it locally

1. Open [Élan](http://localhost:5173) on the same computer that runs the app. A phone on a different device needs an [HTTPS origin](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). An ordinary phone or laptop camera is sufficient. No optical markers, dedicated GPU, cloud vision subscription or API key are needed.
2. On Today, select **Tester la caméra** and then **Activer la caméra**. Allow access in the browser. Select a compatible movement. This preview does not save results. Use **Mes niveaux** on the home screen for a saved check. Keep one person in view. Place the camera on a stable surface with light coming from in front.
3. For curls, frame shoulders to hands, with the hands still visible when lowered. A front or side view works. Hold the starting pose until tracking becomes active. If comfortable, try an unweighted bend and return. A repetition registers on return. Compare five complete repetitions with the displayed count. Record the device, browser, exercise, camera view, expected and actual counts, and any prompts for troubleshooting. No video is needed to report a problem.
4. For squats use a side view with hips, knees and ankles fully visible. For lateral raises face the camera. The camera button switches lenses when another video input is available. If the view becomes unreliable, use manual mode. For smaller movement ranges choose Reduced in profile step three. Stop if anything feels wrong.
5. The camera starts inline. Tap **Plein écran** to fill the screen during a set. Tap **Réduire** to return without losing the live stream or rep count. Your choice carries through subsequent sets in this workout. Match the diagram in the preview. Amber means the tracker is still looking for a stable starting pose. Green with a check mark means the visible landmarks match the starting position. Blue indicates movement and the bar shows the measured range. The reference moves into a corner once a person appears. The highlighted joints show which limb the counter is following. A green check cannot verify exercise quality, equipment or safety.
6. For a close full-body view, point the phone straight ahead at hip height, upright for standing exercises or sideways for floor work. Use **Changer** to try the rear camera. Where the browser exposes them, Élan requests an uncropped stream, minimum zoom and an explicitly labeled rear ultra-wide camera. The full-screen view fits the entire frame, with margins when the shape differs from the display. The app cannot recover anything outside the physical lens. Adjust the phone or distance if your head or feet are cut off. Tap **Réduire** for manual adjustments and **Plein écran** to return. Both keep the set running. Some browsers keep their address bar visible.
7. Tap **Changer** to switch lenses when available. Tap **Pause** to pause a workout and **Reprendre** to continue. **Arrêter** opens the end confirmation. Tap **Revenir à la séance** to resume with the same count. The camera stops at the target. For a shorter set, tap **Fin de série** after at least one rep. Review the count and tap **Démarrer la série suivante** when ready. The selected lens carries over between sets. In the camera test **Remise à zéro** resets the count and **Arrêter** closes the test. Video stays on the device.

## Implementation and evidence

[MediaPipe](https://github.com/google-ai-edge/mediapipe) provides the [web Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js). Élan runs Pose Landmarker Lite locally at up to about 15 samples per second. It keeps the same model throughout a set. Coupled movements such as squats follow one visible side. For independent movements such as curls, each side calibrates separately. Once a limb starts moving, the counter follows that side through the return so a simultaneous movement counts once. The skeleton and highlighted joints use the same frame. Only the measurement is smoothed. If someone enters a gym shot, tracking continues only with a unique nearby torso match. This checks position, not identity. Start with one visible person and avoid filming bystanders.

The [camera constraints standard](https://www.w3.org/TR/mediacapture-streams/) and [zoom capabilities](https://www.w3.org/TR/image-capture/) allow a browser to expose available lenses and zoom settings. Élan requests the minimum available zoom and shows a camera list when two or more identifiable inputs are exposed. A phone may offer more lenses in its native camera app than in a browser. Loss of framing resets incomplete reps. During the return of a front-facing curl the tracker can wait up to 250 ms for an obscured wrist while the upper arm remains visible. Production uses a dedicated worker when supported. A worker initialization or read failure switches to the main-thread estimator. Development uses the main thread. The UI offers manual entry on failure. No workout images are sent to the server.

[MoveNet](https://www.tensorflow.org/hub/tutorials/movenet) is a reasonable alternative for a future device benchmark. Its 17 landmarks cover the basic joints. MediaPipe already works with Élan's visibility filtering and 33-point layout and requires no separate model conversion. The code license and model distribution terms should be reviewed separately before broad public distribution.

### Repeat the tests

After installing Chromium as described in the README, run the following from the project directory. The download is optional and uses public files under the system temporary directory or an existing ELAN_CLIPS directory. Run it once per directory. The test videos are never bundled.

```sh
node scripts/test-clips.mjs
node tests/recorded.mjs
```

The test decodes video with Chromium, samples at 100 ms intervals and runs the same detector, framing checks and counter used by the app. The following results are regression checks on selected segments used during development. They cannot establish accuracy on unseen users.

| Footage | Evaluation | Result |
| --- | --- | --- |
| [CDC half squat](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Half_squat.webm) | 16.5–36 s, oblique view, two complete cycles plus an unfinished one | Two counts at 23.1 and 30 s |
| [CDC biceps curls](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Bicep_Curls.webm) | 46.5–64.35 s, cropped to one participant, two complete cycles plus an unfinished one | Two counts at 53.2 and 59.3 s |
| Same CDC curls | 46.5–52.5 s, uncropped, two people | Counting paused |
| [FitnessScape squat](https://commons.wikimedia.org/wiki/File:Squat_-_exercise_demonstration_video.webm) | Full clip, ankles at or beyond the frame edge | Two visible cycles missed. Rejected for unreliable framing |

The CDC videos are public domain. The FitnessScape source is credited under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The latter is a negative test for unusable framing, not a demonstration for the app. Only the single-person CDC curl segment is cropped. Separate automated tests use constructed landmarks for movement rules, including seated and standing heel raises, seated hip hinges and lateral leans. These movements and the bench, machine and cable chest presses still need validation with real participants. Human testing across camera positions, ages, limited ranges, phones and browsers remains necessary.

## Pilot budget

On-device tracking has no metered provider charge. Local testing costs no hosting fees. A small public pilot could use one [DigitalOcean Basic Droplet](https://www.digitalocean.com/pricing/droplets) at USD 12 per month with weekly backups at 20%, estimated USD 14.40 per month before taxes, domain fees, extra traffic or optional services. This is a planning estimate. No infrastructure has been purchased. Keep paid AI and cloud speech keys unset during the pilot unless separate spending limits are in place. Configure HTTPS, rate limits, privacy and retention controls, database backups and monitoring before public signup.
