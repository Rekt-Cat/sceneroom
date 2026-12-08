import { createLinkToken } from "@sceneroom/link-token";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { COLLAB_TEST_SECRET, COLLAB_TEST_URL } from "./collabSettings";
import { ensureUser, setMemberRole } from "./accountsDb";
import {
  expectStatus,
  setUpAccountTests,
  signedIn,
  signedOut,
} from "./accountsSupport";
import { newProject } from "./helpers";

// Voice calls between members of an online project. The microphone is Chromium's made-up one (a beep, see
// playwright.config.ts) and there is no STUN server, so two windows on one machine connect directly. What a real
// microphone, speakers and other networks do is not covered here (see docs/backend/VOICE.md).
setUpAccountTests();

// Pages with a 3D view are slow to load on a machine without a graphics card, and a call needs two of them
test.describe.configure({ timeout: 150_000 });

type Room = { projectId: string; address: string; alice: Page };

/** Alice makes a project and puts it online with her account. */
async function aliceOnline(browser: Browser): Promise<Room> {
  const alice = await signedIn(browser, "e2e-alice", { microphone: true });
  await newProject(alice);
  const projectId = /\/p\/([^/?#]+)/.exec(alice.url())![1]!;
  const sceneId = await alice.evaluate(() =>
    window.__sceneroom!.activeSceneId(),
  );
  await alice.getByRole("button", { name: "Share" }).click();
  await alice
    .getByRole("button", { name: "Put online with my account" })
    .click();
  await expectStatus(alice, "Online");
  await alice.keyboard.press("Escape");
  return {
    projectId,
    alice,
    address: `/p/${projectId}?online=account&scene=${sceneId}`,
  };
}

/** Bob joins the project as a member with this role and opens it. */
async function bobOnline(
  browser: Browser,
  room: Room,
  role: "viewer" | "editor",
): Promise<Page> {
  await ensureUser("e2e-bob");
  await setMemberRole(room.projectId, "e2e-bob", role);
  const bob = await signedIn(browser, "e2e-bob", { microphone: true });
  await bob.goto(room.address);
  await expectStatus(bob, role === "viewer" ? "Online, view only" : "Online");
  return bob;
}

const voiceState = (page: Page) =>
  page.evaluate(() => window.__sceneroom!.voiceDebug());

async function openPanel(page: Page): Promise<void> {
  const panel = page.getByRole("dialog", { name: "Voice call" });
  if (!(await panel.count())) await page.getByTestId("voice-toggle").click();
  await expect(panel).toBeVisible();
}

async function joinCall(page: Page): Promise<void> {
  await openPanel(page);
  await page.getByTestId("voice-join").click();
  await expect(page.getByTestId("voice-mute")).toBeVisible({ timeout: 30_000 });
}

/** Total audio energy received so far (grows while the other person's microphone is sending sound). */
async function energy(page: Page): Promise<number> {
  return (await voiceState(page)).received.energy;
}

test("two members talk: audio arrives, mute stops it, leave ends the microphone", async ({
  browser,
}) => {
  const room = await aliceOnline(browser);
  // A viewer may talk too: voice is not an edit
  const bob = await bobOnline(browser, room, "viewer");
  const { alice } = room;

  await joinCall(alice);
  await expect(alice.getByTestId("voice-person")).toHaveCount(0);
  await joinCall(bob);
  await expect(bob.getByTestId("voice-person")).toHaveCount(1, {
    timeout: 30_000,
  });
  await expect(alice.getByTestId("voice-person")).toHaveCount(1, {
    timeout: 30_000,
  });
  await expect(alice.getByTestId("voice-person")).toContainText("connected", {
    timeout: 30_000,
  });

  // Sound flows both ways: bytes arrive and the energy of what was heard keeps growing
  for (const page of [alice, bob]) {
    await expect
      .poll(async () => (await voiceState(page)).received.bytes, {
        timeout: 30_000,
      })
      .toBeGreaterThan(0);
    const before = await energy(page);
    await expect
      .poll(() => energy(page), { timeout: 30_000 })
      .toBeGreaterThan(before);
  }

  // Bob mutes: his microphone track is switched off, Alice hears nothing new and sees "muted"
  await bob.getByTestId("voice-mute").click();
  await expect(bob.getByTestId("voice-toggle")).toHaveText("Voice (muted)");
  await expect(alice.getByTestId("voice-person")).toContainText("muted", {
    timeout: 15_000,
  });
  expect((await voiceState(bob)).tracks.enabled).toBe(0);
  await alice.waitForTimeout(1500); // sound already on its way
  const settledEnergy = await energy(alice);
  await alice.waitForTimeout(2500);
  expect((await energy(alice)) - settledEnergy).toBeLessThan(0.0001);

  // Unmuting brings the sound back
  await bob.getByTestId("voice-mute").click();
  await expect
    .poll(() => energy(alice), { timeout: 30_000 })
    .toBeGreaterThan(settledEnergy + 0.0001);

  // Bob leaves: his microphone is off for good and Alice's list is empty again
  await bob.getByTestId("voice-leave").click();
  await expect(bob.getByTestId("voice-join")).toBeVisible();
  await expect
    .poll(async () => (await voiceState(bob)).tracks)
    .toMatchObject({ live: 0, ended: 1 });
  await expect(alice.getByTestId("voice-person")).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(alice.locator("audio[data-voice-remote]")).toHaveCount(0);
});

test("closing the page stops the microphone (pagehide)", async ({
  browser,
}) => {
  const room = await aliceOnline(browser);
  await joinCall(room.alice);
  expect((await voiceState(room.alice)).tracks.live).toBe(1);
  await room.alice.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect
    .poll(async () => (await voiceState(room.alice)).tracks)
    .toMatchObject({ live: 0, ended: 1 });
});

test("a removed member is dropped from the call", async ({ browser }) => {
  const room = await aliceOnline(browser);
  const bob = await bobOnline(browser, room, "editor");
  await joinCall(room.alice);
  await joinCall(bob);
  await expect(room.alice.getByTestId("voice-person")).toHaveCount(1, {
    timeout: 30_000,
  });

  const removed = await room.alice.request.delete(
    `/api/projects/${room.projectId}/members/e2e-bob`,
  );
  expect(removed.status()).toBe(200);
  await expectStatus(bob, "Link not accepted");
  await expect(room.alice.getByTestId("voice-person")).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect.poll(async () => (await voiceState(bob)).tracks.live).toBe(0);
});

test("a stranger and a share-link guest get no voice button", async ({
  browser,
}) => {
  const room = await aliceOnline(browser);

  // Not a member: the server refuses the connection, so there is no call to join
  await ensureUser("e2e-carol");
  const carol = await signedIn(browser, "e2e-carol", { microphone: true });
  await carol.goto(room.address);
  await expectStatus(carol, "Link not accepted");
  await expect(carol.getByTestId("voice-toggle")).toHaveCount(0);

  // A guest with a share link is online but has no account (account projects have no links, so this is another,
  // ordinary shared project): the server would refuse a voice connection from such a token, and the page does not offer it
  const guest = await signedOut(browser);
  await newProject(guest);
  const guestProject = /\/p\/([^/?#]+)/.exec(guest.url())![1]!;
  const token = createLinkToken(
    { projectId: guestProject, role: "editor" },
    COLLAB_TEST_SECRET,
  );
  const query = new URLSearchParams({ collab: COLLAB_TEST_URL, token });
  await guest.goto(`/p/${guestProject}?${query.toString()}`);
  await expectStatus(guest, "Online");
  await expect(guest.getByTestId("voice-toggle")).toHaveCount(0);
});

test("a blocked microphone shows a message and the person is not in the call", async ({
  browser,
}) => {
  const room = await aliceOnline(browser);
  await room.alice.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("blocked", "NotAllowedError"));
  });
  await openPanel(room.alice);
  await room.alice.getByTestId("voice-join").click();
  await expect(room.alice.getByTestId("voice-notice")).toContainText(
    "microphone is blocked",
  );
  // Still able to try again, and nothing is listening
  await expect(room.alice.getByTestId("voice-join")).toBeEnabled();
  await expect(room.alice.getByTestId("voice-mute")).toHaveCount(0);
});

test("the voice panel works with the keyboard: Enter opens it, Escape closes it and returns focus", async ({
  browser,
}) => {
  const room = await aliceOnline(browser);
  const toggle = room.alice.getByTestId("voice-toggle");
  await toggle.focus();
  await room.alice.keyboard.press("Enter");
  await expect(room.alice.getByTestId("voice-privacy")).toBeVisible();
  // (Tab cannot be used to walk into the panel: the editor takes Tab for edit mode everywhere. See docs/dev/FOLLOW-UPS.md.)
  await room.alice.getByTestId("voice-join").focus();
  await expect(room.alice.getByTestId("voice-join")).toBeFocused();
  await room.alice.keyboard.press("Escape");
  await expect(
    room.alice.getByRole("dialog", { name: "Voice call" }),
  ).toHaveCount(0);
  await expect(toggle).toBeFocused();
});
