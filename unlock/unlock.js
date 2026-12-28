import { PLEDGE, ROUNDS, createCode, isCodeCorrect, nextSolved } from "../core/challenge.js";
import {
  ADULT_TARGET,
  cancelUnlock,
  confirmUnlock,
  isBlocked,
  readState,
  requestUnlock,
  statusOf,
} from "../core/storage.js";
import { formatDuration } from "../core/unlock.js";
import { drawCode } from "./codeCanvas.js";

const byId = (id) => document.getElementById(id);

const target = new URLSearchParams(location.search).get("target") ?? "";
const targetName = target === ADULT_TARGET ? "Adult sites" : target;

let solved = 0;
let code = "";
let countdown;

const setText = (title, intro) => {
  byId("title").textContent = title;
  byId("intro").textContent = intro;
};

const showStep = (stepId) => {
  for (const id of ["codeStep", "pledgeStep"]) byId(id).hidden = id !== stepId;
};

const showCode = () => {
  code = createCode();
  byId("progress").textContent = `${solved + 1} of ${ROUNDS}`;
  byId("progressBar").max = ROUNDS;
  byId("progressBar").value = solved;
  byId("codeInput").value = "";
  drawCode(byId("codeCanvas"), code);
  byId("codeInput").focus();
};

const startChallenge = (buttonLabel) => {
  byId("pledge").textContent = PLEDGE;
  byId("pledgeButton").textContent = buttonLabel;
  showStep("codeStep");
  showCode();
};

const showWaiting = (until) => {
  showStep(null);
  const update = () => {
    if (Date.now() >= until) {
      clearInterval(countdown);
      render();
      return;
    }
    setText(
      `${targetName}: ${formatDuration(until - Date.now())} left`,
      "Still blocked while you wait. Come back after the countdown and confirm within 24 hours, or it stays blocked.",
    );
  };
  clearInterval(countdown);
  countdown = setInterval(update, 1000);
  update();
};

const render = async () => {
  const state = await readState();
  if (!isBlocked(state, target)) {
    showStep(null);
    setText(targetName ? `${targetName}: not blocked` : "Nothing to unblock", "You can close this tab.");
    byId("keepButton").hidden = true;
    return;
  }

  const status = statusOf(state, target);
  if (status.kind === "waiting") {
    showWaiting(status.until);
    return;
  }

  if (status.kind === "open") {
    showStep(null);
    setText(`${targetName} is open for 1 hour`, "After that it is blocked again by itself. You can close this tab.");
    byId("keepButton").hidden = true;
    return;
  }

  const isReady = status.kind === "ready";
  setText(
    isReady ? `Confirm unblocking: ${targetName}` : `Unblock ${targetName}?`,
    isReady
      ? `The wait is over. Solve ${ROUNDS} codes and type one text to unblock. Closing this tab resets your progress.`
      : `Solve ${ROUNDS} codes and type one text to start a 24-hour wait. Then you do it once more to confirm.`,
  );
  startChallenge(isReady ? "Unblock now" : "Start the 24-hour wait");
};

const finish = async () => {
  const { kind } = statusOf(await readState(), target);
  if (kind === "ready") await confirmUnlock(target);
  if (kind === "blocked") await requestUnlock(target);
  await render();
};

byId("codeStep").addEventListener("submit", (event) => {
  event.preventDefault();
  const isCorrect = isCodeCorrect(code, byId("codeInput").value);
  solved = nextSolved(solved, isCorrect);
  byId("error").textContent = isCorrect ? "" : "Wrong code. You lost one solved code.";

  if (solved < ROUNDS) {
    showCode();
    return;
  }
  showStep("pledgeStep");
  byId("pledgeInput").focus();
});

byId("pledgeInput").addEventListener("beforeinput", (event) => {
  if (["insertFromPaste", "insertFromDrop"].includes(event.inputType)) event.preventDefault();
});

byId("pledgeStep").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (byId("pledgeInput").value.trim() !== PLEDGE) {
    byId("error").textContent = "The text does not match exactly. Check capitals, commas and full stops.";
    return;
  }
  byId("error").textContent = "";
  await finish();
});

byId("keepButton").addEventListener("click", async () => {
  await cancelUnlock(target);
  window.close();
});

render();
