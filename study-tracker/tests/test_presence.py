"""Run with PYTHONPATH=src/main/backend venv/bin/python -m unittest discover -s tests."""
import unittest
from unittest.mock import Mock, patch

import numpy as np

from presence import Presence


class PresenceTests(unittest.TestCase):
    def setUp(self):
        with patch('presence.vision.FaceLandmarker.create_from_options'):
            self.tracker = Presence('unused.task', 'left')
        self.tracker.detector.detect.return_value.face_landmarks = []
        self.tracker.profile = Mock()
        self.tracker.profile.empty.return_value = False
        self.tracker.profile.detectMultiScale.return_value = []
        self.tracker.pose = Mock()
        self.tracker.pose.process.return_value.pose_landmarks = None
        self.frame = np.zeros((240, 320, 3), dtype=np.uint8)

    @patch('presence.time.monotonic')
    def test_two_profile_hits_and_timeout(self, clock):
        self.tracker.profile.detectMultiScale.return_value = [(20, 30, 60, 60)]
        clock.return_value = 10
        self.assertIsNone(self.tracker.observe(self.frame))
        self.assertFalse(self.tracker.present())
        clock.return_value = 10.3
        self.assertEqual(self.tracker.observe(self.frame), (20, 30, 80, 90))
        clock.return_value = 16
        self.assertTrue(self.tracker.present())
        clock.return_value = 16.4
        self.assertFalse(self.tracker.present())

    def test_mirror_and_reset(self):
        self.tracker.configure('right')
        self.tracker.profile.detectMultiScale.return_value = [(20, 30, 60, 60)]
        self.assertIsNone(self.tracker._profile_box(self.frame, 1))
        self.assertEqual(self.tracker._profile_box(self.frame, 1.3), (240, 30, 300, 90))
        self.tracker.reset()
        self.assertIsNone(self.tracker._profile_box(self.frame, 2))

    @patch('presence.time.monotonic')
    def test_front_never_uses_profile(self, clock):
        with patch('presence.vision.FaceLandmarker.create_from_options'):
            self.tracker.configure('front')
        clock.return_value = 10
        self.tracker.detector.detect.return_value.face_landmarks = [[Mock(x=.5, y=.5)]]
        self.tracker.observe(self.frame)
        self.tracker.detector.detect.return_value.face_landmarks = []
        clock.return_value = 13
        self.tracker.observe(self.frame)
        self.assertTrue(self.tracker.present())
        clock.return_value = 13.1
        self.assertFalse(self.tracker.present())
        self.tracker.profile.detectMultiScale.assert_not_called()
        self.assertFalse(self.tracker.present())

    @patch('presence.time.monotonic')
    def test_occluded_face_then_empty_desk(self, clock):
        points = [Mock(x=.5, y=.5, visibility=0) for _ in range(33)]
        points[7] = Mock(x=.76, y=.64, visibility=.95)  # ear
        points[11] = Mock(x=.7, y=.8, visibility=.95)
        points[12] = Mock(x=.5, y=.9, visibility=.95)
        pose = self.tracker.pose.process.return_value
        pose.pose_landmarks = Mock(landmark=points)
        clock.return_value = 0
        self.tracker.observe(self.frame)
        self.assertFalse(self.tracker.present())
        for i in range(1, 15):
            clock.return_value = i
            self.assertIsNone(self.tracker.observe(self.frame))
            self.assertTrue(self.tracker.present())
        pose.pose_landmarks = None
        clock.return_value = 21
        self.tracker.observe(self.frame)
        self.assertFalse(self.tracker.present())
        points[7].visibility = 0
        pose.pose_landmarks = Mock(landmark=points)
        for i in (22, 23):
            clock.return_value = i
            self.tracker.observe(self.frame)
            self.assertFalse(self.tracker.present())

    @patch('presence.time.monotonic')
    def test_overlay_with_face_and_reset(self, clock):
        clock.return_value = 1
        points = [Mock(x=.5, y=.1, visibility=0) for _ in range(33)]
        points[11] = Mock(x=.25, y=.5, visibility=.95)
        points[12] = Mock(x=.75, y=.5, visibility=.95)
        self.tracker.pose.process.return_value.pose_landmarks = Mock(landmark=points)
        self.tracker.detector.detect.return_value.face_landmarks = [[Mock(x=.5, y=.2)]]
        self.tracker.observe(self.frame)
        preview = self.frame.copy()
        self.tracker.draw_pose(preview)
        self.assertTrue(preview[120, 160].any())
        self.assertFalse(preview[:90].any())
        clock.return_value = 2
        self.tracker.draw_pose(self.frame)
        self.assertFalse(self.frame.any())
        self.tracker.reset()
        self.assertFalse(self.tracker.pose_points)
