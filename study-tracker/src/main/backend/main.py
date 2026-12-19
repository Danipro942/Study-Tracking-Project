import cv2 #For camera access and image processing
import json # TO format the data to be sent to the frontend
from flask_cors import CORS
import sys
import threading
import os
import hashlib
import time
from focus import LEVELS
if sys.platform == "darwin":
    import AVFoundation


# --- Flask Imports ---
from flask import Flask, Response, jsonify, request
import logging


from presence import POSITIONS, Presence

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


# Fallback for older configurations without a stable device identifier.
CAMERA_INDEX = int(os.environ.get('CAMERA_INDEX', 0))

# Remembers the user's camera choice across restarts, so the app doesn't
# reset to CAMERA_INDEX/index 0 every launch (which, depending on what macOS
# happens to enumerate first, might be a phone via Continuity Camera instead
# of the laptop's own webcam).
CONFIG_DIR = os.path.join(os.path.expanduser('~'), '.study-tracker')
CONFIG_PATH = os.path.join(CONFIG_DIR, 'camera_config.json')


def load_config():
    try:
        with open(CONFIG_PATH) as f:
            config = json.load(f)
            return config if isinstance(config, dict) else {}
    except (OSError, ValueError):
        return {}


def save_config(**changes):
    updated = {**config, **changes}
    os.makedirs(CONFIG_DIR, exist_ok=True)
    with open(CONFIG_PATH + '.tmp', 'w') as f:
        json.dump(updated, f)
    os.replace(CONFIG_PATH + '.tmp', CONFIG_PATH)
    config.update(changes)


config = load_config()
current_camera_index = config.get('camera_index', CAMERA_INDEX)
current_camera_id = config.get('camera_id')
position = config.get('position')
presence = Presence(model_path, position if position in POSITIONS else 'front')
camera = None
camera_lock = threading.Lock()


def focus_settings():
    return dict(enabled=config.get('focus_enabled', True),
                sensitivity=config.get('focus_sensitivity', 'medium'),
                mode=config.get('focus_mode', 'ask'))


def configure_focus():
    settings = focus_settings()
    presence.sensitivity = settings['sensitivity'] if settings['enabled'] else None
    presence.motion.reset()


configure_focus()


@app.route('/focus', methods=['GET', 'POST'])
def focus():
    with camera_lock:
        if request.method == 'POST':
            data = request.get_json(silent=True)
            if (not isinstance(data, dict) or not isinstance(data.get('enabled'), bool)
                    or not isinstance(data.get('sensitivity'), str)
                    or data['sensitivity'] not in LEVELS or data.get('mode') not in ('ask', 'pause')):
                return jsonify(message='Invalid focus settings'), 400
            try:
                save_config(focus_enabled=data['enabled'], focus_sensitivity=data['sensitivity'],
                            focus_mode=data['mode'])
            except OSError:
                return jsonify(message='Could not save focus settings'), 500
            configure_focus()
        return jsonify(focus_settings())


@app.post('/focus/reset')
def reset_focus():
    with camera_lock:
        presence.motion.reset()
        return jsonify(ok=True)


@app.route('/camera_position', methods=['GET', 'POST'])
def camera_position():
    with camera_lock:
        if request.method == 'POST':
            data = request.get_json(silent=True)
            if not isinstance(data, dict) or not data.keys() & {'position', 'showTracking'}:
                return jsonify(message='Missing camera setting'), 400
            position = data.get('position', presence.position)
            show = data.get('showTracking', config.get('show_tracking', True))
            if position not in POSITIONS or not isinstance(show, bool):
                return jsonify(message='Invalid camera setting'), 400
            previous = presence.position
            if previous != position:
                presence.configure(position)
            try:
                save_config(position=position, show_tracking=show)
            except OSError:
                if previous != position:
                    presence.configure(previous)
                return jsonify(message='Could not save camera settings'), 500
        return jsonify(position=presence.position, showTracking=config.get('show_tracking', True))


MAX_CAMERA_INDEX_TO_PROBE = 5

def list_available_cameras():
    """AVFoundation lists connected camera devices with their real names —
    without opening/activating any of them (unlike cv2.VideoCapture, which
    for Continuity Camera actually wakes up the iPhone's camera just to
    check whether it exists)."""
    # Match OpenCV cap_avfoundation_mac.mm: combine both lists BEFORE sorting.
    devices = [device for media in (AVFoundation.AVMediaTypeVideo, AVFoundation.AVMediaTypeMuxed)
               for device in AVFoundation.AVCaptureDevice.devicesWithMediaType_(media)]
    devices.sort(key=lambda device: str(device.uniqueID()))
    return [{'index': i, 'label': str(device.localizedName()),
             'id': hashlib.sha256(str(device.uniqueID()).encode()).hexdigest()}
            for i, device in enumerate(devices)]


def resolve_camera(devices, device_id, index):
    if device_id:
        return next((d for d in devices if d['id'] == device_id), None)
    return next((d for d in devices if d['index'] == index), None)


def scan_available_cameras(max_index=MAX_CAMERA_INDEX_TO_PROBE):
    """Best-effort diagnostic: prints which camera indices actually open and
    what resolution they report, so you can tell them apart (e.g. an iPhone
    via Continuity Camera usually reports a very different resolution than a
    laptop's built-in webcam) and pick the right one via CAMERA_INDEX."""
    print("--- 🔍 SCANNING FOR AVAILABLE CAMERAS ---")
    if sys.platform == 'darwin':
        for cam in list_available_cameras():
            print(f"  [{cam['index']}] {cam['label']}")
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
            box = presence.observe(frame)
            studying = presence.present()
            if config.get('show_tracking', True):
                presence.draw_pose(frame)
                status = 'PRESENT' if studying else 'AWAY'
                color = (0, 255, 0) if studying else (0, 0, 255)
                if box is not None:
                    cv2.rectangle(frame, box[:2], box[2:], color, 2)
                cv2.putText(frame, 'Current Status: ' + status, (10, 20),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)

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
        with camera_lock:
            cameras = list_available_cameras()
            selected = resolve_camera(cameras, current_camera_id, current_camera_index)
            return jsonify(cameras=cameras, currentIndex=selected['index'] if selected else None)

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
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or type(data.get('index')) is not int or data['index'] < 0:
        return jsonify(message='Invalid camera index'), 400
    with camera_lock:
        return open_camera(data['index'], data.get('id'), data.get('keepOff') is True)


@app.route('/start_camera', methods=['POST'])
def start_camera():
    with camera_lock:
        if camera is not None and camera.isOpened():
            return jsonify(message='Camera is already running')
        return open_camera(current_camera_index, current_camera_id)


def open_camera(index, device_id, keep_off=False):
    global camera, current_camera_index, current_camera_id
    if sys.platform == 'darwin':
        devices = list_available_cameras()
        selected = resolve_camera(devices, device_id, index)
        # An old numeric preference may now point past the only remaining device.
        if not selected and not device_id and len(devices) == 1 and index == current_camera_index:
            selected = devices[0]
        if not selected:
            return jsonify(message='Camera disconnected. Select an available camera.'), 409
        index, device_id = selected['index'], selected['id']

    if keep_off and (camera is None or not camera.isOpened()):
        save_config(camera_index=index, camera_id=device_id)
        current_camera_index, current_camera_id = index, device_id
        return jsonify(index=index)

    if camera is not None:
        camera.release()
        camera = None
    presence.reset()
    backend = cv2.CAP_AVFOUNDATION if sys.platform == 'darwin' else cv2.CAP_ANY
    candidate = cv2.VideoCapture(index, backend)
    if not candidate.isOpened() or not candidate.read()[0]:
        candidate.release()
        return jsonify(message='Camera feed could not be accessed'), 403

    camera = candidate
    current_camera_index, current_camera_id = index, device_id
    if config.get('camera_index') != index or config.get('camera_id') != device_id:
        try:
            save_config(camera_index=index, camera_id=device_id)
        except OSError as error:
            print(f'Could not save camera preference: {error}')
    return jsonify(message='Camera started successfully', index=index)


@app.route('/stop_camera', methods=['POST'])
def stop_camera():
    global camera

    with camera_lock:
        presence.reset()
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
        present = presence.present()
        settings = focus_settings()
        moved = present and settings['enabled'] and presence.motion.triggered(time.monotonic())
        return jsonify(status=int(present), movement=settings['mode'] if moved else None)

# Use TWO underscores on each side: __name__ and __main__
if __name__ == "__main__":
    print("--- PYTHON SERVER STARTING ON PORT 5001 ---")
    print(f"--- Using CAMERA_INDEX={CAMERA_INDEX} (override with the CAMERA_INDEX env var) ---")
    scan_available_cameras()
    sys.stdout.flush()
    app.run(host='127.0.0.1', port=5001, threaded=True, debug=False)