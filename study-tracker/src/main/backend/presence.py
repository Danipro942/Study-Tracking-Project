"""Camera presence tracking. Call under the camera lock."""
from focus import DeskMotion
import os
import time

import cv2
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision


POSITIONS = ('left', 'front', 'right')


class Presence:
    def __init__(self, model_path, position):
        self.motion = DeskMotion()
        self.sensitivity = 'medium'
        self.model_path = model_path
        self.detectors = {}
        self.profile = None
        self.pose = None
        self.configure(position)

    def configure(self, position):
        side = position != 'front'
        if side not in self.detectors:
            threshold = 0.35 if side else 0.5
            options = vision.FaceLandmarkerOptions(
                base_options=python.BaseOptions(model_asset_path=self.model_path),
                min_face_detection_confidence=threshold,
                min_face_presence_confidence=threshold,
                num_faces=1
            )
            self.detectors[side] = vision.FaceLandmarker.create_from_options(options)
        if side and self.profile is None:
            path = os.path.join(cv2.data.haarcascades, 'haarcascade_profileface.xml')
            self.profile = cv2.CascadeClassifier(path)
        self.position = position
        self.detector = self.detectors[side]
        self.reset()

    def reset(self):
        self.motion.reset()
        self.last_seen = None
        self.last_pose_probe = float("-inf")
        self.last_confirmation = float("-inf")
        self.pose_points = {}
        self.shoulder_center = None
        self.last_probe = float('-inf')
        self.candidate = None

    def present(self):
        grace = 3 if self.position == 'front' else 6
        return self.last_seen is not None and time.monotonic() - self.last_seen <= grace

    def _profile_box(self, frame, now):
        # Probe at most five times a second, only when landmarks are missing.
        if self.profile.empty() or now - self.last_probe < 0.2:
            return None
        if now - self.last_probe > 1:
            self.candidate = None
        self.last_probe = now
        w = frame.shape[1]
        scale = min(1, 480 / w)
        small = cv2.resize(frame, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        gray = cv2.equalizeHist(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY))
        # The preview is mirrored. Try the expected orientation first, then
        # the reverse for external cameras and turns towards the laptop.
        flip_first = self.position == 'right'
        for flip in (flip_first, not flip_first):
            image = cv2.flip(gray, 1) if flip else gray
            boxes = self.profile.detectMultiScale(image, 1.1, 6, minSize=(36, 36))
            if len(boxes):
                x, y, width, height = max(boxes, key=lambda box: box[2])
                if flip:
                    x = gray.shape[1] - x - width
                # Require two nearby hits to reject isolated false positives.
                previous = self.candidate
                self.candidate = (x, y)
                if previous and abs(previous[0]-x) < width/2 and abs(previous[1]-y) < height/2:
                    return tuple(int(v / scale) for v in (x, y, x+width, y+height))
                return None
        self.candidate = None
        return None

    def _upper_body(self, rgb, now):
        # Static images force a fresh detection instead of extrapolating a
        # previous pose after the student leaves the desk.
        elapsed = now - self.last_pose_probe
        if elapsed < 0.125:
            return False
        self.last_pose_probe = now
        self.pose_points = {}
        if self.pose is None:
            self.pose = mp.solutions.pose.Pose(static_image_mode=True, model_complexity=1)
        h, w = rgb.shape[:2]
        if w > 384:
            rgb = cv2.resize(rgb, (384, round(384*h/w)), interpolation=cv2.INTER_AREA)
        result = self.pose.process(rgb).pose_landmarks
        # The preview refreshes independently of the slower presence check.
        check = now - self.last_confirmation >= 0.5
        if check:
            previous = self.shoulder_center if now - self.last_confirmation <= 1.5 else None
            self.last_confirmation = now
            self.shoulder_center = None
        if not result:
            return False

        def visible(point):
            return point.visibility >= 0.7 and 0 <= point.x <= 1 and 0 <= point.y <= 1

        joint = mp.solutions.pose.PoseLandmark
        points = result.landmark
        joints = (joint.NOSE, joint.LEFT_EAR, joint.RIGHT_EAR,
                  joint.LEFT_SHOULDER, joint.RIGHT_SHOULDER,
                  joint.LEFT_ELBOW, joint.RIGHT_ELBOW, joint.LEFT_WRIST, joint.RIGHT_WRIST)
        self.pose_points = {
            j: (round(points[j].x * (w-1)), round(points[j].y * (h-1)))
            for j in joints if visible(points[j])
        }
        if not check:
            return False
        left, right = points[joint.LEFT_SHOULDER], points[joint.RIGHT_SHOULDER]
        if not (visible(left) and visible(right)):
            return False
        cx, cy = (left.x + right.x)/2, (left.y + right.y)/2
        head = (points[joint.NOSE], points[joint.LEFT_EAR], points[joint.RIGHT_EAR])
        # Observe before filtering distant figures or returning for front cameras.
        if self.sensitivity:
            top = min((p.y for p in head if visible(p)), default=cy)
            self.motion.observe(now, cx, cy, abs(left.x-right.x), top, self.sensitivity)
        if self.position == 'front':
            return False
        # Reject small background figures. A visible ear can replace the nose
        # when a hand covers the face or the head is turned.
        if abs(left.x - right.x) < 0.08:
            return False
        if not any(visible(p) and p.y < cy - 0.04 for p in head):
            return False
        self.shoulder_center = (cx, cy)
        return (previous is not None and abs(cx - previous[0]) < 0.2
                and abs(cy - previous[1]) < 0.2)

    def draw_pose(self, frame):
        """Draw only recent, visible landmarks in mirrored camera coordinates."""
        if not self.pose_points or time.monotonic() - self.last_pose_probe > 0.4:
            return
        points = self.pose_points.copy()
        j = mp.solutions.pose.PoseLandmark
        links = [(j.LEFT_SHOULDER, j.RIGHT_SHOULDER),
                 (j.LEFT_SHOULDER, j.LEFT_ELBOW), (j.LEFT_ELBOW, j.LEFT_WRIST),
                 (j.RIGHT_SHOULDER, j.RIGHT_ELBOW), (j.RIGHT_ELBOW, j.RIGHT_WRIST)]
        if j.LEFT_SHOULDER in points and j.RIGHT_SHOULDER in points:
            a, b = points[j.LEFT_SHOULDER], points[j.RIGHT_SHOULDER]
            points['neck'] = ((a[0]+b[0])//2, (a[1]+b[1])//2)
            ears = [points[k] for k in (j.LEFT_EAR, j.RIGHT_EAR) if k in points]
            if ears:
                points['head'] = tuple(round(sum(axis)/len(ears)) for axis in zip(*ears))
                links.append(('neck', 'head'))
            else:
                links.append(('neck', j.NOSE))

        size = max(2, round(frame.shape[0] / 240))
        outline, cyan = (48, 26, 12), (255, 230, 50)
        for color, width in ((outline, size+2), (cyan, size)):
            for a, b in links:
                if a in points and b in points:
                    cv2.line(frame, points[a], points[b], color, width, cv2.LINE_AA)
        for point in self.pose_points.values():
            for radius, color in ((2*size+1, outline), (2*size, cyan), (size, (255, 255, 255))):
                cv2.circle(frame, point, radius, color, -1, cv2.LINE_AA)

    def observe(self, frame):
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        result = self.detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
        now = time.monotonic()
        box = None
        if result.face_landmarks:
            self.candidate = None
            h, w = frame.shape[:2]
            points = result.face_landmarks[0]
            xs = [int(p.x*w) for p in points]
            ys = [int(p.y*h) for p in points]
            box = (max(0, min(xs)-20), max(0, min(ys)-20),
                   min(w, max(xs)+20), min(h, max(ys)+20))
        elif self.position != 'front':
            box = self._profile_box(frame, now)
        body_present = self._upper_body(rgb, now)
        if box is not None:
            self.last_seen = now
            self.shoulder_center = None
        elif body_present:
            # Presence without a visible face should not draw a face rectangle.
            self.last_seen = now
        return box
