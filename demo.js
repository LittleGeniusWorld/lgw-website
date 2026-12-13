"use strict";

const byId = (id) => document.getElementById(id);
const language = byId("demo-language");
const question = byId("question");
const answers = byId("answers");
const feedback = byId("feedback");
const audioStatus = byId("audio-status");
const messages = {
  ms: {
    title: "Demo percuma: Kira haiwan",
    question: "Berapa ekor arnab?",
    listen: "Dengar soalan",
    next: "Soalan baharu",
    settings: "Tetapan audio",
    volume: "Kelantangan",
    voice: "Narasi peranti (pratonton)",
    animals: "Rakaman haiwan",
    feedback: "Bunyi maklum balas",
    animalTitle: "Dengar bunyi haiwan",
    credits: "Kredit audio",
    correct: ["Wah, betul! Pandai kira!", "Syabas! Awak berjaya!", "Bagus! Tepat sekali!"],
    retry: ["Tak mengapa, cuba lagi ya.", "Jom kira arnab satu demi satu."],
    noVoice: "Suara Bahasa Melayu luar talian tiada pada peranti ini. Soalan masih boleh dibaca.",
    muted: "Hidupkan narasi peranti dalam tetapan audio.",
    audioError: "Audio tidak dapat dimainkan. Cuba tekan butang sekali lagi.",
  },
  en: {
    title: "Free demo: Count the animals",
    question: "How many rabbits can you count?",
    listen: "Hear the question",
    next: "New question",
    settings: "Audio settings",
    volume: "Volume",
    voice: "Device narration (preview)",
    animals: "Animal recordings",
    feedback: "Feedback sounds",
    animalTitle: "Listen to the animals",
    credits: "Audio credits",
    correct: ["You got it! Great counting!", "Well done! You did it!", "Great job! That's right!"],
    retry: ["That's okay. Try again!", "Let's count the rabbits one by one."],
    noVoice: "There is no offline English voice on this device. You can still read the question.",
    muted: "Turn on device narration in audio settings.",
    audioError: "The audio could not play. Try pressing the button again.",
  },
};

const recordings = [
  { ms: "🐱 Kucing", en: "🐱 Cat", file: "./assets/cat.mp3" },
  { ms: "🐄 Lembu", en: "🐄 Cow", file: "./assets/cow.mp3" },
];
const settings = {
  voice: { enabled: false, volume: 0.7 },
  animals: { enabled: true, volume: 0.55 },
  feedback: { enabled: true, volume: 0.45 },
};
const voiceEngine = window.speechSynthesis;
const player = new Audio();
let activeChannel;
let playbackId = 0;
let count;
let options;
let solved;
let response;
let correctIndex = 0;
let retryIndex = 0;

function copy() {
  return messages[language.value];
}

function stopAudio() {
  playbackId++;
  voiceEngine?.cancel();
  player.pause();
  activeChannel = undefined;
}

function playFile(channel, source) {
  stopAudio();
  if (!settings[channel].enabled || settings[channel].volume === 0) return;
  activeChannel = channel;
  player.src = source;
  player.volume = settings[channel].volume;
  const id = playbackId;
  player.play().catch(() => {
    if (id === playbackId) audioStatus.textContent = copy().audioError;
  });
}

function speak(text) {
  const voice = voiceEngine?.getVoices().find(
    (candidate) => candidate.localService && candidate.lang.toLowerCase().split(/[-_]/)[0] === language.value,
  );
  if (!voice) {
    audioStatus.textContent = copy().noVoice;
    return false;
  }
  stopAudio();
  activeChannel = "voice";
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.9;
  utterance.volume = settings.voice.volume;
  const id = playbackId;
  utterance.onerror = () => {
    if (id === playbackId) audioStatus.textContent = copy().audioError;
  };
  voiceEngine.speak(utterance);
  return true;
}

function renderSettings() {
  const panel = byId("sound-controls");
  panel.replaceChildren();
  for (const [channel, setting] of Object.entries(settings)) {
    const row = document.createElement("div");
    row.className = "sound-row";
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = setting.enabled;
    toggle.onchange = () => {
      setting.enabled = toggle.checked;
      audioStatus.textContent = "";
      if (!setting.enabled && activeChannel === channel) stopAudio();
    };
    const toggleLabel = document.createElement("label");
    toggleLabel.append(toggle, " " + copy()[channel]);
    const volume = document.createElement("input");
    volume.type = "range";
    volume.min = 0;
    volume.max = 100;
    volume.value = Math.round(setting.volume * 100);
    volume.oninput = () => {
      setting.volume = Number(volume.value) / 100;
      if (activeChannel !== channel) return;
      if (channel === "voice" || setting.volume === 0) stopAudio();
      else player.volume = setting.volume;
    };
    const volumeLabel = document.createElement("label");
    volumeLabel.append(copy()[channel] + " · " + copy().volume + " ", volume);
    row.append(toggleLabel, volumeLabel);
    panel.append(row);
  }
}

function renderAnimals() {
  const panel = byId("animals");
  panel.replaceChildren();
  for (const recording of recordings) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = recording[language.value];
    button.onclick = () => {
      audioStatus.textContent = "";
      if (settings.animals.enabled) playFile("animals", recording.file);
    };
    panel.append(button);
  }
}

function renderRound() {
  question.textContent = copy().question + " " + "🐰 ".repeat(count);
  feedback.textContent = response ? copy()[response.type][response.index] : "";
  answers.replaceChildren();
  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option;
    button.disabled = solved;
    button.onclick = () => {
      const correct = option === count;
      const type = correct ? "correct" : "retry";
      const index = (correct ? correctIndex++ : retryIndex++) % copy()[type].length;
      response = { type, index };
      feedback.textContent = copy()[type][index];
      if (correct) {
        solved = true;
        for (const answer of answers.children) answer.disabled = true;
        byId("next").focus();
      }
      audioStatus.textContent = "";
      if (settings.voice.enabled && settings.voice.volume > 0 && speak(feedback.textContent)) return;
      if (settings.feedback.enabled) playFile("feedback", "./assets/" + type + ".wav");
    };
    answers.append(button);
  }
}

function newRound() {
  stopAudio();
  audioStatus.textContent = "";
  const previous = count;
  do count = 1 + Math.floor(Math.random() * 5);
  while (count === previous);
  options = [count];
  const distractors = [1, 2, 3, 4, 5, 6].filter((value) => value !== count);
  while (options.length < 3) {
    options.push(distractors.splice(Math.floor(Math.random() * distractors.length), 1)[0]);
  }
  options.sort((a, b) => a - b);
  solved = false;
  response = undefined;
  renderRound();
}

function renderLanguage() {
  stopAudio();
  audioStatus.textContent = "";
  byId("demo").lang = language.value;
  byId("demo-title").textContent = copy().title;
  byId("sound-label").textContent = copy().settings;
  byId("listen").textContent = copy().listen;
  byId("next").textContent = copy().next;
  byId("animal-title").textContent = copy().animalTitle;
  byId("credits").textContent = copy().credits;
  renderSettings();
  renderAnimals();
  renderRound();
}

byId("listen").onclick = () => {
  audioStatus.textContent = "";
  if (!settings.voice.enabled) audioStatus.textContent = copy().muted;
  else if (settings.voice.volume > 0) speak(copy().question);
};
byId("next").onclick = newRound;
language.onchange = renderLanguage;
window.addEventListener("pagehide", stopAudio);
newRound();
renderLanguage();
