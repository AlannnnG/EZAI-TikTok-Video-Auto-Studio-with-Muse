# EZAI TikTok / Video Auto Studio with Muse

**[English](#en)　·　[中文](#zh)**

<a id="en"></a>

## English

**Recreate viral TikToks with your own AI characters.** EZAI is a beginner-friendly video studio for people who care about the details, from the timing of a hand gesture to the way the camera follows a turn.

**[Download the studio ZIP](https://github.com/AlannnnG/EZAI-TikTok-Video-Auto-Studio-with-Muse/releases/tag/v1.0.0-rc.7)** · [Quick start](#start) · [English user guide](USER-GUIDE.md) · [Compare with Super Easy](#versions)

> **Spend a little time setting up your character once, then let AI handle the repetitive work.**

- **First time here?** Extract the ZIP, open the folder in Codex and say **`hello`**. Follow the prompts to connect Muse and build a character profile. Describe your ideas in your own words. You don’t need advanced AI skills, coding experience or a collection of prompts.
- **Making another video?** Send a new reference clip and choose a saved character, outfit and room. Codex selects and uploads the approved references to Muse for you. You don’t have to find and upload the same photos for every clip.
- **Want more control?** Preview the outfit or motion guide before production continues. Codex checks the character’s face, limbs and your specific requests. You decide whether to allow automatic retries, which may use extra credits.

**What takes one click?** Copy a completed brief from the [local dashboard](index.html), paste it into Codex and confirm what to send and how many attempts to allow. You can also fill out the brief directly in chat. Copying it alone never spends credits.

[Workflow](#workflow) · [A home for your character](#home) · [Shooting and prompt tips](#tips) · [Compatibility](#compatibility) · [Feedback](#feedback) · [License](#license)

> **1.0.0-rc.7** includes a local dashboard, two Agent Skills, a queue for three active projects and 83 pose studies. This update covers the guides and project description. Local tests cover both browser choices and simulated production. I previously verified a text attachment round trip in a Chrome Muse side chat. Live Edge use and paid image and video generation still need testing.

### Why I use the Muse website

I put EZAI together for fun while I was busy with two other projects. I started out making videos for Douyin with Muse. After a few projects, I had a folder full of character references, camera notes, prompts I’d rewritten over and over, and small tools I’d made along the way. I wanted to share the parts that might save someone else a few evenings.

I tried several apps and looked through skills and API integrations on GitHub. I couldn’t find one that fit how I worked, so I took a very simple route. I let Codex use the Muse website in Chrome much as I would. Codex selects references, writes the prompts, and reviews the results. Muse makes the images and videos.

The first character took the most work. I spent time picking a face, checking proportions, and deciding which expressions felt right. Once I had those references, I could leave a job running while I worked on something else. I still had to come back occasionally to approve a look, sign in again, or deal with a failed job.

<a id="start"></a>

### Quick start

#### 1. Open the project

I use Windows and Codex with Muse in Chrome. You can also choose Microsoft Edge if your Codex session can control it. Sign in to Codex and Muse. The workflow needs no separate Muse API key. Generating images or videos may use credits.

Extract the entire ZIP to a writable folder. Double-click [index.html](index.html) for the welcome page and a copyable job brief. In [Codex](https://openai.com/codex/), open the folder containing this README and AGENTS.md. Start a new conversation and send this greeting to begin in English.

```text
hello
```

#### 2. Follow the welcome message

Codex will check whether it can save files in your folder and whether Node.js, FFmpeg, and ffprobe are available. These tools run the local workflow and inspect your clips. If anything is missing, the guide will tell you what to install. You don’t need to confirm each successful check.

You need [Node.js 22 or newer](https://nodejs.org/en/download) and [FFmpeg with ffprobe](https://ffmpeg.org/download.html). If the media tools aren’t detected, put both executables in a folder called `tools` next to this file. There are no npm dependencies. Follow the prompts to connect Chrome or Edge and sign in to [Muse](https://muse.ai/).

Codex checks draft input in an empty side chat. With your permission it sends a small text file containing a random code and checks the reply. Your main chat stays untouched. Keep Codex active, the computer awake and the chosen browser connected. If you stop, reopen this folder and ask Codex to resume. The local queue keeps the last recorded step.

**Which browser?** On first use, Codex checks connected browsers. It uses the only available one or asks you to choose if both work. If neither is connected, follow the [browser setup guide](https://learn.chatgpt.com/docs/chrome-extension) in your desktop app’s Computer Use settings. Install the extension, select `@Chrome` or `@Edge` where available and sign in to Muse in that browser profile. Reconnect to the same profile when you resume.

#### 3. Create a character

**Already have a character?** Send the image that best captures their face. If you have a full-body shot, side or back views, or a three-view reference, send those together. Say which features must stay the same and what you want to change.

**Starting from scratch?** Describe the character in everyday language. A short description of their appearance, build, personality, and the kind of video you want to make is enough to get started. Leave anything you’re unsure about open.

**Approve one portrait, then check the body references.** The studio checks 11 views in seven groups. It needs front, side and back views of the head and the full body, plus separate details of the torso, arms, hands, legs and feet. A clear front-facing portrait can cover the head front. A complete three-view sheet covers its three angles. Upload what you have, authorize Muse to fill the listed gaps, or save the draft.

**Then collect 10 different everyday photos.** These are separate from the portrait and body references. If you have eight, authorize just the two you need. Each character has their own wardrobe and references. Ask Codex to create another character whenever you like.

If you already know where your character lives, you can [set up their home](#home) now. You can also shoot the first clip and decide later.

Looking for a face, hairstyle, outfit or pose? The [reference directory](03_资源库/选图素材/README.md) links to the original galleries. Ask for a pose from the **83 included studies** if you want ideas for a selfie or a photo taken by someone else.

#### 4. Try one short clip

Tell Codex “I want to make a video” to get a fillable brief right away. You can send the source later. If you send a clip first, you get the same choices. Try a short clip with one clear face and a simple action such as turning to the camera. Here is one possible reply.

```text
Use the character I just created and the black jacket I uploaded.
Keep the living room and the camera movement from the reference clip.
Show me the outfit in that room first. Skip the motion guide preview.
Make one version only. No automatic retries.
```

<a id="versions"></a>

### EZAI or Super Easy?

Imagine a clip where someone raises a hand on the beat while the camera moves closer. **EZAI** first asks Muse for a **motion guide**, a video of a featureless mannequin performing the movement. You can see whether the hand rises at the right moment and the camera moves at the right speed before spending credits on the character video. If you have a suitable guide, you can start with it.

| | EZAI Auto Studio · this project | [Super Easy](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio) |
| --- | --- | --- |
| Best for | Fine control over movement, timing and framing | Getting a first take with fewer steps |
| How it works | Reference clip → motion guide → character video | Muse Video 2 uses the original clip directly |
| Preview | Outfit and setting, motion guide, or both | Opening frame, first frame of each shot, or skip |
| After generation | Automatic checks and optional retries | One take for you to review |

<a id="workflow"></a>

### What happens after you send a clip?

**Choose before production.** Codex fills in the details you gave and explains both answers to questions 4, 5 and 6. Choose Yes or No for each. No option is preselected, even if you ask for full automation. A batch can share a brief with exceptions for individual clips.

| Choice | Options |
| --- | --- |
| 1. Character | Choose a saved profile or create one. |
| 2. Outfit | Supply a reference, use the default, follow the source, or request a random outfit. |
| 3. Setting | Specify a location, let the AI decide, keep the original setting, or request a random one. |
| 4. Outfit preview | Yes → approve the person, outfit and setting together before motion work. No → check automatically and make a still only if needed and authorized. |
| 5. Motion guide review | Yes → check motion and camera work before the performance. No → continue automatically after a usable guide passes checks. |
| 6. Automatic retries | Yes → start fresh after a failed check, rejection or correctable block, up to two retries per stage at possible extra cost. No → one submission per stage. Stop if unusable or rejected by you. |
| 7. Special requests | Optional details such as a quiet expression or a fixed camera. |

**Review only what you want.** If you ask for an outfit preview, Muse makes it first and waits for your approval before starting the motion guide. If you skip that review, Codex checks whether the references already cover the shot. Reusing an old outfit preview requires your permission. The motion guide has its own review choice.

**Keep the same face throughout the clip.** Codex compares the face with the approved character, especially after turns and occlusions. It also checks for obvious limb errors, such as a hand passing through the head. Codex also checks your specific requests. If a hand is hidden and the ring cannot be checked, the studio holds that take for review. If a version fails review, any authorized retry starts fresh from the original inputs. A retake starts with the verified motion guide and approved character references. Earlier corrections stay in effect when you add a new request. You can explicitly replace them.

**Know when it stops.** With retries enabled, each stage gets up to three submissions, including the first. Rejected results and blocked submissions count toward the same limit. A retry can use additional credits. If the third attempt fails, the job stops and you get a report. With retries off, there’s just one submission per stage.

**Follow up to three projects.** The queue holds three active projects. A fourth request is left out until you submit it again after a slot opens. While one clip is in production, another can be in preparation. Actual concurrency depends on Muse and the account. After a disconnect, Codex checks the original job before submitting again.

**Find your finished work.** You’ll see one final video per job in the original submission order, with links to the source and motion guide when available. The workflow trims unwanted sections at the motion guide stage and keeps the original background music where possible. If the music can’t be isolated, you choose how to proceed.

You can also open the local HTML dashboard in your browser to see your characters, jobs, and finished videos together.

<a id="home"></a>

### Give your character a home

**Room photos or description → Muse creates the room → Save a scene card → Reuse the room with a new motion guide**

Imagine your character filming by the window on Monday and sitting on the sofa on Friday. You want viewers to recognize the same living room from either angle. Each character can have a **scene library** for places they return to, from one corner of a room to a whole apartment.

This step is optional. Ask for it anytime. If the character has no saved scenes when you finish their first video, Codex will explain the option once after delivery. You can skip it and keep filming.

#### 1. Show Muse the room you have in mind

Send Codex a wide photo of a room you have permission to share. A second view from the doorway can help show how the rooms connect. Leave out addresses, mail, and personal photos. If you have no pictures, just describe the home you imagine.

> Use these photos to build her apartment. Start with a realistic, lived-in living room. Keep the cream sofa against the wall, a reading lamp beside it, and a clear path from the window to the kitchen. Save it as “Her living room.”

#### 2. Save the room with the character

Codex turns your request into a scene prompt and sends it with the selected photos to the character’s Muse side chat in the chosen browser. Muse generates the room images. Once the layout looks right, Codex saves the originals locally with a **scene card** that records the room name, furniture positions, and direction of daylight.

#### 3. Bring the motion guide into the room

Choose **Specify a location** and name the saved room. Codex sends Muse the room reference, the character photos, and the motion guide for this clip. Think of the mannequin as rehearsing the shot in that room. The guide sets the opening frame, the timing of each step, and the camera path. Muse shows the room from that camera angle and renders your character performing the action.

> Film this one in her living room again. Follow the guide as she takes two steps from the window and turns toward the camera. The room photo shows the whole sofa, but the guide starts waist-up. Keep that waist-up framing.

You can use a different action in the same room next time. If you choose **Keep the original setting**, Muse follows the source clip’s location for that job. Your saved room stays available for later.

<a id="tips"></a>

### What I’ve learned from making these clips

#### Start with a clear face

Whenever possible, I recommend using **makeup-free photos in natural light** for the character profile. Pick a clear portrait with the face reshaping filter off. If the generated video looks too vivid, try lowering **Saturation** and **Vibrance** slightly in Jianying (剪映) or another editor. I adjust one control at a time and compare the skin, clothes, and background before moving the other.

For a more polished look, I keep makeup photos separate from the original portraits. If the character looks different after turning around, I compare the same angle in a side view or an everyday photo. A straight-on portrait alone can be misleading.

#### Give each reference one job

The outfit preview tells Muse what the person is wearing and where they are. The motion guide tells it how to frame the first shot. If the outfit preview is full-length but the guide starts at the waist, I put that distinction directly in the prompt.

> Start waist-up, matching the first frame of the motion guide. Keep the same headroom and eye level. Use the still for the jacket and room only. Begin with the first movement, with no zoom from the still.

#### Keep the action on the right beat

When a shot cuts from a person holding a cup to a close-up of the table, the next shot should start with the cup already moving down. If the cup touches the table at 4.6 seconds in the source and we cut 1.5 seconds before that moment, the contact lands at 3.1 seconds in the finished clip. The motion guide, character video and music follow the same edit.

Codex records the visible parts that matter in each shot and picks matching references. For a hand gesture, it can use the shoulder, arm and hand details without uploading leg and foot studies. If a hand briefly covers the lens, Codex checks whether the room and movement still match when it clears before marking a cut.

#### Watch the background

When a person gets bigger in the frame, I check two fixed details, such as a doorframe and the edge of a table. If both stay put while the person steps forward, I describe a step toward a stationary camera. Asking for a camera push as well can change the whole shot.

#### Describe the moment that matters

For a hand passing in front of a face, I note which hand moves, where it starts, what it covers, and when the eyes become visible again. On review, I check the frames just before and after the hand passes. That’s often where a face changes or the hand slips through it.

#### Polish the look in your editor

I let Muse generate the footage. For a more polished look, I recommend doing the retouching, color adjustments, effects, and transitions yourself in Jianying or another editor. Try a small adjustment to the skin tone, then play through a turn to see if it still looks natural in the changing light. Keep the original makeup-free photos for future clips.

#### What I noticed about AI labels on TikTok and Douyin

One reason I tried this longer workflow was to see whether TikTok or Douyin would automatically recognize the videos as AI-generated. I didn’t see an automatic AI label on the few clips I posted. I couldn’t see how the platforms classified them internally, and I didn’t run a controlled comparison. That experience doesn’t tell me whether the motion guide, prompts, or manual edits changed the detection rate. Follow each platform’s AI disclosure rules when you post.

<a id="compatibility"></a>

### Can I use another agent?

I’ve only run this workflow in Codex. Tools that adopt the [Agent Skills open format](https://agentskills.io/home) share a similar structure. A `SKILL.md` file describes a task and how to perform it. Scripts, templates, and references can live alongside it. I haven’t tested the full workflow with other agents.

| Feature | Estimated effort | What to check |
| --- | --- | --- |
| Prompts | Low | Template access |
| Workflow instructions | Low | Loading and triggers |
| Character library | Low | Local file permissions |
| Node.js tools | Relatively low | Commands and media tools |
| Video analysis | Model-dependent | Motion, timing, camera work, and audio |
| Chrome or Edge control | Adapter needed | Authorized tabs and side chats |
| Muse transfers | Adapter needed | Uploads, attachment labels, and downloads |
| Long-running jobs | Adapter needed | Waiting, status checks, and recovery |

<a id="feedback"></a>

### How would you do it?

I’m still experimenting. If you’re new to this and get stuck, tell me which step you reached and what you expected to happen. If you’ve built something similar, I’d love to hear how you keep a face consistent through a turn, get the framing right, or simplify the handoff to Muse.

Feel free to open a GitHub issue with a short example. A few lines showing the original prompt, what you changed, and what improved are plenty. Please leave out private photos, account details, and chat links.

<a id="license"></a>

### Privacy and license

Your library and finished work are stored locally. The references and prompts selected for generation go to Muse. Use material you have permission to share, and keep the folder containing your private profiles, photos, and job records out of public repositories.

Updates are manual. Back up your `workspace/` folder before upgrading. Original code, prompts and documentation use the [MIT License](LICENSE). See [asset permissions](ASSETS.md) for the included studies and external galleries. Services such as Codex and Muse may charge separately.

**For developers** — Run `node ezai.mjs doctor` to check your machine, `npm test` for local tests and `npm run check` to inspect the public file list. `npm run release` writes a clean ZIP and SHA-256 checksum in `dist/`. It reads the approved source list and original pose files. Keep `workspace/` private, including the dashboard snapshot. The CLI runs locally. Codex handles browser interactions during an active session.

[↑ Back to English](#en)　·　[中文 ↓](#zh)

---

<a id="zh"></a>

## 中文

**用自己的 AI 角色拍 TikTok 爆款同款。** EZAI 是一款新手友好、注重细节的 AI 视频工作室。角色在哪一拍抬手、转身时镜头怎么跟，你都可以在生成真人视频前先看一遍。

**[下载工作室 ZIP](https://github.com/AlannnnG/EZAI-TikTok-Video-Auto-Studio-with-Muse/releases/tag/v1.0.0-rc.7)** · [快速开始](#zh-start) · [中文使用说明](使用说明.md) · [和 Super Easy 有什么区别](#zh-versions)

> **多花一点时间建立角色档案，之后就可以把重复的工作交给 AI。**

- **第一次用**，下载解压后在 Codex 打开文件夹，说一句 **`你好`**。跟着引导连接 Muse、创建角色。用自己的话描述想法就行，无需进阶 AI 经验，也不用写代码或研究提示词。
- **再拍一条**，发来新的参考视频，选好已建档的角色、衣服和房间。Codex 会从本地挑选你授权的参考资料，代你上传到 Muse。常用照片不用每次都自己翻找、重复上传。
- **想把细节看仔细**，可以选先看定妆照、动态白模，或两样都看。生成后，Codex 会核对角色的脸、四肢和你明确提出的要求。是否允许自动重做由你决定，重做可能额外消耗额度。

**哪一步可以一键完成？** 在[本地首页](index.html)填好任务单，一键复制，粘贴到 Codex，确认要用的素材和允许的生成次数后就能开始。你也可以全程在对话里填单。只点复制不会消耗生成额度。

[制作流程](#zh-workflow) · [给角色搭个家](#zh-home) · [制作经验和提示词](#zh-tips) · [兼容性](#zh-compatibility) · [交流](#zh-feedback) · [许可](#zh-license)

> **1.0.0-rc.7** 包含本地工作室、两套 Agent Skill、可同时跟进三条作品的队列和 83 张摄影白模。本次更新的是项目介绍与使用说明。本地测试覆盖两种浏览器的选择逻辑和模拟制作。此前已在 Chrome 的 Muse 旁聊实测一次文本附件收发。Edge 实际连接和付费生图、视频全流程仍待实测。

### 为什么用浏览器连接 Muse

EZAI 是我忙着做另外两个项目时，顺手搭着玩的一个小实验。一开始，我只是想用 Muse 做几条抖音视频。几条片子做下来，文件夹里攒了一堆人物参考图、运镜笔记、改了又改的提示词，还有顺手写的小工具。我把能复用的部分整理出来，希望别人第一次尝试时能少折腾几个晚上。

我试过几款软件，也在 GitHub 上找过相关的 Skill 和接口，一直没找到特别顺手的。最后我用了个挺朴素的办法。平时我怎么在 Chrome 里用 Muse，就让 Codex 帮我做这些操作。Codex 负责选参考资料、写提示词、检查结果，图片和视频都交给 Muse 生成。

最费心的是建第一个人物。我得挑出最符合设想的脸，看看身材比例合不合适，再确认哪些表情像这个人。等这些参考资料定下来，我通常就把视频和要求交代好，让它在后台跑。遇到要确认造型、重新登录或处理失败任务的时候，我再回来接手。

<a id="zh-start"></a>

### 快速开始

#### 1. 打开项目

我平时在 Windows 上用 Codex 操作 Chrome 里的 Muse。如果你的 Codex 会话能连接 Microsoft Edge，也可以选用 Edge。请先准备好能正常使用的 Codex 和 Muse 账号。无需另配 Muse API 密钥，生成图片或视频可能消耗平台额度。

把整个 ZIP 解压到可写文件夹。双击 [index.html](index.html) 打开入门页和可复制的任务单。在 [Codex](https://openai.com/codex/) 里打开同时包含这份 README 和 AGENTS.md 的文件夹，新建一个对话。发送下面这句问候，就能开始中文引导。

```text
你好
```

#### 2. 跟着欢迎消息完成连接

Codex 会先欢迎你，检查项目文件夹能否写入，再检查 Node.js、FFmpeg 和 ffprobe。这些工具用来运行本地流程和读取视频信息。缺什么，引导就告诉你装什么。检查通过的项目会自动往下走，不用每一步都点确认。

需要 [Node.js 22 或更高版本](https://nodejs.org/en/download) 和 [FFmpeg、ffprobe](https://ffmpeg.org/download.html)。如果媒体工具没被识别，可以把这两个可执行文件放在项目根目录的 `tools` 文件夹里。无需安装 npm 依赖。接下来，按提示连接 Chrome 或 Edge 并登录 [Muse](https://muse.ai/)。

Codex 在空白旁聊里检查草稿读写。征得同意后，再发一个只含随机码的文本文件核对回复。全程不操作主聊天。生产时请保持 Codex 运行、电脑唤醒、所选浏览器已连接。中断后重新打开文件夹，告诉 Codex「继续上次的任务」，它会从本地记录的步骤开始核对。

**用哪个浏览器？** 首次使用时，Codex 检查已连接的浏览器。只有一个可用就自动选用，两个都可用就请你选。都不可用时，按照[浏览器连接说明](https://learn.chatgpt.com/docs/chrome-extension)，在桌面应用的「设置 → 电脑使用」中安装扩展。在当前会话提供的入口选择 `@Chrome` 或 `@Edge`，用相应浏览器配置登录 Muse。恢复工作时连接同一浏览器和账号。

#### 3. 建立人物档案

**已有角色？** 发一张最能代表角色长相的照片。有全身照、侧面照、背面照或三视图，也可以一起发。再说说哪些特征一定要保留，哪些地方想调整。

**还没有角色？** 用平时说话的方式描述就行。大致说说长相、身材、气质和你想拍的视频类型，没想好的地方可以先留空。

**先确认一张身份主图，再核对身体参考。** 七类资料共检查 11 项。头部和全身各需正面、侧面、背面，另需躯干、手臂、手部、腿部、足部五类独立特写。清晰正脸主图可计入头部正面，完整三视图可一次覆盖对应的三个角度。可以上传已有资料、授权 Muse 只补缺项，或先把人物存成草稿。

**核齐后再收集 10 张不同的日常生活照。** 主图和身体参考单独保存。已有八张合格生活照，只需授权再补两张。每个人物有独立档案和衣橱，想加新角色时直接说「再创建一个人物」。

如果你已经想好角色住在哪儿，现在就可以[给角色搭一个家](#zh-home)。也可以先拍一条，之后再决定。

还没选好脸模、发型、衣服或姿势？[选图素材导航](03_资源库/选图素材/README.md) 里有原作者的图库入口。想找自拍、他拍等构图灵感，也可以让 Codex 从**随包提供的 83 张摄影白模**里挑选。

#### 4. 先试一条短片

直接说「我想做视频」，就会先拿到可填的任务单，原片可以稍后补发。先发参考片也会拿到同一套选项。第一次建议选一条单人短片，脸看得清，动作简单，比如站在窗边回头。下面是一种填写示例。

```text
用刚建好的角色，穿我上传的黑色外套。
沿用原视频里的客厅和运镜。
先给我看定妆照，白模不用等我确认。
只生成一版，不自动重做。
```

<a id="zh-versions"></a>

### 完整版和 Super Easy 怎么选？

比如原片里，人物踩着节拍抬手，镜头同时向前推。**完整版**会先请 Muse 做一条**动态白模**，让一个没有五官的人偶跟着原片动。你可以在花额度生成真人视频前，先看抬手有没有踩准拍点、镜头推进的速度对不对。已有合适的白模也可以直接使用。

| 对比项 | EZAI Auto Studio 完整版（本项目） | [Super Easy 简易版](https://github.com/AlannnnG/super-ez-ai-tiktok-video-studio) |
| --- | --- | --- |
| 适合谁 | 想仔细控制动作、节奏和运镜 | 想少走几步，尽快看到第一版 |
| 制作方式 | 参考视频 → 动态白模 → 角色视频 | Muse Video 2 直接参考原片生成 |
| 可以先看什么 | 人物定妆照、动态白模，任选或都看 | 只看开头、每个镜头都看首帧，或跳过 |
| 生成后 | 自动审核，可选自动重做 | 交付一版，由你判断效果 |

<a id="zh-workflow"></a>

### 发完视频之后会发生什么？

**先填单，再开工。** Codex 会预填你已说明的内容，并解释第 4、5、6 项选是和选否各会怎样。三项都由你分别决定，即使说了「全自动」也没有预选答案。多条视频可以共用一份要求，再注明单条例外。

| 选择 | 选项 |
| --- | --- |
| 1. 出演人物 | 从人物库选择，或新建角色。 |
| 2. 服装 | 指定服装、使用默认穿搭、沿用原片或随机搭配。 |
| 3. 场景 | 指定场景、交给 AI 自由发挥、沿用原片或随机设计。 |
| 4. 定妆照查收 | 是 → 先看人物、服装和场景同框，等你确认再做白模。否 → 自动检查，必要且获准时才出图，无需等你确认。 |
| 5. 动态白模查收 | 是 → 你先检查动作与运镜，再做真人视频。否 → 仍会审核，白模可用就自动继续。 |
| 6. 允许自动重做 | 是 → 审核不合格、你否决或遇到可合规修订的拦截时，从原件整版重做，每阶段最多再试两次，可能增加消耗。否 → 每阶段只提交一次，可用则按查收选项继续，不可用或你否决就暂停。 |
| 7. 特殊要求 | 选填，比如表情收敛一点，或保持固定机位。 |

**想看哪一步，就在哪一步停。** 如果你要查收定妆照，Muse 先出图，等你确认后再制作白模。跳过定妆查收时，Codex 会根据现有参考判断是否需要额外出图。复用旧定妆照之前会先问你。要不要查收白模可以单独选择。

**从头到尾都要像同一个人。** Codex 会对照已确认的角色看脸，特别留意转头、遮挡后重新露脸的瞬间，也会检查手穿过头部这类明显的四肢错误。你特别指定的细节也会逐项核对。比如手被挡住、看不清戒指时，就先保留该版等复核。如果某版没通过审核，获准重做时会从原始素材出发，重新生成完整作品。重拍会沿用已核验的白模和获准使用的人物资料。追加要求时，之前的修订仍然有效，除非你明确要求替换。

**重做到哪一步会停？** 开启自动重做后，每个阶段最多提交三次，首次也算一次。审核不合格和平台拦截共用这三次机会，重试可能额外消耗额度。第三次仍失败，工作室就停下这条任务并告诉你原因。关闭自动重做后，每个阶段只提交一次。

**同时跟进最多三条作品。** 队列有三个名额。第四条不会自动排队，等有空位时再发。一条正在生成时，另一条可以先准备资料。实际能同时生成几条取决于 Muse 和账号限制。断线恢复后，Codex 会先查原任务，避免重复提交。

**成片在哪里？** 对话里按提交顺序展示成片，每条默认只放一版，下方附可用的原片和白模链接。多余片段在白模阶段处理，成片尽量沿用原片的背景音乐。如果无法单独取得音乐，会先问你怎么处理。

你也可以在浏览器里打开本地 HTML 首页，集中查看人物、任务和成片。

<a id="zh-home"></a>

### 给角色搭一个家

**房间照片或文字描述 → Muse 搭建房间 → 保存场景卡 → 下次换一条白模，继续在这里拍**

周一，她在窗边拍了一条视频。周五，她坐在沙发上又拍了一条。哪怕机位换了，观众也能一眼认出这是她家的客厅。你可以给每个角色建一个**场景库**，存下她常住的地方。先搭一个窗边角落就够了，以后还可以把整套房子慢慢补齐。

建场景库是可选的，随时可以开始。如果这个角色拍完第一条完整视频还没有场景库，Codex 会在交付后介绍一次，问你要不要建。跳过也能继续拍。

#### 1. 用照片或文字告诉 Muse 这个家是什么样

给 Codex 发一张你有权分享的房间全景照。如果想交代客厅和厨房怎么相连，可以再补一张从门口拍的照片。避开门牌、信件和私人照片，不用提供真实住址。手里没有照片，直接描述你想象中的家也可以。

> 参考这几张照片，给她搭一套平时住的公寓。先做客厅，要有真实的生活气息。米色沙发靠墙，旁边放一盏落地阅读灯，窗边到厨房之间留出一条能走动的过道。把这里存成「她家的客厅」。

#### 2. 把房间存进人物档案

Codex 把要求整理成场景提示词，连同选好的照片，通过所选浏览器发到这个角色的 Muse 人物旁聊。Muse 负责生成房间图。核对布局后，Codex 把原图存进这个角色的本地场景库，再用一张**场景卡**记下房间名称、家具位置和自然光从哪边照进来。

#### 3. 把动态白模放进搭好的场景

开工时选**指定场景**，说出存好的房间名。Codex 会把房间参考图、人物照片和这条视频的动态白模一起交给 Muse。可以把它想成先让白模在她家走一遍戏。首帧怎么构图、哪一步走到哪里、镜头怎么跟，都按白模来。Muse 按这个机位呈现客厅，成片里做动作的是你的角色。

> 这条还在她家的客厅拍。照着白模，从窗边走两步再回头看镜头。房间照片里能看到整张沙发，但白模开头只拍到腰，就按白模的半身构图起拍。

下条视频可以换个动作，继续在同一间客厅拍。如果这次选的是**沿用原片**，就用原视频里的环境。存好的客厅还在，以后随时能再用。

<a id="zh-tips"></a>

### 我的制作经验和提示词写法

#### 先看清人物本来的样子

建人物档案时，我建议尽量用**自然光下的素颜照**，选一张五官清楚、没开瘦脸或五官重塑滤镜的照片。如果生成的视频颜色太鲜艳，可以在剪映或其他剪辑软件里试着稍微降低**饱和度**和**自然饱和度**。我会先小幅调一个参数，对比肤色、衣服和背景，再决定另一个要降多少。

想让人物更上镜时，我会把美妆图和原来的素颜照分开存。要是人物转过头来突然不像本人，我会找一张角度接近的侧脸照或生活照来比。只拿正脸照对照，有时很难判断是角度变了，还是五官真的变了。

#### 说清每份素材管什么

定妆照告诉 Muse 人物穿什么、在哪儿拍。视频开头怎么构图由白模决定。如果定妆照是全身照，白模开头却只拍到腰，我就会在提示词里把两者的分工写明白。

> 按白模第一帧从腰部以上起拍，保持相同的头顶留白和眼线高度。定妆照只参考外套和房间。直接接上第一个动作，不要从定妆照推近过渡。

#### 让动作落在正确的拍点上

比如从人物拿杯子的半身镜头切到桌面特写，切过去时杯子已经在往下落，不用重新举一次。原片第 4.6 秒杯底碰桌，如果此前一共删掉了 1.5 秒，这一下就该落在成片第 3.1 秒。白模、真人动作和原曲都要对上这个时间。

Codex 会逐镜记录真正需要参考的部位。比如手势舞可以选肩臂和手部细节，不必把腿脚特写也发上去。遇到手掌遮满镜头，会先看手移开后房间和动作是否接得上，再判断这里有没有切镜。

#### 判断运镜时先看背景

看到人物在画面里变大时，我会先看两个固定参照，比如门框和桌沿。如果两处都没动，人物只是往前走了一步，我就写「机位固定，人物向镜头靠近一步」。再加一句「镜头推进」，拍出来的感觉可能就完全不同了。

#### 把关键动作写具体

遇到手从脸前经过的动作，我会写清楚哪只手从哪里抬起、遮住了哪里、什么时候重新露出眼睛。审核时我会把遮挡前后连起来看。人物变脸、手部穿模，经常就在这一下。

#### 想让人物更上镜，可以自己动手修

视频交给 Muse 生成。想让人物更好看，我建议自己在剪映或其他剪辑软件里修图、调色，按喜好加特效和转场。可以先稍微调一下肤色，再把人物转头那一段放一遍，看看光线变化时肤色是否依然自然。建档的素颜原图留着，以后拍别的视频还能用。

#### 关于 TikTok 和抖音的 AI 标识

当初愿意多走这几步，有个原因是我想看看 TikTok 或抖音的自动识别模型会不会把视频判为 AI 生成。我自己发过的几条视频都没看到平台自动加上 AI 标识。但我看不到平台内部的判断，也没做过对照测试，所以没法据此认定白模、提示词或手动修图能降低检测率。发布时请按各平台的要求标注 AI 生成内容。

<a id="zh-compatibility"></a>

### 其他 Agent 能用吗？

我目前只在 Codex 上运行过这套工作流。采用 [Agent Skills 开放格式](https://agentskills.io/home) 的工具，技能写法大体相近。`SKILL.md` 描述任务和执行步骤，旁边可以放脚本、模板和参考资料。其他 Agent 能否跑通完整流程，还有待实测。

| 功能 | 预计适配难度 | 核对事项 |
| --- | --- | --- |
| 提示词 | 低 | 模板读取 |
| 流程说明 | 低 | 指令加载与触发 |
| 人物档案 | 低 | 本地读写权限 |
| 本地工具 | 较低 | 命令与媒体工具调用 |
| 视频分析 | 取决于模型 | 动作、时序、运镜和声音 |
| 浏览器操作 | 需要适配 | 授权标签页与旁聊 |
| 素材交接 | 需要适配 | 上传、附件标签和取回 |
| 持续调度 | 需要适配 | 等待、查单和断线恢复 |

<a id="zh-feedback"></a>

### 你会怎么做？

我自己也还在摸索。如果你是第一次接触这些工具，卡在哪一步、原本以为接下来会发生什么，都可以告诉我。如果你也搭过类似的流程，我很想听听你怎么解决转头变脸、首帧构图跑偏，或者怎么让 Muse 的交接更简单。

欢迎在 GitHub 上提一个 Issue。简单写几行就好，原来怎么写、后来改了哪里、画面有什么变化。请记得去掉私人照片、账号信息和对话链接。

<a id="zh-license"></a>

### 隐私与许可

人物库和作品保存在本地。制作时，选定的参考资料和提示词会发给 Muse。请只使用有权分享的素材，避免把包含私人档案、照片和任务记录的工作目录上传到公开仓库。

项目不自动更新。手动升级前，请先备份 `workspace/` 文件夹。原创代码、提示词和文档采用 [MIT 许可证](LICENSE)。随包白模和外部图库的范围见[素材说明](ASSETS.md)。Codex、Muse 等第三方服务可能另行收费。

**给开发者** — 用 `node ezai.mjs doctor` 检查环境，`npm test` 运行本地测试，`npm run check` 校验公开清单。`npm run release` 只读取指定源码和已核对白模，在 `dist/` 生成干净 ZIP 和 SHA-256 校验文件。`workspace/` 包括看板快照都应留在本地。命令行在本机运行，浏览器中的操作由活跃会话内的 Codex 完成。

[↑ 返回中文开头](#zh)　·　[English](#en)
