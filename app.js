const STORAGE_FLIGHTS = "splitflap.flights.v1";
const STORAGE_SOUND = "splitflap.sound.v1";
const MAX_FLIGHTS = 14;
const STATUSES = ["ON TIME", "BOARDING", "DELAYED", "DEPARTED"];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const byId = (id) => document.getElementById(id);

const flightRows = byId("flightRows");
const boardEmpty = byId("boardEmpty");
const rowCount = byId("rowCount");
const filterRow = byId("filterRow");
const clockFlaps = byId("clockFlaps");
const clockSeconds = byId("clockSeconds");
const boardDate = byId("boardDate");
const srClock = byId("srClock");
const soundBtn = byId("soundBtn");
const soundText = byId("soundText");
const addForm = byId("addForm");
const addTime = byId("addTime");
const addDest = byId("addDest");
const addCode = byId("addCode");
const addGate = byId("addGate");
const addStatus = byId("addStatus");
const formError = byId("formError");
const live = byId("live");

let activeFilter = "ALL";
let flights = loadFlights();
let soundOn = readStored(STORAGE_SOUND, false) === true;
let audioContext = null;
let clockDigits = null;
let clockTimer = null;
let boardTimers = [];
let statusTimer = null;
let lastMinuteKey = "";

function readStored(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

function writeStored(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    return false;
  }
  return true;
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function minutesToTime(total) {
  const normalized = ((total % 1440) + 1440) % 1440;
  return `${pad(Math.floor(normalized / 60))}:${pad(normalized % 60)}`;
}

function timeToMinutes(time) {
  const parts = String(time).split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function clockNow() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function makeDefaultFlights() {
  const base = clockNow();
  const service = [
    [20, "HELSINKI", "AY 1331", "B4", "BOARDING"],
    [35, "LONDON LHR", "BA 604", "A1", "ON TIME"],
    [55, "FRANKFURT", "LH 990", "C2", "ON TIME"],
    [75, "PARIS CDG", "AF 1175", "D7", "DELAYED"],
    [95, "STOCKHOLM", "SK 728", "B1", "ON TIME"],
    [115, "AMSTERDAM", "KL 1157", "A4", "DEPARTED"],
    [140, "MADRID", "IB 3173", "C9", "ON TIME"],
    [165, "ISTANBUL", "TK 1791", "D2", "DELAYED"]
  ];
  return service.map((item, index) => ({
    id: `default-${index}`,
    time: minutesToTime(base + item[0]),
    dest: item[1],
    code: item[2],
    gate: item[3],
    status: item[4]
  }));
}

function loadFlights() {
  const stored = readStored(STORAGE_FLIGHTS, null);
  if (!Array.isArray(stored)) {
    return makeDefaultFlights();
  }
  const cleaned = stored
    .filter((flight) => flight && typeof flight === "object")
    .map((flight, index) => ({
      id: String(flight.id || `stored-${index}`),
      time: /^\d{2}:\d{2}$/.test(String(flight.time)) ? String(flight.time) : "12:00",
      dest: String(flight.dest || "UNKNOWN").slice(0, 11),
      code: String(flight.code || "AY 000").slice(0, 7),
      gate: String(flight.gate || "--").slice(0, 2),
      status: STATUSES.includes(flight.status) ? flight.status : "ON TIME"
    }))
    .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  return cleaned.length ? cleaned : makeDefaultFlights();
}

function persistFlights() {
  writeStored(STORAGE_FLIGHTS, flights);
}

function setSoundUi() {
  soundBtn.classList.toggle("is-on", soundOn);
  soundBtn.setAttribute("aria-pressed", String(soundOn));
  soundText.textContent = soundOn ? "Sound on" : "Sound off";
}

function ensureAudio() {
  if (!soundOn) {
    return null;
  }
  if (!audioContext) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) {
      return null;
    }
    audioContext = new AudioCtor();
  }
  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }
  return audioContext;
}

function click(frequency = 1350, volume = 0.016) {
  const ctx = ensureAudio();
  if (!ctx) {
    return;
  }
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(frequency, now);
  osc.frequency.exponentialRampToValueAtTime(frequency * 0.62, now + 0.035);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.045);
}

function thunk() {
  const ctx = ensureAudio();
  if (!ctx) {
    return;
  }
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(170, now);
  osc.frequency.exponentialRampToValueAtTime(78, now + 0.11);
  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

function announce(message) {
  live.textContent = "";
  window.setTimeout(() => {
    live.textContent = message;
  }, 30);
}

function makeFlap(character, clock = false) {
  const flap = document.createElement("span");
  flap.className = clock ? "flap flap-clock" : "flap";
  const face = document.createElement("span");
  face.className = "flap-face";
  const anim = document.createElement("span");
  anim.className = "flap-anim";
  anim.setAttribute("aria-hidden", "true");
  const top = document.createElement("span");
  top.className = "flap-top";
  const bottom = document.createElement("span");
  bottom.className = "flap-bottom";
  anim.append(top, bottom);
  flap.append(face, anim);
  face.textContent = character;
  return flap;
}

function setFlap(flap, character, animate = true) {
  const face = flap.querySelector(".flap-face");
  const top = flap.querySelector(".flap-top");
  const bottom = flap.querySelector(".flap-bottom");
  if (!face || !top || !bottom) {
    return;
  }
  const previous = face.textContent;
  if (previous === character) {
    return;
  }
  face.textContent = character;
  if (!animate || reducedMotion.matches) {
    return;
  }
  top.textContent = previous;
  bottom.textContent = character;
  flap.classList.remove("is-flipping");
  void flap.offsetWidth;
  flap.classList.add("is-flipping");
  window.setTimeout(() => {
    flap.classList.remove("is-flipping");
  }, 330);
}

function makeFlapWord(text, cell) {
  const word = document.createElement("span");
  word.className = "flap-word";
  word.setAttribute("aria-hidden", "true");
  Array.from(text).forEach((character) => {
    word.append(makeFlap(character === " " ? "\u00A0" : character));
  });
  const accessible = document.createElement("span");
  accessible.className = "sr-only";
  accessible.textContent = text;
  cell.append(word, accessible);
  return word;
}

function makeActionButton(action, label, text, title) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ops-btn";
  button.dataset.act = action;
  button.setAttribute("aria-label", label);
  button.title = title;
  button.textContent = text;
  return button;
}

function buildRow(flight, index) {
  const row = document.createElement("li");
  row.className = "flight-row";
  row.dataset.id = flight.id;
  row.dataset.status = flight.status;
  row.style.setProperty("--row-index", index);

  const timeCell = document.createElement("div");
  timeCell.className = "cell cell-time";
  const timeWord = makeFlapWord(flight.time, timeCell);

  const destCell = document.createElement("div");
  destCell.className = "cell cell-dest";
  const destWord = makeFlapWord(flight.dest, destCell);

  const codeCell = document.createElement("div");
  codeCell.className = "cell cell-code";
  const codeWord = makeFlapWord(flight.code, codeCell);

  const gateCell = document.createElement("div");
  gateCell.className = "cell cell-gate";
  const gateWord = makeFlapWord(flight.gate || "--", gateCell);

  const statusCell = document.createElement("div");
  statusCell.className = "cell cell-status";
  const statusWord = makeFlapWord(flight.status, statusCell);

  const opsCell = document.createElement("div");
  opsCell.className = "cell cell-ops";
  const delayButton = makeActionButton("delay", `Delay ${flight.code} by five minutes`, "+5", "Delay this flight by five minutes");
  const removeButton = makeActionButton("remove", `Remove ${flight.code} from the board`, "×", "Remove this flight");
  opsCell.append(delayButton, removeButton);

  row.append(timeCell, destCell, codeCell, gateCell, statusCell, opsCell);

  row._flapWords = [timeWord, destWord, codeWord, gateWord, statusWord];
  return row;
}

function escapePattern(value) {
  return value.replace(/[^\x20-\x7E]/g, "");
}

function showFormError(message, field) {
  formError.textContent = message;
  formError.hidden = !message;
  [addTime, addDest, addCode, addGate].forEach((input) => input.removeAttribute("aria-invalid"));
  if (field) {
    field.setAttribute("aria-invalid", "true");
    field.focus();
  }
}

function filterFlights() {
  const list = activeFilter === "ALL" ? flights.slice() : flights.filter((flight) => flight.status === activeFilter);
  return list.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
}

function clearBoardTimers() {
  boardTimers.forEach((timer) => window.clearTimeout(timer));
  boardTimers = [];
}

function animateRow(row, delay) {
  const words = row._flapWords || [];
  let charIndex = 0;
  words.forEach((word, wordIndex) => {
    const flaps = Array.from(word.children).filter((child) => child.classList.contains("flap"));
    flaps.forEach((flap) => {
      const target = flap.querySelector(".flap-face").textContent;
      flap.querySelector(".flap-face").textContent = "";
      const wait = delay + charIndex * 13 + wordIndex * 18;
      boardTimers.push(window.setTimeout(() => {
        setFlap(flap, target, true);
        if (soundOn && charIndex % 2 === 0) {
          click(1200 + Math.random() * 280, 0.009);
        }
      }, wait));
      charIndex += 1;
    });
  });
  boardTimers.push(window.setTimeout(() => {
    if (soundOn) {
      thunk();
    }
  }, delay + charIndex * 13 + 90));
}

function renderBoard(animate = true) {
  clearBoardTimers();
  const visible = filterFlights();
  const wasFocusedOnBoard = flightRows.contains(document.activeElement);
  flightRows.innerHTML = "";
  rowCount.textContent = `${pad(visible.length)} ${visible.length === 1 ? "flight" : "flights"}`;
  boardEmpty.hidden = visible.length !== 0;

  visible.forEach((flight, index) => {
    const row = buildRow(flight, index);
    if (animate && !reducedMotion.matches) {
      row.classList.add("is-new");
      animateRow(row, index * 50);
      boardTimers.push(window.setTimeout(() => row.classList.remove("is-new"), 1600));
    }
    flightRows.append(row);
  });

  if (wasFocusedOnBoard && visible.length) {
    const firstAction = flightRows.querySelector(".ops-btn");
    if (firstAction) {
      firstAction.focus({ preventScroll: true });
    }
  }
}

function setFilter(filter, focus = false) {
  activeFilter = filter;
  const buttons = Array.from(filterRow.querySelectorAll("button"));
  buttons.forEach((button) => {
    const active = button.dataset.filter === filter;
    button.setAttribute("aria-pressed", String(active));
    if (active && focus) {
      button.focus();
    }
  });
  renderBoard(true);
}

function buildClock() {
  clockFlaps.innerHTML = "";
  clockDigits = [];
  const groups = [0, 1];
  groups.forEach((groupIndex) => {
    [0, 1].forEach((digitIndex) => {
      const flap = makeFlap("0", true);
      clockDigits.push(flap);
      clockFlaps.append(flap);
      if (groupIndex === 0 && digitIndex === 1) {
        const colon = document.createElement("span");
        colon.className = "clock-colon";
        colon.textContent = ":";
        clockFlaps.append(colon);
      }
    });
  });
}

function updateClock(initial = false) {
  const now = new Date();
  const hours = pad(now.getHours());
  const minutes = pad(now.getMinutes());
  const time = `${hours}:${minutes}`;
  if (clockDigits) {
    const chars = Array.from(time);
    clockDigits.forEach((flap, index) => {
      setFlap(flap, chars[index], !initial);
    });
  }
  clockSeconds.textContent = pad(now.getSeconds());
  boardDate.textContent = now
    .toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })
    .toUpperCase();
  const spoken = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (spoken !== lastMinuteKey || initial) {
    srClock.textContent = `Local time ${spoken}`;
    lastMinuteKey = spoken;
  }
}

function updateStatuses() {
  const now = clockNow();
  let changed = false;
  flights = flights.map((flight) => {
    if (flight.status === "DEPARTED") {
      return flight;
    }
    const difference = timeToMinutes(flight.time) - now;
    let next = flight.status;
    if (difference < -2) {
      next = "DEPARTED";
    } else if (difference <= 12 && flight.status === "ON TIME") {
      next = "BOARDING";
    }
    if (next !== flight.status) {
      changed = true;
      return { ...flight, status: next };
    }
    return flight;
  });
  if (changed) {
    persistFlights();
    renderBoard(false);
  }
}

function addFlight(event) {
  event.preventDefault();
  showFormError("");

  const time = addTime.value.trim();
  const dest = escapePattern(addDest.value).trim().replace(/\s+/g, " ").toUpperCase();
  const code = escapePattern(addCode.value).trim().replace(/\s+/g, " ").toUpperCase();
  const gate = escapePattern(addGate.value).trim().toUpperCase();
  const status = STATUSES.includes(addStatus.value) ? addStatus.value : "ON TIME";

  if (!time) {
    showFormError("Enter a departure time in 24-hour form.", addTime);
    return;
  }
  if (dest.length < 2) {
    showFormError("Enter a destination of at least two letters.", addDest);
    return;
  }
  if (code.length < 3) {
    showFormError("Enter a flight number, for example AY 1331.", addCode);
    return;
  }
  if (flights.some((flight) => flight.code === code)) {
    showFormError(`${code} is already posted. Delay or remove that service first.`, addCode);
    return;
  }
  if (flights.length >= MAX_FLIGHTS) {
    showFormError(`The board holds ${MAX_FLIGHTS} services. Remove a flight before posting another.`, addCode);
    return;
  }

  flights.push({
    id: `flight-${Date.now()}`,
    time,
    dest: dest.slice(0, 11),
    code: code.slice(0, 7),
    gate: gate ? gate.slice(0, 2) : "--",
    status
  });
  flights.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  persistFlights();
  setFilter("ALL");
  addForm.reset();
  addTime.value = time;
  addStatus.value = status;
  showFormError("");
  announce(`${code} to ${dest} posted at ${time}.`);
  window.setTimeout(() => {
    const row = flightRows.querySelector(`[data-id="${flights.find((flight) => flight.code === code)?.id || ""}"]`);
    if (row) {
      row.scrollIntoView({ block: "nearest", behavior: reducedMotion.matches ? "auto" : "smooth" });
    }
  }, 80);
}

function handleBoardClick(event) {
  const button = event.target.closest(".ops-btn");
  if (!button) {
    return;
  }
  const row = button.closest(".flight-row");
  const flight = flights.find((item) => item.id === row?.dataset.id);
  if (!flight) {
    return;
  }
  if (button.dataset.act === "delay") {
    flight.time = minutesToTime(timeToMinutes(flight.time) + 5);
    flight.status = "DELAYED";
    flights.sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
    persistFlights();
    renderBoard(true);
    announce(`${flight.code} to ${flight.dest} delayed. New time ${flight.time}.`);
  }
  if (button.dataset.act === "remove") {
    flights = flights.filter((item) => item.id !== flight.id);
    persistFlights();
    renderBoard(true);
    announce(`${flight.code} removed from the board.`);
  }
}

function toggleSound() {
  soundOn = !soundOn;
  writeStored(STORAGE_SOUND, soundOn);
  setSoundUi();
  if (soundOn) {
    ensureAudio();
    click(1180, 0.03);
    window.setTimeout(thunk, 90);
    announce("Mechanical sound on.");
  } else {
    announce("Mechanical sound off.");
  }
}

filterRow.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-filter]");
  if (!button) {
    return;
  }
  setFilter(button.dataset.filter, false);
});

flightRows.addEventListener("click", handleBoardClick);
soundBtn.addEventListener("click", toggleSound);
addForm.addEventListener("submit", addFlight);

[addTime, addDest, addCode, addGate].forEach((input) => {
  input.addEventListener("input", () => {
    input.removeAttribute("aria-invalid");
    formError.hidden = true;
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    event.preventDefault();
    addDest.focus();
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updateClock(false);
    updateStatuses();
  }
});

buildClock();
updateClock(true);
setSoundUi();
renderBoard(true);
updateStatuses();
persistFlights();

clockTimer = window.setInterval(() => updateClock(false), 1000);
statusTimer = window.setInterval(updateStatuses, 60000);

window.addEventListener("beforeunload", () => {
  window.clearInterval(clockTimer);
  window.clearInterval(statusTimer);
  clearBoardTimers();
});
