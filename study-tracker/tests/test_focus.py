from unittest import TestCase
from focus import DeskMotion, LEVELS


class TestMotion(TestCase):
    def setUp(self):
        self.motion = DeskMotion()
        self.now = 0
        self.feed(5)

    def feed(self, seconds, x=.5, y=.75, width=.3, head=.4, level='medium'):
        for _ in range(seconds * 2):
            self.now += .5
            self.motion.observe(self.now, x, y, width, head, level)

    def test_desk_activity(self):
        self.feed(20, x=.6, y=.81, head=.72)
        self.feed(15, width=.12)
        self.feed(4, y=.37, head=.18)
        self.feed(6)
        self.assertFalse(self.motion.triggered(self.now))
        self.assertEqual(self.motion.suspicion, 0)

    def test_delay_and_return(self):
        for level, (_, _, _, delay) in LEVELS.items():
            self.motion.reset()
            self.feed(5)
            self.feed(delay-1, x=.87, level=level)
            self.assertFalse(self.motion.triggered(self.now))
            self.feed(1, x=.87, level=level)
            self.assertTrue(self.motion.triggered(self.now))
            self.feed(5)
            self.assertFalse(self.motion.triggered(self.now))

    def test_standing(self):
        self.feed(11, y=.4, head=.15)
        self.assertTrue(self.motion.triggered(self.now))
        self.assertFalse(self.motion.triggered(self.now+3))

    def test_distant(self):
        self.feed(12, width=.12, head=.6)
        self.assertTrue(self.motion.triggered(self.now))

    def test_pacing(self):
        for x in [.3,.5,.7,.5]*9:
            self.feed(1, x=x)
        self.assertTrue(self.motion.triggered(self.now))

    def test_gaps_do_not_accumulate(self):
        for _ in range(3):
            self.now+=4
            self.feed(5, x=.86)
        self.assertFalse(self.motion.triggered(self.now))
