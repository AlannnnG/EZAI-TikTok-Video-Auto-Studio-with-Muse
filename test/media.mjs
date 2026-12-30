import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {
  existsSync, mkdtempSync, readdirSync, rmdirSync, statSync, unlinkSync, writeFileSync
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {doctor, inspect} from '../src/media.mjs';

function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), 'media-check-'));
  t.after(() => rmdirSync(root));
  return root;
}

function setEnv(t, key, value) {
  const original = process.env[key];
  if (value == null) delete process.env[key];
  else process.env[key] = value;
  t.after(() => {
    if (original == null) delete process.env[key];
    else process.env[key] = original;
  });
}

test('doctor tests the project directory and leaves no temporary files', t => {
  const root = scratch(t);
  const result = doctor(root);
  assert.equal(result.write, true);
  assert.equal(result.node, process.versions.node);
  assert.equal(result.nodeOK, Number(process.versions.node.split('.')[0]) >= 22);
  assert.equal(result.ok, Boolean(result.nodeOK && result.ffmpeg && result.ffprobe));
  assert.deepEqual(readdirSync(root), []);
  assert.equal(doctor(join(root, 'missing')).write, false);
});

test('invalid explicit configuration is reported without silent fallback', t => {
  const root = scratch(t);
  setEnv(t, 'FFMPEG_PATH', join(root, 'missing-ffmpeg'));
  setEnv(t, 'FFPROBE_PATH', join(root, 'missing-ffprobe'));
  const result = doctor(root);
  assert.equal(result.ok, false);
  assert.equal(result.ffmpeg, null);
  assert.equal(result.ffprobe, null);
  assert.match(result.issues.join(' '), /FFMPEG_PATH.*FFPROBE_PATH/);
});

test('inspect rejects remote paths, devices, scripts, playlists and wrong file types', () => {
  for (const file of ['https:' + '//example.invalid/a.mp4', '//server/share/file.mp4',
    'file:demo.mp4', 'pipe:0', 'playlist.m3u8', 'list.ffconcat', 'file.mp4:stream.mp4',
    'movie.mp4.cmd', 'run.ps1', 'art.svg', 'file.mp4\0', '', null]) {
    assert.throws(() => inspect(file, 'video'), /路径|扩展名/);
  }
  assert.throws(() => inspect('photo.png', 'video'), /扩展名/);
  assert.throws(() => inspect('demo.mp4', 'other'), /类型/);
});

test('empty files and renamed text playlists cannot pass the decoder', t => {
  const root = scratch(t);
  const file = join(root, 'playlist.mp4');
  writeFileSync(file, '');
  try {
    assert.throws(() => inspect(file, 'video'), /非空/);
    writeFileSync(file, '#EXTM3U\n#EXTINF:1,\nmissing.ts\n');
    assert.throws(() => inspect(file, 'video'), /无法读取|类型不符|需要先安装/);
  } finally { unlinkSync(file); }
});

test('picture time excludes a longer MKV soundtrack and initial offset, and preserves VFR gaps', t => {
  const root = scratch(t);
  const env = doctor(root);
  if (!env.ok) return t.skip(env.issues.join(' '));
  const fixtures = [
    ['short.mkv', [], [], 1],
    ['late.mkv', ['-itsoffset','2'], [], 1],
    ['variable.mkv', [], ['-vf',"setpts='if(gte(N,4),PTS+8,PTS)'",'-vsync','0'], 1.8]
  ];
  for (const [name, start, filters, expected] of fixtures) {
    const file = join(root, name);
    try {
      execFileSync(env.ffmpeg, ['-nostdin','-n','-v','error', ...start,
        '-f','lavfi','-i','color=black:s=32x24:r=10:d=1',
        '-f','lavfi','-i','anullsrc=r=8000:cl=mono:d=6',
        '-c:v','ffv1','-c:a','pcm_s16le', ...filters, file], {windowsHide:true,timeout:15000});
      const container = execFileSync(env.ffprobe, ['-v','error','-show_entries','format=duration',
        '-of','default=nw=1:nk=1',file], {encoding:'utf8',windowsHide:true,timeout:15000});
      assert.equal(Number(container), 6);
      const video = inspect(file, 'video');
      assert.equal(video.hasAudio, true);
      assert.ok(Math.abs(video.duration - expected) < 0.001, name + ' duration ' + video.duration);
    } finally { if (existsSync(file)) unlinkSync(file); }
  }
});

test('a rotated silent MP4 keeps the displayed dimensions and last frame duration', t => {
  const root = scratch(t);
  const env = doctor(root);
  if (!env.ok) return t.skip(env.issues.join(' '));
  const file = join(root,'plain.mp4'), rotated = join(root,'rotated.mp4');
  const make = args => execFileSync(env.ffmpeg, ['-nostdin','-n','-v','error',...args],
    {windowsHide:true,timeout:15000,stdio:'pipe'});
  try {
    make(['-f','lavfi','-i','color=black:s=32x24:r=10:d=1','-c:v','mpeg4', file]);
    try {
      make(['-display_rotation:v:0','90','-i',file,'-c','copy',rotated]);
    } catch (error) {
      if (!/Unrecognized option.*display_rotation/i.test(String(error.stderr))) throw error;
      make(['-i',file,'-c','copy','-metadata:s:v:0','rotate=90',rotated]);
    }
    const video = inspect(rotated, 'video');
    assert.equal(video.duration, 1);
    assert.equal(video.hasAudio, false);
    assert.deepEqual([video.width, video.height], [24, 32]);
  } finally { for (const path of [file,rotated]) if (existsSync(path)) unlinkSync(path); }
});

// Supply existing neutral local samples via EZAI_TEST_IMAGE, EZAI_TEST_VIDEO or
// EZAI_TEST_AUDIO on machines without these optional Windows sample files.
const samples = {
  image: process.env.SystemRoot && join(process.env.SystemRoot, 'System32', '@AppHelpToast.png'),
  video: process.env.ProgramFiles && join(process.env.ProgramFiles, 'Microsoft Office', 'root',
    'fre', 'StartMenu_Win8.mp4'),
  audio: process.env.SystemRoot && join(process.env.SystemRoot, 'Media', 'Alarm01.wav')
};
for (const kind of Object.keys(samples)) {
  test('inspect decodes a local ' + kind + ' without changing the source', t => {
    const supplied = process.env['EZAI_TEST_' + kind.toUpperCase()];
    const file = supplied || samples[kind];
    if (!supplied && (!file || !existsSync(file))) return t.skip('No local ' + kind + ' sample');
    const env = doctor();
    if (!supplied && !env.ok) return t.skip(env.issues.join(' '));
    assert.ok(env.ok, env.issues.join(' '));
    setEnv(t, 'FFMPEG_PATH', env.ffmpeg);
    setEnv(t, 'FFPROBE_PATH', dirname(env.ffprobe));
    const before = statSync(file);
    const result = inspect(file, kind);
    assert.equal(result.kind, kind);
    assert.equal(result.bytes, before.size);
    assert.equal(statSync(file).mtimeMs, before.mtimeMs);
    if (kind === 'audio') assert.equal(result.hasAudio, true);
    else assert.ok(result.width > 0 && result.height > 0);
    if (kind === 'image') assert.equal(result.duration, 0);
    else assert.ok(result.duration > 0);
  });
}
