"""Presses keys and clicks on the X display, the way a person would.

Used by real-click.mjs. Needs python-xlib (pip install python-xlib).

    keys.py key Alt_L+Shift_L+l
    keys.py click 600 500
    keys.py rightclick 600 500
"""
import sys
import time

from Xlib import X, XK, display
from Xlib.ext import xtest

d = display.Display()


def key(combination):
    codes = [d.keysym_to_keycode(XK.string_to_keysym(name)) for name in combination.split('+')]
    for code in codes:
        xtest.fake_input(d, X.KeyPress, code)
        d.sync()
        time.sleep(0.05)
    for code in reversed(codes):
        xtest.fake_input(d, X.KeyRelease, code)
        d.sync()
        time.sleep(0.05)


def click(x, y, button=1):
    xtest.fake_input(d, X.MotionNotify, x=x, y=y)
    d.sync()
    time.sleep(0.2)
    xtest.fake_input(d, X.ButtonPress, button)
    d.sync()
    time.sleep(0.05)
    xtest.fake_input(d, X.ButtonRelease, button)
    d.sync()


if sys.argv[1] == 'key':
    key(sys.argv[2])
elif sys.argv[1] == 'click':
    click(int(sys.argv[2]), int(sys.argv[3]))
elif sys.argv[1] == 'rightclick':
    click(int(sys.argv[2]), int(sys.argv[3]), 3)
time.sleep(0.2)
