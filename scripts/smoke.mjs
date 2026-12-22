import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_URL ?? "http://127.0.0.1:4173";
const OUT = process.env.SMOKE_OUT ?? "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const errors = [];

function attach(page) {
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false, timeout: 60000 });
  return file;
}

async function waitReady(page) {
  await poll(page, () => Boolean(document.querySelector("[data-testid=title-screen]") && window.__signal?.ready), 60000);
  await poll(page, () => (window.__signal?.operators?.().loaded ?? 0) >= 4, 60000);
  await page.waitForTimeout(1800);
}

async function poll(page, predicate, timeout) {
  const start = Date.now();
  let lastError = "";
  while (Date.now() - start < timeout) {
    try {
      if (await page.evaluate(predicate)) return;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await page.waitForTimeout(300);
  }
  throw new Error(`Timed out after ${timeout}ms${lastError ? `: ${lastError}` : ""}`);
}

function cameraReady() {
  const status = window.__signal?.getHud().cameraStatus ?? "";
  return Boolean(document.querySelector("[data-testid=hud]")) && status !== "STANDBY" && status !== "REQUESTING CAMERA";
}

function boxesOverlap(a, b) {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

let cameraView = null;

function resolveChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    typeof chromium.executablePath === "function" ? chromium.executablePath() : "",
    "/usr/bin/google-chrome",
    "/usr/local/bin/google-chrome",
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

const chromePath = resolveChromePath();
const launchOptions = {
  args: [
    "--use-gl=angle",
    "--ignore-gpu-blocklist",
    "--use-fake-ui-for-media-stream",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
};
if (chromePath) launchOptions.executablePath = chromePath;

const browser = await chromium.launch(launchOptions);

const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
attach(desktop);
desktop.on("console", (msg) => console.log("desktop", msg.type(), msg.text()));
const response = await desktop.goto(BASE, { waitUntil: "domcontentloaded" });
const csp = response?.headers()["content-security-policy"] ?? "";
const xfo = response?.headers()["x-frame-options"];
await waitReady(desktop);
const titleHud = await desktop.evaluate(() => window.__signal.getHud());
if (!titleHud.demoMode) {
  throw new Error("Expected Demo / Guest Mode outside Pi Browser");
}
const operators = await desktop.evaluate(() => window.__signal.operators());
if (operators.loaded < 4) {
  throw new Error(`Expected 4 operator GLBs, loaded ${operators.loaded}`);
}
await desktop.waitForTimeout(600);
const clip = await desktop.evaluate(() => window.__signal.operators().clip);
if (!clip) {
  throw new Error("Operator AnimationMixer clip did not play");
}
const assetUrls = [
  "/assets/v32/weapons/01_ak47.glb",
  "/assets/v32/weapons/02_sten_smg.glb",
  "/assets/v32/weapons/03_m4_carbine.glb",
  "/assets/v32/weapons/04_shotgun.glb",
  "/assets/v32/weapons/05_scar_h.glb",
  "/assets/v32/weapons/06_sniper_bolt.glb",
  "/assets/v32/weapons/07_heavy_flamethrower.glb",
  "/assets/v32/weapons/08_service_pistol.glb",
  "/assets/v32/props/prop_ammo_box.glb",
  "/assets/v32/props/prop_medkit.glb",
  "/assets/v32/props/prop_military_crate.glb",
  "/assets/v32/props/prop_supply_drop_crate.glb",
  "/assets/v32/props/prop_metal_crate.glb",
  "/assets/v32/props/prop_stick_grenade.glb",
  "/assets/v32/props/prop_loose_ammo.glb",
  "/assets/v32/props/prop_gun_case.glb",
  "/assets/v32/portraits/portrait_male_soldier.webp",
  "/assets/v32/portraits/portrait_female_soldier.webp",
  "/assets/v32/portraits/portrait_scifi_operator.webp",
  "/assets/v32/portraits/menu_male_soldier.webp",
  "/assets/v32/portraits/menu_female_soldier.webp",
];
for (const asset of assetUrls) {
  const assetRes = await fetch(`${BASE}${asset}`);
  if (assetRes.status !== 200) {
    throw new Error(`Asset ${asset} returned HTTP ${assetRes.status}`);
  }
}
await desktop.waitForSelector("[data-testid=title-hero] img");
await shot(desktop, "v32_title_desktop.png");
await desktop.click("[data-testid=open-story]", { force: true });
await desktop.waitForSelector("[data-testid=story-dossier]", { timeout: 8000 });
await desktop.waitForSelector("[data-testid=intel-progress]");
const dossierClip = await desktop.evaluate(() => {
  const card = document.querySelector("[data-testid=story-dossier] .story-card");
  const last = [...document.querySelectorAll("[data-testid=story-chapter]")].at(-1);
  if (!card || !last) return { ok: false };
  last.scrollIntoView({ block: "end" });
  const cardBox = card.getBoundingClientRect();
  const lastBox = last.getBoundingClientRect();
  return {
    ok: lastBox.bottom <= cardBox.bottom + 1 && last.textContent?.includes("EP 06"),
    lastBottom: lastBox.bottom,
    cardBottom: cardBox.bottom,
    text: last.textContent,
  };
});
if (!dossierClip.ok) {
  throw new Error(`Story dossier clipped EP 06: ${JSON.stringify(dossierClip)}`);
}
await shot(desktop, "v32_story_dossier.png");
await desktop.click("[data-testid=story-tab-intel]", { force: true });
await desktop.waitForSelector("[data-testid=intel-file]");
const intelBadge = await desktop.locator("[data-testid=intel-file]").first().innerText();
if (intelBadge.includes("EncryptedLOCKED") || !intelBadge.includes("Encrypted LOCKED")) {
  throw new Error(`Intel badge spacing failed: ${intelBadge}`);
}
await shot(desktop, "v32_story_intel.png");
await desktop.click("[data-testid=story-dossier] header button", { force: true });
await desktop.click("[data-testid=open-credits]", { force: true });
await desktop.waitForSelector("[data-testid=credits-modal]", { timeout: 8000 });
const creditsText = await desktop.locator("[data-testid=credits-required]").innerText();
for (const required of ["M4", "Kristian M", "Scar-H", "Gun Case Weapons", "J-Toastie", "WomenSoldier", "Quaternius"]) {
  if (!creditsText.includes(required)) {
    throw new Error(`Credits missing ${required}`);
  }
}
await shot(desktop, "v32_credits.png");
await desktop.click("[data-testid=credits-modal] header button", { force: true });

await desktop.click("[data-testid=open-world-map]", { timeout: 15000, force: true, noWaitAfter: true });
await desktop.waitForSelector("[data-testid=open-world-map]", { timeout: 15000 });
await desktop.waitForSelector(".leaflet-tile-loaded", { timeout: 25000 });
await desktop.waitForTimeout(1200);
const tileCount = await desktop.locator(".leaflet-tile-loaded").count();
if (tileCount < 4) {
  throw new Error(`Expected real street map tiles, got ${tileCount}`);
}
await desktop.locator(".map-pin.node").first().click({ timeout: 10000, force: true, noWaitAfter: true });
await desktop.waitForSelector("[data-testid=engage-sheet]", { timeout: 8000 });
await shot(desktop, "v3_open_world_map.png");

await desktop.click("[data-testid=engage-regular]", { timeout: 10000, force: true, noWaitAfter: true });
try {
  await poll(desktop, () => Boolean(document.querySelector("[data-testid=hud]")) && window.__signal.getHud().playing, 120000);
} catch (error) {
  const dump = await desktop.evaluate(() => ({
    hud: Boolean(document.querySelector("[data-testid=hud]")),
    map: Boolean(document.querySelector("[data-testid=open-world-map]")),
    engage: Boolean(document.querySelector("[data-testid=engage-regular]")),
    playing: window.__signal?.getHud().playing,
    status: window.__signal?.getHud().cameraStatus,
    screen: window.__signal?.getHud().screen,
  }));
  console.error("engage dump", dump);
  throw error;
}
await poll(desktop, () => window.__signal.getHud().mode === "skirmish" && window.__signal.getHud().playing, 60000);
await desktop.waitForTimeout(1500);
await shot(desktop, "v32_regular_combat_desktop.png");
if (await desktop.locator("[data-testid=ar-backdrop]").count()) {
  throw new Error("Regular mode showed the stand-in AR backdrop");
}
const before = await desktop.evaluate(() => window.__signal.getHud());
await desktop.evaluate(() => {
  window.__signal.fire();
  window.__signal.fire();
});
await desktop.waitForTimeout(1200);
const afterFire = await desktop.evaluate(() => window.__signal.getHud());
if (!(afterFire.mag < before.mag || afterFire.heat > before.heat)) {
  throw new Error(`Fire did not change ammo/heat: ${before.mag} -> ${afterFire.mag}, heat ${afterFire.heat}`);
}
await desktop.evaluate(() => window.__signal.reload());
await poll(desktop, () => !window.__signal.getHud().reloading && window.__signal.getHud().mag >= 28, 20000);
const afterReload = await desktop.evaluate(() => window.__signal.getHud());
if (afterReload.mag <= afterFire.mag) {
  throw new Error(`Reload did not refill magazine: ${afterFire.mag} -> ${afterReload.mag}`);
}
const arHud = await desktop.evaluate(() => window.__signal.getHud());
if (!arHud.cameraStatus) {
  throw new Error("Missing camera status pill");
}
if (arHud.mode !== "skirmish") {
  throw new Error(`Expected regular mode combat, got ${arHud.mode}`);
}

await desktop.click("[data-testid=exit-match]", { force: true });
await desktop.waitForSelector("[data-testid=open-world-map], [data-testid=title-screen]", { timeout: 10000 });
if (await desktop.locator("[data-testid=open-world-map]").count()) {
  await desktop.click("[data-testid=map-close]", { force: true });
}
await desktop.waitForSelector("[data-testid=title-screen]", { timeout: 10000 });

await desktop.click("[data-testid=open-loadout]", { timeout: 15000, force: true });
await desktop.waitForSelector("[data-testid=loadout-panel]", { timeout: 8000 });
await desktop.waitForSelector("[data-testid=weapon-viper]");
await desktop.click("[data-testid=weapon-viper]", { force: true });
await poll(desktop, () => window.__signal.weaponReady("viper"), 30000);
await desktop.waitForTimeout(700);
const akFrame = await desktop.evaluate(() => window.__signal.gunsmithFrame());
if (!akFrame?.fits) {
  throw new Error(`AK-47 Gunsmith framing clipped: ${JSON.stringify(akFrame)}`);
}
await shot(desktop, "v32_gunsmith_ak47.png");
await shot(desktop, "v321_gunsmith_ak47.png");
await desktop.click("[data-testid=weapon-ghost]", { force: true });
await poll(desktop, () => window.__signal.weaponReady("ghost"), 30000);
await desktop.waitForTimeout(700);
const scarFrame = await desktop.evaluate(() => window.__signal.gunsmithFrame());
if (!scarFrame?.fits) {
  throw new Error(`SCAR-H Gunsmith framing clipped: ${JSON.stringify(scarFrame)}`);
}
await shot(desktop, "v32_gunsmith_scarh.png");
await shot(desktop, "v321_gunsmith_scarh.png");
await desktop.click("[data-testid=weapon-longbow]", { force: true });
await poll(desktop, () => window.__signal.weaponReady("longbow"), 30000);
await desktop.waitForTimeout(700);
const sniperFrame = await desktop.evaluate(() => window.__signal.gunsmithFrame());
if (!sniperFrame?.fits) {
  throw new Error(`Sniper Gunsmith framing clipped: ${JSON.stringify(sniperFrame)}`);
}
await shot(desktop, "v32_gunsmith_sniper.png");
await shot(desktop, "v321_gunsmith_sniper.png");
await desktop.click("[data-testid=loadout-panel] header button:last-child", { force: true });

await desktop.click("[data-testid=open-store]", { timeout: 15000, force: true });
await desktop.waitForSelector("[data-testid=store-panel]", { timeout: 8000 });
await desktop.waitForSelector("[data-testid=seasonal-pass]");
await desktop.click("[data-testid=tab-merch]", { force: true });
await desktop.waitForSelector("[data-testid=field-gear]");
await desktop.click("[data-testid=shipping-policy]", { force: true });
await desktop.waitForSelector("[data-testid=shipping-modal]");
await desktop.click("[data-testid=shipping-modal] header button", { force: true });
await shot(desktop, "v3_merch_shop.png");
await desktop.click("[data-testid=tab-arena]", { force: true });
await desktop.waitForSelector("[data-testid=sponsored-node]");
await desktop.waitForSelector("[data-testid=private-arena]");
await desktop.click("[data-testid=store-panel] header button", { force: true });

await desktop.click("[data-testid=open-privacy]", { timeout: 15000, force: true });
await desktop.waitForSelector("[data-testid=privacy-page]", { timeout: 8000 });
await desktop.click("[data-testid=privacy-page] button", { force: true });
await desktop.waitForSelector("[data-testid=title-screen]", { timeout: 8000 });

await desktop.click("[data-testid=start-live-ar]", { timeout: 15000, force: true, noWaitAfter: true });
await poll(desktop, cameraReady, 90000);
await desktop.waitForTimeout(1000);
const liveHud = await desktop.evaluate(() => window.__signal.getHud());
if (!liveHud.playing) {
  throw new Error("Start Live Camera AR did not enter the AR screen");
}
if (await desktop.locator("[data-testid=ar-backdrop]").count()) {
  throw new Error("Live Camera AR showed a stand-in street backdrop");
}
if (!liveHud.cameraLive) {
  await desktop.waitForSelector("[data-testid=camera-gate]", { timeout: 8000 });
  await shot(desktop, "v31_camera_required.png");
  await desktop.click("[data-testid=practice-preview]", { force: true });
  await desktop.waitForSelector("[data-testid=practice-banner]", { timeout: 8000 });
  await poll(desktop, () => window.__signal.propsReady(), 30000);
  await desktop.waitForTimeout(350);
  const practiceOverlap = await desktop.evaluate(() => {
    const banner = document.querySelector("[data-testid=practice-banner]")?.getBoundingClientRect();
    const radio = document.querySelector("[data-testid=radio-log]")?.getBoundingClientRect();
    if (!banner || !radio) return { ok: false, banner, radio };
    const overlap = !(banner.right <= radio.left || banner.left >= radio.right || banner.bottom <= radio.top || banner.top >= radio.bottom);
    return { ok: !overlap, banner, radio };
  });
  if (!practiceOverlap.ok) {
    throw new Error(`Practice banner overlaps radio: ${JSON.stringify(practiceOverlap)}`);
  }
  const practiceLayout = await desktop.evaluate(() => {
    const banner = document.querySelector("[data-testid=practice-banner]")?.getBoundingClientRect();
    const fighters = window.__signal.fighters();
    return {
      bannerHeight: banner?.height ?? 0,
      bannerTop: banner?.top ?? 0,
      fighters: fighters.map((fighter) => ({ name: fighter.name, z: fighter.z, x: fighter.x, footY: fighter.footY })),
    };
  });
  if (practiceLayout.bannerHeight > 32) {
    throw new Error(`Practice banner too tall: ${JSON.stringify(practiceLayout)}`);
  }
  if (practiceLayout.fighters.some((fighter) => fighter.z > -9 || Math.abs(fighter.footY) > 0.08)) {
    throw new Error(`Practice fighters not downrange/grounded: ${JSON.stringify(practiceLayout)}`);
  }
  await shot(desktop, "v32_practice_preview.png");
  await shot(desktop, "v321_practice_preview.png");
} else {
  const videoLive = await desktop.evaluate(() => {
    const video = document.querySelector("[data-testid=ar-video]");
    return Boolean(video && video.srcObject && getComputedStyle(video).opacity === "1");
  });
  if (!videoLive) {
    throw new Error("Live camera stream was not shown");
  }
  await shot(desktop, "v4_live_camera_ar.png");
}
await desktop.close();

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
attach(mobile);
await mobile.goto(BASE, { waitUntil: "domcontentloaded" });
await waitReady(mobile);
await mobile.click("[data-testid=start-regular]", { force: true, noWaitAfter: true });
await poll(mobile, () => Boolean(document.querySelector("[data-testid=hud]")) && window.__signal.getHud().mode === "skirmish", 90000);
await mobile.waitForTimeout(1400);
await shot(mobile, "v32_regular_mobile.png");
await shot(mobile, "v321_regular_mobile.png");
const mobileHud = await mobile.evaluate(() => {
  const vitals = document.querySelector(".hud-bottom")?.getBoundingClientRect();
  const duplicate = [...document.querySelectorAll(".camera-pill")].some((el) => (el.textContent ?? "").trim() === "REGULAR MODE");
  const title = document.querySelector(".objective-pill")?.textContent ?? "";
  return { vitals, duplicate, title };
});
if (mobileHud.duplicate) {
  throw new Error(`Duplicate REGULAR MODE pill still visible: ${JSON.stringify(mobileHud)}`);
}
if (!mobileHud.vitals || mobileHud.vitals.top > 140 || mobileHud.vitals.height > 56) {
  throw new Error(`Mobile vitals strip not docked under top bar: ${JSON.stringify(mobileHud)}`);
}

const overlap = await mobile.evaluate(() => {
  const ids = [
    ".objective-pill",
    ".hud-top-actions",
    ".camera-pill",
    ".ar-tools",
    ".radio",
    ".hud-bottom",
    ".joystick",
    ".touch-actions",
  ];
  const rects = ids
    .map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return null;
      const r = el.getBoundingClientRect();
      return { sel, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    })
    .filter(Boolean);
  const hits = [];
  for (let i = 0; i < rects.length; i += 1) {
    for (let j = i + 1; j < rects.length; j += 1) {
      const a = rects[i];
      const b = rects[j];
      const overlap =
        !(a.right <= b.left + 1 || a.left >= b.right - 1 || a.bottom <= b.top + 1 || a.top >= b.bottom - 1);
      if (overlap) hits.push(`${a.sel} ∩ ${b.sel}`);
    }
  }
  return { rects, hits };
});
if (overlap.hits.length) {
  throw new Error(`Mobile HUD overlaps: ${overlap.hits.join(", ")}`);
}
const vitals = await mobile.evaluate(() => {
  const bars = document.querySelector(".hud-bottom")?.getBoundingClientRect();
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const blocksCenter = Boolean(bars && bars.left < cx && bars.right > cx && bars.top < cy && bars.bottom > cy);
  const blocksGun = Boolean(bars && bars.top > window.innerHeight * 0.55);
  return { bars, blocksCenter, blocksGun };
});
if (vitals.blocksCenter || vitals.blocksGun) {
  throw new Error(`HP/Armor blocks center or weapon silhouette: ${JSON.stringify(vitals)}`);
}
const hpVisible = await mobile.evaluate(() => {
  const bars = document.querySelector(".hud-bottom");
  const text = bars?.textContent ?? "";
  const hp = [...(bars?.querySelectorAll("label") ?? [])].find((label) => label.textContent?.includes("HP"));
  const rect = hp?.getBoundingClientRect();
  return {
    text,
    hpTop: rect?.top ?? null,
    hpBottom: rect?.bottom ?? null,
    shown: Boolean(rect && rect.height > 8 && rect.top >= 0 && rect.bottom <= window.innerHeight),
  };
});
if (!hpVisible.shown || !hpVisible.text.includes("HP") || !hpVisible.text.includes("Armor")) {
  throw new Error(`Mobile HP/Armor not fully visible: ${JSON.stringify(hpVisible)}`);
}
await mobile.click("[data-testid=exit-match]", { force: true });
await mobile.waitForSelector("[data-testid=title-screen]", { timeout: 10000 });
await mobile.click("[data-testid=start-live-ar]", { force: true, noWaitAfter: true });
await poll(mobile, cameraReady, 90000);
await mobile.waitForTimeout(800);
if (!(await mobile.evaluate(() => window.__signal.getHud().cameraLive))) {
  await mobile.waitForSelector("[data-testid=camera-gate]", { timeout: 8000 });
  await mobile.click("[data-testid=practice-preview]", { force: true });
  await mobile.waitForSelector("[data-testid=practice-banner]", { timeout: 8000 });
  await poll(mobile, () => window.__signal.propsReady(), 30000);
  await mobile.waitForTimeout(400);
  const mobilePractice = await mobile.evaluate(() => {
    const banner = document.querySelector("[data-testid=practice-banner]")?.getBoundingClientRect();
    const radio = document.querySelector("[data-testid=radio-log]")?.getBoundingClientRect();
    const fighters = window.__signal.fighters();
    const overlap = Boolean(
      banner &&
        radio &&
        !(banner.right <= radio.left || banner.left >= radio.right || banner.bottom <= radio.top || banner.top >= radio.bottom),
    );
    return { banner, radio, overlap, fighters };
  });
  if (mobilePractice.overlap || (mobilePractice.banner?.height ?? 99) > 32) {
    throw new Error(`Mobile practice banner layout failed: ${JSON.stringify(mobilePractice)}`);
  }
  await shot(mobile, "v321_practice_preview_mobile.png");
}
await mobile.close();

const host = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const guest = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const hostPage = await host.newPage();
const guestPage = await guest.newPage();
attach(hostPage);
attach(guestPage);
await hostPage.goto(BASE, { waitUntil: "domcontentloaded" });
await guestPage.goto(BASE, { waitUntil: "domcontentloaded" });
await waitReady(hostPage);
await waitReady(guestPage);
await hostPage.click("[data-testid=open-squads]", { force: true });
await hostPage.waitForSelector("[data-testid=squad-arena]");
await hostPage.click("[data-testid=create-room]", { force: true });
await hostPage.waitForSelector("[data-testid=room-code]", { timeout: 8000 });
const roomCode = await hostPage.locator("[data-testid=room-code]").innerText();
if (!/^SOHO-\d{2}$/.test(roomCode.trim())) {
  throw new Error(`Unexpected room code ${roomCode}`);
}
await guestPage.click("[data-testid=open-squads]", { force: true });
await guestPage.waitForSelector("[data-testid=squad-arena]");
await guestPage.fill("[data-testid=join-code]", roomCode.trim());
await guestPage.click("[data-testid=join-room]", { force: true });
await guestPage.waitForSelector("[data-testid=squad-roster]", { timeout: 8000 });
await hostPage.waitForFunction(() => document.querySelectorAll("[data-testid=roster-player]").length >= 2, null, { timeout: 8000 });
await guestPage.waitForFunction(() => document.querySelectorAll("[data-testid=roster-player]").length >= 2, null, { timeout: 8000 });
const hostCall = await hostPage.locator("[data-testid=callsign-input]").inputValue();
const guestCall = await guestPage.locator("[data-testid=callsign-input]").inputValue();
if (!hostCall || !guestCall || hostCall === "FIELD-OP" || guestCall === "FIELD-OP" || hostCall === guestCall) {
  throw new Error(`Callsigns were not unique: ${hostCall} / ${guestCall}`);
}
await hostPage.screenshot({ path: path.join(OUT, "v32_squad_lobby.png") });
await hostPage.click("[data-testid=start-match]", { force: true });
await poll(hostPage, () => window.__signal.getHud().playing && window.__signal.getHud().mode === "skirmish", 60000);
await poll(guestPage, () => window.__signal.getHud().playing && window.__signal.getHud().mode === "skirmish", 60000);
await hostPage.waitForTimeout(1200);
const hostMatch = await hostPage.evaluate(() => window.__signal.matchInfo());
const guestMatch = await guestPage.evaluate(() => window.__signal.matchInfo());
if (!hostMatch.squadLabel || hostMatch.squadLabel !== guestMatch.squadLabel) {
  throw new Error(`Squad match labels diverged: ${hostMatch.squadLabel} vs ${guestMatch.squadLabel}`);
}
await poll(hostPage, () => window.__signal.matchInfo().humans >= 1, 45000);
await poll(guestPage, () => window.__signal.matchInfo().humans >= 1, 45000);
await hostPage.screenshot({ path: path.join(OUT, "v4_squad_match.png") });
await host.close();
await guest.close();

const cameraLaunch = {
  args: [
    "--use-gl=angle",
    "--ignore-gpu-blocklist",
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
  ],
};
if (chromePath) cameraLaunch.executablePath = chromePath;
const cameraBrowser = await chromium.launch(cameraLaunch);
const cameraPage = await cameraBrowser.newPage({ viewport: { width: 1280, height: 800 } });
attach(cameraPage);
await cameraPage.goto(BASE, { waitUntil: "domcontentloaded" });
await waitReady(cameraPage);
await cameraPage.click("[data-testid=start-live-ar]", { force: true, noWaitAfter: true });
await poll(cameraPage, () => window.__signal.getHud().cameraLive === true, 30000);
cameraView = await cameraPage.evaluate(() => {
  const video = document.querySelector("[data-testid=ar-video]");
  return {
    backdrop: Boolean(document.querySelector("[data-testid=ar-backdrop]")),
    gate: Boolean(document.querySelector("[data-testid=camera-gate]")),
    opacity: video ? getComputedStyle(video).opacity : "missing",
    live: Boolean(video && video.srcObject),
    status: window.__signal.getHud().cameraStatus,
  };
});
if (cameraView.backdrop || cameraView.gate || !cameraView.live || cameraView.opacity !== "1") {
  throw new Error(`Live camera AR did not show the camera feed: ${JSON.stringify(cameraView)}`);
}
await cameraPage.waitForTimeout(800);
await cameraPage.screenshot({ path: path.join(OUT, "v4_live_camera_ar.png") });
await cameraBrowser.close();

await browser.close();

const uniqueErrors = [...new Set(errors)].filter(
  (line) =>
    !line.includes("PI_NETWORK_API_KEY") &&
    !line.includes("Failed to load resource") &&
    !line.includes("net::ERR"),
);
const report = {
  csp,
  xFrameOptions: xfo ?? null,
  tiles: tileCount,
  beforeMag: before.mag,
  afterMag: afterFire.mag,
  afterHeat: afterFire.heat,
  afterReloadMag: afterReload.mag,
  cameraStatus: arHud.cameraStatus,
  liveCameraStatus: liveHud.cameraStatus,
  liveCameraLive: liveHud.cameraLive,
  cameraView,
  mobileOverlap: overlap,
  errors: uniqueErrors,
};
fs.writeFileSync(path.join(OUT, "smoke_report.json"), JSON.stringify(report, null, 2));
if (!csp.includes("frame-ancestors") || !csp.includes("socialchain.app")) {
  throw new Error(`Missing Pi CSP headers: ${csp}`);
}
if (!csp.includes("basemaps.cartocdn.com") || !csp.includes("tile.openstreetmap.org") || !csp.includes("server.arcgisonline.com")) {
  throw new Error(`CSP missing map tile hosts: ${csp}`);
}
if (xfo) {
  throw new Error(`X-Frame-Options should be absent, got ${xfo}`);
}
const keyRes = await fetch(`${BASE}/validation-key.txt`);
if (keyRes.status !== 404) {
  throw new Error(`validation-key.txt should 404 until a real key is deployed, got ${keyRes.status}`);
}
const payRes = await fetch(`${BASE}/api/pi/approve`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ paymentId: "demo" }),
});
if (payRes.status !== 503) {
  throw new Error(`Payment stub should stay in demo 503 without PI_NETWORK_API_KEY, got ${payRes.status}`);
}
if (uniqueErrors.length) {
  console.error(uniqueErrors.join("\n"));
  process.exit(1);
}
console.log(JSON.stringify(report, null, 2));
void boxesOverlap;
