import cv2 #For camera access and image processing
import json # TO format the data to be sent to the frontend
from flask_cors import CORS
import sys
import threading
import os
import time
import AVFoundation


# --- Flask Imports ---
from flask import Flask, Response, jsonify, request
import logging


# --- MediaPipe Imports ---
import mediapipe as mp 
from mediapipe.framework.formats import landmark_pb2 
from mediapipe.tasks import python
from mediapipe.tasks.python import vision

app = Flask(__name__)
# Mute Flask's default logging to keep the console clean
log = logging.getLogger('werkzeug')
log.setLevel(logging.ERROR) 

CORS(app)

# This ensures Python looks for the .task file in the exact folder main.py is in
current_dir = os.path.dirname(os.path.abspath(__file__))
model_path = os.path.join(current_dir, 'face_landmarker.task')

if not os.path.exists(model_path):
    print(f'❌ ERROR: Model file not found at {model_path}')
    sys.exit(1)


#Configure the modern Face Landmarker
base_options = python.BaseOptions(model_asset_path=model_path)
options = vision.FaceLandmarkerOptions(
    base_options=base_options,
    output_face_blendshapes=True,
    output_facial_transformation_matrixes=True,
    num_faces=1
)
detector = vision.FaceLandmarker.create_from_options(options)


mp_drawing = mp.solutions.drawing_utils # Opening the tool package
# We use a thin green line for the mesh drawing

drawing_spec = mp_drawing.DrawingSpec(thickness=1, circle_radius=1, color=(0,255,0))
drawing_spec_iris = mp_drawing.DrawingSpec(color=(255, 0, 0), thickness=1)

# Which physical camera index to open. There's no reliable, dependency-free
# way in OpenCV to say "always pick the built-in webcam" — the OS can
# reorder indices depending on what's connected (a USB webcam, a virtual
# camera from Zoom/OBS, or on macOS an iPhone via Continuity Camera). If the
# wrong device gets picked, set CAMERA_INDEX in the environment (see the
# startup scan below for which index maps to which resolution) instead of
# editing this file.
CAMERA_INDEX = int(os.environ.get('CAMERA_INDEX', 0))

# Remembers the user's camera choice across restarts, so the app doesn't
# reset to CAMERA_INDEX/index 0 every launch (which, depending on what macOS
# happens to enumerate first, might be a phone via Continuity Camera instead
# of the laptop's own webcam).
CONFIG_DIR = os.path.join(os.path.expanduser('~'), '.study-tracker')
CONFIG_PATH = os.path.join(CONFIG_DIR, 'camera_config.json')


def load_saved_camera_index():
    try:
        with open(CONFIG_PATH) as f:
            return json.load(f).get('camera_index')
    except Exception:
        return None


def save_camera_index(index):
    try:
        os.makedirs(CONFIG_DIR, exist_ok=True)
        with open(CONFIG_PATH, 'w') as f:
            json.dump({'camera_index': index}, f)
    except Exception as e:
        print(f'Could not save camera preference: {e}')


_saved_camera_index = load_saved_camera_index()
# The camera index actually in use right now. Starts from whatever was saved
# last time (if any), else CAMERA_INDEX. The user can change it at runtime
# via POST /select_camera (the frontend's camera picker dropdown) — this is
# what start_camera() opens from then on.
current_camera_index = _saved_camera_index if _saved_camera_index is not None else CAMERA_INDEX

current_student_status = 0
camera = None
camera_lock = threading.Lock() # 🔒 NUEVO: EL CANDADO DE SEGURIDAD
last_time_seen = time.time() # Initialize the last seen time to the current time
MAX_CAMERA_INDEX_TO_PROBE = 5

def list_available_cameras():
    """AVFoundation lists connected camera devices with their real names —
    without opening/activating any of them (unlike cv2.VideoCapture, which
    for Continuity Camera actually wakes up the iPhone's camera just to
    check whether it exists)."""
    devices = AVFoundation.AVCaptureDevice.devicesWithMediaType_(AVFoundation.AVMediaTypeVideo)
    available_cameras = []
    for i, device in enumerate(devices):
        available_cameras.append({
            'index': i,
            'name': str(device.localizedName()),
            'uniqueID': str(device.uniqueID())
        })
    return available_cameras

def scan_available_cameras(max_index=MAX_CAMERA_INDEX_TO_PROBE):
    """Best-effort diagnostic: prints which camera indices actually open and
    what resolution they report, so you can tell them apart (e.g. an iPhone
    via Continuity Camera usually reports a very different resolution than a
    laptop's built-in webcam) and pick the right one via CAMERA_INDEX."""
    print("--- 🔍 SCANNING FOR AVAILABLE CAMERAS ---")
    if sys.platform == 'darwin':
        for cam in list_available_cameras():
            print(f"  [{cam['index']}] {cam['name']} (uniqueID={cam['uniqueID']})")
        print("--- 🔍 SCAN COMPLETE ---")
    else:
        for index in range(max_index):
            probe = cv2.VideoCapture(index)
            if probe.isOpened():
                success, frame = probe.read()
                if success:
                    h, w = frame.shape[:2]
                    marker = " <- CAMERA_INDEX" if index == CAMERA_INDEX else ""
                    print(f"  [{index}] opened, frame size {w}x{h}{marker}")
                else:
                    print(f"  [{index}] opened but could not read a frame")
                probe.release()
        print("--- 🔍 SCAN COMPLETE (set CAMERA_INDEX env var to change the pick) ---")



def generate_frames():
    # -- Global State
    global current_student_status
    global last_time_seen
    global camera


    consecutive_read_failures = 0
    # A single dropped frame from a USB/webcam driver is normal and transient —
    # it used to kill the entire MJPEG stream on the very first miss, forcing
    # the frontend through its 1s retry/reconnect cycle (visible as a stutter/
    # freeze). Now we only give up after several drops in a row, which means
    # a real disconnect.
    MAX_CONSECUTIVE_READ_FAILURES = 10

    while True:
        with camera_lock:
            #Check if the camera is actually turned on
            if camera is None or not camera.isOpened():
                # not camera.isOpened(): Even if the camera object exists, is the physical hardware actually on and responding? (Maybe it got unplugged, or another app is blocking it).
                camera = None # Just to be safe, we set it to None to indicate it's not available. This will trigger the React frontend to show an error message and avoid trying to read from a dead camera feed.
                print("--- ❌ CAMERA IS NOT AVAILABLE ---")
                break

            success,frame = camera.read()

            if not success:
                consecutive_read_failures += 1
                print(f"--- ❌ CAMERA FEED DROPPED FRAME ({consecutive_read_failures}/{MAX_CONSECUTIVE_READ_FAILURES}) ---")
                if consecutive_read_failures >= MAX_CONSECUTIVE_READ_FAILURES:
                    print("--- ❌ CAMERA FEED DROPPED OR DENIED ---")
                    break
                continue

            consecutive_read_failures = 0

            #Flip the frame horizontally for a 'mirror' effect (more naturally for users)
            frame = cv2.flip(frame,1)
            #Mediapipe Read RGB, and the camera gives yus BGR so let's change it
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            
            # The new Tasks API requires converting th frame to an 'mp.Image' first         
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)

            #Run Inference
            detection_result = detector.detect(mp_image)

            # Default state is Distracted
            current_status = 'DISTRACTED'
            text_color = (0, 0, 255)

        #Draw Results if a face is found

        if detection_result.face_landmarks:

            # We had a problem, Sometimes the model lost the face for a few frames even when the user was clearly in front of the camera.
            # To avoid a flickering effect between "Studying" and "Distracted" states, we implement
            # a simple cooldown period. If the state changes, we wait for a short duration before allowing
            # it to change again.

            last_time_seen = time.time() # Update the last seen time whenever a face is detected

            #If a face is found, Change the status to Stutying

            # Changinf Global Variable
            current_student_status = 1
            current_status = 'STUDYING'
            text_color = (0, 255, 0)

            for face_landmarks in detection_result.face_landmarks:
                #Convert the new data format back to the format the dawing utility expects
                face_landmarks_proto = landmark_pb2.NormalizedLandmarkList()
                face_landmarks_proto.landmark.extend([
                    landmark_pb2.NormalizedLandmark(x=lm.x, y=lm.y, z=lm.z)
                    for lm in face_landmarks
                ])

                # Draw the Face Mesh
                # 1. Get the current frame dimensions
                h, w, _ = frame.shape
                
                # 2. Initialize min and max variables to find the face boundaries
                x_min, y_min = w, h
                x_max = y_max = 0
                
                # 3. Loop through all the facial points to find the extreme edges
                for landmark in face_landmarks:
                    # Convert normalized coordinates (0.0 to 1.0) to actual pixel coordinates
                    x, y = int(landmark.x * w), int(landmark.y * h)
                    
                    if x < x_min: x_min = x
                    if y < y_min: y_min = y
                    if x > x_max: x_max = x
                    if y > y_max: y_max = y
                
                # Optional: Add a little padding so the box doesn't hug the face too tightly
                padding = 20
                x_min = max(0, x_min - padding)
                y_min = max(0, y_min - padding)
                x_max = min(w, x_max + padding)
                y_max = min(h, y_max + padding)
                
                # 4. Draw the bounding box
                # cv2.rectangle(image, top_left_corner, bottom_right_corner, color, thickness)
                cv2.rectangle(frame, (x_min, y_min), (x_max, y_max), (0, 255, 0), 2)
        else:
            # If no face is detected, We check how long it's been since we last saw a face. If it's been less than 3 seconds, we keep the status as "Studying" to avoid flickering.
            current_time = time.time()
            last_time_seen_detected = current_time - last_time_seen
            print(f'No face detected. Last seen: {last_time_seen_detected:.2f} seconds ago.')
            if last_time_seen_detected > 3.0:
                current_student_status = 0
                print('Distracted')

                #Future TensorFLow Logic will go here
        cv2.putText(frame, 'Current Status: ' + current_status , (10,20), cv2.FONT_HERSHEY_SIMPLEX, 0.7, text_color, 2)

        # Enconde the frame as a JPEG
        ret, buffer = cv2.imencode('.jpg', frame)
        frame_bytes = buffer.tobytes()
        yield (b'--frame\r\n' + b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')


@app.route('/video_feed')
def video_feed():
    return Response(generate_frames(),mimetype='multipart/x-mixed-replace; boundary=frame')

@app.route('/cameras')
def list_cameras():
    """Reports which cameras are available, so the frontend can render a
    picker instead of the user guessing an index.

    On macOS, uses AVFoundation (list_available_cameras) to get real device
    names WITHOUT opening/activating any of them — critical for Continuity
    Camera, since actually opening it wakes up the iPhone's camera just to
    check if it exists. On other platforms, falls back to the old method:
    probing each cv2 index directly and labeling by resolution (less
    friendly, but doesn't need any macOS-only dependency)."""
    if sys.platform == 'darwin':
        cameras = [
            {'index': cam['index'], 'label': cam['name']}
            for cam in list_available_cameras()
        ]
        return jsonify({'cameras': cameras, 'currentIndex': current_camera_index})

    cameras = []
    for index in range(MAX_CAMERA_INDEX_TO_PROBE):
        if index == current_camera_index and camera is not None and camera.isOpened():
            # This one is already open and in active use by the live feed.
            # Opening a second VideoCapture for the same physical device
            # fails on most platforms (a camera can only have one consumer
            # at a time) — so instead of probing it again, reuse the frame
            # from the handle that's already running.
            with camera_lock:
                success, frame = camera.read()
            if success:
                h, w = frame.shape[:2]
                cameras.append({'index': index, 'label': f'Camera {index} ({w}x{h})'})
            continue

        probe = cv2.VideoCapture(index)
        if probe.isOpened():
            success, frame = probe.read()
            if success:
                h, w = frame.shape[:2]
                cameras.append({'index': index, 'label': f'Camera {index} ({w}x{h})'})
            probe.release()
    return jsonify({'cameras': cameras, 'currentIndex': current_camera_index})

@app.route('/select_camera', methods=['POST'])
def select_camera():
    global camera, current_camera_index
    data = request.get_json(silent=True) or {}
    index = data.get('index')
    if index is None:
        return jsonify({'message': 'index is required'}), 400

    with camera_lock:
        # Release whatever camera is currently open before switching to the
        # new one — two VideoCapture objects on the same or different
        # devices at once is exactly the kind of state that caused the lag/
        # freeze bugs we fixed earlier.
        if camera is not None and camera.isOpened():
            camera.release()
        camera = None

        candidate = cv2.VideoCapture(int(index))
        if not candidate.isOpened():
            return jsonify({'message': 'Could not open the selected camera'}), 403

        success, _ = candidate.read()
        if not success:
            candidate.release()
            return jsonify({'message': 'Selected camera feed could not be accessed'}), 403

        camera = candidate
        current_camera_index = int(index)
        save_camera_index(current_camera_index)
        return jsonify({'message': 'Camera switched successfully', 'index': current_camera_index}), 200

@app.route('/start_camera', methods=['POST'])
def start_camera():
    global camera
    print("--- STARTING CAMERA ---")
    with camera_lock:
        if camera is None or not camera.isOpened():
            # Opens whichever camera was last selected via /select_camera
            # (or CAMERA_INDEX/the env var default if none was ever picked).
            camera = cv2.VideoCapture(current_camera_index)
            if not camera.isOpened():
                camera = None
                return jsonify({'message': 'Camera permission denied or disconnected'}), 403

            suceess, test_frame = camera.read()
            if not suceess:
                camera.release()
                camera = None
                return jsonify({'message': 'Camera feed could not be accessed'}), 403

            return jsonify({'message': 'camera started successfully'}), 200

        return jsonify({'message': 'Camera is already running'}), 200

@app.route('/stop_camera', methods=['POST'])
def stop_camera():
    global camera

    with camera_lock:
        #release the hardware and reset the variable
        if camera is not None and camera.isOpened():
            camera.release()
            camera = None
            return jsonify({'message': 'Camera stopped successfully'}), 200

        return jsonify({'message': 'Camera was already off'}), 200

@app.route('/status')
def get_status():
    # This sends a JSON package to React: {'status': 'Studying}
    with camera_lock:
        if camera is None or not camera.isOpened():
            return jsonify({'status': 0})
        return jsonify({'status': current_student_status})

# Use TWO underscores on each side: __name__ and __main__
if __name__ == "__main__":
    print("--- PYTHON SERVER STARTING ON PORT 5001 ---")
    print(f"--- Using CAMERA_INDEX={CAMERA_INDEX} (override with the CAMERA_INDEX env var) ---")
    scan_available_cameras()
    sys.stdout.flush()
    app.run(host='127.0.0.1', port=5001, threaded=True, debug=False)