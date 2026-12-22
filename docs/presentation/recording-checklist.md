# Recording checklist

Two recordings: the walkthrough (about 7 minutes, `walkthrough-script.md`) and the analyst conversation (about 6 minutes, `analyst-script.md`). Record the analyst conversation first, because it needs a workspace with no approved exchange rate.

## The day before or an hour before

- [ ] Pick the tool: Loom, or a screen recorder that saves an MP4 you upload to Drive. Do a 20-second test with either and watch it back.
- [ ] Mic test: speak at your normal volume, check the level does not clip, and listen for fan or keyboard noise. Use a headset mic if you have one.
- [ ] Quiet room, phone on silent, Windows notifications off (Focus assist on).
- [ ] Close mail, chat apps, and every browser tab except the demo.
- [ ] Browser: one clean window, bookmarks bar hidden, zoom 110 percent, no extensions showing.
- [ ] Record the full screen at 1080p, or just the browser window. Not two monitors.
- [ ] Have both scripts open on a second screen or a printout, not in the recorded window.
- [ ] Charge the laptop or plug it in.

## Site state before each take

- [ ] Open the live site 5 minutes early so the free server is awake.
- [ ] Enter the demo passcode before you press record, so it is not typed on camera.
- [ ] Role selector on Buyer.
- [ ] Press Reset demo, then Process all. Press it again if the two Zenith attachments show as received.
- [ ] Inbox shows 12 documents read.
- [ ] No Render, Supabase, `.env` or `source_material` window anywhere on screen.

## Take 1: analyst conversation

- [ ] Fresh workspace, no exchange rate approved.
- [ ] Do not skip the dry run of questions 1 to 6. Keep the ones that answered cleanly.
- [ ] After recording, watch it once at normal speed. Check that the audio is there and the numbers on screen are readable.

## Take 2: walkthrough

- [ ] Press Reset demo and Process all again so the exchange-rate step is fresh.
- [ ] Switch roles with the selector on camera, because that is part of the story.
- [ ] After recording, watch it once. Check the Excel download appears and the ledger line reads "chain intact".

## If a take goes wrong

- A short stumble: pause two seconds, repeat the sentence, and cut it later, or just keep going.
- A wrong click or an odd answer: say so, show the source chip or undo with the role selector, and carry on.
- A second take needs a clean start: Reset demo, Process all.
- Do not record more than three attempts of one take. Use the best one.

## After recording

- [ ] Name the files `Aerchain-walkthrough` and `Aerchain-analyst-conversation`.
- [ ] Set sharing to "Anyone with the link can view" (Loom: Share, Anyone with the link. Drive: Share, General access, Anyone with the link, Viewer).
- [ ] Open both links in a private window you are not signed in to. Both must play with sound.
- [ ] Reset demo once more, so reviewers open a clean workspace.
- [ ] Decide about the passcode. It is on screen in the walkthrough only if you typed it on camera. If you did, change `DEMO_PASSCODE` on Render and note the new value on the Links page.
- [ ] Paste both links on the Links page (T66) and test them again (T67).

## Final check before submitting

- [ ] The live site loads from a phone on mobile data, after a 15-minute idle (expect about 30 seconds).
- [ ] The repository is public and the README renders.
- [ ] Nothing from the confidential brief is in the repo, the videos or the deck.
