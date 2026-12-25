# Sarvam Hackathon

My personal project for the Sarvam Year-End Hackathon.

First step: check whether Sarvam Document AI can read Indian street signs from photos. The app comes after that.

## Run the sign test

Needs Node 20.6 or newer. There is nothing to install.

1. Copy `.env.example` to `.env` and add your Sarvam API key.
2. Create a `signs/` folder if it is missing, and put JPG or PNG photos in it.
3. Start each file name with its language code: `kn-1.jpg`, `hi-2.jpg`, `ta-3.png`.
4. Run:

```
node --env-file=.env sign-test.mjs signs
```

The text it finds is printed for each photo. The full output is saved to `results.json`.

`.env`, `signs/` and `results.json` stay on your computer and are not committed.
