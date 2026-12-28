# Security

Found a problem? Please don't open a public issue. Use **Security > Report a vulnerability** on this repository instead. Only the
latest version, which is the one running online, gets fixes.

## How the app is protected

- The Sarvam key stays on the server. It is read from the environment and never sent to the page.
- The server refuses calls, bookings and photos sent from other websites.
- The live app limits calls, messages, photos and daily spending.
- Audio, transcripts and photos are not saved or logged. The README's Privacy section says what goes to Sarvam AI.
- GitHub blocks pushes that hold a known kind of key, and packages are checked for known problems on every push to `main`.
