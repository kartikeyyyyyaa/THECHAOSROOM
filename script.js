// --- CONFIGURATION ---
const P1_GAME_POOL = [
    "BINARY SEARCH", "CIPHER DECODE", "CIRCUIT FIX", "LOGIC GRID", "PATTERN MATCH", 
    "BLIND TYPING", "DEBUG QUIZ", "MEMORY CHAIN", "COLOR HEX", "ALGO FLOW"
];

const HEARTS_POOL = ["TRADE A LIFE", "TRUST YOUR ONES", "TRUST THE OTHERS", "THE SILENT VOTE", "BURDEN CARRIER", "THE LAST STAND"];
const SPADES_POOL = ["THE SPRINT", "TAG SEARCH", "IRON GRIP", "THE CLIMB", "OXYGEN RUN", "DODGEBALL DEATH"];

// --- INITIALIZATION ---
if (!localStorage.getItem('chaosTeams')) {
    localStorage.setItem('chaosTeams', JSON.stringify([]));
}

window.onload = function() {
    updateTeamDropdown();
    refreshLeaderboard();
    refreshP2Leaderboard();
};

// --- GLOBAL VARIABLES FOR PHASE 2 STATE ---
let currentP2TeamId = null;
let currentP2Category = null;
let currentP2Roll = null;

// --- TEAM MANAGEMENT ---
function updateTeamDropdown() {
    const select = document.getElementById('team-selector');
    const currentVal = select.value;
    select.innerHTML = '<option value="">-- SELECT TEAM --</option>';
    const teams = JSON.parse(localStorage.getItem('chaosTeams'));
    
    teams.forEach(team => {
        let doneCount = team.phase1Games ? team.phase1Games.filter(g => g.status === 'completed').length : 0;
        let qText = doneCount >= 2 ? "[QUALIFIED]" : "[LOCKED]";
        let qStyle = doneCount >= 2 ? "✓" : "⚠";
        
        const option = document.createElement('option');
        option.value = team.id;
        option.text = `${qStyle} ${team.name} [P1: ${doneCount}] ${qText}`;
        select.appendChild(option);
    });
    select.value = currentVal;
}

function registerTeam() {
    const name = document.getElementById('reg-name').value.toUpperCase();
    const captain = document.getElementById('reg-captain').value;
    if(!name || !captain) return alert("INPUT REQUIRED");
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    if(teams.find(t => t.name === name)) return alert("TEAM EXISTS");
    
    // NEW TEAM STRUCTURE
    teams.push({ 
        id: Date.now(), name: name, captain: captain, tokens: 10, 
        phase1Games: [],
        p2Log: [], p2LastCat: null, p2FailCount: 0,
        usedHearts: [], usedSpades: []
    });
    
    localStorage.setItem('chaosTeams', JSON.stringify(teams));
    alert("TEAM REGISTERED");
    closeModal('modal-register');
    updateTeamDropdown();
    refreshLeaderboard();
    refreshP2Leaderboard();
}

function deleteTeam() {
    const teamId = document.getElementById('team-selector').value;
    if(!teamId) return alert("SELECT A TEAM");
    if(confirm("DELETE TEAM PERMANENTLY?")) {
        let teams = JSON.parse(localStorage.getItem('chaosTeams'));
        let newTeams = teams.filter(t => t.id != teamId);
        localStorage.setItem('chaosTeams', JSON.stringify(newTeams));
        
        document.getElementById('team-selector').value = "";
        updateTeamDropdown();
        refreshLeaderboard();
        refreshP2Leaderboard();
        
        // Reset UI
        document.getElementById('phase2-game-console').style.display = 'none';
        document.getElementById('stats-area').innerHTML = "DELETED.";
        document.getElementById('tasks-container').innerHTML = "";
    }
}

// --- PHASE 1 LOGIC ---
function generatePhase1() {
    const teamId = document.getElementById('team-selector').value;
    if(!teamId) return alert("SELECT TEAM");
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    let team = teams.find(t => t.id == teamId);
    
    if(team.phase1Games && team.phase1Games.length > 0) return alert("ALREADY INITIALIZED");

    let shuffled = P1_GAME_POOL.sort(() => 0.5 - Math.random());
    team.phase1Games = shuffled.slice(0, 4).map(name => ({ name: name, status: 'pending' }));
    
    saveTeam(team, teams);
    loadTeamProgress();
}

function loadTeamProgress() {
    const teamId = document.getElementById('team-selector').value;
    if(!teamId) return;
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    let team = teams.find(t => t.id == teamId);
    
    // Data Repair
    if(!team.phase1Games) team.phase1Games = [];
    
    const container = document.getElementById('tasks-container');
    const stats = document.getElementById('stats-area');
    const qual = document.getElementById('qualification-area');
    
    if(team.phase1Games.length === 0) {
        qual.style.display = 'none';
        stats.innerHTML = "WAITING INIT...";
        container.innerHTML = "CLICK INITIALIZE";
        document.getElementById('phase2-game-console').style.display = 'none';
        return;
    }

    let done = team.phase1Games.filter(g => g.status === 'completed').length;
    let failed = team.phase1Games.filter(g => g.status === 'failed').length;
    
    qual.style.display = 'block';
    if (done >= 2) {
        qual.className = 'qualification-badge badge-granted';
        qual.innerHTML = `PHASE 2 STATUS: ACCESS GRANTED`;
        loadPhase2Console(team); 
    } else {
        qual.className = 'qualification-badge badge-denied';
        qual.innerHTML = `PHASE 2 STATUS: ACCESS DENIED`;
        document.getElementById('phase2-game-console').style.display = 'none';
    }

    stats.innerHTML = `<span style="color:var(--neon-green)">DONE: ${done}</span> | <span style="color:var(--neon-red)">FAIL: ${failed}</span>`;
    
    let html = '';
    team.phase1Games.forEach((g, i) => {
        let statusLabel = g.status === 'completed' ? '<span style="color:#0f0">DONE (+2)</span>' : (g.status === 'failed' ? '<span style="color:#f00">FAIL</span>' : 'WAIT');
        let dis = g.status !== 'pending' ? 'disabled' : '';
        html += `<div class="task-row"><span>${statusLabel} ${g.name}</span><div><button class="action-btn btn-done" ${dis} onclick="markP1(${team.id},${i},'completed')">✔</button><button class="action-btn btn-fail" ${dis} onclick="markP1(${team.id},${i},'failed')">✖</button></div></div>`;
    });
    
    // Update live tokens
    container.innerHTML = html + `<div class="token-live-display" style="margin-top:10px; text-align:center;">TOKENS: ${team.tokens}</div>`;
}

function markP1(id, idx, status) {
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    let team = teams.find(t => t.id == id);
    if(team.phase1Games[idx].status !== 'pending') return alert("LOCKED");
    if(!confirm("CONFIRM?")) return;
    
    team.phase1Games[idx].status = status;
    if(status === 'completed') team.tokens += 2;
    
    saveTeam(team, teams);
    loadTeamProgress();
    updateTeamDropdown();
    refreshLeaderboard();
    refreshP2Leaderboard();
}

// --- PHASE 2 LOGIC ---
function loadPhase2Console(team) {
    // FIX OLD DATA
    if(!team.usedHearts) team.usedHearts = [];
    if(!team.usedSpades) team.usedSpades = [];
    if(!team.p2Log) team.p2Log = [];
    if(team.p2FailCount === undefined) team.p2FailCount = 0;

    // SHOW THE CONSOLE (UPDATED ID)
    document.getElementById('phase2-game-console').style.display = 'block';
    currentP2TeamId = team.id;

    // Reset UI
    document.getElementById('p2-game-count').innerText = team.p2Log.length;
    document.getElementById('dice-output').innerText = "?";
    document.getElementById('dice-output').className = "dice-display";
    document.getElementById('game-title').innerText = "";
    document.getElementById('p2-actions').style.display = 'none';
    
    // Enable Result Buttons
    document.getElementById('p2-btn-survived').disabled = false;
    document.getElementById('p2-btn-failed').disabled = false;

    // Logic for Buttons
    const btnH = document.getElementById('btn-hearts');
    const btnS = document.getElementById('btn-spades');
    
    if (team.p2Log.length >= 4) {
        btnH.disabled = true; btnS.disabled = true;
        document.getElementById('game-title').innerText = "PHASE 2 SEQUENCE COMPLETE";
        return;
    }

    // ALTERNATING LOGIC
    if (team.p2LastCat === 'hearts') {
        btnH.disabled = true; btnS.disabled = false;
    } else if (team.p2LastCat === 'spades') {
        btnH.disabled = false; btnS.disabled = true;
    } else {
        btnH.disabled = false; btnS.disabled = false; 
    }
}

function assignTask(category) {
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    let team = teams.find(t => t.id == currentP2TeamId);
    
    if(!team.usedHearts) team.usedHearts = [];
    if(!team.usedSpades) team.usedSpades = [];

    let used = category === 'hearts' ? team.usedHearts : team.usedSpades;
    let pool = [1,2,3,4,5,6].filter(n => !used.includes(n));
    
    if(pool.length === 0) return alert("ALL NUMBERS USED");

    let roll = pool[Math.floor(Math.random() * pool.length)];
    currentP2Category = category;
    currentP2Roll = roll;

    let diceEl = document.getElementById('dice-output');
    diceEl.innerText = roll;
    diceEl.className = category === 'hearts' ? "dice-display dice-hearts" : "dice-display dice-spades";
    
    let gameName = (category === 'hearts') ? HEARTS_POOL[roll-1] : SPADES_POOL[roll-1];
    document.getElementById('game-title').innerHTML = `MISSION: <span style="color:var(--neon-green)">${gameName}</span>`;
    
    let failCount = team.p2FailCount || 0;
    let nextPenalty = 1 + (failCount * 2); 
    document.getElementById('penalty-display').innerText = `PENALTY IF FAILED: -${nextPenalty} TOKENS`;
    
    document.getElementById('p2-actions').style.display = 'block';
    
    // Lock both category buttons during gameplay
    document.getElementById('btn-hearts').disabled = true;
    document.getElementById('btn-spades').disabled = true;
}

function resolvePhase2(success) {
    // 1. LOCK BUTTONS INSTANTLY
    const btnSurvive = document.getElementById('p2-btn-survived');
    const btnFail = document.getElementById('p2-btn-failed');
    
    // Safety: If already disabled, do nothing
    if(btnSurvive.disabled) return;
    
    btnSurvive.disabled = true;
    btnFail.disabled = true;

    // 2. PROCESS DATA
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    let team = teams.find(t => t.id == currentP2TeamId);
    let failCount = team.p2FailCount || 0;
    let penalty = 0;

    if(!success) {
        penalty = 1 + (failCount * 2);
        team.tokens -= penalty; 
        team.p2FailCount = failCount + 1;
    }

    team.p2LastCat = currentP2Category;
    if(currentP2Category === 'hearts') team.usedHearts.push(currentP2Roll);
    else team.usedSpades.push(currentP2Roll);

    team.p2Log.push({
        cat: currentP2Category,
        roll: currentP2Roll,
        result: success ? 'SURVIVED' : 'FAILED',
        penalty: penalty
    });

    saveTeam(team, teams);
    refreshLeaderboard(); 
    refreshP2Leaderboard();

    // 3. AUTO RESET FOR NEXT TURN (1 Second Delay)
    setTimeout(() => {
        loadTeamProgress(); 
    }, 1000);
}

// --- UTILS ---
function saveTeam(team, teams) {
    let idx = teams.findIndex(t => t.id == team.id);
    teams[idx] = team;
    localStorage.setItem('chaosTeams', JSON.stringify(teams));
}

// --- CSV DOWNLOAD ---
function downloadCSV(type) {
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    let csvContent = "data:text/csv;charset=utf-8,";
    
    if (type === 'p1') {
        csvContent += "Rank,Team Name,Captain,Phase 1 Status,Tokens\n";
        teams.sort((a,b) => b.tokens - a.tokens);
        teams.forEach((t, i) => {
            let status = "REGISTERED";
            if(t.phase1Games && t.phase1Games.length > 0) {
                let p1Done = t.phase1Games.filter(g => g.status === 'completed').length;
                status = p1Done >= 2 ? "QUALIFIED" : "ELIMINATED";
            }
            csvContent += `${i+1},${t.name},${t.captain},${status},${t.tokens}\n`;
        });
    } else {
        csvContent += "Rank,Team Name,P2 Survived,P2 Failed,Tokens\n";
        let p2Teams = teams.filter(t => t.phase1Games && t.phase1Games.filter(g => g.status === 'completed').length >= 2);
        p2Teams.sort((a,b) => b.tokens - a.tokens);
        p2Teams.forEach((t, i) => {
            let survived = t.p2Log ? t.p2Log.filter(l => l.result === 'SURVIVED').length : 0;
            let failed = t.p2Log ? t.p2Log.filter(l => l.result === 'FAILED').length : 0;
            csvContent += `${i+1},${t.name},${survived},${failed},${t.tokens}\n`;
        });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${type}_leaderboard.csv`);
    document.body.appendChild(link);
    link.click();
}

// --- LEADERBOARDS ---
function openModal(id) { 
    document.getElementById(id).style.display = 'flex'; 
    if(id === 'modal-leaderboard') refreshLeaderboard();
    if(id === 'modal-leaderboard-p2') refreshP2Leaderboard();
}
function closeModal(id) { document.getElementById(id).style.display = 'none'; }

function refreshLeaderboard() {
    const tbody = document.getElementById('leaderboard-body');
    if(!tbody) return;
    tbody.innerHTML = '';
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    teams.sort((a,b) => b.tokens - a.tokens);
    
    teams.forEach((t, i) => {
        let badge = '<span class="lb-tag lb-tag-reg">REGISTERED</span>';
        if(t.phase1Games && t.phase1Games.length > 0) {
            let p1Done = t.phase1Games.filter(g => g.status === 'completed').length;
            let totalP1 = t.phase1Games.filter(g => g.status !== 'pending').length;
            if(totalP1 === 4) {
                badge = p1Done >= 2 ? '<span class="lb-tag lb-tag-qual">QUALIFIED PHASE 1</span>' : '<span class="lb-tag lb-tag-elim">ELIMINATED (P1)</span>';
            } else {
                badge = '<span class="lb-tag lb-tag-active">PHASE 1 ACTIVE</span>';
            }
        }
        if(t.p2Log && t.p2Log.length > 0) badge = '<span class="lb-tag lb-tag-active" style="border-color:red; color:red">PHASE 2 ACTIVE</span>';
        if(t.p2Log && t.p2Log.length === 4) badge = '<span class="lb-tag lb-tag-qual" style="background:gold; color:black">GAME COMPLETED</span>';

        tbody.innerHTML += `<tr class="leaderboard-row" onclick="viewTeamDetails(${t.id})"><td>#${i+1}</td><td>${t.name}</td><td>${badge}</td><td>${t.tokens}</td></tr>`;
    });
}

function refreshP2Leaderboard() {
    const tbody = document.getElementById('leaderboard-body-p2');
    if(!tbody) return;
    tbody.innerHTML = '';
    
    let teams = JSON.parse(localStorage.getItem('chaosTeams'));
    
    // FILTER: Only Qualified Teams
    let p2Teams = teams.filter(t => {
        if(!t.phase1Games) return false;
        let p1Done = t.phase1Games.filter(g => g.status === 'completed').length;
        return p1Done >= 2;
    });

    // Sort by Current Tokens
    p2Teams.sort((a,b) => b.tokens - a.tokens);
    
    p2Teams.forEach((t, i) => {
        let survived = t.p2Log ? t.p2Log.filter(l => l.result === 'SURVIVED').length : 0;
        let failed = t.p2Log ? t.p2Log.filter(l => l.result === 'FAILED').length : 0;
        
        let statusHtml = "";
        if (t.p2Log.length === 0) {
            statusHtml = `<span style="color:#888">ENTRY SCORE: ${t.tokens}</span>`;
        } else if (t.p2Log.length === 4) {
            statusHtml = `<span style="color:gold">★ COMPLETED (${survived}W/${failed}L)</span>`;
        } else {
            statusHtml = `<span style="color:var(--neon-green)">SURVIVED: ${survived}</span> | <span style="color:var(--neon-red)">FAILED: ${failed}</span>`;
        }

        tbody.innerHTML += `
            <tr class="leaderboard-row" onclick="viewTeamDetails(${t.id})">
                <td>#${i+1}</td>
                <td>${t.name}</td>
                <td>${statusHtml}</td>
                <td style="font-weight:bold; font-size:1.1rem; color:#fff;">${t.tokens}</td>
            </tr>
        `;
    });
}

function viewTeamDetails(id) {
    let t = JSON.parse(localStorage.getItem('chaosTeams')).find(team => team.id == id);
    document.getElementById('detail-team-name').innerText = "LOG: " + t.name;
    let html = `<div style="margin-bottom:15px; color:#aaa;">TOKENS: <span style="color:#0f0">${t.tokens}</span></div>`;
    
    html += `<h4 style="color:#fff; border-bottom:1px solid #333">PHASE 1</h4><ul class="detail-list">`;
    if(t.phase1Games) {
        t.phase1Games.forEach(g => {
            let color = g.status === 'completed' ? '#0f0' : (g.status === 'failed' ? '#f00' : '#666');
            html += `<li class="detail-item"><span>${g.name}</span><span style="color:${color}">${g.status.toUpperCase()}</span></li>`;
        });
    }
    html += `</ul>`;

    if(t.p2Log && t.p2Log.length > 0) {
        html += `<h4 style="color:var(--neon-red); border-bottom:1px solid #333; margin-top:20px;">PHASE 2</h4><ul class="detail-list">`;
        t.p2Log.forEach(log => {
            let resColor = log.result === 'SURVIVED' ? '#0f0' : '#f00';
            let penText = log.penalty > 0 ? `(-${log.penalty})` : '';
            html += `<li class="detail-item"><span>${log.cat.toUpperCase()} #${log.roll}</span><span style="color:${resColor}">${log.result} ${penText}</span></li>`;
        });
        html += `</ul>`;
    }
    document.getElementById('detail-content').innerHTML = html;
    closeModal('modal-leaderboard'); closeModal('modal-leaderboard-p2'); openModal('modal-team-details');
}