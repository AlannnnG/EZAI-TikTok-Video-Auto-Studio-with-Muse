import test from 'node:test';
import assert from 'node:assert/strict';
import {review} from '../src/check.mjs';

test('拒绝清单外文件和软链接，且不读取内容', () => {
  for (const [path, mode] of [['.env', '100644'], ['README.md', '120000'], ['photos/a.jpg', '100644']]) {
    assert.equal(review(path, mode, assert.fail).length, 1);
  }
});
test('拦截本机路径、会话、凭据和二进制数据', () => {
  for (const value of ['Z' + ':\\demo', '/' + 'home/demo', 'https://' + 'example.org/thread/demo',
    'password' + '=example123', 'a\0b']) {
    assert.equal(review('README.md', '100644', () => value).length, 1);
  }
});
test('允许相对路径', () => {
  assert.deepEqual(review('README.md', '100644', () => './src/check.mjs'), []);
});
