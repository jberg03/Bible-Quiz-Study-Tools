const mainMenu = document.getElementById('main-menu');
const jeopardyApp = document.getElementById('jeopardy-app');
const flashcardApp = document.getElementById('flashcard-app');
const drillApp = document.getElementById('drill-app');
const quizSelect = document.getElementById('quiz-select');

let loadedJeopardyQuiz = null;
let loadedFlashcardQuiz = null;
let loadedDrillData = false;

// Manages visibility and conditionally fetches new data based on dropdown selection
document.getElementById('btn-jeopardy').addEventListener('click', () => {
    mainMenu.classList.add('hidden');
    jeopardyApp.classList.remove('hidden');
    const selected = quizSelect.value;
    if (loadedJeopardyQuiz !== selected) {
        resetJeopardy();
        loadJeopardyData(selected);
    }
});

document.getElementById('btn-flashcards').addEventListener('click', () => {
    mainMenu.classList.add('hidden');
    flashcardApp.classList.remove('hidden');
    const selected = quizSelect.value;
    if (loadedFlashcardQuiz !== selected) {
        loadFlashcardData(selected);
    }
});

document.getElementById('btn-drills').addEventListener('click', () => {
    mainMenu.classList.add('hidden');
    drillApp.classList.remove('hidden');
    if (!loadedDrillData) {
        loadDrillData();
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

document.getElementById('d-back-btn').addEventListener('click', () => {
    drillApp.classList.add('hidden');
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

// Resets Jeopardy state variables to prepare for a fresh game
function resetJeopardy() {
    currentScore = 0;
    currentRound = 1;
    cluesAnsweredThisRound = 0;
    gameRounds = { single: [], double: [], final: null };
    if (scoreDisplay) scoreDisplay.textContent = "$0";
    board.innerHTML = "";
}

// Dynamically fetches files based on the dropdown filter
async function loadJeopardyData(selection) {
    let files = [];
    if (selection === '3' || selection === 'all') files.push('data/quiz3-jeopardy.tsv');
    if (selection === '4' || selection === 'all') files.push('data/quiz4-jeopardy.tsv');

    try {
        const responses = await Promise.all(files.map(file => fetch(file)));
        const texts = await Promise.all(responses.map(res => res.text()));
        
        const combinedText = texts.join('\n');
        parseJeopardyTSV(combinedText);
        initBoard(gameRounds.single, POINT_VALUES_SJ);
        loadedJeopardyQuiz = selection;
    } catch (error) {
        console.error("Error loading the TSV file:", error);
        board.innerHTML = "<p>Error loading game data. Ensure data files exist.</p>";
    }
}

// Parses TSV lines, skipping any header rows, and structures the game rounds
function parseJeopardyTSV(tsv) {
    const lines = tsv.replace(/\r/g, '').trim().split('\n');
    const categories = {};

    for (let i = 0; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const parts = lines[i].split('\t');
        if (parts.length < 3) continue; 
        
        const category = parts[0].trim();
        if (category.toLowerCase() === 'category') continue; 

        const question = parts[1].trim();
        const answersStr = parts[2].trim();
        
        if (!categories[category]) categories[category] = [];
        categories[category].push({ question, answersStr });
    }
    
    const allCategories = Object.entries(categories).sort(() => 0.5 - Math.random());
    
    // Ensure enough categories exist before slicing
    if (allCategories.length < 13) {
        console.warn("Not enough categories found to fill a full game.");
    }

    gameRounds.single = buildRoundData(allCategories.slice(0, 6), POINT_VALUES_SJ, 1);
    gameRounds.double = buildRoundData(allCategories.slice(6, 12), POINT_VALUES_DJ, 2);
    
    const fjCategory = allCategories[12] || allCategories[0]; // Fallback if short on categories
    const fjClue = fjCategory[1].sort(() => 0.5 - Math.random())[0]; 
    gameRounds.final = { category: fjCategory[0], clue: fjClue };
}

// Structures the columns, point values, and randomly assigns daily doubles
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

        for (let r = 0; r < finalizedClues.length; r++) allClueCoords.push({c, r});
    }

    allClueCoords.sort(() => 0.5 - Math.random());
    const availableDDs = Math.min(numDDs, allClueCoords.length);
    for (let i = 0; i < availableDDs; i++) {
        const coord = allClueCoords[i];
        roundData[coord.c].clues[coord.r].isDailyDouble = true;
    }

    return roundData;
}

// Injects the category headers and point value tiles into the DOM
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
            if (!cat.clues[row]) continue;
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

// Tracks game progression and triggers new rounds or game over based on answered clues
function checkRoundProgress() {
    cluesAnsweredThisRound++;
    
    // Calculates total clues generated for the active round (handles cases with fewer than 30)
    let totalCluesThisRound = 0;
    const currentRoundData = currentRound === 1 ? gameRounds.single : gameRounds.double;
    currentRoundData.forEach(cat => { totalCluesThisRound += cat.clues.length; });

    if (cluesAnsweredThisRound >= totalCluesThisRound) {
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

// Handles the full-screen text animation between rounds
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

// Modifies the active score integer and updates the DOM
function updateScore(amount) {
    currentScore += amount;
    if (scoreDisplay) {
        scoreDisplay.textContent = currentScore < 0 ? `-$${Math.abs(currentScore)}` : `$${currentScore}`;
    }
}

// Prepares and displays the wager input interface, clamping max values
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

// Parses multiple choice options, shuffles them, and attaches evaluation listeners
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

// Formats text properties on the final summary screen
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

// In-app play again button resets jeopardy variables and unhides board
document.getElementById('j-play-again-btn').addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    resetJeopardy();
    loadJeopardyData(loadedJeopardyQuiz);
});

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

// Extracts integer bounds from scripture reference text for range intersection logic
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

// Evaluates dropdown selection to construct file paths and fetches TSV data
async function loadFlashcardData(selection) {
    let files = [];
    const types = ['memory', 'reference', 'regular', 'situation'];

    if (selection === '3' || selection === 'all') {
        types.forEach(t => files.push(`data/quiz3-${t}.tsv`));
    }
    if (selection === '4' || selection === 'all') {
        types.forEach(t => files.push(`data/quiz4-${t}.tsv`));
    }

    try {
        const responses = await Promise.all(files.map(file => fetch(file)));
        const texts = await Promise.all(responses.map(res => res.text()));

        allFlashcards = []; 

        texts.forEach((tsv, index) => {
            const fileName = files[index];
            const typeMatch = fileName.match(/quiz\d-(.*)\.tsv/);
            const cardType = typeMatch ? typeMatch[1] : "general";
            parseFlashcardTSV(tsv, cardType);
        });
        
        loadedFlashcardQuiz = selection;
        applyFlashcardFilter();

    } catch (error) {
        console.error("Error loading flashcard TSVs:", error);
        fcFront.innerHTML = "<p>Error loading flashcards. Ensure data files exist.</p>";
    }
}

// Constructs HTML strings for front and back faces based on TSV structure rules
function parseFlashcardTSV(tsv, cardType) {
    const lines = tsv.replace(/\r/g, '').trim().split('\n');
    const displayType = cardType.charAt(0).toUpperCase() + cardType.slice(1); 
    
    for (let i = 0; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const parts = lines[i].split('\t').map(p => p.trim());
        if (parts.length < 2) continue;
        
        const firstCol = parts[0].toLowerCase();
        if (firstCol === 'category' || firstCol === 'reference' || firstCol === 'luke') continue;

        let frontText = "";
        let backText = "";
        
        const refRange = parseReferenceRange(parts[0]);
        const typeBadge = `<div class="fc-type">${displayType}</div>`;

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

// Filters master array based on checkbox toggles and input boundaries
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
            if (card.range.start > userRange.end || card.range.end < userRange.start) return false;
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

// Writes text data to DOM elements and safely resets animation rotation
function displayCard(index) {
    if (currentFlashcards.length === 0) return;
    
    flashcardElement.classList.remove('is-flipped');
    
    setTimeout(() => {
        fcFront.innerHTML = currentFlashcards[index].front;
        fcBack.innerHTML = currentFlashcards[index].back;
        fcCounter.textContent = `Card ${index + 1} / ${currentFlashcards.length}`;
    }, 150);
}

document.getElementById('fc-apply-btn').addEventListener('click', applyFlashcardFilter);
fcRangeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyFlashcardFilter();
});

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

// ==========================================
// BIBLE DRILL LOGIC
// ==========================================
let allDrillcards = [];
let currentDrillcards = [];
let currentDrillIndex = 0;

const dcFront = document.getElementById('drillcard-front');
const dcBack = document.getElementById('drillcard-back');
const drillcardElement = document.getElementById('drillcard');
const dcCounter = document.getElementById('dc-counter');
const dcVerseSelect = document.getElementById('dc-verse-select');

async function loadDrillData() {
    try {
        const response = await fetch('data/bible-drills.tsv');
        const text = await response.text();
        parseDrillTSV(text);
        loadedDrillData = true;
        
        // Populate the dropdown dynamically
        dcVerseSelect.innerHTML = '<option value="all">All Verses</option>';
        allDrillcards.forEach(card => {
            const opt = document.createElement('option');
            opt.value = card.reference;
            opt.textContent = card.reference;
            dcVerseSelect.appendChild(opt);
        });

        applyDrillFilter();
    } catch (error) {
        console.error("Error loading drill TSV:", error);
        dcFront.innerHTML = "<p>Error loading Bible drills. Ensure the data file exists.</p>";
        dcBack.innerHTML = "";
    }
}

function parseDrillTSV(tsv) {
    const lines = tsv.replace(/\r/g, '').trim().split('\n');
    allDrillcards = [];
    
    for (let i = 0; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const parts = lines[i].split('\t').map(p => p.trim());
        if (parts.length < 2) continue;
        
        const ref = parts[0];
        const text = parts[1];
        
        // Skip header
        if (ref.toLowerCase() === 'reference') continue;
        
        allDrillcards.push({ reference: ref, text: text });
    }
}

function applyDrillFilter() {
    const selectedVerse = dcVerseSelect.value;
    const mode = document.querySelector('input[name="drill-mode"]:checked').value;
    
    currentDrillcards = allDrillcards.filter(card => {
        if (selectedVerse === "all") return true;
        return card.reference === selectedVerse;
    });

    // Shuffle current cards for standard flashcard feel only if viewing all
    if (selectedVerse === "all") {
        currentDrillcards.sort(() => 0.5 - Math.random());
    }
    currentDrillIndex = 0;
    
    if (currentDrillcards.length === 0) {
        dcFront.innerHTML = "<p>No drills match your selection.</p>";
        dcBack.innerHTML = "";
        dcCounter.textContent = "Card 0 / 0";
    } else {
        displayDrillcard(currentDrillIndex, mode);
    }
}

function displayDrillcard(index, mode) {
    if (currentDrillcards.length === 0) return;
    
    drillcardElement.classList.remove('is-flipped');
    
    setTimeout(() => {
        const card = currentDrillcards[index];
        const typeBadge = `<div class="fc-type">Drill</div>`;
        
        if (mode === 'ref-to-text') {
            dcFront.innerHTML = `${typeBadge}<div class="fc-category" style="font-size: 2.2rem; margin-top: 40px;">${card.reference}</div>`;
            dcBack.innerHTML = `${typeBadge}<div style="font-size: 1.8rem; line-height: 1.6; padding: 10px; margin-top: 20px;">${card.text}</div>`;
        } else {
            dcFront.innerHTML = `${typeBadge}<div style="font-size: 1.8rem; line-height: 1.6; padding: 10px; margin-top: 20px;">${card.text}</div>`;
            dcBack.innerHTML = `${typeBadge}<div class="fc-category" style="font-size: 2.2rem; margin-top: 40px;">${card.reference}</div>`;
        }
        
        dcCounter.textContent = `Card ${index + 1} / ${currentDrillcards.length}`;
    }, 150);
}

dcVerseSelect.addEventListener('change', applyDrillFilter);

// Trigger filter application when Mode is changed
document.querySelectorAll('input[name="drill-mode"]').forEach(radio => {
    radio.addEventListener('change', () => {
        const mode = radio.value;
        if (currentDrillcards.length > 0) {
            displayDrillcard(currentDrillIndex, mode);
        }
    });
});

document.getElementById('drillcard-container').addEventListener('click', () => {
    if (currentDrillcards.length > 0) drillcardElement.classList.toggle('is-flipped');
});

document.getElementById('dc-flip-btn').addEventListener('click', (e) => {
    e.stopPropagation(); 
    if (currentDrillcards.length > 0) drillcardElement.classList.toggle('is-flipped');
});

document.getElementById('dc-next-btn').addEventListener('click', () => {
    if (currentDrillIndex < currentDrillcards.length - 1) {
        currentDrillIndex++;
        const mode = document.querySelector('input[name="drill-mode"]:checked').value;
        displayDrillcard(currentDrillIndex, mode);
    }
});

document.getElementById('dc-prev-btn').addEventListener('click', () => {
    if (currentDrillIndex > 0) {
        currentDrillIndex--;
        const mode = document.querySelector('input[name="drill-mode"]:checked').value;
        displayDrillcard(currentDrillIndex, mode);
    }
});