# Local command reference / 本地命令

在根目录运行 `node ezai.mjs 操作名`。有参数时使用 `node ezai.mjs 操作名 @workspace/request.json`，请求文件为 UTF-8 的单个 JSON 对象，每次按需新写，禁止在公共目录留下隐私参数。也可用末尾 `-` 从 stdin 传 JSON 或直接传一段 JSON。所有路径相对项目或用本机绝对路径。CLI 返回 JSON。错误时核对 status，不自动重发。

## 启动与人物

- 新旁聊显示 /thread/new 时按 [临时编号规则](muse.md) 执行。connect、bind 传 thread 为 new，后续使用返回的临时 thread，首次 verify、receipt 补传网页正式编号 actualThread。
- hello、你好、doctor、status 查看欢迎信息和现场状态。setup 显示安装或连接步骤，next 是待办列表，slots 是还能接的作品数。refresh 更新首页快照。升级后先执行 refresh，再在浏览器刷新 index.html。返回 dashboardWarning 意味着状态已保存，只有首页未更新。保留原返回值与提交状态，不重发命令、不重复点击。用 refresh 重建首页快照。
- 用宿主工具查实际在线浏览器，执行 browsers {available:["chrome","edge"]}，只传查到的连接。返回 choose 问一次，按选择再传 browser。install 引导安装或连接。reconnect 恢复原浏览器。use 选定后继续。没有探测数据时不得把空列表当实测。
- connect 使用 {available,browser,thread,language:"zh" 或 "en",empty:true,draftRead:true,cleared:true}。仅按网页实测填值。verify 使用 {browser,thread,authorized:true,echo}，echo 是对方从测试附件真正读出的内容。文件操作先看 [Muse 规程](muse.md)。
- 下文的 bind、arm、receipt、result、archive 均须另传 browser 为当前实际使用且已绑定的 chrome 或 edge。唯一例外是本地 check 自带白模的 result。不要跨浏览器查收或提交。
- character 传 {id,name,description,face?,body?}，可用 A01、B02。description 只写本轮可发给 Muse 的外观要求。face 是选定主图路径，可省略。body 数组每项为 {file,part}。草稿没有主图时可用 add {character,role:"face",files:[单个路径],confirm:true} 后补，仍须展示和批准。修订已有完整人物另传 revise:true 并明确新版本的全部保留资料，旧作品仍绑定原版本。
- select 和 info 传 {character} 查看或切换。info 也接受 {id} 查看任务。poses 传 {query} 按编号、类型或关键词查静态白模。lessons 传 {query} 检索历史方法，勿把旧任务人物和标签照搬。
- 用 add {character,role,files,confirm:true} 导入已核准的生活照 daily、美妆图 beauty、身体图 body（另填 part）或服装 outfit。files 为路径数组。仅用户指定整套默认服装时传 makeDefault:true。order 顶层可传 wardrobe 为衣橱索引数组。已有生活照按 dailyNeeded 告知缺额，补齐十张所需的生成量须明确授权，十张齐备就跳过生成。
- 用户否决刚生成但未批准的人像时，对已完成的 portrait 使用 redo {id,reason,authorized:true}。仅从原始资料全新生成。新一轮获准自动重做才加 retry:true。不得用被否决的脸重新建档。
- request 传 {character,stage,details?,retry?}。无主图就先 portrait。展示一张预览，用户认可后 approve 传 {character,hash,confirm:true}，hash 从人物 info.face.hash 读取。仅当确认主图清晰正对镜头时加 front:true 抵扣头部正面。
- **先建身体档案**。运行 body {character,language?}。向用户展示 present、message，提供上传、授权 Muse 补缺或暂存三种选择，支持混用。头部 faceFront、faceSide、faceBack，全身 fullFront、fullSide、fullBack。已核实三面俱全的同一张图只登记一次，分别用 headViews 或 views。另需五类独立参考 torso、arms、hands、legs、feet。expression 仅补充表情。不可用一张图冒充多个部位。
- 已有图逐项 add，获准生成的缺项按最新 plan 依次 request {character,stage:"body",part}，part 必填。逐张看图核实部位、角度和身份，确认回件归档后再执行 body。bodyReady 为真才能导入或请求生活照。仅有十张生活照的旧角色也须补齐身体参考，保留已核实的生活照。
- daily、beauty 需 ten:true 确认补至十张的授权。daily、body 可传 body 索引数组，省略时按用途自动选取。poses 可传构图文件数组。scene 传 name、details（布局和光线）、可选 files 房间图数组。still 传 details 或 files 构图参考数组。按实际许可设置 retry，不扩大生成次数。
- 所有角色资料都在 workspace/02_人物库 内，作品及选用的原件在 workspace/09_作品档案 内。workspace/state.json 为本地记录。操作中断发现 .lock 时，先核对记录的进程号和任务，确认没有脚本正在运行才移走失效锁。不要重置有数据的目录。

## 建立作品

新建作品先执行 brief {language:"zh" 或 "en"}。未连接、未上传也可以。保留 formId，向用户展示 message 的七项选择和三组开关说明。将明确提供的要求填入，等待缺项，禁止仅发建议方案。若从首页复制了完整答案，仍须取 formId，无需让用户重复填写。status 的 openForms 记录未用单号，不能代替原对话的选择。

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

- source 和 guide 至少提供一个文件路径。只有用户已有白模时填 guide。换故事也只能用正确原片或已核验白模，禁止将历史成片、失败视频或其复制品当 source 或 guide。需要补音源时 audio 填原曲文件。analysis 按实测分段填 ranges 为原片保留区间的秒数，按时间递增，程序生成时间对应。确实只能提供文字说明时用 keep 代替 ranges。仅有白模时标明无法比对原片。
- 实测可得时优先填 analysis.shots，见[分镜写法](../../ezai-prompts/references/motion.md)。示例的落杯在原片第 4.6 秒，成片第 3.1 秒。按原片绝对秒提交一次，切勿手工换算后再填。无实测切点时沿用简表 analysis 的 framing、timeline、camera 和 ranges 或 keep，不能编造时间。
- shots 的 parts 按每镜真正需要的部位选择。省略订单顶层 body 时按这些部位自动匹配并去重，顶层 body 数组会完全覆盖自动选图，空数组表示不加任何身体附件。人物母图和本片选择的生活照独立处理。首次 pack 对照实际可见部位和用户的上传许可复核列表。
- 服装和场景选 custom、auto、source、random。指定时提供 outfitText 或 outfits 图片数组，settingText、rooms 图片数组或场景卡名称 scene。沿用原视频时必须有原片并写明观察到的对应 Text 字段。body、daily、beauty 三项为该角色对应资料列表的零基索引数组，按需要选合适的参考。daily 默认首张。无关参考传空数组。衣橱编号、指定服装图与场景图只在相应 custom 模式下传入。自动、随机均不夹带旧的图文要求。随机与复用不可同时设置。已选旧定妆又提出新造型时，先问清采用哪套。明确沿用旧照中的服装与场景时使用 auto 并附上复用授权，或传与该造型一致的已核实要求。
- reviewLook、reviewGuide、retry 都必填布尔值，逐项按用户回答赋值。无指定、沿用原片、随机均不隐含任何选择。要先看定妆照则先生成并等确认。选否但确需补一张且已获授权时在订单顶层传 needLook:true。复用旧定妆须先展示候选获得同意，顶层传 reuseLook 为原作品编号和 consent:true。

## 建单检查与修订

- order 在本地预检后续阶段。检查失败时按原 formId 修正后再建单，整批均未提交。用户描述只写画面，文件路径放在附件字段，正文不能含链接、账号或手写网页标签。真人稿禁止混入制作白模的指令。
- 用户只改服装时可用 `decide {"id":"T001","accept":false,"reason":"改穿灰外套","changes":{"outfitText":"灰外套"}}`。这会撤掉本片旧衣服图，保留房间。需要新版参考时在 changes 中同时给 outfits 路径数组或 wardrobe 索引数组。只改环境则使用 settingText、rooms 路径数组或 scene 房间名。衣服和环境分开更新，改动哪一类就给出该类的完整替代资料。可指定 outfit 或 setting 模式，未指定时改动项按 custom 处理。若 notes 也提到旧款，同步传新 notes。
- 只修动作等技术问题时传 `keepStyle:true` 和 reason，保留造型与场景。不要与 changes 同用。旧式定妆否决若只给 reason，将其视为重写整套造型与环境，不再发送两类旧图。不要把旧款描述、内部备注或拒绝原文放进 reason。暂停后获准恢复定妆时，resume 可一并传 changes 与完整修订目标 fix。
- ready 或 paused 的未发送草稿，经用户确认可用 `amend {"id":"T001","confirm":true,"changes":{"notes":"窗边侧光"}}` 修正备注，也可传 fix 更正返修用语。尚未确认定妆时可按上文替换造型，不能覆盖已确认的定妆。不会重置次数、放行暂停或改查收开关。必须重新 pack，并核对附件和新正文。已提交或状态不明时先查原单。

## 真人画面重做

- 用户指出已生成的画面有误，先用 status 和 info {id} 识别原任务、原始人物资料和已核验白模。原片传错时停用据此制作的白模，按正确原片重新建单。禁止将错误版当作新原片或截帧作参考。
- 已交付，或 music 处于 ready、waiting、paused 时，获准后执行 `redo {id,authorized:true,reason}` 回到 video。uncertain、submitted 先查原单。不得将画面修改写入配乐稿。授权新一轮自动重做才加 retry:true，每阶段首版加最多两次。仅明确弃用旧版时加 discard:true，替换版验收后再按清理规则处理。
- reason 写完整且需持续满足的画面目标。按用户指定的视角表述。若用户说的是画面左右，可以写「起始画面左侧的手全程无戒指，右侧那只手保留原戒指，交叉和遮挡后仍分别保持」。若用户指定人物左手，就按人物自身左右追踪。后续修订默认追加，去重后保留所有仍有效的重拍要求。只有用户明确替换原有重拍目标时才传 `replaceRequirements:true`，并在 reason 中写齐所有仍需保留的重拍目标。原任务单的 notes 独立保留。
- 可传 `hands:[画面左侧手的原图路径,画面右侧手的原图路径]` 替换本单手部图。先核对自拍或镜像关系，始终按画面左、右的顺序传两张已授权的人物原件，不按人物自身左右直接排序。定妆照与目标冲突且用户同意本次不用它时，才传 `omitLook:true`。未核清冲突前暂停，资料和许可已有记录就不重复询问。

## 每个待办按状态推进

1. ready 执行 pack {id}。返回 lane、thread、assets、body、seal。首次在实际新建的对应旁聊执行 bind {id,thread,side:true}，再 pack。上传后使用实际标签数组 labels 重做 pack。此时没有提交。用本地 tag 标识任务、人物和尝试次数，不把本地编号或人物昵称写入提示词。只在 assets 中传实际网页标签，正文不要手写标签、路径或私链。先读 [网页核对规程](muse.md)。
2. 正文与附件逐项核实且有权提交才 arm {id,thread,seal,labels,names,body,authorized:true,clean:true,mode:"new",selectedResult:null}。names 为网页有序文件名，body 为实测页面正文。所有阶段都要回读实际标签，空附件传 labels:[]。确认网页处于全新生成模式且未选中旧结果才能填写上述 mode 和 selectedResult。不能核实时不提交。成功后只点一次。uncertain 只核查原单。用 receipt {id,thread,receipt} 登记实际提交凭据。平台明确拦截且没有订单或消息编号时，用 receipt {id,thread,blocked:true,evidence,reason} 登记能定位本次请求的实际回读证据，仍计一次。如有正式编号加 actualThread，不能合规继续加 stop:true。有回执编号、明确拦截、确认未发送三种情况只能选一个。确证从未送出才用 receipt {id,thread,notSent:true,evidence} 解除预留。
3. submitted 留在当前订单等待结果。result 必须含 {id,thread,receipt}。明确被拦时加 blocked:true 和 reason，明确失败加 failed:true 和 reason，不能合规重试加 stop:true。状态开关只用布尔值。平台失败与拦截互斥，也不能与审核结论混填。reason 只写本次可发的修订目标。不要把网页拒绝消息或内部评论粘入提示词。
4. 实际回件 result 加 note 描述验收依据，verdict 用 pass 或 fail，失败必填 reason。关闭重做时仅确有可用首版、已满足明确要求且用户未否决才能传 usable:true。人物库回片用 files 数组，每次只填本次新增且逐张审核合格的文件，原单还在生成剩余照片时加 moreComing:true。作品回片必须传 file，待复核、审核失败也登记同一回件原文件。系统保留指纹防止串单，不把失败文件当参考。确实无回件时查原单，仅平台已明确失败才使用上述失败登记。自带白模 check 直接 result {id,verdict,note}，不需要订单回执或 file。真人 video 按下方规则核验。
   - 用 face、limbs 分别填 pass 或 fail，代替 verdict。看不清脸用 face:"unknown"、file 和 reason，进入 identity 复核。
   - 真人重做或 brief.notes 非空时，还须按[验收表](../../ezai-prompts/references/review.md)传 requirements。全部满足填 pass，任一明确违反填 fail，证据不足填 unknown。后两种写明 reason。失败时把用户希望看到的结果写入 reason，这项要求会延续到下一次尝试。复核时必须重填 requirements，不能用 usable:true 放行不合格结果。
   - requirements 待复核和 identity 待复核都用原回执和同一文件重交 result，或经确认取消本条。不得重新点生成。
5. review 时按 info 内的 look 或 guide 原件交用户。decide {id,accept:true} 通过。否决用 accept:false 和 reason，明确弃用才加 discard:true。非查收阶段仍须审核。ready 自动进入下一轮。paused 先告诉用户。授权继续才 resume {id,authorized:true,fix}，次数用尽必须另获新一轮授权并加 newRound:true。生活图原单已结束而未收齐时，waiting 状态经核对剩余额度用 resume 补缺。cancel {id,confirm:true} 只取消本地未完成任务，不能代替撤回已提交订单。
6. music 仅对本轮已采用的真人视频对齐原曲。画面被否决时停下，按上文回到 video。配乐暂停后仅重试原曲对齐时，resume 还须传 audioOnly:true。配乐稿不带画面修订文字。缺少可分离的 BGM 时先问用户。sound {id,confirm:true,file} 补交原曲或 {id,confirm:true,silent:true} 选择无配乐。awaitDelivery 为真时通看最终版并核对音轨，deliver {id,played:true,lesson}，然后 show 无参数。链接用返回的真实本地文件，保持原序号，别展示整套内部报告。
7. 取得用户选择后 archive {id,authorized:true} 返回逐笔凭据。仅有单任务归档能力才逐笔执行。核实后再传 individual:true 和 readback（与 receipts 同结构的真实回读数组）。cleanup {id,confirm:true} 仅清理已明确标记弃用且无人引用的本片生成文件。勿删除原始输入或人物档案。
