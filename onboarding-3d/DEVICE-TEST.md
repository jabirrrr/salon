# Gate C: test the 3D salon on your laptop and your phone

This takes about 10 minutes. You walk through the onboarding twice, once on the laptop and once on the iQOO 13, and
send me one screenshot from each. A small dark box (the "device check") measures how smoothly your device runs the
salon, so you don't have to judge it by eye.

**Before you start:** I'm running the salon from your laptop. Leave the laptop on, and keep the phone on the **same Wi-Fi**
as the laptop.

## 1. On the laptop (Chrome or Edge)

1. Open **http://localhost:5201/?fresh&sample&hud**
   - `fresh` starts from the beginning, `sample` fills the forms with made-up salon details, and `hud` shows the device
     check box in the top-right corner.
2. Scroll down to walk in through the doors, then click **Set up my salon**.
3. On each step, click **Continue** (the forms are already filled). Wait until the camera stops before clicking again.
4. On **Your salon is ready**, wait **5 seconds**, then take a screenshot of the whole screen (Windows key + Shift + S).

## 2. On the iQOO 13 (Chrome)

1. Open **http://192.168.1.103:5201/?fresh&sample&hud**
   - If it doesn't open: on the laptop, Windows may have asked "Allow Node.js to access networks?" Click **Allow** for
     private networks. If there was no question, or it still doesn't open, tell me.
2. Swipe up to walk in, then tap **Set up my salon**.
3. Tap **Continue** on each step, and wait for the camera to stop each time.
   - On one step, tap into a text box for a few seconds: the people should pause while you type.
4. On **Your salon is ready**, wait **5 seconds** and take a screenshot.

## 3. Optional: reduced motion (phone)

Settings → Accessibility → turn on **Remove animations** (the name differs a little by phone). Open the same address
again. The people should stand still and the camera should change views with a quick fade instead of moving. Turn the
setting off again afterwards.

## What to send me

- The **two screenshots** (laptop and phone), showing the device check box.
- Anything that looked wrong: a stutter, something that didn't load, a person in a strange place, text hard to read.
- If the box says **"still pictures"** instead of **"3D"**, add `&mode=3d` to the end of the address, try again, and tell
  me what the box said first.

## What the box means (I'll read it for you)

- **Move to …** is each camera move. A computer should show 60 fps or more, a phone 30 or more ("smooth").
- **… at rest** is a scene while you fill in its form. About 30 fps on a computer, 24 on a phone. This is the people
  moving. It is low on purpose, to save battery.
- The second line is your graphics chip and screen size.
