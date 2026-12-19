# Run Study Tracker on macOS

[Project overview](../README.md) · [Development log](../CHANGELOG.md) · [Release guide](RELEASING.md)

This guide runs the desktop app from source. The published code uses macOS AVFoundation and starts Python from a specific virtual environment. Windows and Linux are unverified, even though the package lists build scripts for them.

## Before you start

- Use a Mac with a webcam, Git, Node.js with npm, and Python 3.9 with `venv`. The reference setup used Apple Silicon, Node.js 24, and Python 3.9.6. Use a separate environment for this prototype.
- You'll need an internet connection for installation, sign-in, and saving study data. The camera model is [included in this repository](src/main/backend/face_landmarker.task).
- **Use test data and a unique password.** The companion server source includes debug logging of credentials and tokens. The deployed configuration has not been verified. Avoid sharing terminal output that contains account data.
- Use a trusted development machine. The local camera service has no authentication, and the Electron development configuration relaxes browser security. Do not expose port 5001 or forward it to other machines.

## 1. Download the desktop app

Open Terminal and run the commands below. Keep the same terminal open for the remaining steps.

```bash
git clone https://github.com/Danipro942/Study-Tracking-Project.git
cd Study-Tracking-Project/study-tracker
npm ci
```

## 2. Prepare the local camera service

Create the environment **inside the folder containing package.json**. Electron looks for `venv/bin/python` here.

```bash
python3.9 -m venv venv
venv/bin/python -m pip install --upgrade pip
venv/bin/python -m pip install -r requirements-macos.txt
```

If your Python 3.9 executable is named `python3`, check it with `python3 --version` and use that name in the first command. The [macOS dependency list](requirements-macos.txt) includes the AVFoundation bindings and a MediaPipe version with the APIs used in this checkout. You don't need to install a second OpenCV package or TensorFlow separately.

## 3. Connect the app to its services

Create a file called `.env` in the same folder as `package.json`. Use these two lines for the hosted account API and local camera service.

```dotenv
VITE_BACKEND_URL=https://tracking-study-server-production.up.railway.app
VITE_PYTHON_BACKEND_URL=http://127.0.0.1:5001
```

Leave off the trailing slash and `/api`. The app adds its own paths. These values are visible to the desktop client. Never put secrets in a `VITE_` variable.

The account service is a [separate project](https://github.com/Danipro942/Tracking-Study-Server). You don't need a local MongoDB instance when using the hosted service. If it's unavailable, account features will not work. The camera preview and status checks expect port 5001 even if you change the Python URL.

## 4. Start your first session

```bash
npm run dev
```

Electron starts the Python service automatically. Give it a moment to load the model.

1. Choose **Sign up** and create a test account. When signing in, use your **username** in the first field even if the label says *Email*.
2. Select **New Subject**, open the new entry in the sidebar, and click the title to rename it. Opening a subject can activate the camera. Allow camera access when macOS asks.
3. Check the preview. If you have multiple cameras, verify the image before starting. The current version can show the wrong label when an iPhone is also available.
4. Under **Study Modules**, choose **Add**, enter a topic and a goal in minutes, then select **Start**.
5. Step out of view for a few seconds. The timer should stop advancing, then continue when your face returns. Select **Stop** to save before closing. **Reset** clears the timer.

The redesigned dashboard and Focus Detection menu in the [preview](../CHANGELOG.md) are still in development.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Electron reports `spawn … Electron ENOENT` | From the app folder, run `node node_modules/electron/install.js` to restore the missing Electron executable, then retry `npm run dev`. |
| Camera stays on the loading screen | Run `curl http://127.0.0.1:5001/status` while the app is open. A JSON response with status 0 means the service is responding but has no confirmed presence. If the connection fails, check the Python output in Terminal. |
| Python cannot import AVFoundation or MediaPipe | Run `venv/bin/python -m pip install -r requirements-macos.txt` in the app folder. Check that you used Python 3.9 for this environment. |
| Camera permission denied | Check **System Settings → Privacy & Security → Camera** on macOS, then quit and reopen the app. |
| Sign-in fails | Check the username, network connection, and `.env` location. Restart the app after editing `.env`. |

## What was checked

The macOS Python packages were installed in isolation on Apple Silicon. The published service loaded its model, returned a status response, and processed a blank frame. The npm lockfile was checked with a dry run. A fresh installation with live account sign-in and a physical webcam still needs end-to-end verification.
