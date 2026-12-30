import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync} from 'node:fs';
import {Scene, Vector3} from './dist/three.js';
import {createRider} from './dist/rider.js';
import {replayPose, inCorrection, reviewFrames, hipFrames} from './dist/rig.js';
import {motion} from './dist/pose.js';
import {angleSeries, intervals, turnAt, peakFrames, changes, hz, wrap, trajectoryHeading} from './dist/angles.js';

// The public build has two visual assets and one vendored module. Pin their
// contents so replacing a safe asset with a frame cannot bypass a name check.
const dist = new URL('./dist/', import.meta.url);
const pinned = {
  'mark.svg': 'b8c61e97141f57465955333f6959d1ec4833eb9df101380921f0c014174f26e0',
  'alps.webp': 'be3a413151a6342b5c2d420211b1ee6bca24ecc065c8c5dc3dc59e1d73138520',
  'three.js': '3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6'
};
for (const [name, sha] of Object.entries(pinned)) {
  const bytes = readFileSync(new URL(name, dist));
  const content = name === 'alps.webp' ? bytes : bytes.toString('utf8').replaceAll('\r\n', '\n');
  assert.equal(createHash('sha256').update(content).digest('hex'), sha, name);
}
const entries = readdirSync(dist, {withFileTypes: true});
const files = new Set(entries.map(e => e.name));
for (const entry of entries) {
  const name = entry.name;
  assert(entry.isFile(), 'Unexpected subdirectory or link in dist: ' + name);
  if (Object.hasOwn(pinned, name)) continue;
  assert(/^(?:index\.html|three-license\.txt|[\w.-]+\.(?:js|css))$/.test(name), name);
  const src = readFileSync(new URL(name, dist), 'utf8');
  assert.doesNotMatch(src, /\u0000|\ufffd|data:\s*(?:image|video|audio)|;base64,|<video\b|<iframe\b|<audio\b/i, name);
  assert.doesNotMatch(src, /sequence\/|(?:short|strip)\.webp|\.(?:mp4|mov|webm|m3u8)\b/i, name);
  assert.doesNotMatch(src, /\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|import\s*\()/, name);
  const app = src.replaceAll('http://www.w3.org/2000/svg', '');
  assert.doesNotMatch(app, /(?:https?|wss?):\/\/|["'`(]\s*\/\//i, name);
  for (const [, path] of src.matchAll(/(?:(?:\bfrom\s+|\b(?:href|src)\s*=\s*)["']|\burl\(\s*["']?)([^"'\s)]+)/gi)) {
    if (path.startsWith('#')) continue;
    const local = path.split(/[?#]/)[0].replace(/^\.\//, '');
    assert(files.has(local), name + ': missing or external dependency ' + path);
  }
}
console.log('Static bundle: only the approved visual assets and local dependencies.');

assert.equal(hz, 60);
assert.equal(motion.length, 597);
const rider = createRider(new Scene());
const segments = [
  [0,1,.514], [1,2,.203], [3,6,.382], [9,12,.212],
  [3,4,.318], [6,7,.318], [4,5,.38], [7,8,.38],
  [9,10,.444], [12,13,.444], [10,11,.434], [13,14,.434]
];
const contacts = [[31,81,8], [145,194,5], [252,321,8], [381,419,5], [495,565,8]];
const axis = p => p[9].clone().sub(p[12]).normalize();
const rearOffset = p => p[13].x - (p[12].x + p[14].x) / 2;
const pole = (a,b,c) => b.clone().sub(a).projectOnPlane(c.clone().sub(a).normalize()).normalize();
let previous;
for (let i = 0; i < motion.length; ++i) {
  const pose = replayPose(i);
  const old = replayPose(i, true);
  const pre = replayPose(i, true, true);
  const p = pose.points;
  const context = 'frame ' + i;
  for (const {points, rig} of [pose, old, pre]) {
    assert.equal(points.length, 15);
    assert(points.every(q => q.toArray().every(Number.isFinite)), context);
    const shoulders = points[3].clone().sub(points[6]).projectOnPlane(rig.upBody);
    const hips = axis(points).projectOnPlane(rig.upBody);
    assert(shoulders.angleTo(hips) < 48 * Math.PI / 180, context);
  }
  assert.equal(inCorrection(i), (120<=i && i<=220) || (356<=i && i<=466) || (548<=i && i<=581));
  if (!inCorrection(i)) assert.deepEqual(old.points, pre.points);
  else assert(rearOffset(p) < .03, context);
  if (i === reviewFrames[2] || i === reviewFrames[4]) assert(rearOffset(p) < rearOffset(pre.points) - .08);
  if (i === reviewFrames[5]) assert(p[13].x < pre.points[13].x - .015);
  for (const j of [1,2,3,4,5,6,7,8,11,14]) assert.deepEqual(p[j], old.points[j]);
  assert(p[9].clone().lerp(p[12], .5).distanceTo(p[0]) < .000003, context);
  assert(p[0].distanceTo(old.points[0]) < .065 && axis(p).x > .87, context);
  if (previous) {
    assert(axis(previous).angleTo(axis(p)) < .037, context);
    assert(p.every((point,j) => point.distanceTo(previous[j]) < .095), context);
  }
  for (const [a,b,len] of segments) assert(Math.abs(p[a].distanceTo(p[b]) - len) < .000004, context);
  for (const [j,k] of [[9,0],[12,1]]) {
    const {legHip, knee, ankle} = motion[i].legs[k];
    assert(ankle.distanceTo(p[j+2]) < .000003, context);
    assert(pole(p[j],p[j+1],p[j+2]).dot(pole(legHip,knee,ankle)) > .8, context);
  }
  for (const [start,end,k] of contacts) if (start <= i && i <= end) {
    const cosine = p[k].clone().sub(p[k-1]).normalize().y;
    const glove = Math.hypot(.089 * cosine, .06 * Math.sqrt(1 - cosine ** 2));
    assert(Math.abs(p[k].y - glove) < .012, context);
  }
  rider.update(pose.rig);
  previous = p;
}
for (let k = 1; k <= 5; ++k) {
  const i = hipFrames[k];
  assert(axis(replayPose(i).points).angleTo(axis(replayPose(i,true).points)) > .12);
}
function waistSample(old) {
  rider.update(replayPose(398,old).rig);
  const vertices = [];
  rider.root.traverse(m => { if (m.isMesh) vertices.push(...m.geometry.attributes.position.array); });
  return vertices;
}
const before = waistSample(true), after = waistSample(false);
assert(after.every(Number.isFinite));
assert(after.some((v,i) => Math.abs(v - before[i]) > .025));
assert.deepEqual(waistSample(true), before);
console.log('3D rig: 597 frames, knee and hip corrections, boot anchors and snow contact.');

assert.equal(wrap(358), -2);
assert.equal(wrap(-358), 2);
assert.equal(trajectoryHeading([{pos: new Vector3(), yaw: .7}], 0), .7);
assert.equal(intervals.length, 5);
assert.equal(intervals[0][0], 0);
assert.equal(intervals.at(-1)[1], motion.length - 1);
for (let i = 1; i < intervals.length; ++i) assert.equal(intervals[i][0], intervals[i-1][1] + 1);
for (const version of [0,1,2]) {
  const series = angleSeries(version);
  assert.equal(series.length, motion.length);
  series.forEach((row,i) => {
    const {points} = replayPose(i, version > 0, version === 2);
    const d = motion[Math.min(i+1,motion.length-1)].pos.clone().sub(motion[Math.max(0,i-1)].pos);
    // Recompute each angle from world-space dot and cross products.
    for (const [j,l,r] of [[0,9,12],[1,3,6]]) {
      const a = points[l].clone().sub(points[r]).applyAxisAngle(new Vector3(0,1,0), motion[i].yaw);
      const expected = Math.atan2(d.z*a.x - d.x*a.z, d.x*a.x + d.z*a.z) * 180 / Math.PI;
      assert(Math.abs(row[j] - expected) < 1e-8);
    }
    assert(row.every(v => Number.isFinite(v) && v >= -10 && v <= 60));
    assert(Math.abs(row[2] - (row[1] - row[0])) < 1e-8);
    const [start,end] = intervals[turnAt(i)];
    assert(start <= i && i <= end);
  });
  intervals.forEach(([start,end], k) => {
    peakFrames(series,[start,end]).forEach((frame,j) => {
      assert.equal(turnAt(frame), k);
      assert.equal(series[frame][j], Math.max(...series.slice(start,end+1).map(row => row[j])));
    });
  });
}
const series = angleSeries(), peaks = peakFrames(series, intervals[3]);
assert.deepEqual(peaks, [361,368,374]);
assert.equal((peaks[2]-peaks[1]) / hz, .1);
assert.deepEqual(changes(series,peaks[1],peaks[2]).map(v => +v.toFixed(1)), [-6.5,-3.3,3.2]);
assert.deepEqual(changes(series,peaks[2],peaks[1]).map(v => +v.toFixed(1)), [6.5,3.3,-3.2]);
console.log('Rotation: 3 rig versions, 5 turns, synchronized peaks and signed differences.');
