(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const STORAGE = { profile: "riscou.profile.v1", rooms: "riscou.rooms.v1" };
  const COLORS = ["#1E1E2E", "#6C5CE7", "#0984E3", "#00B894", "#FDCB6E", "#FF7675", "#E84393", "#A29BFE", "#6AB04C", "#E17055", "#F39C12", "#74B9FF", "#8D6E63", "#636E72", "#FFFFFF", "#2D3436"];
  const BRUSH_SIZES = [2, 5, 9, 15];
  const TIMER_CIRCUMFERENCE = 138.23;
  const WORDS = {
    "Variadas": ["abacaxi", "astronauta", "bicicleta", "castelo", "churrasco", "dinossauro", "elefante", "foguete", "guarda-chuva", "jacaré", "montanha-russa", "pipoca", "sorvete", "vulcão", "violão"],
    "Memes da internet": ["Nazaré confusa", "Doge", "Gato de botas", "tá pegando fogo", "Bora Bill", "Capivara", "calma calabreso", "reaction", "É sobre isso", "divo", "chorei"],
    "Jogos": ["Minecraft", "controle", "Pokémon", "Mario", "Among Us", "xadrez", "Roblox", "Sonic", "videogame", "Creeper"],
    "Desenhos e animes": ["Bob Esponja", "Pikachu", "Naruto", "Shrek", "Tom e Jerry", "Goku", "Stitch", "Luffy", "Scooby-Doo", "Mickey"],
    "Filmes e séries": ["Harry Potter", "Homem-Aranha", "Star Wars", "Barbie", "Wandinha", "Batman", "Divertida Mente", "Stranger Things", "Jurassic Park"],
    "Famosos": ["Anitta", "Neymar", "Lady Gaga", "Silvio Santos", "Taylor Swift", "Cristiano Ronaldo"],
    "Objetos e lugares": ["escova de dentes", "geladeira", "praia", "aeroporto", "elevador", "liquidificador", "biblioteca", "semáforo", "guarda-roupa"]
  };
  const AVATAR_CLASSES = ["avatar-yellow", "avatar-pink", "avatar-blue", "avatar-green", "avatar-orange", "avatar-purple"];

  let profile = readJSON(STORAGE.profile, { name: "Visitante" });
  let rooms = readJSON(STORAGE.rooms, []);
  let currentRoom = null;
  let timerId = null;
  let secondsLeft = 80;
  let roundDuration = 80;
  let currentWord = "";
  let currentColor = COLORS[0];
  let brushSize = 5;
  let activeTool = "pen";
  let canvasFill = "#FFFFFF";
  let strokes = [];
  let activeStroke = null;
  let canvasContext = null;
  let gameScore = 0;
  let hasGuessed = false;
  let wordVisible = true;
  let chatMessageCount = 0;
  let drawerName = "Visitante";
  let roundNumber = 1;

  function readJSON(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      showToast("Não foi possível salvar neste navegador.");
    }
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
    for (let i = 0; i < 6; i += 1) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function persistRooms() {
    writeJSON(STORAGE.rooms, rooms.slice(-30));
  }

  function syncProfile() {
    const initial = (profile.name || "V").charAt(0).toUpperCase();
    $("#topName").textContent = profile.name;
    $("#topAvatar").textContent = initial;
  }

  function showView(name) {
    $$(".view").forEach((view) => view.classList.toggle("active", view.id === name + "View"));
    $$(".nav-link[data-view]").forEach((link) => link.classList.toggle("active", link.dataset.view === name));
    if (name === "rooms") renderPublicRooms();
    if (name === "home") renderFeaturedRooms();
    if (name === "lobby") renderLobby();
    if (name === "game") {
      updateScoreboard();
      window.setTimeout(setupCanvas, 40);
    }
    if (name !== "game") clearInterval(timerId);
    if (name === "game" && secondsLeft > 0) startTimer();
    if (window.matchMedia("(max-width: 650px)").matches) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 2500);
  }

  function openModal(mode) {
    $("#createForm").hidden = mode !== "create";
    $("#joinForm").hidden = mode !== "join";
    $("#profileForm").hidden = mode !== "profile";
    $("#modalFeedback").textContent = "";
    $("#modalDescription").hidden = mode === "profile";
    const settings = {
      create: ["Criar uma sala", "Prepare a partida e convide quem você quiser.", "✎", "VAMOS RABISCAR?"],
      join: ["Entrar com código", "Digite o código de convite que seu amigo compartilhou.", "⌗", "VOCÊ FOI CONVIDADO"],
      profile: ["Seu perfil", "Escolha como seus amigos vão chamar você.", "☺", "QUEM VAI JOGAR?"]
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
    window.setTimeout(() => focusTarget.focus(), 50);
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
      players: [{ name: profile.name, score: 0, host: true, guessed: false }],
      createdAt: Date.now()
    };
    rooms = rooms.filter((item) => item.id !== room.id);
    rooms.push(room);
    persistRooms();
    currentRoom = room;
    closeModal();
    showView("lobby");
    if (quick) showToast("Sala rápida criada! Compartilhe o código com a galera.");
  }

  function findRoom(code) {
    const safeCode = safeText(code).toUpperCase();
    return rooms.find((room) => room.id.toUpperCase() === safeCode);
  }

  function joinRoom(code, guestName) {
    const room = findRoom(code);
    if (!room) {
      $("#modalFeedback").textContent = "Não encontramos essa sala neste navegador. Confira o código.";
      return;
    }
    const playerName = cleanName(guestName || profile.name);
    const existingPlayer = room.players.find((player) => player.name.toLowerCase() === playerName.toLowerCase());
    if (!existingPlayer && room.players.length >= 8) {
      $("#modalFeedback").textContent = "Essa sala já está cheia. Escolha outra partida.";
      return;
    }
    if (!existingPlayer) room.players.push({ name: playerName, score: 0, host: false, guessed: false });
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
    if (!currentRoom) {
      showView("home");
      return;
    }
    $("#lobbyTitle").textContent = currentRoom.name;
    $("#roomCode").textContent = currentRoom.id;
    $("#playerCount").textContent = currentRoom.players.length + "/8";
    $("#lobbyCategory").textContent = currentRoom.category;
    $("#lobbyRounds").textContent = currentRoom.rounds + " rodadas";
    $("#lobbyTime").textContent = currentRoom.time + " segundos";
    $("#lobbyPrivacy").textContent = currentRoom.isPrivate ? "Privada" : "Pública";
    $("#lobbyStatusText").textContent = currentRoom.players.length > 1 ? "A galera está chegando. Já já começa!" : "Esperando a galera chegar...";
    const players = $("#lobbyPlayers");
    players.replaceChildren();

    currentRoom.players.slice(0, 8).forEach((player, index) => {
      const item = document.createElement("div");
      item.className = "lobby-player" + (player.host ? " is-host" : "");
      const avatar = document.createElement("span");
      avatar.className = "avatar " + AVATAR_CLASSES[index % AVATAR_CLASSES.length];
      avatar.textContent = player.name.charAt(0).toUpperCase();
      const copy = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = player.name;
      if (player.host) {
        const crown = document.createElement("span");
        crown.className = "host-crown";
        crown.textContent = " ♛";
        strong.append(crown);
      }
      const small = document.createElement("small");
      small.textContent = player.host ? "Anfitrião" : "Jogador";
      copy.append(strong, small);
      item.append(avatar, copy);
      players.append(item);
    });

    const emptySlots = Math.max(0, 8 - currentRoom.players.length);
    for (let index = 0; index < emptySlots; index += 1) {
      const slot = document.createElement("div");
      slot.className = "lobby-slot";
      const icon = document.createElement("span");
      icon.textContent = "+";
      const label = document.createElement("small");
      label.textContent = "Aguardando amigo...";
      slot.append(icon, label);
      players.append(slot);
    }
  }

  function makeEmptyState(container, headingText, detailText) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const art = document.createElement("img");
    art.className = "mascot-empty mascot-empty-large";
    art.src = "./assets/riscou-mascot-sticker.webp?v=2";
    art.alt = "Mascote lápis do Riscou convidando para criar uma sala";
    const heading = document.createElement("h3");
    heading.textContent = headingText;
    const paragraph = document.createElement("p");
    paragraph.textContent = detailText;
    const button = document.createElement("button");
    button.className = "button button-primary";
    button.dataset.action = "create";
    button.textContent = "Criar uma sala";
    empty.append(art, heading, paragraph, button);
    container.append(empty);
  }

  function renderPublicRooms() {
    const query = safeText($("#roomSearch")?.value).toLowerCase();
    const visible = rooms.filter((room) => !room.isPrivate && room.name.toLowerCase().includes(query));
    const container = $("#roomList");
    container.replaceChildren();
    if (!visible.length) {
      makeEmptyState(container, query ? "Nenhuma sala encontrada" : "Nenhuma sala por aqui ainda", query ? "Tente buscar por outro nome." : "Seja o primeiro a abrir as portas.");
      return;
    }
    visible.forEach((room) => {
      const card = document.createElement("article");
      card.className = "room-card";
      const icon = document.createElement("div");
      icon.className = "room-card-icon";
      icon.textContent = "✎";
      const copy = document.createElement("div");
      copy.className = "room-card-copy";
      const title = document.createElement("strong");
      title.textContent = room.name;
      const details = document.createElement("p");
      details.textContent = room.players.length + "/8 jogadores · " + room.category + " · " + room.rounds + " rodadas";
      copy.append(title, details);
      const button = document.createElement("button");
      button.className = "button button-secondary button-small";
      button.dataset.action = "join-room";
      button.dataset.code = room.id;
      button.textContent = "Entrar";
      card.append(icon, copy, button);
      container.append(card);
    });
  }

  function renderFeaturedRooms() {
    const container = $("#featuredRooms");
    if (!container) return;
    const featured = rooms.filter((room) => !room.isPrivate).slice(-2).reverse();
    container.replaceChildren();
    if (!featured.length) {
      const art = document.createElement("img");
      art.className = "mascot-empty";
      art.src = "./assets/riscou-mascot-sticker.webp?v=2";
      art.alt = "Mascote lápis do Riscou convidando para criar a primeira sala";
      const copy = document.createElement("div");
      copy.className = "empty-copy";
      const heading = document.createElement("strong");
      heading.textContent = "O quadro ainda está em branco.";
      const paragraph = document.createElement("p");
      paragraph.textContent = "Crie a primeira sala e chame a galera para rabiscar.";
      copy.append(heading, paragraph);
      const button = document.createElement("button");
      button.className = "button button-secondary button-small";
      button.dataset.action = "create";
      button.textContent = "Criar primeira sala ＋";
      container.append(art, copy, button);
      return;
    }
    featured.forEach((room) => {
      const card = document.createElement("article");
      card.className = "room-card featured-room-card";
      const icon = document.createElement("div");
      icon.className = "room-card-icon";
      icon.textContent = "✎";
      const copy = document.createElement("div");
      copy.className = "room-card-copy";
      const title = document.createElement("strong");
      title.textContent = room.name;
      const detail = document.createElement("p");
      detail.textContent = room.players.length + "/8 jogadores · " + room.category;
      copy.append(title, detail);
      const button = document.createElement("button");
      button.className = "button button-secondary button-small";
      button.dataset.action = "join-room";
      button.dataset.code = room.id;
      button.textContent = "Entrar";
      card.append(icon, copy, button);
      container.append(card);
    });
  }

  function updateSecretWordDisplay() {
    const display = $("#wordDisplay");
    const toggle = $("#wordToggle");
    if (wordVisible) {
      display.textContent = currentWord;
      toggle.textContent = "◉";
      toggle.setAttribute("aria-label", "Ocultar palavra");
      toggle.title = "Ocultar palavra";
      $("#wordHint").textContent = "Só quem desenha pode ver";
    } else {
      display.textContent = currentWord.replace(/[^ ]/g, "_");
      toggle.textContent = "◎";
      toggle.setAttribute("aria-label", "Revelar palavra");
      toggle.title = "Revelar palavra";
      $("#wordHint").textContent = currentWord.length + " caracteres • toque no olho para revelar";
    }
  }

  function startGame() {
    if (!currentRoom) return;
    const list = WORDS[currentRoom.category] || WORDS["Variadas"];
    currentWord = list[Math.floor(Math.random() * list.length)];
    gameScore = Number(currentRoom.players.find((player) => player.name === profile.name)?.score || 0);
    secondsLeft = currentRoom.time;
    roundDuration = currentRoom.time;
    roundNumber = 1;
    hasGuessed = false;
    wordVisible = true;
    drawerName = profile.name;
    canvasFill = "#FFFFFF";
    strokes = [];
    activeStroke = null;
    currentColor = COLORS[0];
    brushSize = 5;
    setActiveTool("pen");
    $(".color-dot").forEach((button, index) => button.classList.toggle("selected", index === 0));
    $(".size-button").forEach((button) => button.classList.toggle("selected", Number(button.dataset.size) === brushSize));
    $("#gameHeading").textContent = "Hora de rabiscar!";
    $("#roundLabel").textContent = "RODADA " + roundNumber + "/" + currentRoom.rounds;
    $("#timer").textContent = formatTime(secondsLeft);
    $("#timerCard").classList.remove("is-warning");
    $("#chatMessages").replaceChildren();
    chatMessageCount = 0;
    updateChatCount();
    updateSecretWordDisplay();
    $("#guessInput").value = "";
    $("#guessInput").disabled = false;
    $("#guessInput").placeholder = "Digite seu palpite...";
    addChatSystem("A partida começou. Mande seu palpite!");
    currentRoom.players.forEach((player) => { player.guessed = false; player.score = Number(player.score || 0); });
    showView("game");
    setupCanvas();
    startTimer();
    updateScoreboard();
  }

  function formatTime(seconds) {
    return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }

  function updateTimerUI() {
    $("#timer").textContent = formatTime(Math.max(0, secondsLeft));
    const ratio = roundDuration > 0 ? Math.max(0, secondsLeft / roundDuration) : 0;
    $("#timerProgress").style.strokeDashoffset = String(TIMER_CIRCUMFERENCE * (1 - ratio));
    $("#timerCard").classList.toggle("is-warning", secondsLeft <= 15);
  }

  function startTimer() {
    clearInterval(timerId);
    updateTimerUI();
    timerId = window.setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      updateTimerUI();
      if (secondsLeft <= 0) {
        clearInterval(timerId);
        $("#gameHeading").textContent = "Tempo esgotado!";
        $("#wordHint").textContent = "A palavra era: " + currentWord;
        addChatSystem("O tempo acabou! Fim desta rodada.");
        $("#guessInput").disabled = true;
        showToast("Fim da rodada! Boa, próxima!");
      }
    }, 1000);
  }

  function normalize(value) {
    return safeText(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  function editDistance(a, b) {
    const matrix = Array.from({ length: b.length + 1 }, (_, row) => [row]);
    for (let column = 0; column <= a.length; column += 1) matrix[0][column] = column;
    for (let row = 1; row <= b.length; row += 1) {
      for (let column = 1; column <= a.length; column += 1) {
        const cost = b[row - 1] === a[column - 1] ? 0 : 1;
        matrix[row][column] = Math.min(matrix[row - 1][column] + 1, matrix[row][column - 1] + 1, matrix[row - 1][column - 1] + cost);
      }
    }
    return matrix[b.length][a.length];
  }

  function isCloseGuess(guess) {
    const answer = normalize(currentWord);
    const candidate = normalize(guess);
    if (candidate.length < 3 || answer.length < 3) return false;
    if (candidate.includes(answer) || answer.includes(candidate)) return true;
    const similarity = 1 - editDistance(candidate, answer) / Math.max(candidate.length, answer.length);
    return similarity >= 0.68;
  }

  function updateChatCount() {
    $("#chatCount").textContent = String(chatMessageCount);
  }

  function addChatSystem(message) {
    const item = document.createElement("div");
    item.className = "chat-system";
    item.textContent = message;
    $("#chatMessages").append(item);
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
    chatMessageCount += 1;
    updateChatCount();
  }

  function addChatMessage(name, message, type = "wrong") {
    const item = document.createElement("div");
    item.className = "chat-message " + (type === "correct" ? "correct" : type === "near" ? "guess-near" : "guess-wrong");
    const strong = document.createElement("strong");
    strong.textContent = name;
    const span = document.createElement("span");
    span.textContent = message;
    item.append(strong, span);
    $("#chatMessages").append(item);
    $("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;
    chatMessageCount += 1;
    updateChatCount();
  }

  function updateScoreboard() {
    const target = $("#scoreboardPlayers");
    if (!target) return;
    target.replaceChildren();
    const players = currentRoom?.players?.length ? currentRoom.players : [{ name: profile.name, score: gameScore, host: true }];
    const sorted = [...players].sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
    sorted.forEach((player, index) => {
      const row = document.createElement("div");
      row.className = "score-row";
      const position = document.createElement("span");
      position.className = "score-position";
      position.textContent = String(index + 1).padStart(2, "0");
      const avatar = document.createElement("span");
      avatar.className = "avatar " + AVATAR_CLASSES[index % AVATAR_CLASSES.length];
      avatar.textContent = player.name.charAt(0).toUpperCase();
      const copy = document.createElement("span");
      copy.className = "score-player-copy";
      const name = document.createElement("span");
      name.className = "score-player-name";
      name.textContent = player.name;
      const score = document.createElement("small");
      score.className = "score-player-points";
      score.textContent = Number(player.score || 0) + " pts";
      copy.append(name, score);
      const status = document.createElement("span");
      status.className = "score-status" + (player.guessed ? " is-correct" : "");
      status.textContent = player.guessed ? "✓" : player.name === drawerName ? "✎" : "·";
      status.setAttribute("aria-label", player.guessed ? "Acertou" : player.name === drawerName ? "Desenhando" : "Jogando");
      row.append(position, avatar, copy, status);
      target.append(row);
    });
  }

  function setupCanvas() {
    const canvas = $("#drawingCanvas");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    canvasContext = canvas.getContext("2d");
    canvasContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    canvasContext.lineCap = "round";
    canvasContext.lineJoin = "round";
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
    canvasContext.fillStyle = canvasFill;
    canvasContext.fillRect(0, 0, rect.width, rect.height);
    strokes.forEach((stroke) => drawStroke(canvasContext, stroke));
    if (activeStroke) drawStroke(canvasContext, activeStroke);
  }

  function canvasPoint(event) {
    const rect = $("#drawingCanvas").getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function setActiveTool(tool) {
    activeTool = tool;
    $$(".tool-button[data-tool]").forEach((button) => button.classList.toggle("selected", button.dataset.tool === tool));
    if (tool === "eraser") showToast("Borracha selecionada");
    if (tool === "fill") showToast("Toque no quadro para preencher o fundo");
  }

  function useToolAtPoint(point) {
    if (activeTool === "fill") {
      canvasFill = currentColor;
      redrawCanvas();
      return true;
    }
    return false;
  }

  function bindCanvas() {
    const canvas = $("#drawingCanvas");
    canvas.addEventListener("pointerdown", (event) => {
      if (!$("#gameView").classList.contains("active") || secondsLeft <= 0) return;
      canvas.setPointerCapture(event.pointerId);
      const point = canvasPoint(event);
      if (useToolAtPoint(point)) return;
      const strokeColor = activeTool === "eraser" ? canvasFill : currentColor;
      activeStroke = { color: strokeColor, width: brushSize, points: [point] };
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
    canvas.addEventListener("lostpointercapture", finish);
  }

  function clearCanvas() {
    strokes = [];
    activeStroke = null;
    canvasFill = "#FFFFFF";
    redrawCanvas();
  }

  function undoStroke() {
    if (activeStroke) activeStroke = null;
    else strokes.pop();
    redrawCanvas();
  }

  function handleGuess(event) {
    event.preventDefault();
    const input = $("#guessInput");
    const guess = safeText(input.value);
    if (!guess) return;
    if (secondsLeft <= 0 || hasGuessed) {
      addChatSystem(hasGuessed ? "Você já acertou esta rodada!" : "A rodada já terminou.");
      input.value = "";
      return;
    }
    if (normalize(guess) === normalize(currentWord)) {
      const earned = Math.max(10, secondsLeft);
      gameScore += earned;
      hasGuessed = true;
      const ownPlayer = currentRoom?.players?.find((player) => player.name === profile.name);
      if (ownPlayer) {
        ownPlayer.score = gameScore;
        ownPlayer.guessed = true;
        persistRooms();
      }
      $("#gameHeading").textContent = "Mandou bem no palpite!";
      addChatMessage(profile.name, "acertou a palavra! +" + earned + " pontos", "correct");
      clearInterval(timerId);
      secondsLeft = 0;
      updateTimerUI();
      $("#guessInput").disabled = true;
      $("#guessInput").placeholder = "Você acertou! Aguarde a próxima rodada.";
      updateScoreboard();
      showToast("Acertou! +" + earned + " pontos.");
    } else if (isCloseGuess(guess)) {
      addChatMessage(profile.name, guess + " — tá quase!", "near");
    } else {
      addChatMessage(profile.name, guess, "wrong");
    }
    input.value = "";
    if (!hasGuessed && secondsLeft > 0) input.focus();
  }

  function copyRoomCode() {
    if (!currentRoom) return;
    const code = currentRoom.id;
    const button = $("#copyCodeButton");
    const showCopied = () => {
      showToast("Código copiado: " + code);
      if (button) {
        const original = button.innerHTML;
        button.textContent = "Copiado! ✓";
        button.classList.add("copied");
        window.setTimeout(() => {
          button.innerHTML = original;
          button.classList.remove("copied");
        }, 1800);
      }
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(showCopied).catch(() => showToast("Código da sala: " + code));
    } else {
      showToast("Código da sala: " + code);
    }
  }

  function toggleSecretWord() {
    wordVisible = !wordVisible;
    updateSecretWordDisplay();
  }

  document.addEventListener("click", (event) => {
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) {
      event.preventDefault();
      showView(viewButton.dataset.view);
      return;
    }
    const actionButton = event.target.closest("[data-action]");
    if (actionButton) {
      const action = actionButton.dataset.action;
      if (action === "create") openModal("create");
      if (action === "join") openModal("join");
      if (action === "profile") openModal("profile");
      if (action === "close-modal") closeModal();
      if (action === "quick-play") {
        $("#roomName").value = "Partida rápida";
        $("#privateRoom").checked = false;
        createRoom({ quick: true });
        $("#roomName").value = "Sala da galera";
        $("#privateRoom").checked = true;
      }
      if (action === "copy-code") copyRoomCode();
      if (action === "leave-lobby") {
        currentRoom = null;
        showView("home");
      }
      if (action === "start-game") startGame();
      if (action === "leave-game") {
        clearInterval(timerId);
        showView("lobby");
      }
      if (action === "clear-canvas") clearCanvas();
      if (action === "undo") undoStroke();
      if (action === "join-room") {
        const room = findRoom(actionButton.dataset.code);
        if (room) joinRoom(room.id, profile.name);
      }
      if (action === "toggle-word") toggleSecretWord();
    }

    const toolButton = event.target.closest("[data-tool]");
    if (toolButton) setActiveTool(toolButton.dataset.tool);
    const sizeButton = event.target.closest("[data-size]");
    if (sizeButton) {
      brushSize = Number(sizeButton.dataset.size);
      $$(".size-button").forEach((button) => button.classList.toggle("selected", button === sizeButton));
      setActiveTool("pen");
    }
    const colorButton = event.target.closest("[data-color]");
    if (colorButton) {
      currentColor = colorButton.dataset.color;
      $$(".color-dot").forEach((button) => button.classList.toggle("selected", button === colorButton));
      if (activeTool === "eraser") setActiveTool("pen");
    }
  });

  $("#createForm").addEventListener("submit", (event) => {
    event.preventDefault();
    createRoom();
  });
  $("#joinForm").addEventListener("submit", (event) => {
    event.preventDefault();
    joinRoom($("#joinCode").value.trim().toUpperCase(), $("#joinName").value);
  });
  $("#profileForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const oldName = profile.name;
    profile.name = cleanName($("#profileName").value);
    writeJSON(STORAGE.profile, profile);
    syncProfile();
    closeModal();
    if (currentRoom?.players?.length) {
      const own = currentRoom.players.find((player) => player.name === oldName);
      if (own) own.name = profile.name;
      if (drawerName === oldName) drawerName = profile.name;
      persistRooms();
      renderLobby();
      updateScoreboard();
    }
    showToast("Perfil atualizado. Oi, " + profile.name + "!");
  });
  $("#modalBackdrop").addEventListener("click", (event) => {
    if (event.target === $("#modalBackdrop")) closeModal();
  });
  $("#roomSearch").addEventListener("input", renderPublicRooms);
  $("#guessForm").addEventListener("submit", handleGuess);
  $("#joinCode").addEventListener("input", (event) => {
    event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  });
  $("#colorTools").addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") event.preventDefault();
  });
  window.addEventListener("resize", () => {
    if ($("#gameView").classList.contains("active")) setupCanvas();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("#modalBackdrop").hidden) closeModal();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && $("#gameView").classList.contains("active")) {
      event.preventDefault();
      undoStroke();
    }
  });

  bindCanvas();
  syncProfile();
  renderPublicRooms();
  renderFeaturedRooms();
})();