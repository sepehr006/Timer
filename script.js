const translations = {
  fa: {
    eyebrow: "تمرکز با زمان‌بندی دقیق",
    title: "تایمر آبی",
    countdown: "شمارش معکوس",
    stopwatch: "کرنومتر",
    pomodoro: "پومودورو",
    ready: "آماده",
    running: "در حال اجرا",
    paused: "متوقف",
    finished: "تمام شد",
    focus: "تمرکز",
    shortBreak: "استراحت کوتاه",
    longBreak: "استراحت بلند",
    phase: "مرحله",
    round: "دور",
    manualMode: "دستی",
    autoMode: "خودکار",
    minutes: "دقیقه",
    seconds: "ثانیه",
    minShort: "دقیقه",
    start: "شروع",
    pause: "توقف",
    resume: "ادامه",
    reset: "ریست",
  },
  en: {
    eyebrow: "Precise time for focused work",
    title: "Blue Timer",
    countdown: "Countdown",
    stopwatch: "Stopwatch",
    pomodoro: "Pomodoro",
    ready: "Ready",
    running: "Running",
    paused: "Paused",
    finished: "Finished",
    focus: "Focus",
    shortBreak: "Short break",
    longBreak: "Long break",
    phase: "Phase",
    round: "Round",
    manualMode: "Manual",
    autoMode: "Auto",
    minutes: "Minutes",
    seconds: "Seconds",
    minShort: "min",
    start: "Start",
    pause: "Pause",
    resume: "Resume",
    reset: "Reset",
  },
};

const panel = document.querySelector(".timer-panel");
const timeDisplay = document.querySelector("#timeDisplay");
const statusText = document.querySelector("#statusText");
const startPauseButton = document.querySelector("#startPauseButton");
const resetButton = document.querySelector("#resetButton");
const minutesInput = document.querySelector("#minutesInput");
const secondsInput = document.querySelector("#secondsInput");
const countdownSettings = document.querySelector("#countdownSettings");
const pomodoroSettings = document.querySelector("#pomodoroSettings");
const pomodoroPhaseText = document.querySelector("#pomodoroPhaseText");
const pomodoroRoundText = document.querySelector("#pomodoroRoundText");
const languageButtons = document.querySelectorAll("[data-lang]");
const modeButtons = document.querySelectorAll("[data-mode]");
const presetButtons = document.querySelectorAll("[data-preset]");
const flowButtons = document.querySelectorAll("[data-pomodoro-auto]");

const pomodoroDurations = {
  focus: 25 * 60 * 10,
  shortBreak: 5 * 60 * 10,
  longBreak: 15 * 60 * 10,
};

let currentLanguage = "fa";
let currentMode = "stopwatch";
let intervalId = null;
let isRunning = false;
let isFinished = false;
let hasStarted = false;
let currentStatusKey = "ready";
let remainingTenths = 3000;
let elapsedTenths = 0;
let pomodoroPhase = "focus";
let pomodoroRemainingTenths = pomodoroDurations.focus;
let pomodoroCompletedFocuses = 0;
let pomodoroAutoStart = false;

function t(key) {
  return translations[currentLanguage][key];
}

function clampNumber(value, min, max) {
  const number = Number.parseInt(value, 10);
  if (Number.isNaN(number)) {
    return min;
  }
  return Math.min(Math.max(number, min), max);
}

function getInputSeconds() {
  const minutes = clampNumber(minutesInput.value, 0, 999);
  const seconds = clampNumber(secondsInput.value, 0, 59);
  minutesInput.value = minutes;
  secondsInput.value = seconds;
  return minutes * 60 + seconds;
}

function getInputTenths() {
  return getInputSeconds() * 10;
}

function formatTime(totalTenths) {
  const safeTenths = Math.max(0, totalTenths);
  const totalSeconds = Math.floor(safeTenths / 10);
  const tenths = safeTenths % 10;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = hours > 0 ? [hours, minutes, seconds] : [minutes, seconds];
  return `${parts.map((part) => String(part).padStart(2, "0")).join(":")}.${tenths}`;
}

function stopInterval() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function syncStatus(statusKey) {
  currentStatusKey = statusKey;
  statusText.textContent = t(statusKey);
}

function getPomodoroRoundNumber() {
  if (pomodoroPhase === "focus") {
    return (pomodoroCompletedFocuses % 4) + 1;
  }

  return pomodoroCompletedFocuses === 0 ? 4 : ((pomodoroCompletedFocuses - 1) % 4) + 1;
}

function resetPomodoroCycle() {
  pomodoroPhase = "focus";
  pomodoroRemainingTenths = pomodoroDurations.focus;
  pomodoroCompletedFocuses = 0;
}

function moveToNextPomodoroPhase() {
  if (pomodoroPhase === "focus") {
    pomodoroCompletedFocuses += 1;
    pomodoroPhase = pomodoroCompletedFocuses % 4 === 0 ? "longBreak" : "shortBreak";
  } else {
    if (pomodoroPhase === "longBreak") {
      pomodoroCompletedFocuses = 0;
    }
    pomodoroPhase = "focus";
  }

  pomodoroRemainingTenths = pomodoroDurations[pomodoroPhase];
}

function updatePomodoroPanel() {
  pomodoroPhaseText.textContent = t(pomodoroPhase);
  pomodoroRoundText.textContent = `${getPomodoroRoundNumber()}/4`;
}

function updateStartButton() {
  if (isRunning) {
    startPauseButton.textContent = t("pause");
    startPauseButton.disabled = false;
    return;
  }

  const inputTenths = currentMode === "countdown" ? getInputTenths() : 0;
  const canResume = hasStarted && !isFinished;
  startPauseButton.textContent = canResume ? t("resume") : t("start");
  startPauseButton.disabled =
    currentMode === "countdown" && remainingTenths <= 0 && inputTenths <= 0;
}

function render() {
  const tenthsToShow =
    currentMode === "countdown"
      ? remainingTenths
      : currentMode === "pomodoro"
        ? pomodoroRemainingTenths
        : elapsedTenths;
  timeDisplay.textContent = formatTime(tenthsToShow);
  countdownSettings.hidden = currentMode !== "countdown";
  pomodoroSettings.hidden = currentMode !== "pomodoro";
  panel.classList.toggle("finished", isFinished);
  updatePomodoroPanel();
  updateStartButton();
}

function resetStateFromMode() {
  stopInterval();
  isRunning = false;
  isFinished = false;
  hasStarted = false;

  if (currentMode === "countdown") {
    remainingTenths = getInputTenths();
    syncStatus("ready");
  } else if (currentMode === "pomodoro") {
    resetPomodoroCycle();
    syncStatus(pomodoroPhase);
  } else {
    elapsedTenths = 0;
    syncStatus("ready");
  }

  render();
}

function tick() {
  if (currentMode === "countdown") {
    remainingTenths -= 1;
    if (remainingTenths <= 0) {
      remainingTenths = 0;
      isRunning = false;
      isFinished = true;
      hasStarted = false;
      stopInterval();
      syncStatus("finished");
    }
  } else if (currentMode === "pomodoro") {
    pomodoroRemainingTenths -= 1;
    if (pomodoroRemainingTenths <= 0) {
      pomodoroRemainingTenths = 0;
      stopInterval();
      moveToNextPomodoroPhase();
      isRunning = false;
      isFinished = !pomodoroAutoStart;
      hasStarted = false;
      syncStatus(pomodoroPhase);

      if (pomodoroAutoStart) {
        startTimer();
        return;
      }
    }
  } else {
    elapsedTenths += 1;
  }

  render();
}

function startTimer() {
  if (currentMode === "countdown" && remainingTenths <= 0) {
    remainingTenths = getInputTenths();
  }

  if (currentMode === "countdown" && remainingTenths <= 0) {
    render();
    return;
  }

  if (currentMode === "pomodoro" && pomodoroRemainingTenths <= 0) {
    pomodoroRemainingTenths = pomodoroDurations[pomodoroPhase];
  }

  isRunning = true;
  isFinished = false;
  hasStarted = true;
  syncStatus(currentMode === "pomodoro" ? pomodoroPhase : "running");
  stopInterval();
  intervalId = setInterval(tick, 100);
  render();
}

function pauseTimer() {
  isRunning = false;
  stopInterval();
  syncStatus("paused");
  render();
}

function setCountdownInputsFromSeconds(totalSeconds) {
  minutesInput.value = Math.floor(totalSeconds / 60);
  secondsInput.value = totalSeconds % 60;
  remainingTenths = totalSeconds * 10;
  isFinished = false;
  hasStarted = false;
  syncStatus("ready");
  render();
}

startPauseButton.addEventListener("click", () => {
  if (isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

resetButton.addEventListener("click", resetStateFromMode);

[minutesInput, secondsInput].forEach((input) => {
  input.addEventListener("input", () => {
    if (currentMode !== "countdown" || isRunning) {
      return;
    }

    remainingTenths = getInputTenths();
    isFinished = false;
    hasStarted = false;
    syncStatus("ready");
    render();
  });
});

presetButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (isRunning) {
      stopInterval();
      isRunning = false;
    }

    setCountdownInputsFromSeconds(Number(button.dataset.preset));
  });
});

flowButtons.forEach((button) => {
  button.addEventListener("click", () => {
    pomodoroAutoStart = button.dataset.pomodoroAuto === "true";
    flowButtons.forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    });
  });
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentMode = button.dataset.mode;
    modeButtons.forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });
    resetStateFromMode();
  });
});

languageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentLanguage = button.dataset.lang;
    document.documentElement.lang = currentLanguage;
    document.documentElement.dir = currentLanguage === "fa" ? "rtl" : "ltr";

    languageButtons.forEach((item) => item.classList.toggle("active", item === button));
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = t(element.dataset.i18n);
    });

    syncStatus(currentStatusKey);
    render();
  });
});

resetStateFromMode();
