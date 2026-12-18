# Offline coach recordings

Build 16 ships with device voices. The checked-in voice manifest is empty. The app can play bundled MP3s when Automatic is selected. An explicit system voice takes priority.

## Prepare a voice pack

Run `node scripts/coach-pack.mjs` from the repository root with Node 24. This reports phrase and character counts without calling ElevenLabs. The initial pack has 37 clips per language and 3,470 characters in total before retakes. Only static coaching lines are synthesized.

Select licensed voices with native speakers of each target language. Use the ElevenLabs preview to audition numbers and cues at workout speed before generating the whole pack. Choose voices licensed for distribution as part of a commercial app.

Provide `ELEVENLABS_API_KEY` and the desired voice IDs through the build machine’s secret store. The voice variables are `ELEVENLABS_VOICE_EN`, `ELEVENLABS_VOICE_RU` and `ELEVENLABS_VOICE_UK`. Keep the key out of source control, browser variables and mobile assets.

With approval to spend credits, run `node scripts/coach-pack.mjs --generate`. Languages without an ID are skipped. Existing clips with the same locale, voice and text are reused. Each completed language updates `src/lib/voice-pack.json`. Inspect the files under `public/coach` and remove obsolete assets from the distribution before release.

Run `npm run sync` and archive a new build. Verify the coach preview, fast consecutive counts, backgrounding, silent mode and offline playback on an iPhone and Android phone. Test Automatic and a manually selected device voice. If the pack cannot play, device speech is the fallback.

See [ElevenLabs pricing](https://elevenlabs.io/pricing) and [Create speech](https://elevenlabs.io/docs/api-reference/text-to-speech/convert).
