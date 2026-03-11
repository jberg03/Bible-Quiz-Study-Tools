// App Containers
const mainMenu = document.getElementById('main-menu');
const jeopardyApp = document.getElementById('jeopardy-app');
const flashcardApp = document.getElementById('flashcard-app');

// Hub Navigation Logic
document.getElementById('btn-jeopardy').addEventListener('click', () => {
    mainMenu.classList.add('hidden');
    jeopardyApp.classList.remove('hidden');
    if (gameRounds.single.length === 0) {
        loadJeopardyData();
    }
});

document.getElementById('btn-flashcards').addEventListener('click', () => {
    mainMenu.classList.add('hidden');
    flashcardApp.classList.remove('hidden');
    if (allFlashcards.length === 0) {
        loadFlashcardData();
    }
});

document.getElementById('j-back-btn').addEventListener('click', () => {
    jeopardyApp.classList.add('hidden');
    mainMenu.classList.remove('hidden');
});

document.getElementById('f-back-btn').addEventListener('click', () => {
    flashcardApp.classList.add('hidden');
    mainMenu.classList.remove('hidden');
});

// ==========================================
// JEOPARDY LOGIC
// ==========================================
const board = document.getElementById('jeopardy-board');
const jeopardyModal = document.getElementById('question-modal');
const scoreDisplay = document.getElementById('score');

const POINT_VALUES_SJ = [100, 200, 300, 400, 500];
const POINT_VALUES_DJ = [200, 400, 600, 800, 1000];

let currentScore = 0;
let currentRound = 1; 
let cluesAnsweredThisRound = 0;
let gameRounds = { single: [], double: [], final: null };
let currentCorrectAnswer = "";

async function loadJeopardyData() {
    try {
        const response = await fetch('data/quiz3-jeopardy.tsv'); 
        const tsvText = await response.text();
        parseJeopardyTSV(tsvText);
        initBoard(gameRounds.single, POINT_VALUES_SJ);
    } catch (error) {
        console.error("Error loading the TSV file:", error);
        board.innerHTML = "<p>Error loading game data.</p>";
    }
}

function parseJeopardyTSV(tsv) {
    const lines = tsv.replace(/\r/g, '').trim().split('\n');
    const categories = {};

    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const parts = lines[i].split('\t');
        if (parts.length < 3) continue; 
        
        const category = parts[0].trim();
        const question = parts[1].trim();
        const answersStr = parts[2].trim();
        
        if (!categories[category]) categories[category] = [];
        categories[category].push({ question, answersStr });
    }
    
    const allCategories = Object.entries(categories).sort(() => 0.5 - Math.random());
    
    gameRounds.single = buildRoundData(allCategories.slice(0, 6), POINT_VALUES_SJ, 1);
    gameRounds.double = buildRoundData(allCategories.slice(6, 12), POINT_VALUES_DJ, 2);
    
    const fjCategory = allCategories[12];
    const fjClue = fjCategory[1].sort(() => 0.5 - Math.random())[0]; 
    gameRounds.final = { category: fjCategory[0], clue: fjClue };
}

function buildRoundData(categoriesSlice, pointValues, numDDs) {
    const roundData = [];
    const allClueCoords = [];

    for (let c = 0; c < categoriesSlice.length; c++) {
        const [catName, clues] = categoriesSlice[c];
        const shuffledClues = clues.sort(() => 0.5 - Math.random()).slice(0, 5);
        const shuffledValues = [...pointValues].sort(() => 0.5 - Math.random());

        const finalizedClues = shuffledClues.map((clue, index) => ({
            ...clue,
            value: shuffledValues[index],
            isDailyDouble: false
        })).sort((a, b) => a.value - b.value);

        roundData.push({ category: catName, clues: finalizedClues });

        for (let r = 0; r < 5; r++) allClueCoords.push({c, r});
    }

    allClueCoords.sort(() => 0.5 - Math.random());
    for (let i = 0; i < numDDs; i++) {
        const coord = allClueCoords[i];
        roundData[coord.c].clues[coord.r].isDailyDouble = true;
    }

    return roundData;
}

function initBoard(gameData, pointValues) {
    board.innerHTML = ''; 
    board.className = 'board';
    cluesAnsweredThisRound = 0; 

    gameData.forEach(cat => {
        const colDiv = document.createElement('div');
        colDiv.className = 'category-column';

        const header = document.createElement('div');
        header.className = 'category-header';
        
        const lastSpaceIndex = cat.category.lastIndexOf(' ');
        if (lastSpaceIndex !== -1) {
            const bookName = cat.category.substring(0, lastSpaceIndex);
            const ref = cat.category.substring(lastSpaceIndex + 1);
            header.innerHTML = `<span class="no-wrap">${bookName}</span> <span class="no-wrap">${ref}</span>`;
        } else {
            header.innerHTML = `<span class="no-wrap">${cat.category}</span>`;
        }
        colDiv.appendChild(header);

        for (let row = 0; row < pointValues.length; row++) {
            const clueData = cat.clues[row];
            const cell = document.createElement('div');
            cell.className = 'clue';
            cell.textContent = `$${clueData.value}`;
            
            cell.addEventListener('click', () => {
                cell.classList.add('disabled');
                
                if (clueData.isDailyDouble) {
                    playTransition("DAILY DOUBLE!", () => {
                        openWagerModal('DD', cat.category, clueData);
                    });
                } else {
                    openModal(cat.category, clueData, clueData.value, false);
                }
            });
            colDiv.appendChild(cell);
        }
        board.appendChild(colDiv);
    });
}

function checkRoundProgress() {
    cluesAnsweredThisRound++;
    
    if (cluesAnsweredThisRound === 30) {
        if (currentRound === 1) {
            currentRound = 2;
            playTransition("Double Jeopardy!", () => {
                initBoard(gameRounds.double, POINT_VALUES_DJ);
            });
        } else if (currentRound === 2) {
            currentRound = 3;
            if (currentScore <= 0) {
                document.getElementById('game-over-reason').textContent = "Zero or Negative Score. You have been eliminated before Final Jeopardy.";
                showGameOver();
            } else {
                playTransition("Final Jeopardy!", () => {
                    board.innerHTML = ''; 
                    openWagerModal('FJ', gameRounds.final.category, gameRounds.final.clue);
                });
            }
        }
    }
}

function playTransition(text, callback) {
    const overlay = document.getElementById('transition-overlay');
    const textEl = document.getElementById('transition-text');
    
    const newTextEl = textEl.cloneNode(true);
    newTextEl.textContent = text;
    overlay.replaceChild(newTextEl, textEl);
    
    overlay.classList.remove('hidden');

    setTimeout(() => {
        overlay.classList.add('hidden');
        callback();
    }, 2500);
}

const wagerModal = document.getElementById('wager-modal');
const wagerTitle = document.getElementById('wager-title');
const fjCategoryDisplay = document.getElementById('fj-category');
const wagerScoreDisplay = document.getElementById('wager-score-display');
const wagerInput = document.getElementById('wager-input');
const submitWagerBtn = document.getElementById('submit-wager-btn');

function updateScore(amount) {
    currentScore += amount;
    if (scoreDisplay) {
        scoreDisplay.textContent = currentScore < 0 ? `-$${Math.abs(currentScore)}` : `$${currentScore}`;
    }
}

function openWagerModal(mode, category, clueData) {
    let maxWager = Math.max(currentScore, 1000);
    
    wagerTitle.textContent = mode === 'DD' ? "DAILY DOUBLE" : "FINAL JEOPARDY";
    fjCategoryDisplay.textContent = category;
    wagerScoreDisplay.textContent = currentScore < 0 ? `-$${Math.abs(currentScore)}` : `$${currentScore}`;
    
    wagerInput.max = maxWager;
    wagerInput.value = '';
    wagerModal.classList.remove('hidden');
    
    submitWagerBtn.onclick = () => {
        let wager = parseInt(wagerInput.value);
        if (isNaN(wager) || wager < 0 || wager > maxWager) {
            alert(`Please enter a valid wager between $0 and $${maxWager}.`);
            return;
        }
        wagerModal.classList.add('hidden');
        openModal(category, clueData, wager, mode === 'FJ'); 
    };
}

const modalCatVal = document.getElementById('modal-category-value');
const modalQuestion = document.getElementById('modal-question');
const choicesContainer = document.getElementById('choices-container');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreDisplay = document.getElementById('final-score-display');

function openModal(category, clueData, activeValue, isFJ = false) {
    modalCatVal.textContent = `${category} - $${activeValue}`;
    modalQuestion.textContent = clueData.question;
    
    const allAnswers = clueData.answersStr.split('|').map(ans => ans.trim());
    currentCorrectAnswer = allAnswers[0]; 
    const shuffledAnswers = [...allAnswers].sort(() => 0.5 - Math.random());
    
    choicesContainer.innerHTML = '';
    
    shuffledAnswers.forEach(ans => {
        const btn = document.createElement('button');
        btn.textContent = ans;
        
        btn.addEventListener('click', () => {
            if (ans === currentCorrectAnswer) {
                updateScore(activeValue); 
            } else {
                updateScore(-activeValue); 
            }
            jeopardyModal.classList.add('hidden'); 
            
            if (isFJ) {
                showGameOver();
            } else {
                checkRoundProgress(); 
            }
        });
        
        choicesContainer.appendChild(btn);
    });

    jeopardyModal.classList.remove('hidden');
}

function showGameOver() {
    const gameOverTitle = gameOverScreen.querySelector('h2');
    
    if (currentScore > 0) {
        gameOverTitle.textContent = "CONGRATULATIONS!";
        gameOverTitle.style.color = "#28a745"; 
    } else {
        gameOverTitle.textContent = "GAME OVER";
        gameOverTitle.style.color = "#dc3545"; 
    }

    finalScoreDisplay.textContent = currentScore < 0 ? `-$${Math.abs(currentScore)}` : `$${currentScore}`;
    gameOverScreen.classList.remove('hidden');
}

// ==========================================
// FLASHCARD LOGIC
// ==========================================
let allFlashcards = []; 
let currentFlashcards = []; 
let currentCardIndex = 0;

const fcFront = document.getElementById('flashcard-front');
const fcBack = document.getElementById('flashcard-back');
const flashcardElement = document.getElementById('flashcard');
const fcCounter = document.getElementById('fc-counter');
const fcRangeInput = document.getElementById('fc-range-input');

// Extracts a start and end value from reference strings for filter matching
function parseReferenceRange(refStr) {
    const match = refStr.match(/(?:[A-Za-z]+\s+)?(\d+):(\d+)(?:\s*-\s*(\d+)(?::(\d+))?)?/);
    if (!match) return null;

    const startCh = parseInt(match[1]);
    const startV = parseInt(match[2]);
    const startVal = startCh * 1000 + startV;

    let endVal = startVal;
    if (match[3]) {
        if (match[4]) {
            endVal = parseInt(match[3]) * 1000 + parseInt(match[4]);
        } else {
            endVal = startCh * 1000 + parseInt(match[3]);
        }
    }
    return { start: startVal, end: endVal };
}

async function loadFlashcardData() {
    const files = [
        'data/quiz3-memory.tsv',
        'data/quiz3-reference.tsv',
        'data/quiz3-regular.tsv',
        'data/quiz3-situation.tsv'
    ];

    try {
        const responses = await Promise.all(files.map(file => fetch(file)));
        const texts = await Promise.all(responses.map(res => res.text()));

        allFlashcards = []; 

        // Uses the filename to identify the type of flashcard question
        texts.forEach((tsv, index) => {
            const fileName = files[index];
            const typeMatch = fileName.match(/quiz3-(.*)\.tsv/);
            const cardType = typeMatch ? typeMatch[1] : "general";
            parseFlashcardTSV(tsv, cardType);
        });
        
        applyFlashcardFilter();

    } catch (error) {
        console.error("Error loading flashcard TSVs:", error);
        fcFront.innerHTML = "<p>Error loading flashcards. Ensure data files exist.</p>";
    }
}

// Reads the TSV structure, formats the face text, and stores the card type 
function parseFlashcardTSV(tsv, cardType) {
    const lines = tsv.replace(/\r/g, '').trim().split('\n');
    const displayType = cardType.charAt(0).toUpperCase() + cardType.slice(1); 
    
    for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        
        const parts = lines[i].split('\t').map(p => p.trim());
        let frontText = "";
        let backText = "";
        
        const refRange = parseReferenceRange(parts[0]);
        const typeBadge = `<div class="fc-type">${displayType}</div>`;

        // Splits the situation question string by the first occurrence of '*'
        if (cardType === 'situation' && parts.length >= 3) {
            const starIndex = parts[2].indexOf('*');
            let qPart = parts[2];
            let aPart = "";
            
            if (starIndex !== -1) {
                qPart = parts[2].substring(0, starIndex).trim();
                aPart = parts[2].substring(starIndex).trim();
            }
            
            frontText = `${typeBadge}<div class="fc-category">${parts[0]}</div><div>${parts[1]}</div><div style="margin-top:20px;">${qPart}</div>`;
            backText = `${typeBadge}<div style="margin-top:20px;">${aPart}</div>`;
        }
        else if (parts.length === 3) {
            frontText = `${typeBadge}<div class="fc-category">${parts[0]}</div><div>${parts[1]}</div>`;
            backText = `${typeBadge}<div style="margin-top:20px;">${parts[2]}</div>`;
        } 
        else if (parts.length >= 4) {
            frontText = `${typeBadge}<div class="fc-category">${parts[0]}</div><div class="fc-reference">${parts[1]}</div><div>${parts[2]}</div>`;
            backText = `${typeBadge}<div style="margin-top:20px;">${parts[3]}</div>`;
        }

        if (frontText && backText && refRange) {
            allFlashcards.push({ front: frontText, back: backText, range: refRange, type: cardType });
        }
    }
}

// Adjusts the active flashcards list based on user input range bounds and selected card types
function applyFlashcardFilter() {
    const userInput = fcRangeInput.value.trim();
    
    const selectedTypes = [];
    ['memory', 'reference', 'regular', 'situation'].forEach(type => {
        if (document.getElementById(`fc-type-${type}`).checked) {
            selectedTypes.push(type);
        }
    });
    
    let userRange = null;
    if (userInput !== "") {
        userRange = parseReferenceRange(userInput);
        if (!userRange) {
            alert("Please enter a valid range, e.g., Luke 22:60-23:13");
            return;
        }
    }
    
    currentFlashcards = allFlashcards.filter(card => {
        if (!selectedTypes.includes(card.type)) return false;
        
        if (userRange) {
            if (card.range.start > userRange.end || card.range.end < userRange.start) {
                return false;
            }
        }
        return true;
    });

    currentFlashcards.sort(() => 0.5 - Math.random());
    currentCardIndex = 0;
    
    if (currentFlashcards.length === 0) {
        fcFront.innerHTML = "<p>No flashcards match your criteria.</p>";
        fcBack.innerHTML = "";
        fcCounter.textContent = "Card 0 / 0";
    } else {
        displayCard(currentCardIndex);
    }
}

// Renders the specific card content into the DOM element
function displayCard(index) {
    if (currentFlashcards.length === 0) return;
    
    flashcardElement.classList.remove('is-flipped');
    
    setTimeout(() => {
        fcFront.innerHTML = currentFlashcards[index].front;
        fcBack.innerHTML = currentFlashcards[index].back;
        fcCounter.textContent = `Card ${index + 1} / ${currentFlashcards.length}`;
    }, 150);
}

// Flashcard UI Interaction Events
document.getElementById('fc-apply-btn').addEventListener('click', applyFlashcardFilter);

document.getElementById('flashcard-container').addEventListener('click', () => {
    if (currentFlashcards.length > 0) flashcardElement.classList.toggle('is-flipped');
});

document.getElementById('fc-flip-btn').addEventListener('click', (e) => {
    e.stopPropagation(); 
    if (currentFlashcards.length > 0) flashcardElement.classList.toggle('is-flipped');
});

document.getElementById('fc-next-btn').addEventListener('click', () => {
    if (currentCardIndex < currentFlashcards.length - 1) {
        currentCardIndex++;
        displayCard(currentCardIndex);
    }
});

document.getElementById('fc-prev-btn').addEventListener('click', () => {
    if (currentCardIndex > 0) {
        currentCardIndex--;
        displayCard(currentCardIndex);
    }
});