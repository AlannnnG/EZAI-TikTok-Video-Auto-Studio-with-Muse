# Local command reference / 本地命令

在根目录运行 `node ezai.mjs 操作名`。有参数时使用 `node ezai.mjs 操作名 @workspace/request.json`，请求文件为 UTF-8 的单个 JSON 对象，每次按需新写，禁止在公共目录留下隐私参数。也可用末尾 `-` 从 stdin 传 JSON 或直接传一段 JSON。所有路径相对项目或用本机绝对路径。CLI 返回 JSON。错误时核对 status，不自动重发。

## 启动与人物

- 新旁聊显示 /thread/new 时按 [临时编号规则](muse.md) 执行。connect、bind 传 thread 为 new，后续使用返回的临时 thread，首次 verify、receipt 补传网页正式编号 actualThread。
- hello、你好、doctor、status 查看欢迎信息和现场状态。setup 显示安装或连接步骤，next 是待办列表，slots 是还能接的作品数。refresh 更新首页快照。升级后先执行 refresh，再在浏览器刷新 index.html。
- 用宿主工具查实际在线浏览器，执行 browsers {available:["chrome","edge"]}，只传查到的连接。返回 choose 问一次，按选择再传 browser。install 引导安装或连接。reconnect 恢复原浏览器。use 选定后继续。没有探测数据时不得把空列表当实测。
- connect 使用 {available,browser,thread,language:"zh" 或 "en",empty:true,draftRead:true,cleared:true}。仅按网页实测填值。verify 使用 {browser,thread,authorized:true,echo}，echo 是对方从测试附件真正读出的内容。文件操作先看 [Muse 规程](muse.md)。
- 下文的 bind、arm、receipt、result、archive 均须另传 browser 为当前实际使用且已绑定的 chrome 或 edge。唯一例外是本地 check 自带白模的 result。不要跨浏览器查收或提交。
- character 传 {id,name,description,face?,body?}，可用 A01、B02。description 只写本轮可发给 Muse 的外观要求。face 是选定主图路径，可省略。body 数组每项为 {file,part}。草稿没有主图时可用 add {character,role:"face",files:[单个路径],confirm:true} 后补，仍须展示和批准。修订已有完整人物另传 revise:true 并明确新版本的全部保留资料，旧作品仍绑定原版本。
- select 和 info 传 {character} 查看或切换。info 也接受 {id} 查看任务。poses 传 {query} 按编号、类型或关键词查静态白模。lessons 传 {query} 检索历史方法，勿把旧任务人物和标签照搬。
- 用 add {character,role,files,confirm:true} 导入已核准的生活照 daily、美妆图 beauty、身体图 body（另填 part）或服装 outfit。files 为路径数组。仅用户指定整套默认服装时传 makeDefault:true。order 顶层可传 wardrobe 为衣橱索引数组。已有生活照按 dailyNeeded 告知缺额，补齐十张所需的生成量须明确授权，十张齐备就跳过生成。
- 用户否决刚生成但未批准的人像，或明确要求已交付视频重新制作，使用 redo {id,reason,authorized:true}，id 为相应已完成的 portrait 或作品任务。只从原始素材全新生成。新一轮自动重做另传 retry:true。仅明确弃用的旧成片传 discard:true，替换版验收后再按清理规则处理。不得用被否决的脸重新建档。
- request 传 {character,stage,details?,retry?}。无主图就先 portrait。展示一张预览，用户认可后 approve 传 {character,hash,confirm:true}，hash 从人物 info.face.hash 读取。仅当确认主图清晰正对镜头时加 front:true 抵扣头部正面。
- **先建身体档案**。运行 body {character,language?}。向用户展示 present、message，提供上传、授权 Muse 补缺或暂存三种选择，支持混用。头部 faceFront、faceSide、faceBack，全身 fullFront、fullSide、fullBack。已核实三面俱全的同一张图只登记一次，分别用 headViews 或 views。另需五类独立参考 torso、arms、hands、legs、feet。expression 仅补充表情。不可用一张图冒充多个部位。
- 已有图逐项 add，获准生成的缺项按最新 plan 依次 request {character,stage:"body",part}，part 必填。逐张看图核实部位、角度和身份，确认回件归档后再执行 body。bodyReady 为真才能导入或请求生活照。仅有十张生活照的旧角色也须补齐身体参考，保留已核实的生活照。
- daily、beauty 需 ten:true 确认补至十张的授权。daily、body 可传 body 索引数组，省略时按用途自动选取。poses 可传构图文件数组。scene 传 name、details（布局和光线）、可选 files 房间图数组。still 传 details 或 files 构图参考数组。按实际许可设置 retry，不扩大生成次数。
- 所有角色资料都在 workspace/02_人物库 内，作品及选用的原件在 workspace/09_作品档案 内。workspace/state.json 为本地记录。操作中断发现 .lock 时，先核对记录的进程号和任务，确认没有脚本正在运行才移走失效锁。不要重置有数据的目录。

## 建立作品

一有拍片意向、原片或白模，先执行 brief {language:"zh" 或 "en"}。未连接、未上传也可以。保留 formId，向用户展示 message 的七项选择和三组开关说明。将明确提供的要求填入，等待缺项，禁止仅发建议方案。若从首页复制了完整答案，仍须取 formId，无需让用户重复填写。status 的 openForms 记录未用单号，不能代替原对话的选择。

order 接受带 formId 的单个对象，或 {formId,jobs:[对象,对象]}。同批按明确适用范围填写，提交成功后单号失效。超出容量的项目见 unaccepted。以下只演示语法，不得照抄开关、路径或分析。

~~~json
{
  "formId": "<本次 brief 返回的 formId>",
  "character": "A01",
  "title": "窗边放杯",
  "source": "workspace/inbox/source.mp4",
  "brief": {
    "outfit": "custom", "outfitText": "黑色短外套",
    "setting": "custom", "scene": "她家的客厅",
    "reviewLook": true, "reviewGuide": false, "retry": false,
    "notes": "保持表情自然"
  },
  "analysis": {
    "framing": "竖幅，最宽到腰，第二镜只拍桌面和手",
    "light": "左窗自然光",
    "ranges": [[0.8,3.3],[4,6]],
    "shots": [
      {
        "start": 0.8, "end": 3.3, "framing": "半身，下缘在腰线",
        "opening": "杯子还在画面右下，右肘贴近腰侧",
        "camera": "平视，近处桌沿和远处窗框都固定", "perspective": "observer",
        "action": "右手抬杯经过下巴前方，短暂遮住下半张脸，再向下移开",
        "parts": ["head","arms","hands"],
        "expression": "视线先落在杯口，放杯时抬眼", "light": "左侧窗光",
        "beats": [{"start":1.15,"end":1.85,"action":"前臂抬起，杯沿掠过下巴前方，保持间隙"}]
      },
      {
        "start": 4, "end": 6, "transition": "切到桌面，接住杯子下落的动作",
        "framing": "桌面近景，右手自画面右侧入画", "opening": "杯底悬在桌面上方",
        "camera": "斜俯拍，桌沿位置不动", "action": "杯底接触桌面，手指松开并向右退回",
        "parts": ["hands"],
        "beats": [{"start":4.6,"end":5.1,"action":"杯底贴桌后才松开杯柄","sync":"落杯对齐重拍"}]
      }
    ]
  },
  "daily": [0]
}
~~~

- source 和 guide 至少提供一个文件路径。只有用户已有白模时填 guide。需要补音源时 audio 填原曲文件。analysis 按实测分段填 ranges 为原片保留区间的秒数，按时间递增，程序生成时间对应。确实只能提供文字说明时用 keep 代替 ranges。仅有白模时标明无法比对原片。
- 实测可得时优先填 analysis.shots，见[分镜写法](../../ezai-prompts/references/motion.md)。示例的落杯在原片第 4.6 秒，成片第 3.1 秒。按原片绝对秒提交一次，切勿手工换算后再填。无实测切点时沿用简表 analysis 的 framing、timeline、camera 和 ranges 或 keep，不能编造时间。
- shots 的 parts 按每镜真正需要的部位选择。省略订单顶层 body 时按这些部位自动匹配并去重，顶层 body 数组会完全覆盖自动选图，空数组表示不加任何身体附件。人物母图和本片选择的生活照独立处理。首次 pack 对照实际可见部位和用户的上传许可复核列表。
- 服装和场景选 custom、auto、source、random。指定时提供 outfitText 或 outfits 图片数组，settingText、rooms 图片数组或场景卡名称 scene。沿用原视频时必须有原片并写明观察到的对应 Text 字段。body、daily、beauty 三项为该角色对应资料列表的零基索引数组，按需要选合适的参考。daily 默认首张。无关参考传空数组。衣橱编号、指定服装图与场景图只在相应 custom 模式下传入。自动、随机均不夹带旧的图文要求。随机与复用不可同时设置。已选旧定妆又提出新造型时，先问清采用哪套。明确沿用旧照中的服装与场景时使用 auto 并附上复用授权，或传与该造型一致的已核实要求。
- reviewLook、reviewGuide、retry 都必填布尔值，逐项按用户回答赋值。无指定、沿用原片、随机均不隐含任何选择。要先看定妆照则先生成并等确认。选否但确需补一张且已获授权时在订单顶层传 needLook:true。复用旧定妆须先展示候选获得同意，顶层传 reuseLook 为原作品编号和 consent:true。

## 每个待办按状态推进

1. ready 执行 pack {id}。返回 lane、thread、assets、body、seal。首次在实际新建的对应旁聊执行 bind {id,thread,side:true}，再 pack。上传后使用实际标签数组 labels 重做 pack。此时没有提交。用本地 tag 标识任务、人物和尝试次数，不把本地编号或人物昵称写入提示词。只在 assets 中传实际网页标签，正文不要手写标签、路径或私链。先读 [网页核对规程](muse.md)。
2. 正文与附件逐项核实且有权提交才 arm {id,thread,seal,labels,names,body,authorized:true,clean:true}。names 为网页有序文件名，body 为实测页面正文。成功后只点一次。uncertain 只核查原单。用 receipt {id,thread,receipt} 登记实际提交凭据。平台明确拦截且没有订单或消息编号时，用 receipt {id,thread,blocked:true,evidence,reason} 登记能定位本次请求的实际回读证据，仍计一次。如有正式编号加 actualThread，不能合规继续加 stop:true。确证从未送出才用 receipt {id,thread,notSent:true,evidence} 解除预留。
3. submitted 留在当前订单等待结果。result 必须含 {id,thread,receipt}。明确被拦时加 blocked:true 和 reason，明确失败加 failed:true 和 reason，不能合规重试加 stop:true。reason 只写本次可发的修订目标。不要把网页拒绝消息或内部评论粘入提示词。
4. 实际回件 result 加 note 描述验收依据，verdict 用 pass 或 fail，失败必填 reason。关闭重做时仅确有可用首版且用户未否决才能传 usable:true。人物库回片用 files 数组，每次只填本次新增且逐张审核合格的文件，原单还在生成剩余照片时加 moreComing:true。作品回片用 file。自带白模 check 直接 result {id,verdict,note}，不需要订单回执或 file。真人 video 由 face、limbs 分别填 pass 或 fail，代替 verdict。看不清脸用 face:"unknown" 和 reason，进入 identity 等待人工核验。核实后沿用原回执重交 result 或经确认取消本条。不要再点提交。
5. review 时按 info 内的 look 或 guide 原件交用户。decide {id,accept:true} 通过。否决用 accept:false 和 reason，明确弃用才加 discard:true。非查收阶段仍须审核。ready 自动进入下一轮。paused 先告诉用户。授权继续才 resume {id,authorized:true,fix}，次数用尽必须另获新一轮授权并加 newRound:true。生活图原单已结束而未收齐时，waiting 状态经核对剩余额度用 resume 补缺。cancel {id,confirm:true} 只取消本地未完成任务，不能代替撤回已提交订单。
6. music 在 ready 时沿用交接步骤。缺少可分离的 BGM 时先问用户。sound {id,confirm:true,file} 补交原曲或 {id,confirm:true,silent:true} 选择无配乐。awaitDelivery 为真时通看最终版并核对音轨，deliver {id,played:true,lesson}，然后 show 无参数。链接用返回的真实本地文件，保持原序号，别展示整套内部报告。
7. 取得用户选择后 archive {id,authorized:true} 返回逐笔凭据。仅有单任务归档能力才逐笔执行。核实后再传 individual:true 和 readback（与 receipts 同结构的真实回读数组）。cleanup {id,confirm:true} 仅清理已明确标记弃用且无人引用的本片生成文件。勿删除原始输入或人物档案。
