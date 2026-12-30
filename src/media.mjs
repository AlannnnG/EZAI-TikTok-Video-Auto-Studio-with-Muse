import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {
  accessSync, closeSync, constants, lstatSync, openSync, readdirSync, realpathSync,
  statSync, unlinkSync, writeSync
} from 'node:fs';
import {delimiter, dirname, extname, join, parse, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const windows = process.platform === 'win32';

// Reject URLs, protocol handlers, UNC paths and Windows alternate data streams.
function localPath(value) {
  if (typeof value !== 'string' || !value.trim() || /[\0\r\n]|^[/\\]{2}/.test(value)) return false;
  const tail = windows ? value.replace(/^[a-z]:[/\\]/i, '') : value;
  return !tail.includes(':');
}

function* searchDirs(root) {
  yield join(root, 'tools');
  yield join(root, 'tools', 'bin');
  yield join(root, 'tools', 'ffmpeg', 'bin');
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const clean = dir.replace(/^"|"$/g, '');
    if (localPath(clean) && parse(clean).root) yield clean;
  }
  if (!windows) return;

  const {ProgramFiles, LOCALAPPDATA, SystemRoot} = process.env;
  if (LOCALAPPDATA) yield join(LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links');
  const bases = new Set([ProgramFiles, process.env['ProgramFiles(x86)'], LOCALAPPDATA,
    ...[root, project, process.cwd(), SystemRoot].filter(Boolean).map(p => parse(resolve(p)).root)]);
  for (const base of bases) {
    if (!base || !localPath(base)) continue;
    yield join(base, 'ffmpeg', 'bin');
    for (const app of ['JianyingPro', 'CapCut']) {
      for (const dir of [join(base, app), join(base, app, 'Apps')]) {
        let versions;
        try { versions = readdirSync(dir); } catch { continue; }
        for (const ver of versions.filter(v => /^\d+(?:\.\d+)+$/.test(v))
          .sort((a, b) => b.localeCompare(a, 'en', {numeric:true}))) yield join(dir, ver);
      }
    }
  }
}

function executable(path) {
  if (!localPath(path)) return false;
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile() && localPath(realpathSync(path));
  } catch { return false; }
}

function binary(name, root) {
  const filename = name + (windows ? '.exe' : '');
  const configured = process.env[name.toUpperCase() + '_PATH'];
  if (configured) {
    if (!localPath(configured)) return null;
    const path = resolve(root, configured);
    if (executable(path)) return path;
    return executable(join(path, filename)) ? join(path, filename) : null;
  }
  const peer = process.env[name === 'ffmpeg' ? 'FFPROBE_PATH' : 'FFMPEG_PATH'];
  if (peer && localPath(peer)) {
    const path = resolve(root, peer);
    const sibling = join(executable(path) ? dirname(path) : path, filename);
    if (executable(sibling)) return sibling;
  }
  for (const dir of searchDirs(root)) {
    const path = join(dir, filename);
    if (executable(path)) return path;
  }
  return null;
}

function run(path, args, timeout, maxBuffer = 1024 * 1024) {
  const out = spawnSync(path, args, {windowsHide:true, timeout, encoding:'utf8',
    stdio:['ignore', 'pipe', 'pipe'], maxBuffer});
  if (out.error || out.status !== 0) throw Error('媒体工具执行失败或超时');
  return out.stdout;
}

function writable(root) {
  const path = join(root, '.write-test-' + randomUUID());
  try {
    const fd = openSync(path, 'wx', 0o600);
    try { writeSync(fd, 'ok'); }
    finally { closeSync(fd); unlinkSync(path); }
    return true;
  } catch { return false; }
}

export function doctor(root = project) {
  const issues = [];
  const node = process.versions.node;
  const nodeOK = parseInt(node, 10) >= 22;
  const write = writable(root);
  if (!nodeOK) issues.push('需要 Node.js 22 或更高版本');
  if (!write) issues.push('工作目录不可写');
  function check(name) {
    const path = binary(name, root);
    try {
      if (path && run(path, ['-version'], 6000).startsWith(name + ' version')) return path;
    } catch { /* Report the broken tool alongside any other missing dependencies. */ }
    issues.push('找不到可用的 ' + name + '，请检查 ' + name.toUpperCase() + '_PATH 或 PATH');
    return null;
  }
  const ffmpeg = check('ffmpeg'), ffprobe = check('ffprobe');
  return {ok:issues.length === 0, node, nodeOK, write, ffmpeg, ffprobe, issues};
}

// Force a single-file demuxer even when a playlist masquerades as an accepted extension.
const formats = {
  image: {png:'png_pipe', jpg:'jpeg_pipe', jpeg:'jpeg_pipe', webp:'webp_pipe', bmp:'bmp_pipe', gif:'gif'},
  video: {mp4:'mov', m4v:'mov', mov:'mov', mkv:'matroska', webm:'matroska', avi:'avi'},
  audio: {wav:'wav', mp3:'mp3', m4a:'mov', aac:'aac', ogg:'ogg', opus:'ogg', flac:'flac'}
};

// Read the video-only clock during the existing full decode. framecrc reports
// stream, DTS, PTS and duration, in the output time base. Never count audio
// padding, a leading timestamp offset, or an average frame rate as picture time.
function pictureDuration(report, fps) {
  const base = /^#tb 0:\s*(\d+)\/(\d+)/m.exec(report);
  if (!base || !(+base[1] > 0 && +base[2] > 0)) throw Error('无法确认视频时间基准');
  const tick = Number(base[1]) / Number(base[2]);
  let first, last, length, step;
  for (const [,pts,duration] of report.matchAll(/^0,\s*-?\d+,\s*(-?\d+),\s*(\d+),/gm)) {
    const time = Number(pts);
    if (time < last) throw Error('视频帧时间戳异常');
    if (time > last) step = time - last;
    first ??= time;
    last = time;
    length = Number(duration);
  }
  // Some decoders omit the final frame's duration. Use the last observed
  // frame interval, with a nominal single-frame period as a last resort.
  const tail = length || step || (fps > 0 ? 1 / (fps * tick) : 0);
  if (first === undefined || !(tail > 0)) throw Error('无法确认视频末帧时长');
  return Number(((last - first + tail) * tick).toFixed(6));
}

export function inspect(file, kind) {
  if (!Object.hasOwn(formats, kind)) throw Error('媒体类型应为 image、video 或 audio');
  if (!localPath(file)) throw Error('只接受本地文件路径');
  const path = resolve(file);
  const ext = extname(path).slice(1).toLowerCase();
  if (!Object.hasOwn(formats[kind], ext)) throw Error('不支持该媒体扩展名或类型');
  const info = lstatSync(path);
  if (!info.isFile() || !info.size || !localPath(realpathSync(path))) throw Error('需要非空本地普通文件');
  const ffprobe = binary('ffprobe', project), ffmpeg = binary('ffmpeg', project);
  if (!ffprobe || !ffmpeg) throw Error('需要先安装或配置 FFmpeg 和 ffprobe');
  const input = ['-protocol_whitelist', 'file', '-f', formats[kind][ext], '-i', path];
  let probe;
  try {
    const fields = 'stream=index,codec_name,codec_type,width,height,duration,avg_frame_rate' +
      ':stream_disposition=attached_pic:stream_side_data=rotation:format=duration,format_name';
    probe = JSON.parse(run(ffprobe, ['-v', 'error', '-of', 'json', '-show_entries', fields, ...input], 30000));
  } catch { throw Error('媒体无法读取，请检查格式、文件完整性和 ffprobe'); }
  const streams = probe.streams ?? [];
  const video = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audio = streams.find(s => s.codec_type === 'audio');
  const main = kind === 'audio' ? audio : video;
  if (!main || (kind === 'audio' && video)) throw Error('文件与指定媒体类型不符');
  let width = video?.width ?? 0, height = video?.height ?? 0;
  if (video && !(width > 0 && height > 0)) throw Error('画面尺寸无效');
  const rotation = video?.side_data_list?.find(x => x.rotation != null)?.rotation ?? 0;
  if (Math.abs(rotation) % 180 === 90) [width, height] = [height, width];
  const [num, den] = (video?.avg_frame_rate ?? '').split('/').map(Number);
  const fps = kind === 'video' && den && num > 0 ? num / den : 0;

  // wrapped_avframe passes only frame descriptors to the timing report, not
  // raw pixels. Keep audio on its own null output so it is also fully checked.
  const maps = ['-map', '0:' + main.index];
  if (kind === 'video') {
    maps.push('-vsync','0','-enc_time_base','1:1000000','-c:v','wrapped_avframe','-f','framecrc','pipe:1');
    if (audio) maps.push('-map', '0:' + audio.index, '-f','null','-');
  } else maps.push('-f','null','-');
  let report;
  try {
    report = run(ffmpeg, ['-nostdin', '-v', 'error', '-xerror', '-abort_on', 'empty_output_stream',
      '-err_detect', 'explode', ...input, ...maps], 180000, 8 * 1024 * 1024);
  } catch { throw Error('媒体无法完整解码，文件损坏、解码超时或 FFmpeg 不可用'); }
  const duration = kind === 'image' ? 0 : kind === 'video' ? pictureDuration(report, fps)
    : Number(main.duration) || Number(probe.format?.duration);
  if (kind !== 'image' && !(duration > 0 && Number.isFinite(duration))) throw Error('媒体时长无效');
  return {kind, bytes:info.size, width, height, duration, hasAudio:!!audio, fps,
    codec:main.codec_name, format:probe.format?.format_name};
}
