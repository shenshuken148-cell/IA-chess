// VARIABLES GLOBALES
var board = null;
var game = new Chess();
var peer = new Peer();
var conn = null;
var myPeerId = "";
var myName = "";
var gameMode = 'local';
var myColor = 'w';
var myElo = 1200;
var myTime = 600;
var opponentTime = 600;
var timerInterval = null;
var eloRange = 'inf';
var stockfish = null;
var botLevel = 1;

// 1. CONEXIÓN INICIAL CON PEERJS
peer.on('open', (id) => {
    myPeerId = id;
    console.log('Tu ID de Guerrero es: ' + id);
});

// ESCUCHAR CUANDO ALGUIEN SE CONECTA A TI (Eres el Host)
peer.on('connection', (connection) => {
    conn = connection;
    configurarConexion();
    gameMode = 'online';
    myColor = 'w';
    showGame();
    if (board) {
        board.orientation('white');
    }
    alert("¡Un oponente se ha unido al duelo!");
    iniciarPartidaOnline();
});

// 2. ENTRADA DEL JUEGO
function enterLobby() {
    const input = document.getElementById('login-username');
    if (!input || input.value.trim() === "") {
        alert("Identificaos, caballero");
        return;
    }

    myName = input.value.trim();
    
    // Cambiar vista a lobby
    const loginOverlay = document.getElementById('login-overlay');
    const lobbyScreen = document.getElementById('lobby-screen');
    if (loginOverlay) loginOverlay.style.display = 'none';
    if (lobbyScreen) lobbyScreen.style.display = 'flex';

    // Actualizar nombre en el lobby (si existen los elementos)
    const displayNameEl = document.getElementById('lobby-display-name');
    if (displayNameEl) displayNameEl.innerText = "🏰 " + myName;
    const myEloEl = document.getElementById('my-elo');
    if (myEloEl) myEloEl.innerText = myElo;
}

// 3. CONFIGURACIÓN DEL TABLERO
function initBoard() {
    var config = {
        draggable: true,
        position: 'start',
        onDragStart: onDragStart,
        onDrop: onDrop,
        pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
    };
    board = Chessboard('myBoard', config);
    $(window).resize(board.resize);
}

function onDragStart(source, piece, position, orientation) {
    if (game.game_over()) return false;
    
    // Solo mover piezas propias en modo online
    if (gameMode === 'online') {
        if ((myColor === 'w' && piece.search(/^b/) !== -1) ||
            (myColor === 'b' && piece.search(/^w/) !== -1)) {
            return false;
        }
    }
}

// 1. FUNCIÓN PARA SALIR AL LOBBY
function exitToLobby() {
    if (confirm("¿Seguro que quieres abandonar la partida?")) {
        const gs = document.getElementById('game-screen');
        const lobby = document.getElementById('lobby-screen');
        if (gs) gs.style.display = 'none';
        if (lobby) lobby.style.display = 'block';
        try { game.reset(); } catch (e) {}
        try { if (board) board.clear(); } catch (e) {}
        gameMode = 'local';
    }
}

// CORRECCIÓN DE ONDROP PARA STOCKFISH
function onDrop(source, target) {
    var move = game.move({
        from: source,
        to: target,
        promotion: 'q'
    });

    if (move === null) return 'snapback';

    updateStatus();

    // Lógica para el Bot
    if (gameMode === 'ai' && !game.game_over()) {
        console.log("Enviando posición a Stockfish...");

        // 1. Mostrar que la IA está pensando
        const thinkingInd = document.getElementById('thinking-indicator');
        if (thinkingInd) thinkingInd.style.display = 'inline';

        if (!stockfish) initStockfish();

        if (stockfish) {
            try {
                stockfish.postMessage('position fen ' + game.fen());

                // 2. OPTIMIZACIÓN NIVEL 20: Limitar por tiempo para evitar congelación
                if (botLevel >= 20) {
                    // Profundidad máx 20 pero responder en 2 segundos
                    stockfish.postMessage('go depth 20 movetime 2000');
                } else {
                    // Niveles bajos: solo profundidad
                    let depth = Math.max(1, parseInt(botLevel) || 1);
                    stockfish.postMessage('go depth ' + depth);
                }
            } catch (e) {
                console.error('Error enviando mensaje a Stockfish:', e);
            }
        } else {
            // Fallback: pedir movimiento al servidor
            fetch('/api/stockfish/move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fen: game.fen(), level: botLevel })
            }).then(r => r.json()).then(data => {
                // Ocultar indicador
                const thinkingInd = document.getElementById('thinking-indicator');
                if (thinkingInd) thinkingInd.style.display = 'none';
                
                if (data && data.bestmove) {
                    try {
                        game.move({ from: data.bestmove.substring(0,2), to: data.bestmove.substring(2,4), promotion: 'q' });
                        if (board) board.position(game.fen());
                        updateStatus();
                    } catch (e) { console.error('Error aplicando movimiento del servidor', e); }
                } else {
                    console.error('Respuesta inválida del servidor Stockfish', data);
                }
            }).catch(err => console.error('Error llamando al endpoint /api/stockfish/move', err));
        }
    } 
    else if (conn && conn.open) {
        conn.send({ type: 'move', move: move });
    }
}

// STOCKFISH IN-BROWSER (Worker)
function initStockfish() {
    try {
        stockfish = new Worker('/stockfish.js');
    } catch (e) {
        console.error('No se pudo crear Worker de Stockfish localmente', e);
        stockfish = null;
        return;
    }

    stockfish.onmessage = function(event) {
        var data = (typeof event === 'string') ? event : (event.data || '');
        console.log('Motor dice:', data);

        // Buscar la línea que contiene "bestmove" (puede haber otros mensajes antes)
        if (String(data).includes('bestmove')) {
            // Ocultar indicador de pensamiento
            const thinkingInd = document.getElementById('thinking-indicator');
            if (thinkingInd) thinkingInd.style.display = 'none';
            
            const parts = String(data).split(' ');
            const bestMove = parts[1]; // Ejemplo: "e2e4"
            
            if (bestMove && bestMove.length >= 4) {
                try {
                    game.move({ 
                        from: bestMove.substring(0, 2), 
                        to: bestMove.substring(2, 4), 
                        promotion: 'q' 
                    });
                    if (board) board.position(game.fen());
                    updateStatus();
                    console.log('Movimiento del motor aplicado:', bestMove);
                } catch (e) { console.error('Error aplicando movimiento de Stockfish', e); }
            }
        }
    };

    // Inicialización del motor
    stockfish.postMessage('uci');
    stockfish.postMessage('ucinewgame');
    stockfish.postMessage('isready');
}

function challengeBot(level) {
    gameMode = 'ai';
    botLevel = level || 1;

    // 1. Mostrar la pantalla de juego primero
    const lobby = document.getElementById('lobby-screen');
    const gameScreen = document.getElementById('game-screen');
    if (lobby) lobby.style.display = 'none';
    if (gameScreen) gameScreen.style.display = 'flex';

    // 2. Resetear la lógica del juego
    game.reset();

    // 3. Inicializar o resetear el tablero ahora que el contenedor es visible
    if (board === null) {
        initBoard();
    } else {
        board.start();
    }

    // 4. Forzar redibujado tras permitir al navegador renderizar el contenedor
    setTimeout(function() {
        try { if (board) board.resize(); } catch (e) { console.error('Error redibujando tablero', e); }
    }, 100);

    // 5. Inicializar motor si hace falta
    if (!stockfish) initStockfish();

    // 6. Actualizar textos
    const oppNameEl = document.getElementById('opp-name');
    if (oppNameEl) oppNameEl.innerText = '🤖 Stockfish Nivel ' + botLevel;
    const gs = document.getElementById('gameStatus') || document.getElementById('game-status');
    if (gs) gs.innerText = 'Tu turno - Juegas con Blancas';
}

// 4. SISTEMA DE RELOJES
function startTimers() {
    if (timerInterval) clearInterval(timerInterval);
    myTime = 600; // 10 minutos
    opponentTime = 600;
    
    timerInterval = setInterval(() => {
        if (game.turn() === myColor) {
            myTime--;
            updateTimerDisplay('my-timer', myTime);
        } else {
            opponentTime--;
            updateTimerDisplay('opponent-timer', opponentTime);
        }
        
        if (myTime <= 0 || opponentTime <= 0) {
            clearInterval(timerInterval);
            alert("¡Tiempo agotado!");
            endGame();
        }
    }, 1000);
}

function updateTimerDisplay(id, time) {
    let mins = Math.floor(time / 60);
    let secs = time % 60;
    const timerId = (id === 'my-timer') ? 'me-timer' : 'opp-timer';
    const timerEl = document.getElementById(timerId);
    if (timerEl) {
        timerEl.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
}

// 5. CONTROL DE VISTAS
function showGame() {
    document.getElementById('lobby-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'flex';
    if (board === null) {
        initBoard();
    } else {
        board.resize();
    }
    startTimers();
}

function showLobby() {
    document.getElementById('game-screen').style.display = 'none';
    document.getElementById('lobby-screen').style.display = 'flex';
    if (timerInterval) clearInterval(timerInterval);
}

// 6. MATCHMAKING Y SALAS
function setEloRange(range) {
    eloRange = range;
    // Actualizar botones activos
    document.querySelectorAll('.elo-selector button').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
}

function startMatchmaking() {
    alert("Matchmaking iniciado. Sistema P2P buscará rivales en tu rango...");
    // En una versión real, aquí se conectaría con un servidor de matchmaking
}

function createRoom() {
    gameMode = 'online';

    // 1. Cambiamos de pantalla: del Lobby al Juego
    const lobby = document.getElementById('lobby-screen');
    const gameScreen = document.getElementById('game-screen');
    if (lobby) lobby.style.display = 'none';
    if (gameScreen) gameScreen.style.display = 'flex';

    // 2. Mostrar/actualizar estado de sala si existen los elementos
    const statusText = document.getElementById('gameStatus') || document.getElementById('game-status');
    if (statusText) statusText.innerText = "Creando sala... esperando rival";

    const roomDiv = document.getElementById('roomDisplay');
    if (roomDiv) {
        roomDiv.innerText = "Tu ID: " + myPeerId;
    }

    // 3. Ajustamos el tablero al nuevo contenedor visible
    if (board) {
        setTimeout(() => board.resize(), 100);
    }

    // 4. Informar al usuario (no crítico si no hay alert disponible)
    try { alert("Comparte tu ID con tu oponente: " + myPeerId); } catch (e) {}
}

function joinRoomPrompt() {
    const targetId = prompt("Introduce el ID del oponente:");
    if (targetId) {
        conn = peer.connect(targetId);
        configurarConexion();
        gameMode = 'online';
        myColor = 'b';
        
        document.getElementById('me-name').innerText = "🏰 " + myName;
        document.getElementById('opp-name').innerText = "⚔️ Conectando...";
        
        showGame();
        if (board) {
            board.orientation('black');
        }
    }
}

function configurarConexion() {
    conn.on('open', () => {
        console.log("Conexión P2P establecida.");
        // Enviar nuestro nombre al oponente
        conn.send({ type: 'playerName', name: myName });
        const gs = document.getElementById('game-status');
        if (gs) gs.innerText = "¡Oponente conectado!";
        iniciarPartidaOnline();
    });

    // RECIBIR DATOS (Movimientos, Chat o Nombres)
    conn.on('data', (data) => {
        if (data.type === 'move') {
            console.log("Movimiento recibido:", data.move);
            game.move(data.move);
            board.position(game.fen());
            updateStatus();
        } else if (data.type === 'chat') {
            mostrarMensaje(data.name, data.msg);
        } else if (data.type === 'playerName') {
            // Recibimos el nombre del oponente
            const oppNameEl = document.getElementById('opp-name');
            if (oppNameEl) oppNameEl.innerText = "⚔️ " + data.name;
        }
    });

    conn.on('close', () => {
        console.log("Conexión cerrada.");
        gameMode = 'local';
        alert("Tu oponente se ha desconectado.");
        showLobby();
    });
}

function iniciarPartidaOnline() {
    game.reset();
    board.start();
    updateStatus();
    
    // Mostrar nombres en los tags
    const meNameEl = document.getElementById('me-name');
    if (meNameEl) meNameEl.innerText = "🏰 " + myName;
    const meTimerEl = document.getElementById('me-timer');
    if (meTimerEl) meTimerEl.innerText = "10:00";
    const oppTimerEl = document.getElementById('opp-timer');
    if (oppTimerEl) oppTimerEl.innerText = "10:00";
}

// 7. ESTADO Y TURNOS
function updateStatus() {
    var moveColor = (game.turn() === 'w') ? "Blancas" : "Negras";
    var status = (game.turn() === myColor) ? "Tu turno (" + moveColor + ")" : "Turno del oponente (" + moveColor + ")";
    if (game.in_checkmate()) status = "¡Jaque Mate! Juego terminado.";
    if (game.in_check()) status += " ¡JAQUE!";
    const gs = document.getElementById('game-status');
    if (gs) gs.innerText = status;
}

function endGame() {
    if (conn && conn.open) {
        conn.send({ type: 'gameEnd' });
    }
    showLobby();
}

// 8. CHAT
function sendMessage() {
    const input = document.getElementById('game-chat-input');
    if (!input || input.value.trim() === "") return;

    const msg = input.value.trim();
    if (conn && conn.open) {
        conn.send({ type: 'chat', name: myName, msg: msg });
        mostrarMensaje(myName + " (Tú)", msg);
    }
    input.value = "";
}

function mostrarMensaje(nombre, mensaje) {
    const chat = document.getElementById('chat-messages');
    if (chat) {
        chat.innerHTML += "<div><b>" + nombre + ":</b> " + mensaje + "</div>";
        chat.scrollTop = chat.scrollHeight;
    }
}
