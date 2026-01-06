const CONFIG = {
    tgToken: "8174747468:AAHj8vKg0x8sHrRu90jhDlLANV1MrF5i7xU",
    chatId: "-1003353598396",
    mKey: "$2a$10$nbgEuYtkGYhyQ4pjfdLqc.jIV4M/3aG9LeSlE90Wg/ssJl87ZkXOi",
    binId: "695cee71ae596e708fc89e9b"
};

let gameState = { scores: [0, 0], names: ["", ""], mode: "فردي", isActive: false, elapsedSeconds: 0, timerInterval: null };

window.onload = function() {
    const saved = localStorage.getItem('oruk_domino_state');
    if (saved) {
        gameState = JSON.parse(saved);
        if (gameState.isActive) resumeMatch();
    }
    loadHistory();
};

function saveLocal() { localStorage.setItem('oruk_domino_state', JSON.stringify(gameState)); }

function startMatch() {
    const n1 = document.getElementById('p1').value, n2 = document.getElementById('p2').value;
    if(!n1 || !n2) return alert("سجل الأسامي يا بطل!");
    gameState = { scores: [0, 0], names: [n1, n2], mode: document.getElementById('gameMode').value, isActive: true, elapsedSeconds: 0 };
    resumeMatch();
}

function resumeMatch() {
    document.getElementById('setup-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'block';
    document.getElementById('disp-p1').innerText = gameState.names[0];
    document.getElementById('disp-p2').innerText = gameState.names[1];
    document.getElementById('s1').innerText = gameState.scores[0];
    document.getElementById('s2').innerText = gameState.scores[1];
    document.getElementById('mode-tag').innerText = "النمط: " + gameState.mode;
    startTimer();
}

function startTimer() {
    clearInterval(gameState.timerInterval);
    gameState.timerInterval = setInterval(() => {
        gameState.elapsedSeconds++;
        const mins = Math.floor(gameState.elapsedSeconds / 60).toString().padStart(2, '0');
        const secs = (gameState.elapsedSeconds % 60).toString().padStart(2, '0');
        document.getElementById('game-timer').innerText = `وقت الفر: ${mins}:${secs}`;
    }, 1000);
}

function updateScore(p) {
    const inp = document.getElementById('add' + p);
    gameState.scores[p-1] += parseInt(inp.value) || 0;
    document.getElementById('s' + p).innerText = gameState.scores[p-1];
    inp.value = ""; saveLocal();
    if(gameState.scores[0] >= 151 || gameState.scores[1] >= 151) finalizeMatch();
}

async function finalizeMatch() {
    clearInterval(gameState.timerInterval);
    const wIdx = gameState.scores[0] >= 151 ? 0 : 1, lIdx = wIdx === 0 ? 1 : 0;
    const winner = gameState.names[wIdx], loser = gameState.names[lIdx], lScore = gameState.scores[lIdx];
    const duration = document.getElementById('game-timer').innerText;
    
    const statusText = lScore < 30 ? `${loser} سوة موطة لـ ${winner} 🍦` : `${winner} غلب ${loser} ✅`;

    document.getElementById('winner-name-big').innerText = winner;
    document.getElementById('mota-emoji').innerText = lScore < 30 ? "🍦" : "👑";
    document.getElementById('win-status-text').innerText = statusText;
    document.getElementById('win-time-final').innerText = `مدة الفر: ${duration}`;
    document.getElementById('win-overlay').style.display = 'flex';
    confetti({ particleCount: 200, spread: 80 });

    const now = new Date();
    const record = { winner, loser, score: `151 - ${lScore}`, status: statusText, date: now.toLocaleDateString('ar-IQ'), time: now.toLocaleTimeString('ar-IQ', {hour:'2-digit', minute:'2-digit'}), duration };

    try {
        await pushToCloud(record);
        fetch(`https://api.telegram.org/bot${CONFIG.tgToken}/sendMessage`, {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ chat_id: CONFIG.chatId, text: `🏆 فر جديد خلص!\nالفائز: ${winner}\nالخسران: ${loser}\nالنتيجة: 151 - ${lScore}\nالوضعية: ${statusText}\n⏱ ${duration}` })
        });
    } catch(e) {}
}

async function pushToCloud(entry) {
    const res = await fetch(`https://api.jsonbin.io/v3/b/${CONFIG.binId}/latest`, { headers: {'X-Master-Key': CONFIG.mKey} });
    const data = await res.json();
    let history = data.record.history || [];
    history.unshift(entry);
    await updateCloudData(history);
}

async function updateCloudData(newHistory) {
    await fetch(`https://api.jsonbin.io/v3/b/${CONFIG.binId}`, {
        method: 'PUT', headers: {'Content-Type': 'application/json', 'X-Master-Key': CONFIG.mKey},
        body: JSON.stringify({history: newHistory.slice(0, 30)})
    });
    loadHistory();
}

async function loadHistory() {
    try {
        const res = await fetch(`https://api.jsonbin.io/v3/b/${CONFIG.binId}/latest`, { headers: {'X-Master-Key': CONFIG.mKey} });
        const d = await res.json();
        const history = d.record.history || [];
        let stats = {};
        history.forEach(h => {
            if(!stats[h.winner]) stats[h.winner] = { win: 0, loss: 0 };
            if(!stats[h.loser]) stats[h.loser] = { win: 0, loss: 0 };
            stats[h.winner].win++; stats[h.loser].loss++;
        });

        let rows = "";
        history.forEach(h => {
            const wS = stats[h.winner];
            rows += `<tr>
                <td><span class="history-main-text">${h.winner}</span>
                <span class="history-sub-text">لعب ${wS.win + wS.loss} فر (فاز ${wS.win} / خسر ${wS.loss})</span>
                <span class="history-sub-text" style="color:var(--primary)">دك ${h.loser} بـ ${h.date} (${h.duration})</span></td>
                <td><b>${h.score}</b></td>
                <td class="${h.status.includes('🍦')?'mota-highlight':''}">${h.status}</td>
            </tr>`;
        });
        document.getElementById('historyBody').innerHTML = rows;
    } catch(e) { document.getElementById('historyBody').innerHTML = "السجل فارغ"; }
}

// لوحة التحكم السرية
async function adminAccess() {
    const pass = prompt("دخل الرمز السري مالتك (المدير):");
    if (pass === "1995") {
        const choice = prompt("هلا بمرتضى! اختار شتريد تسوي:\n1. مسح الأرشيف كله\n2. تعديل آخر فر مسجل\n3. مسح آخر فر فقط");
        
        const res = await fetch(`https://api.jsonbin.io/v3/b/${CONFIG.binId}/latest`, { headers: {'X-Master-Key': CONFIG.mKey} });
        const data = await res.json();
        let history = data.record.history || [];

        if (choice === "1") {
            if(confirm("تصفر السجل كله؟")) await updateCloudData([]);
        } else if (choice === "2" && history.length > 0) {
            const newWinner = prompt("اسم الفائز الجديد:", history[0].winner);
            const newLoser = prompt("اسم الخاسر الجديد:", history[0].loser);
            const newScore = prompt("النتيجة (151-X):", history[0].score);
            if(newWinner && newLoser) {
                history[0].winner = newWinner; history[0].loser = newLoser; history[0].score = newScore;
                history[0].status = `${newLoser} سوة موطة لـ ${newWinner} 🍦`;
                await updateCloudData(history);
            }
        } else if (choice === "3" && history.length > 0) {
            if(confirm("تمسح آخر فر؟")) { history.shift(); await updateCloudData(history); }
        }
    } else if (pass !== null) alert("الرمز غلط!");
}

function resetAfterWin() { gameState.isActive = false; localStorage.removeItem('oruk_domino_state'); location.reload(); }
function showSetup() { document.getElementById('game-screen').style.display = 'none'; document.getElementById('setup-screen').style.display = 'block'; }
function resetCurrentScores() { if(confirm("تصفر الفر الحالي؟")) { gameState.scores = [0, 0]; resumeMatch(); saveLocal(); } }
function abortMatch() { if(confirm("تلغي الفر؟")) { gameState.isActive = false; localStorage.removeItem('oruk_domino_state'); location.reload(); } }
function toggleTheme() { document.getElementById('body').classList.toggle('dark-mode'); }