"""Desk-relative motion using normalized pose coordinates, never video frames."""
from collections import deque
from math import hypot
from statistics import median


# Horizontal displacement, upward displacement, apparent scale, duration.
LEVELS = {
    'low': (0.31, 0.29, 0.46, 15),
    'medium': (0.23, 0.22, 0.56, 10),
    'high': (0.17, 0.16, 0.66, 6),
}


class DeskMotion:
    def __init__(self):
        self.reset()

    def reset(self):
        self.anchor = None
        self.samples = deque(maxlen=11)
        self.last = None
        self.suspicion = 0
        self.alert = False

    def observe(self, now, x, y, width, head_y, level):
        # Sample at 2 Hz. A missing pose is not evidence of movement.
        dt = now - self.last if self.last is not None else 0
        if dt > 1.6:
            self.samples.clear()
            self.suspicion = 0
            self.alert = False
            dt = 0
        self.last = now
        self.samples.append((now, x, y, width, head_y))
        if self.anchor is None:
            if now - self.samples[0][0] >= 4 and len(self.samples) >= 6:
                xs = [p[1] for p in self.samples]
                ys = [p[2] for p in self.samples]
                if max(xs)-min(xs) < 0.13 and max(ys)-min(ys) < 0.13:
                    self.anchor = tuple(median(axis) for axis in zip(*self.samples))[1:]
            return

        ax, ay, aw, ah = self.anchor
        lateral, rise, scale, seconds = LEVELS[level]
        # A profile turn alone narrows the shoulders. Require a second cue.
        farther = width < aw * scale and (
            y - head_y < (ay - ah) * 0.75 or abs(x-ax) > lateral/2 or abs(y-ay) > rise/2)
        standing = ay-y > rise and (ah-head_y > rise/2 or ay-y > rise*1.4)
        recent = [p for p in self.samples if now-p[0] <= 3]
        travel = sum(max(0, hypot(b[1]-a[1], b[2]-a[2])-0.025)
                     for a, b in zip(recent, recent[1:]))
        moving = travel > lateral*2 and len(recent) >= 4
        if abs(x-ax) > lateral or standing or farther or moving:
            self.suspicion = min(seconds, self.suspicion + min(dt, 1))
        else:
            self.suspicion = max(0, self.suspicion - 2*dt)
        self.alert = self.suspicion >= seconds

    def triggered(self, now):
        return self.alert and self.last is not None and now-self.last <= 1.6
