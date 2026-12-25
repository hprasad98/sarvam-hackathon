const $ = (id) => document.getElementById(id);
const player = new Audio();
let call; // { socket, stream, context, paused, startedAt, clock, lock }

const status = (word, detail = "") => {
  $("word").textContent = word;
  $("detail").textContent = detail;
  $("call").dataset.state = word.toLowerCase();
};
const show = (id) => {
  for (const view of ["start", "call", "end"]) $(view).hidden = view !== id;
};
const problem = (text) => {
  $("problem").textContent = text;
  $("problem").hidden = !text;
};
const resting = () => status("Quiet", "I'm here. Get on with it.");

function log(message) {
  const row = document.createElement("li");
  const words = document.createElement("q");
  const why = document.createElement("span");
  words.textContent = message.text;
  why.textContent = `${message.action === "quiet" ? "Stayed quiet" : "Spoke"}: ${message.why}`;
  row.className = message.action;
  row.append(words, why);
  $("log").prepend(row);
}

function silence() {
  player.pause();
  if (player.src) URL.revokeObjectURL(player.src);
  player.removeAttribute("src");
}

async function start(task) {
  problem("");
  $("go").disabled = true;
  const mine = {};
  try {
    mine.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    mine.context = new AudioContext({ sampleRate: 16000 });
    await mine.context.audioWorklet.addModule("/mic.js");
  } catch (error) {
    mine.stream?.getTracks().forEach((track) => track.stop());
    mine.context?.close();
    $("go").disabled = false;
    return problem(
      error.name === "NotAllowedError"
        ? "I need the microphone to hear you. Allow it in your browser and try again."
        : "I couldn't open the microphone. Check that one is connected and try again.",
    );
  }
  call = mine;
  mine.paused = false;
  mine.startedAt = Date.now();
  mine.socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/call`);
  mine.socket.binaryType = "arraybuffer";

  const mic = new AudioWorkletNode(mine.context, "mic");
  mic.port.onmessage = ({ data }) => {
    if (!mine.paused && mine.socket.readyState === WebSocket.OPEN) mine.socket.send(data);
  };
  mine.context.createMediaStreamSource(mine.stream).connect(mic);

  mine.socket.onopen = () => mine.socket.send(JSON.stringify({ type: "start", task }));
  mine.socket.onmessage = ({ data }) => receive(data);
  mine.socket.onclose = () => finish("Start another when you're ready.", "The call dropped.");
  mine.clock = setInterval(() => {
    const seconds = Math.floor((Date.now() - mine.startedAt) / 1000);
    $("clock").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, 500);
  navigator.wakeLock?.request("screen").then((lock) => (mine.lock = lock), () => {});

  $("log").replaceChildren();
  $("clock").textContent = "0:00";
  $("task-name").textContent = task;
  $("pause").textContent = "Pause listening";
  status("Calling", "Picking up…");
  show("call");
}

function receive(data) {
  if (data instanceof ArrayBuffer) {
    silence();
    player.src = URL.createObjectURL(new Blob([data], { type: "audio/mpeg" }));
    player.play().catch(played);
    return;
  }
  const message = JSON.parse(data);
  if (message.type === "say") status("Speaking", message.text);
  if (message.type === "partial") status("Hearing", message.text);
  if (message.type === "stop") {
    silence();
    if (!call?.paused) resting();
  }
  if (message.type === "heard") {
    log(message);
    if (message.action === "quiet") resting();
    else status("Thinking");
  }
  if (message.type === "error") {
    problem(message.message);
    setTimeout(() => problem(""), 6000);
  }
  if (message.type === "ended") {
    const goodbye = !player.paused && player.src;
    const text = message.minutes < 1 ? "You showed up. That counts." : `You stayed with it for ${message.minutes} minute${message.minutes === 1 ? "" : "s"}.`;
    if (goodbye) player.onended = () => finish(text);
    else finish(text);
    if (goodbye && call) call.socket.onclose = null;
  }
}

function played() {
  if (call?.socket.readyState === WebSocket.OPEN) call.socket.send(JSON.stringify({ type: "played" }));
  if (call && !call.paused) resting();
}

function finish(text, title = "Good work.") {
  if (!call) return;
  const old = call;
  call = undefined;
  clearInterval(old.clock);
  old.socket.onclose = null;
  old.socket.close();
  old.stream.getTracks().forEach((track) => track.stop());
  old.context.close();
  old.lock?.release();
  silence();
  player.onended = played;
  $("result-title").textContent = title;
  $("result").textContent = text;
  $("go").disabled = false;
  show("end");
}

player.onended = played;
$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const task = $("task").value.trim();
  if (task) start(task);
});
$("pause").addEventListener("click", () => {
  call.paused = !call.paused;
  silence();
  call.socket.send(JSON.stringify({ type: "pause", paused: call.paused }));
  $("pause").textContent = call.paused ? "Listen again" : "Pause listening";
  if (call.paused) status("Paused", "The microphone is off.");
  else resting();
  for (const track of call.stream.getTracks()) track.enabled = !call.paused;
});
$("hang-up").addEventListener("click", () => {
  if (call.socket.readyState === WebSocket.OPEN) call.socket.send(JSON.stringify({ type: "end" }));
  else finish("Start another when you're ready.", "The call ended.");
});
$("again").addEventListener("click", () => {
  show("start");
  $("task").select();
});
