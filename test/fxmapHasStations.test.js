// Tests for the FMLIST PI check in LiveMap/livemap.js. livemap.js is a browser script, so the test takes
// the function's source out of the file and evaluates it on its own. Run: node --test test/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

function loadFxmapHasStations() {
    const source = fs.readFileSync(path.join(__dirname, '..', 'LiveMap', 'livemap.js'), 'utf8');
    const start = source.indexOf('function fxmapHasStations(');
    assert.ok(start >= 0, 'fxmapHasStations not found in livemap.js');
    // The function ends at the first line that closes it at its own indentation.
    const indent = source.slice(source.lastIndexOf('\n', start) + 1, start);
    const end = source.indexOf('\n' + indent + '}', start);
    assert.ok(end > start, 'end of fxmapHasStations not found');
    return new Function(source.slice(start, end + indent.length + 2) + '\nreturn fxmapHasStations;')();
}

const fxmapHasStations = loadFxmapHasStations();

// Same shape as fxmap.php's map page (Dec 2026): `var stations  = [...]` with lat/lng/km values.
function mapPage(stations) {
    return '<!DOCTYPE html><html><head><title>FMLIST</title></head><body><div id="map"></div><script>\n' +
        `var stations  = ${JSON.stringify(stations)};\n` +
        'function initialize() { /* map code */ }\n</script></body></html>';
}

const powerFm = { lat: 41.016389, lng: 29.065556, km: 7, deg: 83, mhz: 100, pi: '3232',
    location: 'Istanbul/K.Camlica TV Tower', program: 'Power FM' };

test('known PI: stations listed', () => {
    assert.strictEqual(fxmapHasStations(mapPage([powerFm])), true);
});

test('known PI with a longitude of 35.06... is still a match', () => {
    const mersin = { ...powerFm, lat: 36.8, lng: 35.061234, location: 'Mersin' };
    assert.strictEqual(fxmapHasStations(mapPage([mersin])), true);
});

test('known PI with a distance of 115.06 km is still a match', () => {
    const page = mapPage([{ ...powerFm, km: 115.06 }]).replace('</body>', '<p>115.06 km</p></body>');
    assert.strictEqual(fxmapHasStations(page), true);
});

test('unknown PI: empty stations array', () => {
    assert.strictEqual(fxmapHasStations(mapPage([])), false);
    assert.strictEqual(fxmapHasStations('<script>var stations  = [];</script>'), false);
});

test('error answer 5.06 (as sent with HTTP 400) is no match', () => {
    assert.strictEqual(fxmapHasStations('5.06'), false);
    assert.strictEqual(fxmapHasStations('5.06\n'), false);
});

test('other short error code (5.07) is no match', () => {
    assert.strictEqual(fxmapHasStations('5.07'), false);
});

test('empty answer is no match', () => {
    assert.strictEqual(fxmapHasStations(''), false);
    assert.strictEqual(fxmapHasStations(null), false);
});

test('unknown page layout keeps the PI', () => {
    assert.strictEqual(fxmapHasStations('<html><body>new layout</body></html>'), true);
});
