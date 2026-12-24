import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { blankVideoMetadata } from '../src/utils/stripMetadata.js';

const box = (type, ...parts) => {
    const body = Buffer.concat(parts.map(p => Buffer.from(p)));
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length + 8);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, body]);
};
const GPS = '+12.9716+077.5946/';

test('blanks GPS in MP4/MOV metadata without moving the video data', () => {
    const file = Buffer.concat([
        box('ftyp', 'isom'),
        box('moov', box('mvhd', 'header'), box('udta', box('\xa9xyz', GPS)), box('meta', GPS),
            box('trak', box('tkhd', 'track'), box('udta', GPS))),
        box('uuid', GPS),
        box('mdat', 'VIDEO-DATA')
    ]);
    const out = new Uint8Array(file);
    assert.equal(blankVideoMetadata(out), true);
    const text = Buffer.from(out).toString('latin1');
    assert.ok(!text.includes('12.9716'));
    assert.equal(out.length, file.length);
    assert.equal(text.indexOf('VIDEO-DATA'), file.indexOf('VIDEO-DATA'));
    assert.ok(text.includes('header') && text.includes('track'));
});

test('refuses files it cannot read as MP4/MOV', () => {
    assert.equal(blankVideoMetadata(new Uint8Array(Buffer.from('not a video at all'))), false);
    assert.equal(blankVideoMetadata(new Uint8Array(box('ftyp', 'isom'))), false);
    const truncated = box('moov', box('udta', GPS)).subarray(0, 20);
    assert.equal(blankVideoMetadata(new Uint8Array(truncated)), false);
});
