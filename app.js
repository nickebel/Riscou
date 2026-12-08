(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const STORAGE = { profile: "riscou.profile.v1", rooms: "riscou.rooms.v1" };
  const COLORS = ["#252238", "#f05c78", "#ffbd35", "#36b99b", "#5b8def", "#9561db"];
  const WORDS = {
    "Variadas": ["abacaxi", "astronauta", "bicicleta", "castelo", "churrasco", "dinossauro", "elefante", "foguete", "guarda-chuva", "jacaré", "montanha-russa", "pipoca", "sorvete", "vulcão", "violão"],
    "Memes da internet": ["Nazaré confusa", "Doge", "Gato de botas", "tá pegando fogo", "Bora Bill", "Capivara", "calma calabreso", "reaction", "É sobre isso", "divo", "chorei"],
    "Jogos": ["Minecraft", "controle", "Pokémon", "Mario", "Among Us", "xadrez", "Roblox", "Sonic", "videogame", "Creeper"],
    "Desenhos e animes": ["Bob Esponja", "Pikachu", "Naruto", "Shrek", "Tom e Jerry", "Goku", "Stitch", "Luffy", "Scooby-Doo", "Mickey"],
    "Filmes e séries": ["Harry Potter", "Homem-Aranha", "Star Wars", "Barbie", "Wandinha", "Batman", "Divertida Mente", "Stranger Things", "Jurassic Park"],
    "Famosos": ["Anitta", "Neymar", "Lady Gaga", "Silvio Santos", "Taylor Swift", "Shrek", "Cristiano Ronaldo"],
    "Objetos e lugares": ["escova de dentes", "geladeira", "praia", "aeroporto", "elevador", "liquidificador", "biblioteca", "semáforo", "guarda-roupa"]
  };

  let profile = readJSON(STORAGE.profile, { name: "Visitante" });
  let rooms = readJSON(STORAGE.rooms, []);
  let currentRoom = null;
  let modalMode = "create";
  let timerId = null;
  let secondsLeft = 80;
  let currentWord = "";
  let currentColor = COLORS[0];
  let strokes = [];
  let activeStroke = null;
  let canvasContext = null;
  let gameScore = 0;

  function readJSON(key, fallback) {
    try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
    catch { return fallback; }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { showToast("Não foi possível salvar neste navegador."); }
  }

  function safeText(value, fallback = "") {
    return String(value ?? fallback).trim();
  }

  function cleanName(value) {
    const name = safeText(value).replace(/[<>]/g, "").slice(0, 18);
    return name || "Visitante";
  }

  function codeForRoom() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function persistRooms() { writeJSON(STORAGE.rooms, rooms.slice(-30)); }

  function syncProfile() {
    const initial = (profile.name || "V").charAt(0).toUpperCase();
    $("#sideName").textContent = profile.name;
    $("#topName").textContent = profile.name;
    $("#sideAvatar").textContent = initial;
    $("#topAvatar").textContent = initial;
  }

  function showView(name) {
    $$(".view").forEach((view) => view.classList.toggle("active", view.id === name + "View"));
    $$(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === name));
    const labels = { home: "Início", rooms: "Salas públicas", lobby: "Sala de espera", game: "Partida" };
    $("#pageLabel").textContent = labels[name] || "Riscou!";
    $("#sidebar").classList.remove("open");
    if (name === "rooms") renderPublicRooms();
    if (name === "lobby") renderLobby();
    if (name === "game") setupCanvas();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timeout);
    showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function openModal(mode) {
    modalMode = mode;
    const createForm = $("#createForm");
    const joinForm = $("#joinForm");
    const profileForm = $("#profileForm");
    createForm.hidden = mode !== "create";
    joinForm.hidden = mode !== "join";
    profileForm.hidden = mode !== "profile";
    $("#modalFeedback").textContent = "";
    $("#modalDescription").hidden = mode === "profile";
    const settings = {
      create: ["Criar uma sala", "Prepare a partida e convide quem você quiser.", "✎", "VAMOS JOGAR?"],
      join: ["Entrar com código", "Digite o código de uma sala para entrar.", "⌗", "SEU CONVITE"],
      profile: ["Seu perfil", "Escolha como seus amigos vão ver você.", "☺", "QUEM VAI JOGAR?"]
    }[mode];
    $("#modalTitle").textContent = settings[0];
    $("#modalDescription").textContent = settings[1];
    $("#modalSticker").textContent = settings[2];
    $("#modalEyebrow").textContent = settings[3];
    if (mode === "profile") $("#profileName").value = profile.name || "";
    if (mode === "join") {
      $("#joinCode").value = "";
      $("#joinName").value = profile.name || "";
    }
    $("#modalBackdrop").hidden = false;
    document.body.style.overflow = "hidden";
    const focusTarget = mode === "create" ? $("#roomName") : mode === "join" ? $("#joinCode") : $("#profileName");
    setTimeout(() => focusTarget.focus(), 50);
  }

  function closeModal() {
    $("#modalBackdrop").hidden = true;
    document.body.style.overflow = "";
  }

  function createRoom({ quick = false } = {}) {
    const name = safeText($("#roomName").value, "Sala da galera").slice(0, 24);
    const room = {
      id: codeForRoom(),
      name: name || "Sala da galera",
      category: $("#category").value,
      rounds: Number($("#rounds").value),
      time: Number($("#drawTime").value),
      isPrivate: $("#privateRoom").checked,
      host: profile.name,
      players: [{ name: profile.name, score: 0, host: true }],
      createdAt: Date.now()
    };
    rooms = rooms.filter((item) => item.id !== room.id);
    rooms.push(room);
    persistRooms();
    currentRoom = room;
    closeModal();
    showView("lobby");
    if (quick) showToast("Sala rápida criada! Convide a galera pelo código.");
  }

  function findRoom(code) {
    return rooms.find((room) => room.id.toUpperCase() === code.toUpperCase());
  }

  function joinRoom(code, guestName) {
    const room = findRoom(code);
    if (!room) {
      $("#modalFeedback").textContent = "Não encontramos essa sala neste navegador. Confira o código.";
      return;
    }
    const playerName = cleanName(guestName || profile.name);
    if (!room.players.some((player) => player.name.toLowerCase() === playerName.toLowerCase())) {
      room.players.push({ name: playerName, score: 0, host: false });
      room.players = room.players.slice(0, 8);
    }
    profile.name = playerName;
    writeJSON(STORAGE.profile, profile);
    syncProfile();
    currentRoom = room;
    persistRooms();
    closeModal();
    showView("lobby");
    showToast("Você entrou na sala!");
  }

  function renderLobby() {
    if (!currentRoom) return showView("home");
    $("#lobbyTitle").textContent = currentRoom.name;
    $("#roomCode").textContent = currentRoom.id;
    $("#playerCount").textContent = currentRoom.players.length + "/8";
    $("#lobbyCategory").textContent = currentRoom.category;
    $("#lobbyRounds").textContent = currentRoom.rounds + " rodadas";
    $("#lobbyTime").textContent = currentRoom.time + " segundos";
    $("#lobbyPrivacy").textContent = currentRoom.isPrivate ? "Privada" : "Pública";
    $("#lobbyStatusText").textContent = currentRoom.players.length > 1 ? "A galera está chegando..." : "Esperando a galera chegar...";
    $("#lobbyPlayers").replaceChildren();
    currentRoom.players.forEach((player, index) => {
      const item = document.createElement("div");
      item.className = "lobby-player";
      const avatar = document.createElement("span");
      avatar.className = "avatar " + ["avatar-yellow", "avatar-pink", "avatar-blue", "avatar-green", "avatar-orange"][index % 5];
      avatar.textContent = player.name.charAt(0).toUpperCase();
      const copy = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = player.name;
      const small = document.createElement("small");
      small.textContent = player.host ? "Anfitrião" : "Jogador";
      copy.append(strong, small);
      item.append(avatar, copy);
      $("#lobbyPlayers").append(item);
    });
  }

  function renderPublicRooms() {
    const query = safeText($("#roomSearch").value).toLowerCase();
    const visible = rooms.filter((room) => !room.isPrivate && room.name.toLowerCase().includes(query));
    const container = $("#roomList");
    container.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      const art = document.createElement("div"); art.className = "empty-illustration"; art.textContent = "◎";
      const heading = document.createElement("h3"); heading.textContent = query ? "Nenhuma sala encontrada" : "Nenhuma sala por aqui ainda";
      const paragraph = document.createElement("p"); paragraph.textContent = query ? "Tente buscar por outro nome." : "Seja o primeiro a abrir as portas.";
      const button = document.createElement("button"); button.className = "button button-primary"; button.dataset.action = "create"; button.textContent = "Criar uma sala";
      empty.append(art, heading, paragraph, button);
      container.append(empty);
      return;
    }
    visible.forEach((room) => {
      const card = document.createElement("article"); card.className = "room-card";
      const icon = document.createElement("div"); icon.className = "room-card-icon"; icon.textContent = "✎";
      const copy = document.createElement("div"); copy.className = "room-card-copy";
      const title = document.createElement("strong"); title.textContent = room.name;
      const details = document.createElement("p"); details.textContent = room.players.length + "/8 jogadores · " + room.category + " · " + room.rounds + " rodadas";
      copy.append(title, details);
      const button = document.createElement("button"); button.className = "button button-secondary button-small"; button.dataset.action = "join-room"; button.dataset.code = room.id; button.textContent = "Entrar";
      card.append(icon, copy, button); container.append(card);
    });
  }

  function startGame() {
    if (!currentRoom) return;
    const list = WORDS[currentRoom.category] || WORDS["Variadas"];
    currentWord = list[Math.floor(Math.random() * list.length)];
    gameScore = 0;
    secondsLeft = currentRoom.time;
    strokes = [];
    $("#wordDisplay").textContent = currentWord;
    $("#wordHint").textContent = "Desenhe: " + currentWord.length + " letras";
    $("#roundLabel").textContent = "1/" + currentRoom.rounds;
    $("#gameHeading").textContent = "Hora de rabiscar!";
    $("#timer").textContent = formatTime(secondsLeft);
    $("#chatMessages").replaceChildren();
    addChatSystem("Você está desenhando. Os palpites aparecem aqui.");
    showView("game");
    startTimer();
    updateScoreboard();
  }

  function formatTime(seconds) {
    return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }

  function startTimer() {
    clearInterval(timerId);
    timerId = setInterval(() => {
      secondsLeft -= 1;
      $("#timer").textContent = formatTime(Math.max(0, secondsLeft));
      if (secondsLeft <= 10) $("#timer").style.color = "#d95972";
      if (secondsLeft <= 0) {
        clearInterval(timerId);
        $("#gameHeading").textContent = "Tempo esgotado!";
        addChatSystem("Fim do tempo! A palavra era: " + currentWord + ".");
        showToast("Fim de rodada! A palavra era " + currentWord + ".");
      }
    }, 1000);
  }

  function normalize(value) {
    return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function addChatSystem(message) {
    const item = document.createElement("div"); item.className = "chat-system"; item.textContent = message;
    $("#chatMessages").append(item);
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
  }

  function addChatMessage(name, message, correct = false) {
    const item = document.createElement("div"); item.className = "chat-message" + (correct ? " correct" : "");
    const strong = document.createElement("strong"); strong.textContent = name + ":";
    const span = document.createElement("span"); span.textContent = message;
    item.append(strong, span);
    $("#chatMessages").append(item);
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
  }

  function updateScoreboard() {
    const target = $("#scoreboardPlayers");
    target.replaceChildren();
    (currentRoom?.players || [{ name: profile.name, score: gameScore }]).forEach((player, index) => {
      const row = document.createElement("div"); row.className = "score-row";
      const avatar = document.createElement("span"); avatar.className = "avatar " + ["avatar-yellow", "avatar-pink", "avatar-blue"][index % 3]; avatar.textContent = player.name[0].toUpperCase();
      const name = document.createElement("span"); name.textContent = player.name;
      const score = document.createElement("strong"); score.textContent = (player.name === profile.name ? gameScore : player.score || 0) + " pts";
      row.append(avatar, name, score); target.append(row);
    });
  }

  function setupCanvas() {
    const canvas = $("#drawingCanvas");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = window.devicePixelRatio || 1;
    const old = strokes;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    canvasContext = canvas.getContext("2d");
    canvasContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    canvasContext.lineCap = "round";
    canvasContext.lineJoin = "round";
    strokes = old;
    redrawCanvas();
  }

  function drawStroke(context, stroke) {
    if (!stroke.points.length) return;
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.width;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(stroke.points[0].x, stroke.points[0].y);
    if (stroke.points.length === 1) {
      context.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
    } else {
      stroke.points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    }
    context.stroke();
  }

  function redrawCanvas() {
    if (!canvasContext) return;
    const canvas = $("#drawingCanvas");
    const rect = canvas.getBoundingClientRect();
    canvasContext.clearRect(0, 0, rect.width, rect.height);
    strokes.forEach((stroke) => drawStroke(canvasContext, stroke));
    if (activeStroke) drawStroke(canvasContext, activeStroke);
  }

  function canvasPoint(event) {
    const rect = $("#drawingCanvas").getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function bindCanvas() {
    const canvas = $("#drawingCanvas");
    canvas.addEventListener("pointerdown", (event) => {
      if (!$("#gameView").classList.contains("active") || secondsLeft <= 0) return;
      canvas.setPointerCapture(event.pointerId);
      activeStroke = { color: currentColor, width: 4, points: [canvasPoint(event)] };
      redrawCanvas();
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!activeStroke) return;
      activeStroke.points.push(canvasPoint(event));
      redrawCanvas();
    });
    const finish = () => {
      if (!activeStroke) return;
      strokes.push(activeStroke);
      activeStroke = null;
      redrawCanvas();
    };
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
  }

  function handleGuess(event) {
    event.preventDefault();
    const input = $("#guessInput");
    const guess = safeText(input.value);
    if (!guess) return;
    if (secondsLeft <= 0) { addChatSystem("A rodada já terminou."); input.value = ""; return; }
    if (normalize(guess) === normalize(currentWord)) {
      gameScore += Math.max(10, secondsLeft);
      $("#gameHeading").textContent = "Mandou bem no palpite!";
      addChatMessage(profile.name, "acertou a palavra! +" + Math.max(10, secondsLeft) + " pontos", true);
      addChatSystem("Você acertou! Nesta demonstração, o ponto é seu.");
      clearInterval(timerId);
      secondsLeft = 0;
      $("#timer").textContent = "00:00";
      updateScoreboard();
      showToast("Acertou! +" + gameScore + " pontos.");
    } else {
      addChatMessage(profile.name, guess);
    }
    input.value = "";
    input.focus();
  }

  function copyRoomCode() {
    if (!currentRoom) return;
    const code = currentRoom.id;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(() => showToast("Código copiado: " + code)).catch(() => showToast("Código da sala: " + code));
    else showToast("Código da sala: " + code);
  }

  document.addEventListener("click", (event) => {
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) { showView(viewButton.dataset.view); return; }
    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;
    const action = actionButton.dataset.action;
    if (action === "create") openModal("create");
    if (action === "join") openModal("join");
    if (action === "profile") openModal("profile");
    if (action === "close-modal") closeModal();
    if (action === "quick-play") {
      $("#roomName").value = "Partida rápida";
      $("#privateRoom").checked = false;
      createRoom({ quick: true });
    }
    if (action === "menu") $("#sidebar").classList.toggle("open");
    if (action === "copy-code") copyRoomCode();
    if (action === "leave-lobby") { currentRoom = null; showView("home"); }
    if (action === "start-game") startGame();
    if (action === "leave-game") { clearInterval(timerId); showView("lobby"); }
    if (action === "clear-canvas") { strokes = []; activeStroke = null; redrawCanvas(); }
    if (action === "undo") { strokes.pop(); redrawCanvas(); }
    if (action === "join-room") {
      const room = findRoom(actionButton.dataset.code);
      if (room) { currentRoom = room; if (!room.players.some((player) => player.name === profile.name)) room.players.push({ name: profile.name, score: 0 }); persistRooms(); showView("lobby"); }
    }
  });

  $("#createForm").addEventListener("submit", (event) => { event.preventDefault(); createRoom(); });
  $("#joinForm").addEventListener("submit", (event) => { event.preventDefault(); joinRoom($("#joinCode").value.trim().toUpperCase(), $("#joinName").value); });
  $("#profileForm").addEventListener("submit", (event) => {
    event.preventDefault();
    profile.name = cleanName($("#profileName").value);
    writeJSON(STORAGE.profile, profile);
    syncProfile();
    closeModal();
    if (currentRoom?.players?.length) {
      const own = currentRoom.players.find((player) => player.host);
      if (own && own.name !== profile.name) own.name = profile.name;
      persistRooms();
      renderLobby();
    }
    showToast("Perfil atualizado. Oi, " + profile.name + "!");
  });
  $("#modalBackdrop").addEventListener("click", (event) => { if (event.target === $("#modalBackdrop")) closeModal(); });
  $("#roomSearch").addEventListener("input", renderPublicRooms);
  $("#guessForm").addEventListener("submit", handleGuess);
  $("#joinCode").addEventListener("input", (event) => { event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
  $("#colorTools").addEventListener("click", (event) => {
    const button = event.target.closest("[data-color]");
    if (!button) return;
    currentColor = button.dataset.color;
    $$(".color-dot").forEach((dot) => dot.classList.toggle("selected", dot === button));
  });
  bindCanvas();
  window.addEventListener("resize", () => { if ($("#gameView").classList.contains("active")) setupCanvas(); });
  window.addEventListener("keydown", (event) => { if (event.key === "Escape" && !$("#modalBackdrop").hidden) closeModal(); });

  syncProfile();
  renderPublicRooms();
})();