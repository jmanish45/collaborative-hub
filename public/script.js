const socket = io();

// --- DOM ELEMENTS ---
const loginScreen = document.getElementById('login-screen');
const hubScreen = document.getElementById('hub-screen');
const usernameInput = document.getElementById('username-input');
const roomInput = document.getElementById('room-input');
const joinBtn = document.getElementById('join-btn');
const roomDisplay = document.getElementById('room-name-display');

const messageContainer = document.getElementById('message-container');
const sendForm = document.getElementById('send-container');
const messageInput = document.getElementById('message-input');

const boxes = document.querySelectorAll('.box');
const resetBtn = document.getElementById('reset-btn');
const turnIndicator = document.getElementById('turn-indicator');

const notificationAudio = new Audio('ting.mp3');

// --- STATE VARIABLES ---
let username = '';
let currentRoom = '';
let turn = 'X';
let mySymbol = null;

// --- JOIN ROOM LOGIC ---
joinBtn.addEventListener('click', () => {
    username = usernameInput.value.trim();
    currentRoom = roomInput.value.trim();

    if (username && currentRoom) {
        loginScreen.classList.add('hidden');
        hubScreen.classList.remove('hidden');
        roomDisplay.innerText = currentRoom;
        socket.emit('join-room', { room: currentRoom, username: username });
    } else {
        alert("Please enter both name and room ID");
    }
});

// --- CHAT LOGIC ---
sendForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const message = messageInput.value;
    if (message) {
        socket.emit('send-chat', { room: currentRoom, message: message, username: username });
        messageInput.value = '';
    }
});

socket.on('receive-chat', (data) => {
    appendMessage(data);
});

function appendMessage(data) {
    const msgDiv = document.createElement('div');
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Common bubble styles
    let bubbleClass = "relative max-w-[80%] p-2 rounded-lg shadow-sm text-[14.2px] leading-5 ";
    let wrapperClass = "flex w-full mb-1 ";

    if (data.type === 'system') {
        wrapperClass += "justify-center my-2";
        bubbleClass = "bg-[#182229] text-[#8696a0] text-xs px-3 py-1 rounded-lg uppercase font-medium";
        msgDiv.innerText = data.message;
    } else if (data.username === username) {
        // MY MESSAGE (Right, Green #005c4b)
        wrapperClass += "justify-end";
        bubbleClass += "bg-[#005c4b] text-white rounded-tr-none";
        msgDiv.innerHTML = `
            <div>${data.message}</div>
            <div class="text-[10px] text-gray-300 text-right mt-1 ml-2 -mb-1">${time} <span class="text-[#53bdeb]">✓✓</span></div>
        `;
    } else {
        // THEIR MESSAGE (Left, Gray #202c33)
        wrapperClass += "justify-start";
        bubbleClass += "bg-[#202c33] text-white rounded-tl-none";
        // Assign a random color to the name for "group chat" feel
        const nameColors = ['text-[#ff5c5c]', 'text-[#34b7f1]', 'text-[#e542a3]', 'text-[#53bdeb]'];
        const randomColor = nameColors[Math.floor(Math.random() * nameColors.length)];
        
        msgDiv.innerHTML = `
            <div class="text-[12.8px] font-bold ${randomColor} mb-0.5">${data.username}</div>
            <div>${data.message}</div>
            <div class="text-[10px] text-[#8696a0] text-right mt-1 -mb-1">${time}</div>
        `;
        notificationAudio.play().catch(e => {});
    }
    
    // Create wrapper div for alignment
    const wrapperDiv = document.createElement('div');
    wrapperDiv.className = wrapperClass;
    
    msgDiv.className = bubbleClass;
    wrapperDiv.appendChild(msgDiv);
    
    messageContainer.appendChild(wrapperDiv);
    messageContainer.scrollTop = messageContainer.scrollHeight;
}

// --- GAME LOGIC ---
const winPatterns = [
    [0,1,2], [0,3,6], [0,4,8], [1,4,7], [2,5,8], [2,4,6], [3,4,5], [6,7,8]
];

socket.on('player-role', (role) => {
    mySymbol = role;
    updateStatusText();
});

boxes.forEach(box => {
    box.addEventListener('click', () => {
        if (box.innerText === "" && mySymbol === turn && mySymbol !== 'Spectator') {
            const index = box.getAttribute('data-index');
            socket.emit('make-move', { room: currentRoom, index: index, symbol: turn });
        }
    });
});

socket.on('update-board', (data) => {
    const box = boxes[data.index];
    box.innerText = data.symbol;
    box.disabled = true;
    
    // NOTE: We don't change text color here because it is hardcoded to Red (#f00707) in the HTML 
    // to match your original design requirement.

    const gameEnded = checkWinner();
    
    // Only update turn if game hasn't ended
    if (!gameEnded) {
        turn = turn === 'X' ? 'O' : 'X';
        updateStatusText();
    }
});

resetBtn.addEventListener('click', () => {
    socket.emit('reset-game', currentRoom);
});

socket.on('reset-board', () => {
    boxes.forEach(box => {
        box.innerText = "";
        box.disabled = false;
        box.style.backgroundColor = ""; // Reset background (remove green win color)
        // Reset to original Beige color from CSS/Tailwind
        box.classList.remove('bg-[#25d366]'); 
        box.classList.add('bg-[#e6c497]');
    });
    turn = 'X';
    updateStatusText();
});

function updateStatusText() {
    if (mySymbol === 'Spectator') {
        turnIndicator.innerText = `Spectator Mode (Player ${turn}'s Turn)`;
        turnIndicator.className = "mt-4 px-6 py-2 bg-gray-800 text-gray-400 rounded-lg text-xl font-bold border border-gray-600 inline-block";
    } else {
        const isMyTurn = turn === mySymbol;
        turnIndicator.innerText = `You are Player ${mySymbol}. ${isMyTurn ? "Your Turn" : "Opponent's Turn"}`;
        
        if (isMyTurn) {
            // High contrast for active turn
            turnIndicator.className = "mt-4 px-6 py-2 bg-yellow-400 text-black border-2 border-white rounded-lg text-xl font-bold shadow-[0_0_15px_rgba(255,255,0,0.5)] inline-block transform scale-105 transition-all";
        } else {
            // Dimmed for waiting
            turnIndicator.className = "mt-4 px-6 py-2 bg-black text-yellow-300 border border-white rounded-lg text-xl font-bold inline-block opacity-80";
        }
    }
}

function checkWinner() {
    for (let pattern of winPatterns) {
        let pos1 = boxes[pattern[0]].innerText;
        let pos2 = boxes[pattern[1]].innerText;
        let pos3 = boxes[pattern[2]].innerText;

        if (pos1 !== "" && pos2 !== "" && pos3 !== "") {
            if (pos1 === pos2 && pos2 === pos3) {
                // Highlight winning boxes with Light Green (like your original)
                // We use inline style or utility class to override the beige
                const winColorClass = 'bg-[#90ee90]'; // Light green
                
                boxes[pattern[0]].classList.remove('bg-[#e6c497]');
                boxes[pattern[1]].classList.remove('bg-[#e6c497]');
                boxes[pattern[2]].classList.remove('bg-[#e6c497]');
                
                boxes[pattern[0]].classList.add(winColorClass);
                boxes[pattern[1]].classList.add(winColorClass);
                boxes[pattern[2]].classList.add(winColorClass);
                
                let winMsg = "";
                if (mySymbol === 'Spectator') {
                    winMsg = `🎉 Player ${pos1} Wins!`;
                } else {
                    winMsg = pos1 === mySymbol ? `Congratulations! You Win!` : `You Lose!`;
                }
                turnIndicator.innerText = winMsg;
                
                // Different styling for win vs lose
                if (pos1 === mySymbol) {
                    // Winner - Green celebration
                    turnIndicator.className = "mb-6 px-8 py-3 bg-[#25d366] text-white rounded-full text-2xl font-bold border-4 border-white shadow-2xl  inline-block";
                } else {
                    // Loser - Red
                    turnIndicator.className = "mb-6 px-8 py-3 bg-red-600 text-white rounded-full text-2xl font-bold border-4 border-white shadow-2xl inline-block";
                }
                
                disableAllBoxes();
                return true; // Game ended
            }
        }
    }
    return false; // Game continues
}

function disableAllBoxes() {
    boxes.forEach(box => box.disabled = true);
}