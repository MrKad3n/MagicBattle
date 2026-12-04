/* Rig Editor code. Replace the whole of js/data/rig-edits.js with this (or paste it to Claude, who will). */
window.RIG_EDITS = {
 "version": 1,
 "inferno": {
  "poses": {
   "idle": [
    {
     "t": 0,
     "p": {
      "pitch": 0,
      "wRot": 0.42,
      "wAmp": 0.24,
      "wSpd": 0.075,
      "n0": -1.41,
      "n1": -1.23,
      "head": -0.26,
      "jaw": 0,
      "tBase": 0.1,
      "tCurl": 0.07,
      "tWave": 0.1,
      "tuck": 0,
      "droop": 0
     }
    }
   ],
   "fly": [
    {
     "t": 0,
     "p": {
      "pitch": 0.05,
      "wRot": 0.42,
      "wAmp": 0.42,
      "wSpd": 0.13,
      "n0": -0.6,
      "n1": -0.69,
      "head": 0.05,
      "jaw": -0.5,
      "tBase": -0.05,
      "tCurl": 0.07,
      "tWave": 0.1,
      "tuck": 0.75,
      "droop": 0
     }
    }
   ]
  },
  "skel": {
   "neckY": 8,
   "hipX": -7,
   "shoulderX": -25,
   "wingY": 21.6,
   "hipY": -18,
   "neckX": -6
  }
 },
 "player": {
  "parts": {
   "head": {
    "dy": 2
   },
   "hat": {
    "dy": 1,
    "sx": 1.2,
    "sy": 1.15
   },
   "bootB": {
    "rot": 0.15,
    "sx": 1.15,
    "sy": 1.15
   },
   "torso": {
    "sx": 1.1,
    "sy": 1.1
   },
   "boot": {
    "sx": 1.15,
    "sy": 1.15
   }
  },
  "skel": {
   "sk.thigh": -2.5,
   "sk.shin": 2.2,
   "sk.foreArm": -1.45
  }
 }
};
