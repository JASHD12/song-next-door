// The rules of release-check.mjs on small made-up inputs, in the shape that aapt2 writes. Run: npm run test:tools
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { asked, build, codeFaults, lastBuild, manifestFaults, numberFaults, permissionFaults, SELF_CHECK, unpack } from "./release-check.mjs";

const APP = "com.songnextdoor.app";
const DUMP = `package: ${APP}
uses-permission: name='android.permission.INTERNET'
uses-permission: name='android.permission.MODIFY_AUDIO_SETTINGS'
uses-permission: name='android.permission.ACCESS_NETWORK_STATE'
permission: ${APP}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION
uses-permission: name='${APP}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
`;
const HEAD = "| Date | Phone | Build | Version | What |\n|---|---|---|---|---|\n";

test("the permissions of section 4.4 pass, and any other one is named", () => {
  assert.equal(asked(DUMP).length, 4);
  assert.deepEqual(permissionFaults(asked(DUMP), APP, false), []);
  for (const line of ["uses-permission: name='android.permission.RECORD_AUDIO'", "uses-permission: name='android.permission.READ_EXTERNAL_STORAGE' maxSdkVersion='32'", "uses-permission-sdk-23: name='android.permission.CAMERA'"]) {
    const faults = permissionFaults(asked(`${DUMP}${line}\n`), APP, true);
    assert.equal(faults.length, 1);
    assert.match(faults[0], new RegExp(/name='([^']+)'/.exec(line)[1]));
  }
  assert.equal(permissionFaults(["com.other.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"], APP, false).length, 1);
});

test("background sound is only allowed together with the player", () => {
  const sound = asked("uses-permission: name='android.permission.FOREGROUND_SERVICE'\nuses-permission: name='android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK'\n");
  assert.deepEqual(permissionFaults(sound, APP, true), []);
  assert.equal(permissionFaults(sound, APP, false).length, 2);
});

test("name and build number are read, and a file without them is an error", () => {
  assert.deepEqual(build(`package: name='${APP}' versionCode='12' versionName='1.0.0' platformBuildVersionName='17' platformBuildVersionCode='37'\n`), { name: APP, number: 12 });
  assert.throws(() => build("W/ResourceType: no package"), /build number/);
});

test("the build number must be higher than every one that Android has seen", () => {
  assert.equal(lastBuild(HEAD), 0);
  const releases = `# Releases\n\n${HEAD}| 2027-02-01 | Android | 1 | 1.0.0 | Closed test |\n| 2027-03-01 | Android | 3 | 1.0.1 | Everybody |\n| 2027-03-02 | iPhone | 9 | 1.0.1 | TestFlight |\n`;
  assert.equal(lastBuild(releases), 3);
  assert.deepEqual(numberFaults(4, 3), []);
  for (const number of [2, 3]) assert.match(numberFaults(number, 3)[0], /versionCode/);
  assert.throws(() => lastBuild(`${HEAD}| 2027-02-01 | Android | one | 1.0.0 | Closed test |\n`), /cannot read/);
});

test("the self-check page is found in the code, whatever stands around its words", () => {
  const clean = Buffer.from("LikeSkiphttps://itunes.apple.com/lookup?id=http://localhost:8081/http://hostname/HomeselfcheckSelf-check");
  assert.deepEqual(codeFaults(clean), []);
  for (const words of SELF_CHECK) {
    assert.equal(codeFaults(Buffer.concat([clean, Buffer.from(`Home${words}Library`)])).length, 1);
    // A text with "…" in it takes two bytes for each letter
    assert.equal(codeFaults(Buffer.concat([clean, Buffer.from(`${words}…`, "utf16le")])).length, 1);
  }
  const page = ["page.tsx", "run.ts"].map((file) => readFileSync(path.join(import.meta.dirname, "../src/selfcheck", file), "utf8")).join("\n");
  for (const words of SELF_CHECK) assert.ok(page.includes(words), `src/selfcheck/ does not say "${words}" any more. Take other words of it into release-check.mjs`);
});

test("an address without https is found in the code, once", () => {
  const faults = codeFaults(Buffer.from("Homehttp://localhost:8081/http://10.0.2.2:8787,Searchhttp://10.0.2.2:8787,https://example.in"));
  assert.deepEqual(faults, ["An address without https is in it: http://10.0.2.2:8787"]);
  assert.equal(codeFaults(Buffer.from("Laden… http://example.in/", "utf16le")).length, 1);
});

test("a manifest that allows plain http is found", () => {
  const line = (name, value) => `      A: http://schemas.android.com/apk/res/android:${name}=${value}\n`;
  assert.deepEqual(manifestFaults(line("allowBackup(0x01010280)", "true") + line("usesCleartextTraffic(0x010104ec)", "false")), []);
  assert.equal(manifestFaults(line("usesCleartextTraffic(0x010104ec)", "true")).length, 1);
  assert.equal(manifestFaults(line("networkSecurityConfig(0x01010527)", "@0x7f140000")).length, 1);
});

/** A zip file with these files in it, packed or not */
function zip(files) {
  const parts = [];
  const list = [];
  let at = 0;
  for (const [name, text, packed] of files) {
    const data = packed ? deflateRawSync(text) : Buffer.from(text);
    const head = Buffer.alloc(30);
    head.write("PK\x03\x04", "latin1");
    head.writeUInt16LE(name.length, 26);
    head.writeUInt16LE(4, 28); // Android lines files up with empty bytes here
    const entry = Buffer.alloc(46);
    entry.write("PK\x01\x02", "latin1");
    entry.writeUInt16LE(packed ? 8 : 0, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(at, 42);
    list.push(entry, Buffer.from(name));
    parts.push(head, Buffer.from(name), Buffer.alloc(4), data);
    at += 34 + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...list, end]);
}

test("one file is read out of an APK, packed or not", () => {
  const apk = zip([["AndroidManifest.xml", "manifest", true], ["assets/app.config", '{"extra":{"player":false}}', true], ["assets/index.android.bundle", "code", false]]);
  assert.equal(unpack(apk, "assets/app.config").toString(), '{"extra":{"player":false}}');
  assert.equal(unpack(apk, "assets/index.android.bundle").toString(), "code");
  assert.throws(() => unpack(apk, "assets/other"), /not in this file/);
  assert.throws(() => unpack(Buffer.from("no zip"), "assets/app.config"), /not in this file/);
});
