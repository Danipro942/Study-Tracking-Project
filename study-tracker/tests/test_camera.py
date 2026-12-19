"""Exercise Flask with simulated devices, without opening a webcam."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

import cv2
import numpy as np


def device(label, uid):
    item = Mock()
    item.localizedName.return_value = label
    item.uniqueID.return_value = uid
    return item


class CameraTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / '.study-tracker' / 'camera_config.json'
        self.path.parent.mkdir()
        self.path.write_text('{"camera_index":1,"position":"left"}')
        spec = importlib.util.spec_from_file_location('camera_app', 'src/main/backend/main.py')
        self.app = importlib.util.module_from_spec(spec)
        with patch('presence.Presence'), patch('os.path.expanduser', return_value=tmp.name):
            spec.loader.exec_module(self.app)
        self.app.presence.position = 'left'
        self.app.presence.present.return_value = True
        self.app.presence.observe.return_value = (10, 10, 40, 40)
        self.app.AVFoundation = av = Mock()
        self.mac = device('MacBook Air Camera', 'b')
        self.phone = device('iPhone Camera', 'a')
        self.devices = [self.mac, self.phone]
        av.AVCaptureDevice.devicesWithMediaType_.side_effect = lambda media: (
            self.devices if media == av.AVMediaTypeVideo else [])
        self.app.sys = Mock(platform='darwin')
        self.client = self.app.app.test_client()

    @patch('cv2.VideoCapture')
    def test_camera_order_and_reconnect(self, capture):
        capture.return_value.read.return_value = (True, None)
        data = self.client.get('/cameras').json
        self.assertEqual(data['cameras'][data['currentIndex']]['label'], 'MacBook Air Camera')
        capture.assert_not_called()
        self.assertEqual(self.client.post('/start_camera').status_code, 200)
        capture.assert_called_with(1, cv2.CAP_AVFOUNDATION)
        self.client.post('/stop_camera')
        self.devices = [self.mac]
        self.assertEqual(self.client.get('/cameras').json['currentIndex'], 0)
        self.client.post('/start_camera')
        capture.assert_called_with(0, cv2.CAP_AVFOUNDATION)
        self.assertEqual(self.client.post('/select_camera', json=data['cameras'][0]).status_code, 409)
        self.client.post('/stop_camera')
        self.devices = [self.phone]
        self.assertIsNone(self.client.get('/cameras').json['currentIndex'])
        self.assertEqual(self.client.post('/start_camera').status_code, 409)
        self.assertEqual(capture.call_count, 2)

    @patch('cv2.VideoCapture')
    def test_preferences_do_not_activate_camera(self, capture):
        item = self.client.get('/cameras').json['cameras'][0]
        response = self.client.post('/select_camera', json={**item, 'keepOff': True})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get('/cameras').json['currentIndex'], 0)
        capture.assert_not_called()

    def test_live_overlay(self):
        self.app.camera = Mock()
        self.app.camera.read.return_value = (True, np.zeros((100, 300, 3), np.uint8))
        stream = self.app.generate_frames()
        def frame():
            jpeg = next(stream).split(b'\r\n\r\n')[1]
            return cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
        self.assertTrue(frame().any())
        self.assertEqual(self.client.post('/camera_position', json={'showTracking': False}).status_code, 200)
        self.assertFalse(frame().any())
        self.assertEqual(self.client.get('/status').json['status'], 1)
        self.assertEqual(self.app.presence.observe.call_count, 2)
        self.app.presence.draw_pose.assert_called_once()
        self.app.presence.configure.assert_not_called()
        self.assertEqual(json.loads(self.path.read_text()),
                         dict(camera_index=1, position='left', show_tracking=False))
        self.assertEqual(self.client.post('/camera_position', json={'showTracking': 'false'}).status_code, 400)
        self.client.post('/camera_position', json={'showTracking': True})
        self.assertTrue(frame().any())

    def test_focus_preferences(self):
        self.app.camera = Mock()
        self.app.presence.motion.triggered.return_value = True
        self.assertEqual(self.client.get('/status').json['movement'], 'ask')
        prefs = dict(enabled=True, sensitivity='high', mode='pause')
        self.assertEqual(self.client.post('/focus',json=prefs).json, prefs)
        self.assertEqual(self.client.get('/status').json['movement'], 'pause')
        self.assertEqual(self.client.post('/focus',json={**prefs,'enabled':'false'}).status_code,400)
        self.client.post('/focus',json={**prefs,'enabled':False})
        self.assertEqual(self.client.get('/status').json,dict(status=1,movement=None))
        self.assertEqual(json.loads(self.path.read_text())['camera_index'],1)
        self.assertFalse(json.loads(self.path.read_text())['focus_enabled'])
        self.app.presence.motion.reset.reset_mock()
        self.client.post('/focus/reset')
        self.app.presence.motion.reset.assert_called_once()
