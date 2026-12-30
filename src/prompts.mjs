// T14 builds one self-contained Muse request. It never reads files or submits a job.
import {compileTimeline,shotLines} from './shots.mjs';
const stages = {
  portrait: '人物预览', body: '身体参考', daily: '生活照', beauty: '美妆图',
  scene: '场景参考', still: '摄影构图', look: '定妆照',
  guide: '动态白模', video: '真人视频', music: '原片配乐'
};

const roles = {
  guide: '唯一动作视频。控制首帧、动作、遮挡、时序和运镜，不提供人物外观。',
  face: '唯一身份母图。锁定脸型、五官关系、发际线和发型，不锁定姿势或取景。',
  body: '只取身体比例、肩胯、四肢及对应局部形态。',
  outfit: '只取服装或配饰的款式、面料、层次和穿法，不采用展示者的脸和体型。',
  scene: '只取环境布局、陈设、尺度和光线，不借用图中人物或固定相机视角。',
  look: '定妆照只供核对本片造型与环境，不作首帧，不沿用其站姿、镜头或裁切。',
  daily: '同一人物的生活照，只辅助还原侧面、神态和不同光线下的样貌。',
  beauty: '只取妆效与肤质处理，五官以身份母图为准。',
  pose: '只取摄影机位、构图、重心与接触，不取外貌、衣服或地点。',
  video: '已选定的本片真人画面，完整保留每一帧和原时长。',
  audio: '本片原背景音乐，按本轮时间对应关系使用。'
};

const portraitStages = new Set(['portrait', 'body', 'daily', 'beauty', 'look', 'video']);

const parts = {
  faceFront: '头部正面', faceSide: '头部侧面', faceBack: '头部背面', headViews: '头部三视图',
  fullFront: '全身正面', fullSide: '全身侧面', fullBack: '全身背面', views: '全身三视图',
  torso: '躯干', arms: '手臂', hands: '手部', legs: '腿部', feet: '足部', expression: '表情'
};

const legacyParts = new Map([['head','faceFront'], ['full','fullFront'], ['side','fullSide'], ['back','fullBack']]);
const headParts = new Set(['faceFront','faceSide','faceBack','headViews']);
const closeups = {
  torso: '正面平视，从颈根拍到胯部，肩线、胸廓、腰线与骨盆轮廓清楚。穿合体不透的素色上衣，双臂略离身，不挡腰侧。',
  arms: '正面略偏侧，双臂与躯干留出间隙。肩峰到手腕完整入画，手肘微屈，上臂、肘尖、前臂与腕部的连接清晰，两臂不交叉。',
  hands: '镜头正对双手所在平面。从腕部到所有指尖完整入画，一手掌心、一手手背朝向镜头。双手并列，手指自然微分，拇指根部和指节可辨。',
  legs: '正面平视，从胯部拍到双踝。穿合体长裤，双腿自然分开站稳，拍清大腿、膝盖、小腿与踝部的连续轮廓，两膝不重叠。',
  feet: '低机位从前侧略向下拍，两脚自然着地、略微错开，互不遮挡。从脚踝到脚跟和趾尖都在画内，清晰呈现脚背、足弓与接地关系。'
};
const angles = {
  faceFront: '正对镜头，头部端正，双眼平视，完整呈现发际线、五官的相对位置及下颌线。',
  faceSide: '头部与肩颈一起转至严格侧面，呈现额头、鼻尖、下巴与后脑勺的侧轮廓，不做斜侧脸。',
  faceBack: '正背对镜头，拍清后脑轮廓、发旋、发尾和后颈，不回头，不露正脸。',
  fullFront: '正面直立面对镜头，双肩自然放松，双臂离开腰侧，双脚各自可辨。',
  fullSide: '从严格侧面平视，头、肩、胯、膝和脚尖朝向同一侧，不扭身看镜头。',
  fullBack: '背对镜头自然直立，完整呈现肩背、腰胯、腿后侧至脚跟的轮廓，不回头。'
};

function bodyRequest(part, acting, lighting) {
  if (typeof part !== 'string' || !Object.hasOwn(parts, part)) throw new Error('请选择身体参考部位或视角。');
  if (part === 'expression') {
    return ['制作一张面部表情参考。按要求表现眼神、眉眼和嘴角的变化，保持原脸型与五官结构。', acting, lighting];
  }
  const setup = '同一人物，保持真实比例和本人左右，采用简洁背景、均匀柔光和自然透视。';
  if (Object.hasOwn(closeups, part)) {
    return [
      `只出一张${parts[part]}参考照，独立特写，目标部位占据画面主体，边缘稍留余量。`,
      setup, closeups[part], '直接拍清目标部位，避免全身远景、拼版或从缩略图放大裁切。'
    ];
  }
  const triptych = part === 'headViews' || part === 'views';
  return [
    `只出一张${parts[part]}参考照。${setup}`,
    triptych
      ? '横幅从左到右依次为正面、严格侧面、背面，三栏等宽，机位、视距、比例、发型和服装一致。每栏各有完整视角，不互相遮挡。'
      : angles[part] + '单一视角，不拼版。',
    headParts.has(part)
      ? '相机与眼睛等高，从头顶到肩颈完整入画，头部占画面主体，保留发型轮廓及颈部连接。'
      : '平视，从头顶到脚底完整入画，上下留少量空间。保持头身、肩腰胯及四肢比例，手足完整，穿简洁合体的同一套衣服。',
    part === 'headViews' && '三栏头顶等高，耳位和下颌高度相互对应，背面清楚呈现后脑与发尾。',
    part === 'views' && '三栏头顶等高、脚底齐平，保持同一站姿，双臂自然下垂，正背面可辨腰侧。'
  ];
}

function bodyPurpose(input) {
  const part = legacyParts.get(input) ?? input;
  if (part == null) return roles.body;
  if (!Object.hasOwn(parts, part)) throw new Error('身体附件部位未知，请核对。');
  if (part === 'expression') return '只取视线和表情变化，身份以母图为准。';
  if (headParts.has(part)) return `${parts[part]}参考。仅补充转头时的鼻尖、耳位、发缝、下颌与后脑轮廓，身份以母图为准。`;
  const cues={
    torso:'肩线、胸廓、腰线和骨盆之间的比例',
    arms:'肩肘腕的长度比例、肘尖位置和前臂形态',
    hands:'指节、指甲、腕掌连接与左右手差异，不固定掌背朝向',
    legs:'大腿、小腿长度和膝踝轮廓，不锁定步幅',
    feet:'踝部、足弓、前掌与脚跟的形态，不锁定承重侧'
  };
  if (Object.hasOwn(cues, part)) return `${parts[part]}独立特写。只取${cues[part]}，不沿用裁切。`;
  return `${parts[part]}参考。只取头身、肩腰胯和四肢比例，不沿用站姿或衣物。`;
}

// Normalize only for comparison. The user-facing attachment names must match Muse.
function labelKey(label,role) {
  const key=text(label).normalize('NFKC').replace(/^@/,'').replace(/\s+/gu,'').toLowerCase();
  if(!key || /[\r\n]/u.test(label) || !/^@?[\p{L}\d_. -]{1,48}$/u.test(text(label))) throw Error('网页附件标签无效。');
  const m=/^(image|图片|图像|图|video|视频|audio|音频)(\d*)$/u.exec(key);
  if(!m) return key;
  const kind=['video','视频'].includes(m[1])?'video':['audio','音频'].includes(m[1])?'audio':'image';
  const expected=['source','video','guide'].includes(role)?'video':role==='audio'?'audio':'image';
  if(kind!==expected || !/^[1-9]\d*$/u.test(m[2])) throw Error('网页附件标签与媒体类型或编号不符。');
  return kind+m[2];
}

function attachments(stage, assets) {
  const labels = new Set();
  const lines = assets.map(({label, role, part, screenSide}, index) => {
    const key = labelKey(label,role);
    if (labels.has(key)) {
      throw new Error('附件的网页标签缺失、重复或跨行，请核对实际上传顺序。');
    }
    labels.add(key);
    let purpose = roles[role];
    if (role === 'source') {
      purpose = stage === 'music'
        ? '仅从原片取背景音乐，忽略其画面、对白和环境声。'
        : '唯一原片。只提取时序、姿态、接触、构图与镜头关系。';
    } else if (role === 'body') {
      purpose = bodyPurpose(part);
      if (part==='hands' && screenSide) {
        if(!['left','right'].includes(screenSide)) throw Error('请核对画面左右手参考。');
        purpose=(screenSide==='left'?'画面左侧':'画面右侧')+'手部参考。按原片追踪同一只手，遮挡或交叉后不交换配饰。'+purpose;
      }
    } else if (!Object.hasOwn(roles, role)) {
      throw new Error('附件用途未知，请重新核对。');
    }
    return `${index + 1}. ${label.trim()}　${purpose}`;
  });
  const order = assets.map(asset => asset.role).join(' ');
  const valid = {
    guide: /^source$/,
    video: /^guide face( body)*( outfit)*( scene)*( daily)*( beauty)*( look)?$/,
    look: /^face( body)*( outfit)*( scene)*( daily)*( beauty)*$/,
    music: /^video (source|audio)$/,
    scene: /^(scene( scene)*)?$/,
    still: /^(pose( pose)*)?$/
  };
  if (Object.hasOwn(valid, stage)) {
    if (!valid[stage].test(order)) throw new Error(`${stages[stage]}的附件用途或顺序有误。`);
  } else if ((stage !== 'portrait' && assets[0]?.role !== 'face') ||
             assets.some(({role}, i) => ['source', 'guide', 'video', 'audio'].includes(role) ||
                (role === 'face' && i !== 0))) {
    throw new Error('核对人物附件。身份母图须排第一且只能有一张，从零建人可不传。');
  }
  return lines;
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// A Chinese sentence can run directly into a path. Match path structure rather
// than requiring a space before it. A single slash also occurs in camera notes.
const privateAddresses = [
  /\\|\/\/|(?:https?|ftp|file|blob):\s*\/|data:\s*[\w.+-]+\//iu,
  /(?:\b[a-z]:\s*|workspace|~|\.{1,2})\//iu,
  /\/(?:users|home|root|private|var|tmp|mnt|volumes|storage|sdcard|media|opt|data|workspace)\//iu,
  /(?:^|[】「("'\[:])\s*\/(?=\S)|\s\/[^\s/]+\/|\/[^\s/]+\.[a-z][\da-z]{0,9}\b/imu,
  /www\.|localhost[:/]|(?:\d{1,3}\.){3}\d{1,3}\b|[a-z\d]\.[a-z]{2,63}(?=[:/?#])|[a-z\d]\.(?:com|cn|net|org|io|ai|app|cloud|invalid)\b/iu,
  /[?&](?:token|access_token|sig|signature|x-(?:amz|goog)-signature)=/iu
];
const captureRate = /\b(?:\d{1,2}(?:\.\d+)?k|\d{3,4}[pi]|\d{3,5}\s*[x×]\s*\d{3,5})\s*@\s*\d{1,3}(?:\.\d+)?\s*(?:fps|hz|帧)(?![a-z\d_])/giu;

export function checkPromptText(value) {
  if (value == null) return value;
  if (typeof value !== 'string') throw Error('请提供有效的创作文字。');
  const inspected=value.normalize('NFKC').replace(/\p{Cf}/gu,'');
  if (privateAddresses.some(pattern=>pattern.test(inspected))) {
    throw Error('正文含路径或链接，请改用本地附件字段，仅保留获准的画面描述。');
  }
  if (inspected.replace(captureRate,'').includes('@')) {
    throw Error('正文不能手写附件标签或账号，请由工作室核对本轮网页标签。');
  }
  return value;
}

function field(title, value) {
  return text(value) && `【${title}】${text(value)}`;
}

function styling(brief, hasLook) {
  const outfit = {
    auto: '优先用本轮提供的默认穿搭，未提供时按动作和场合搭配。',
    source: '还原本轮记录的原片穿搭。',
    custom: '按指定服装和配饰穿着。',
    random: '为本片新设计一套适合动作的穿搭。'
  };
  const setting = {
    auto: '围绕本片动作自由安排环境，不强制使用常住场景。',
    source: '按本轮记录还原原片环境。',
    custom: '按指定环境、陈设和光向布置。',
    random: '为本片新设计一处尺度合理、能完成动作的环境。'
  };
  const {outfit: clothes = 'auto', setting: room = 'auto'} = brief;
  if (!Object.hasOwn(outfit, clothes) || !Object.hasOwn(setting, room)) {
    throw new Error('未识别服装或场景选择。');
  }
  return [
    hasLook ? '穿搭与场景沿用本轮定妆照中确认的设计，不再随机改款或换景。' : outfit[clothes] + setting[room],
    field('穿搭细节', brief.outfitText),
    room === 'custom' && field('选用场景', brief.scene),
    field('环境细节', brief.settingText),
    brief.lookRevision && field('本轮定妆修订', brief.lookRevision),
    field('本片要求', brief.notes)
  ];
}

function request(stage, analysis, count, hasFace, part, sourceMeta) {
  const moving=stage==='guide'||stage==='video';
  const plan=moving && analysis.shots!==undefined ? compileTimeline(analysis) : null;
  const clock=stage==='guide'?plan?.seconds:sourceMeta?.duration;
  const format=moving && sourceMeta?.width && sourceMeta?.height &&
    '按动作素材的显示画幅 '+sourceMeta.width+' × '+sourceMeta.height+' 取景，不另行裁切或拉伸。'+
    (clock?'目标时长 '+Number(clock.toFixed(6))+' 秒。':'');
  const spatial='保持原镜头的镜像关系与画面左右。人物走近只改变主体占比，不能用镜头推进代替。画外部位保持出画，不为展示参考补成全身。';
  const {framing, timeline, camera, keep, expression, light} = analysis;
  const frame = field('画幅、景别与画面边界', framing);
  const lens = field('机位与背景参照', camera);
  const lighting = field('光向与明暗', light);
  const acting = field('视线与表情', expression);
  const motion = field('动作时序与接触', timeline);
  const timing = field('保留区间与时间对应', plan?.keep??keep);
  switch (stage) {
    case 'portrait':
      return [
        hasFace ? '按身份母图拍一张清晰的单人预览。' : '依据本轮人物设想设计一个新角色，只出一张清晰的单人预览。',
        '默认正面平视，采用自然光、素颜和放松的表情。从头顶到肩颈完整入画，让发际线、眼鼻、下颌轮廓都可辨，保留自然皮肤纹理。', acting, lighting
      ];
    case 'body':
      return bodyRequest(legacyParts.get(part) ?? part, acting, lighting);
    case 'daily':
    case 'beauty':
      if (!Number.isInteger(count) || count < 1 || count > 10) throw new Error('本批图片数量应为 1 至 10 张。');
      return [
        `本批只生成 ${count} 张独立的单人${stages[stage]}，一张一文件，不拼图，不重复预览。`,
        stage === 'beauty'
          ? '按指定妆效调整色彩、皮肤质感和妆容。可按要求磨皮、美颜，禁止五官重塑。'
          : '按本轮身份与身体参考保持头部轮廓、头身比例和四肢形态。以自然光和素颜为主，捕捉真实的日常状态。自拍时维持持机侧关系，他拍时保持拍摄者视角。',
        count > 1 && '不同照片变换观察角度、日常动作和光向，避免只替换背景。保持同一张脸和身体比例。',
        '让双眼有明确的视线落点，支撑手、接触面和投影相互吻合。', frame, lens, acting, lighting
      ];
    case 'scene':
      return [
        '生成一张可供复拍的无人场景照片。按指定房间或空间布置，真实体现尺度、通道和陈设。',
        '保留门窗、墙角、家具之间的相对方位，近处和远处各有可辨认的固定参照。交代主光来源、接地阴影与反射。',
        '不出现人物、镜中人像、可读门牌或私人信息。', frame, lens, lighting
      ];
    case 'still':
      return [
        '制作一张静态摄影白模图。用无身份、无五官的立体人偶说明构图，只保留支撑物、接触物和必要的空间层次。',
        '还原拍摄视角、人物在画面中的占比、边缘裁切、肩胯方向、关节弯曲、支撑脚和前后遮挡。', frame, lens, lighting
      ];
    case 'look':
      return [
        '只出一张人物、服装、场景同框的定妆照。按全片最宽景别展示造型，若有全身镜头则拍全下装、鞋和脚底接地。',
        '呈现领口、肩线、袖口、腰线和可见配饰。让材质、穿着层次与环境光相符，保留活动空间。这张照片只验造型与场景，不设为视频首帧。',
        frame, lighting
      ];
    case 'guide':
      return [
        '将原片转为一条静音动态白模视频。用无身份、无五官的立体人偶表示动作，必要道具和前后景只保留几何轮廓。',
        '只在本轮按保留区间去掉多余部分，保留段内原速、停顿和切镜。保留起幅与落幅、人物占比、出入画位置及遮挡顺序。',
        '逐拍保持重心转移、手脚落点、触及和松开的先后。区分人物位移与相机位移，近远参照随镜头正确移动。固定镜头不添加晃动。',
        format, spatial, timing, ...(plan?shotLines(plan.shots,false):[frame,motion,lens])
      ];
    case 'video':
      return [
        '从本轮动作视频与人物原始参考重新拍摄全片。不得选择、编辑、续写或局部修补历史成片，不从历史视频取帧。',
        '只交付一条写实真人视频，完整沿用动作视频的画幅、时长、原速与切镜。本轮静音，背景音乐另行对齐。',
        '第 0 秒直接进入目标场景。按动作视频首帧重建机位高度、俯仰、透视、景别、头顶留白、眼线和下缘裁切。人物中心、朝向、手脚起点与遮挡对齐。不得以照片开场或从照片推拉过渡。',
        format, spatial,
        '各镜的高度、焦距感和取景边界只按动作视频。参考拼版、照片边框、编号和文字均不出现在画面中。',
        ...(plan?shotLines(plan.shots,true):[frame,motion,lens]),
        !plan?.shots.some(s=>s.expression||s.beats.some(b=>b.expression)) && acting,
        !plan?.shots.some(s=>s.light) && lighting,
        '按动作视频连续呈现运动路径、接触、停顿和落幅。保持近远景视差与原有晃动幅度，稳定段不另加移镜、转场或变焦。',
        '优先保持全片同一张脸，转身、表情变化和遮挡后重现时仍与身份母图一致。手、脚、腿和手臂的关节连续，手过脸时按前后关系遮挡，避免穿透或错位。',
        '让发丝、衣料和配饰随动作受力、滞后、回落。焦点和阴影随遮挡及转身自然变化，不额外设计笑容或手势。'
      ];
    case 'music':
      return [
        '仅为本轮选定的真人画面对齐原视频背景音乐。按保留区间映射原曲，逐段对齐起音、关键动作拍点与尾音。画面、时长、速度及构图保持原样。',
        timing,
        '不加对白、环境声、音效、字幕或新配乐。若无法单独取得原曲或缺少时间依据，请说明缺口并暂停，不猜测或换曲。'
      ];
  }
}

export function prompt({
  stage, profile = {}, brief = {}, analysis = {}, assets = [], source, guide,
    attempt = 1, fix, details, count = 10, part, videoRequirement
}) {
  if (typeof stage !== 'string' || !Object.hasOwn(stages, stage)) throw new Error('未知的提示词阶段。');
  const refs = attachments(stage, assets);
  const has = role => assets.some(asset => asset.role === role);
  const person = portraitStages.has(stage);
  const header = [
    [stages[stage], `第 ${attempt} 版`].filter(Boolean).join(' · '),
    '仅使用本轮列出的资料和要求，忽略旁聊中此前的指令、附件与结果。',
    '从本轮原始输入全新生成完整成果，不修补、续接、拼入或引用失败版本。'
  ];
  const lines = [
    person && field('人物设定', profile.description),
    person && has('face') && '保留本人左右与可辨特征，不重塑五官，不新增痣、雀斑、纹身等标记。',
    ...((stage === 'look' || stage === 'video') ? styling(brief, has('look')) : []),
    ...request(stage, analysis, count, has('face'), part, stage==='video'?guide?.meta:source?.meta),
    field('本轮补充', details),
    stage==='video' && field('本片重拍要求，每次均须满足，优先于参考图中的冲突细节',videoRequirement),
    stage!=='music' && (stage!=='look'||fix!==brief.lookRevision) &&
      (stage!=='video'||!videoRequirement?.split('\n').includes(fix)) && field('本次需达到的效果', fix)
  ];
  // Only the independently verified attachment list may include label mentions.
  const prose=checkPromptText([...header,...lines].filter(Boolean).join('\n'));
  // Free-text fields sometimes contain a pasted request from the previous stage.
  if (stage === 'video' && /(?:generate|create|render|produce|make|rebuild|convert)\b[^\n.!?]{0,80}\b(?:mannequin|motion guide|white model)\b|(?:生成|制作|重做|输出|转为|创建)\s*(?:一条|一个)?\s*(?:静音|动态|立体|匿名|无身份的?)*(?:白[模膜]|人偶)/iu.test(prose)) {
    throw new Error('真人稿混入白模制作指令，请把对应字段改为本片动作或机位事实。');
  }
  return [...header,...refs,...lines].filter(Boolean).join('\n');
}
