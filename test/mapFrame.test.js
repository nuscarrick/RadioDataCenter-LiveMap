// Guards how LiveMap loads the FMLIST map frame. Run: node --test test/
//
// A srcdoc copy of FMLIST's page runs in the tuner page's origin. Sandboxing that copy gives it an
// opaque origin, which sends no Referer, and tile.openstreetmap.org then serves its
// "403 Access blocked" tile for every tile. The frame must load FMLIST's page by URL instead.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'LiveMap', 'livemap.js'), 'utf8');

function sandboxTokens() {
    const match = source.match(/const MAP_FRAME_SANDBOX = '([^']*)';/);
    assert.ok(match, 'MAP_FRAME_SANDBOX not found in livemap.js');
    return match[1].split(/\s+/);
}

test('map frame is not built from a srcdoc copy of the FMLIST page', () => {
    assert.doesNotMatch(source, /\.srcdoc\s*=/);
});

test('map frame loads the FMLIST page by URL with the sandbox applied', () => {
    assert.match(source, /newIframe\.setAttribute\('sandbox', MAP_FRAME_SANDBOX\);\s*newIframe\.src = uniqueUrl;/);
});

test('sandbox keeps FMLIST scripts and origin so tiles get a Referer', () => {
    const tokens = sandboxTokens();
    assert.ok(tokens.includes('allow-scripts'));
    assert.ok(tokens.includes('allow-same-origin'));
});

test('sandbox does not let the map frame navigate the tuner page', () => {
    const tokens = sandboxTokens();
    assert.ok(!tokens.some((t) => t.startsWith('allow-top-navigation')));
});
