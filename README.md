<div align="center">

# Study Tracker

**A desktop study timer that stops counting when you step away.**

[Run on macOS](study-tracker/README.md) · [How it works](#how-it-works) · [Camera & privacy](#camera-and-privacy) · [Project updates](CHANGELOG.md)

</div>

![Development preview of Study Tracker showing a Calculus session with 42 of 60 minutes completed](docs/images/home-preview.png)

*Preview of the next version using sample data. The [setup guide](study-tracker/README.md) covers the version currently on `main`, which has an earlier interface.*

## Why I built it

Before a quiz, I wanted to answer a simple question. How much time had I actually spent practicing derivatives?

I could start a stopwatch easily enough. Remembering to stop it was harder. I'd get up, walk around my room, or get distracted and come back to a timer that had counted the whole break. By the time an exam came around, I couldn't tell which topics I'd practiced enough and which ones still needed work.

I built Study Tracker for my own classes. I wanted to organize my time by subject, set a goal for each topic, and take a break without having to remember another button.

## How it works

1. **Choose a subject.** Create a class such as Calculus, then split it into study modules. For example, plan 20 minutes for limits, 30 for derivatives, and 10 for integrals.
2. **Start a session.** The desktop app checks for a face using the camera on your computer. While you're present and the timer is running, the subject timer and active module advance together.
3. **Step away.** After about three seconds without a detected face, the timer stops adding time. When you return, it resumes if the session is still running. A manual stop stays stopped.
4. **Save your progress.** Use **Stop** before quitting or changing computers. Sign in with the same account to retrieve your saved subjects, timers, and module progress.

**Presence is an estimate of study time.** The app can miss you when you lean over a notebook. It can also count time when you're sitting at your desk looking at your phone. It cannot tell what you're thinking about or whether you're learning.

## Camera and privacy

| What | Where it goes |
| --- | --- |
| Camera frames, face landmarks, and presence decisions | OpenCV and MediaPipe process them on your computer. The desktop app gets its live preview and presence status from a local Python service. The tracking code does not record video or send frames to the account server. |
| Camera choice and sign-in session | The camera preference stays on the computer. The desktop app stores a sign-in token locally. |
| Account and study data | The [account server](https://github.com/Danipro942/Tracking-Study-Server) handles sign-in and stores account details, subjects, descriptions, timers, and module progress. This is what makes saved progress available on another computer. |
| Profile photo | A photo you choose to upload is sent to the server separately from the live camera feed. |

> [!IMPORTANT]
> This is a personal development project. The local camera service listens on `127.0.0.1:5001` without requiring a login. Keep that port private and turn off the camera when you're done. Use a test account with a unique password while trying the app. [Read the setup precautions](study-tracker/README.md#before-you-start).

## What I'm working on

My laptop sits beside a larger monitor. When I look at the screen in front of me, the camera sees my profile. Sometimes I also rest my forehead on my hand while solving a problem. Both can look like an empty desk to a face detector.

I'm testing a way to use the position of my head and shoulders to keep the timer going in those situations, while asking me to check in if I start walking around the room.

[See the development log and camera preview →](CHANGELOG.md)

## Explore the code

| Component | Technology | Responsibility |
| --- | --- | --- |
| [Desktop app](study-tracker/src/main/index.ts) | Electron, TypeScript | Starts the window and local camera service |
| [Study workspace](study-tracker/src/renderer/src/components/Workspace) | React, TypeScript | Displays the preview and decides when to advance the timer |
| [Study plan](study-tracker/src/renderer/src/components/StudyPlan) | React | Tracks module goals and saves progress |
| [Camera service](study-tracker/src/main/backend/main.py) | Python, Flask, OpenCV, MediaPipe | Processes frames and reports presence |
| [Account API](https://github.com/Danipro942/Tracking-Study-Server) | Node.js, Express, MongoDB | Manages accounts and saved study data |

If you try it and the timer pauses unexpectedly, [open an issue](https://github.com/Danipro942/Study-Tracking-Project/issues) with your macOS version, camera position, and what you were doing. A written description is enough. Please leave out private images, tokens, and account details.
