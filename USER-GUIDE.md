# EZAI TikTok / Video Auto Studio with Muse

**User guide**

For a first clip, try filming a character turning toward the camera by a living room window. You choose the character, room and previews you want to see. Codex organizes your files, writes instructions for Muse and checks the results. Muse generates the pictures and videos and handles the soundtrack.

**Just trying it out?** Once you have Codex and the extracted studio folder, open that folder in Codex and send “Hello, please check my setup first. Hold off on uploads and generation.” You can do the first check before picking any photos.

[Open the studio](#open) · [Connect a browser](#browser) · [Create a character](#character) · [Save a room](#room) · [Fill out a brief](#brief) · [Start production](#start) · [Review your video](#delivery) · [Resume work](#help)

<a id="open"></a>

## 1. Download the studio and open it in Codex

1. Download the full studio `.zip` from the project's release page. This guide covers **1.0.0-rc.7**. The accompanying `.sha256` is a checksum file. If you already have the ZIP, go straight to extraction.
2. In Windows File Explorer, right-click the ZIP and choose **Extract All**. Pick a folder where you can save files and keep your projects long term. Keep everything together, including hidden files. Give each new studio its own folder so that existing work stays intact.
3. Open the extracted folder. Look for `AGENTS.md`, `ezai.mjs` and `index.html` together. If all you see is another folder with the same name, open that one.
4. Install and sign in to the [Codex desktop app](https://openai.com/codex/). In Codex, choose the option to open a folder or add a project, select the folder from step 3 and start a new chat in that project. **Send the examples in this guide to that chat.**
5. Send `hello` for English or `你好` for Chinese. Pick one greeting.

You can also double-click [index.html](index.html) to open the local dashboard. Use **Characters**, **Jobs & videos** and **Production brief** to browse your work and prepare requests. A Copy button puts text on your clipboard. Return to Codex, press `Ctrl + V`, check the text and send it. Opening the dashboard or copying text never starts generation.

### What the first check covers

Codex checks that it can save files and run the local tools. It continues when the checks pass. Install only what's missing. You can do this without terminal commands or a Muse API key.

| What you see | What to do |
| --- | --- |
| Cannot write to the folder | Confirm that you extracted the entire ZIP and opened the project in a folder where you can create files. |
| Node.js missing or out of date | [Install Node.js](https://nodejs.org/en/download) version 22 or later. It runs the studio. Reopen Codex after installation. |
| Missing media tools | Follow the [FFmpeg download page](https://ffmpeg.org/download.html) to a Windows build and extract it. Find `ffmpeg.exe` and `ffprobe.exe`. Create a folder named `tools` beside `index.html` and put both programs inside. They read and check your media. |

When you're ready, send “Please check my setup again and continue from where we stopped.”

<a id="browser"></a>

## 2. Connect Chrome or Edge and sign in to Muse

The studio needs permission to use [Muse](https://muse.ai/) through a browser connected to your current Codex chat.

1. In the ChatGPT desktop app, open **Settings → Computer Use**, choose **Chrome** or **Edge**, then **Install**. Follow the prompts to install and enable the ChatGPT extension. If you see **Manage**, use it to check the extension. Labels may vary by version. See [OpenAI’s browser extension setup and troubleshooting guide](https://learn.chatgpt.com/docs/chrome-extension).
2. Sign in to Muse yourself in the browser profile where you installed the extension. For example, if you used your Personal profile for the extension, use Personal for Muse too. Check that you're in the right Muse account.
3. Return to a desktop Codex chat with computer access and ask Codex to check the connection. If needed, choose `@Chrome` or `@Edge` to identify the connected browser. Review any permission prompts you see.

**A new studio uses the only available browser automatically.** If both are available, it asks you to pick one. If neither is available, it helps you connect one. The studio keeps that choice. After a disconnect or expired sign-in, restore the same browser, profile and account. The studio won't switch browsers or accounts on its own.

### How to tell the connection is working

The studio uses separate conversations in Muse called **side chats**. It leaves your main chat untouched.

- **Draft check.** Codex types a short text in an empty side chat, reads it back and clears it without sending anything.
- **Attachment check.** With your permission, Codex sends `workspace/check.txt`, a file containing only a random code, and asks Muse to repeat the code. It checks the actual reply in the same side chat before recording success. On first use, this also creates the empty libraries. The test contains no instructions to generate pictures or videos.

Connecting a browser, sending the test file, uploading your material and spending credits are separate permissions. Codex and Muse may charge separately. Complete sign-in and verification on the service's own page. Keep passwords, sign-in codes and other credentials out of chats.

<a id="character"></a>

## 3. Create a character

For a new character, approve the face, check the head and body references, then collect everyday photos. You can supply files in batches. If you've used the studio before, try “Show my characters and tell me who's ready to film.”

### Step 1. Approve one identity portrait

If you have a character, attach a clear front-facing picture that best captures their appearance. Otherwise, describe the face, hair, build and personality you have in mind. Ask Codex to prepare a description. You decide which material to send and whether to use credits for a preview from Muse.

~~~text
Create a profile for Maya, ID A01. I've attached her front-facing portrait.
She'll be filming at home. Keep her face shape, eye spacing and short hair.
Show me the portrait first. Hold off on generating anything new.
~~~

When you see the preview, say “I approve this as Maya's identity portrait,” or explain what needs changing. This picture identifies the character and is saved separately.

### Step 2. Check 11 head and body references

| What needs to be visible | Count | What you can provide |
| --- | --- | --- |
| Head from the front, side and back | 3 | A clear, front-facing portrait can cover the front. Add a profile and a rear view, or provide one three-view sheet of the head. |
| Full body from the front, side and back | 3 | Show the character from head to toe. A clear three-view sheet can cover all three angles. |
| Torso, arms, hands, legs and feet | 5 | Supply a separate close-up of each area so the proportions and details are clear. |

The checklist counts views and details. Upload a three-view sheet just once, and include separate close-ups alongside the full-body pictures. After portrait approval, Codex lists what's covered and what's missing. You can supply some or all of the pictures, authorize Muse to fill the gaps or save a draft for later. Generation may cost credits. Codex explains the expected count, purpose and references before working through the batches you authorize. Everyday photos come after this check is complete.

~~~text
Show me which body references Maya still needs. I'll send a full-body three-view sheet first.
Group the remaining items into batches. List the purpose and number of images in each.
Wait for my approval before sending them to Muse.
~~~

### Step 3. Collect 10 distinct everyday photos

These photos show the same character from different angles, in different light and with different expressions. The identity portrait and head and body references are separate. You can import your own suitable pictures or authorize Muse to fill just the gap. If 8 photos pass review, only 2 more are needed. When results arrive in batches, Codex checks the original request for outstanding pictures before deciding how many more to request.

Once all 10 photos pass review, the character is ready to film. You can use this character, add another or browse the library. To save an outfit, send the pictures to Codex and say whose wardrobe they belong in and whether to make that outfit the default.

<a id="room"></a>

## 4. Give your character a room

This step is optional. Send a wide picture of a room you have permission to share, or describe it in words. Leave out house numbers, mail, people in reflections and personal photos. You can keep your address private.

~~~text
Save a recurring setting called “Window lounge” for Maya, A01.
There's a large window on the left, a cream sofa against the back wall and a floor lamp beside it.
Afternoon light comes from the left. Leave room to take two steps from the window toward the door.
Prepare the description first and wait for my approval before generating a room picture.
~~~

Once authorized, Muse generates the room. Codex checks the windows, doors, furniture, lighting and walking space. It saves the picture in the character's library with a **scene card** describing the layout. To use this room, choose **Specify** under **Setting** and enter “Window lounge.” The studio uses the room only when requested. Choose **Follow source** for the original clip's location.

<a id="brief"></a>

## 5. Send a reference clip or say “I want to make a video”

**As soon as you send the first reference clip or ask to make a video, Codex gives you a brief you can fill out right in the chat.** It fills in details you've already supplied. You can send the brief now and attach the video later. You can also fill out **Production brief** on the dashboard and copy it into Codex. If you check a box to attach pictures, remember to add the actual files in Codex.

To start filming, supply **a source clip, a motion guide or both**. For the first try, pick a short clip with one person, a clear view of their face and one simple action, like turning toward the camera by a window.

| Term | What it means |
| --- | --- |
| Agent, Skill and T14 | An agent performs work for you. Here it’s Codex. A Skill provides instructions for a particular task. T14 is the included set of prompts and checks for describing identity, motion and camera work to Muse. |
| Side chat | A separate conversation in Muse. Each person has a dedicated chat. Motion guides and character videos have separate chats, each reused across numbered jobs. |
| Identity portrait and three-view sheet | The portrait confirms the face. A three-view sheet shows the same subject from the front, side and back. The head and full body are checked separately. |
| Character library and scene card | Each ID has its own identity, body references, everyday photos and wardrobe. A scene card records the room, layout and lighting for future shoots. |
| Brief, review and retry | The brief records your choices. A personal review pauses that job for your approval. A retry generates the entire current stage again from the original inputs. |
| Opening frame, camera work and BGM | The opening frame is the first image of a video. Camera work covers how the camera moves. BGM means background music. The studio aims to keep the original track. |
| Receipt, credits and archive | A receipt identifies a submission. Credits are the platform’s generation allowance. Archiving organizes an individual Muse job after local files are verified and you consent. |
| Source clip or reference clip | The original video that supplies movement, timing, camera work and any usable audio. You'll need it to use the original outfit or setting. |
| Outfit preview | A still picture showing how the character looks in the chosen clothes and location. It never sets the opening frame of the video. |
| Motion guide | A video of a featureless mannequin performing the action. It sets the opening frame, movement and camera path. You can supply an existing guide for Codex to check. |
| Static pose studies | The 83 pictures included for trying poses and camera angles. Filming still requires a source clip or motion guide. |

### Three decisions to make before filming

All three start blank. Answer each one, even if you have no outfit or setting preference. The first two determine when production pauses for you. The third controls how many attempts you authorize.

**1. Review the outfit in the setting**

- **Yes** means you see the still before the motion stage. This job waits for you to approve the outfit, character and room. A new preview may cost image credits.
- **No** lets Codex check whether the existing references cover the shot. It may request and check a new still within your authorization without pausing for your review. To rule out a new picture, write “Do not generate an outfit preview.” Reusing an earlier preview requires separate permission.

**2. Review the motion guide**

- **Yes** pauses before the character video. Check the opening frame, timing and camera movement. Production continues after your approval.
- **No** lets Codex check the guide and proceed with a usable result. Only your personal review is skipped. The same choice applies if you bring your own guide. Generating a new guide may still cost video credits.

**3. Allow automatic retries**

- **Yes** authorizes 1 initial submission and up to 2 fresh attempts per stage for the outfit preview, motion guide and character video. Failed checks, your rejection of a result and platform blocks that allow a compliant revision share the same limit of 3 submissions for that stage. Retries use the original material and may cost more credits. After 3 unsuccessful attempts, the job stops and Codex explains why.
- **No** limits each stage to 1 submission. If the first result has a minor issue but is usable and you haven't rejected it, Codex may record the issue and continue. If there's no usable result or you reject it, the job stops. A further attempt requires your permission.

For example, “Outfit review yes, guide review no, retries yes” means you approve the clothes and setting, Codex checks the motion guide and the studio can retry within the limit. You can choose any combination.

### Copy this blank brief

Keep one choice per line. For **Specify**, add a name, description or picture. **No preference** uses the character's default outfit if available and lets Muse choose a setting. **Random** asks for a fresh outfit or location.

~~~text
1. Character — ID and name, or help me create one
2. Outfit — Specify (add details) / No preference / Follow source / Random
3. Setting — Specify (add details) / No preference / Follow source / Random
4. Review the outfit in the setting — Yes / No
5. Review the motion guide — Yes / No
6. Allow automatic retries — Yes / No
7. Special requests — Optional
~~~

<a id="start"></a>

## 6. Start automatic production

Send the completed brief and original files to Codex. Check that the character is ready. Confirm which files and steps you authorize for Muse and whether to spend the necessary credits. You can prepare the brief first, then say “Start production using this brief” when you're ready. Only send the example below if it matches what you want to authorize.

~~~text
Film Maya, A01, turning toward the camera by the window. Use the attached black jacket
and the saved setting “Window lounge.” Outfit review yes, guide review no, retries no.
Start waist-up and keep the camera still.
I authorize sending this source clip, jacket picture and the necessary character and room
references to Muse. I approve credits for one attempt per stage for this video.
Start production using this brief.
~~~

**For your next video**, suppose you saved the black jacket in the wardrobe and created the “Window lounge” scene. Attach the new reference clip and adapt this example. It allows retries that can cost extra credits, so check those choices before sending.

~~~text
Use Maya, A01, for the new clip. Choose the black jacket from her wardrobe and the saved
“Window lounge” scene. Outfit review no, motion guide review no, automatic retries yes.
Keep the timing of the hand gesture and the camera movement from this clip.
I authorize sending the new clip and the necessary saved references to Muse.
Allow up to three attempts each for the outfit preview, motion guide and character video,
including the first attempt. Start production using this brief.
~~~

Codex selects the approved photos from your local library and uploads them for you. If you change the outfit, location or props, supply only the new details and materials.

Codex watches the clip, checks the audio and identifies the sections to keep. It notes the opening pose and action beats of each shot, selects relevant references and adjusts the timing for cuts. You do not need to write a shot list. It follows the outfit preview if needed, motion guide, character video, original soundtrack and delivery. You don't have to say “continue” at every step. **Keep the computer awake, the Codex session active and the selected browser connected.** The dashboard by itself can't follow jobs.

- **When you need to step in.** A job can pause for sign-in, permission, missing material, a review you requested, an unclear face, an unusable result or exhausted attempts. If there's no audio or Muse can't isolate the music, supply the original track if you have permission to use it, or choose delivery without added music. The studio won't substitute another song.
- **Working in batches.** You can start with one video or track up to 3 active jobs. Share one brief across several clips and list any exceptions. Codex reports how many jobs it accepted and how many slots remain. A fourth clip stays out of the queue. Send it again when a slot opens. Muse determines how many jobs can generate at once.

<a id="delivery"></a>

## 7. Review previews and find your finished videos

Reply directly in Codex when a review is due. Try “Outfit approved, continue” or “I reject this guide. The camera pushes in at two seconds. Keep it still.” To hold further spending, add “Pause here and ask me before trying again.”

To change the outfit, say “Swap the blue jacket for a gray one. Keep the room, character and everything else.” Attach a new clothing reference if you have one. The studio replaces the old outfit description and images together and keeps the other references. For a correction to the pose alone, say “Keep the outfit and room. Fix the hand position.” Revisions keep the original attempt count.

If a detail is wrong, name the job and describe the retake. For example, “Use the opening shot as the reference. The hand on screen left stays bare throughout. Keep the ring on the other hand.” The studio returns to the verified motion guide and original character references. It can use separate hand photos if needed. The rejected video is for diagnosis only. If you later ask for a more natural wrist movement, the ring instruction still applies. To change it, say “Replace the earlier retake instructions. Both hands should be bare.” If the original clip itself was wrong, supply the right clip and replace the motion guide too.

Codex shows one final video per job in submission order, with links to the source and motion guide where available. Play it through. Check the face before and after a turn, look for unnatural hand or foot movements and listen for the timing of the music. You can also refresh the local dashboard and select **Jobs & videos → Play video**.

| What you need | Where to look inside the studio folder |
| --- | --- |
| Characters, references and rooms | `workspace/02_人物库` |
| Original files and finished work | `workspace/09_作品档案` → job ID. The finished video is in `最终成片`. |

After the local copy is saved, you decide whether to archive the individual task on Muse. If Muse can't archive a single task, the side chat stays intact. The studio doesn't publish your work.

<a id="help"></a>

## 8. Resume after an interruption

Reopen **the original studio folder** in Codex. Reconnect the same browser and Muse account, then send this message.

~~~text
Resume my previous work. Check local progress, the browser, the account and the original orders.
Tell me what's done and what's waiting for me. Don't resubmit anything if its status is unclear.
~~~

| Problem | What to try |
| --- | --- |
| Browser unavailable | Check the extension in the correct browser profile and confirm that your desktop chat has computer access. Follow the [extension guide](https://learn.chatgpt.com/docs/chrome-extension) to reconnect the original browser. |
| Web pages work but attachments fail | Check file URL access in the extension details. This permission can extend beyond the studio. Review its scope and decide whether to allow it. Before retrying, check the original side chat for existing attachments, drafts or receipts. |
| A job says “Check receipt” or “Submitted” | A receipt identifies a request Muse received. Ask Codex to check the original chat and receipt before any further submission to avoid duplicate charges. Canceling a local job won't recall an order already sent to Muse. |
| Check face | The face is obscured or hard to identify. Review this result with Codex, then decide whether to accept or cancel. The original receipt stays available. An unclear face alone does not trigger a new submission. |
| The brief contains a file path, link or old attachment label | Attach the files separately and describe only what should appear on screen. Correct the brief before submitting it. For an older job waiting to send, ask Codex to correct the notes and keep the finished motion guide. |
| A file is a duplicate or belongs to another job | Ask Codex to check the receipt in the original side chat. Renaming a file leaves its contents unchanged. Recheck an unclear face against the same original file. |
| State saved but dashboard refresh failed | Ask Codex to run `node ezai.mjs refresh` and reload the page. Do not resubmit the request. |
| Old characters are missing or the dashboard looks stale | Refresh the page and make sure you opened the original folder's `index.html`. Ask Codex to check the body references, run `node ezai.mjs refresh`, then reload the page. Preserve your original `workspace` and avoid overwriting it with an empty library. |
| Video won't play or the motion is hard to see | Supply a playable original. If the current session can't watch the entire clip, describe the action and camera changes by timestamp or leave it pending review. |

**Protect your files.** Use photos, clips and music you have permission to share. Selected references and production instructions go to Muse. Your local `workspace` contains character profiles, job history and finished videos. Back it up privately. Share the original release ZIP if someone else wants to try the studio. When requesting help, remove personal details from error messages and describe the steps you took.
