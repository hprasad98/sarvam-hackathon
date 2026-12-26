# How it works

These pictures are drawn from [architecture.drawio](architecture.drawio), which opens in draw.io. After
changing that file, run `node docs/render-diagrams.mjs` to redraw them.

## What runs where

![The browser sends speech to our server, which asks Sarvam](diagrams/1-architecture.png)

## When it speaks

![Each sentence goes through a few checks, and staying quiet is the default](diagrams/2-when-it-speaks.png)

## Memory

![When a call ends a checked note is saved in the browser, and the next call starts from it](diagrams/3-memory.png)

## Learning

![What you say, ignore or tap changes how often and how it helps on the next call](diagrams/4-learning.png)

## Ringing you

![Jambavan prepares the task and rings up to three times, with an easier step each time. If the task isn't finished, he asks when to call back](diagrams/5-ringing-you.png)

## Voice notes and photos

![A voice note or a photo becomes a list. The code drops what isn't yours or isn't on the page, and you approve it](diagrams/6-voice-notes-and-photos.png)
