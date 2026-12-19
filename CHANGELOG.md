# Study Tracker development log

[Project overview](README.md) · [Run on macOS](study-tracker/README.md)

## In development · December 2026

These changes are being tested locally. They are **not included in the current GitHub checkout**.

### December 19 · Walking away from the desk

Sometimes I get up to check something across the room and the camera can still see me. I'm testing **Focus Detection** to catch that case.

The prototype learns a reference position from the first few seconds with my shoulders in a stable position. It then looks for sustained changes in position or apparent distance. The default setting waits about 10 seconds and asks **Still studying?** The timer and module pause while the question is open. Without a reply, the session stays paused after 15 seconds.

I'm testing three sensitivity levels and a choice between asking first and pausing automatically. The thresholds still need testing with different desks, lighting, and camera angles.

### December 16 · A second monitor and a new interface

![Camera settings preview with the left-hand monitor selected and a switch for tracking markers](docs/images/camera-preview.png)

*Local prototype with a simulated camera list. No live camera image is shown.*

- **Side cameras.** Choose left, front, or right. A profile detector and upper-body landmarks help when a hand or a side view obscures the face.
- **Camera selection.** Match camera names to the order OpenCV uses so a MacBook camera and an iPhone do not trade labels.
- **Visual feedback.** Hide the tracking markers without disabling detection. A blue and purple wave moves while the timer counts.
- **Subjects.** Choose an icon and accent color for each class. Only the selected class shows its color.

## On GitHub · July 23, 2026

The [initial desktop version](https://github.com/Danipro942/Study-Tracking-Project/tree/3bce69a2dccb783670dbee16b0421a68a1efd643) includes account sign-in, subjects, timed study modules, a live camera preview, and local face detection. This is the version covered by the setup guide.
