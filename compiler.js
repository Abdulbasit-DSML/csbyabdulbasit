/**
 * PseudoIDE — CsbyAbdulbasit
 * IGCSE 0478 / O-Level 2210 Pseudocode Compiler
 * Full-featured: line numbers, autocomplete, error detection,
 * variable trace, file handling sim, all syllabus constructs
 */

"use strict";

// ===================================================================
// DOM REFS
// ===================================================================
const editor         = document.getElementById('editor');
const lineNumbers    = document.getElementById('line-numbers');
const consoleOutput  = document.getElementById('console-output');
const errorsBody     = document.getElementById('errors-body');
const traceBody      = document.getElementById('trace-body');
const errBadge       = document.getElementById('err-badge');
const statusErrors   = document.getElementById('status-errors');
const statusLines    = document.getElementById('status-lines');
const cursorPos      = document.getElementById('cursor-pos');
const acPanel        = document.getElementById('autocomplete-panel');

// ===================================================================
// FONT SIZE
// ===================================================================
let fontSize = 15;
document.getElementById('btn-font-up').addEventListener('click', () => {
  fontSize = Math.min(fontSize + 1, 24);
  editor.style.fontSize = fontSize + 'px';
  updateLineNumbers();
});
document.getElementById('btn-font-down').addEventListener('click', () => {
  fontSize = Math.max(fontSize - 1, 10);
  editor.style.fontSize = fontSize + 'px';
  updateLineNumbers();
});

// ===================================================================
// THEME TOGGLE
// ===================================================================
let isDark = true;
document.getElementById('btn-theme').addEventListener('click', () => {
  isDark = !isDark;
  document.body.classList.toggle('light-theme', !isDark);
  document.getElementById('btn-theme').textContent = isDark ? '🌙' : '☀️';
});

// ===================================================================
// LINE NUMBERS
// ===================================================================
function updateLineNumbers() {
  const lines = editor.value.split('\n');
  const activeLine = getActiveLine();
  const errorLines = getErrorLines();

  lineNumbers.innerHTML = lines.map((_, i) => {
    const n = i + 1;
    let cls = 'ln';
    if (n === activeLine) cls += ' active';
    if (errorLines.has(n)) cls += ' error-line';
    return `<span class="${cls}">${n}</span>`;
  }).join('');

  lineNumbers.scrollTop = editor.scrollTop;
  statusLines.textContent = `${lines.length} line${lines.length !== 1 ? 's' : ''}`;
}

function getActiveLine() {
  const text = editor.value.substring(0, editor.selectionStart);
  return text.split('\n').length;
}

let _errorLineSet = new Set();
function getErrorLines() { return _errorLineSet; }

editor.addEventListener('scroll', () => { lineNumbers.scrollTop = editor.scrollTop; });
editor.addEventListener('keyup',  () => { updateLineNumbers(); updateCursorPos(); liveCheck(); });
editor.addEventListener('click',  () => { updateLineNumbers(); updateCursorPos(); });
editor.addEventListener('input',  () => { updateLineNumbers(); triggerAutocomplete(); });

function updateCursorPos() {
  const text = editor.value.substring(0, editor.selectionStart);
  const lines = text.split('\n');
  cursorPos.textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].length + 1}`;
}

// Init
updateLineNumbers();

// ===================================================================
// TAB KEY → 4 spaces
// ===================================================================
editor.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const s = editor.selectionStart;
    const end = editor.selectionEnd;
    editor.value = editor.value.substring(0, s) + '    ' + editor.value.substring(end);
    editor.selectionStart = editor.selectionEnd = s + 4;
    updateLineNumbers();
  }

  // Autocomplete keyboard nav
  if (acPanel.classList.contains('visible')) {
    const items = acPanel.querySelectorAll('.ac-item');
    let sel = [...items].findIndex(i => i.classList.contains('selected'));
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (sel < items.length - 1) {
        items[sel]?.classList.remove('selected');
        items[sel + 1]?.classList.add('selected');
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (sel > 0) {
        items[sel]?.classList.remove('selected');
        items[sel - 1]?.classList.add('selected');
      }
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      const selItem = acPanel.querySelector('.ac-item.selected');
      if (selItem) { e.preventDefault(); applyAutocomplete(selItem.dataset.insert); }
      else { hideAutocomplete(); }
    } else if (e.key === 'Escape') {
      hideAutocomplete();
    }
  }
});

// ===================================================================
// AUTOCOMPLETE
// ===================================================================
const AC_KEYWORDS = [
  { label: 'DECLARE',        insert: 'DECLARE  : ',           type: 'kw', hint: 'variable declaration' },
  { label: 'CONSTANT',       insert: 'CONSTANT  ← ',         type: 'kw', hint: 'constant declaration' },
  { label: 'INPUT',          insert: 'INPUT ',                type: 'kw', hint: 'read input' },
  { label: 'OUTPUT',         insert: 'OUTPUT ',               type: 'kw', hint: 'print output' },
  { label: 'IF',             insert: 'IF  THEN\n  \nENDIF',  type: 'kw', hint: 'conditional' },
  { label: 'IF...ELSE',      insert: 'IF  THEN\n  \n  ELSE\n  \nENDIF', type: 'kw' },
  { label: 'ELSEIF',         insert: 'ELSEIF  THEN',         type: 'kw' },
  { label: 'ELSE',           insert: 'ELSE',                  type: 'kw' },
  { label: 'ENDIF',          insert: 'ENDIF',                 type: 'kw' },
  { label: 'CASE OF',        insert: 'CASE OF \n  \n  OTHERWISE \nENDCASE', type: 'kw', hint: 'switch/case' },
  { label: 'ENDCASE',        insert: 'ENDCASE',               type: 'kw' },
  { label: 'FOR',            insert: 'FOR  ← 1 TO \n  \nNEXT ', type: 'kw', hint: 'count loop' },
  { label: 'FOR...STEP',     insert: 'FOR  ← 1 TO  STEP 1\n  \nNEXT ', type: 'kw' },
  { label: 'NEXT',           insert: 'NEXT ',                 type: 'kw' },
  { label: 'WHILE',          insert: 'WHILE  DO\n  \nENDWHILE', type: 'kw', hint: 'pre-condition loop' },
  { label: 'ENDWHILE',       insert: 'ENDWHILE',              type: 'kw' },
  { label: 'REPEAT',         insert: 'REPEAT\n  \nUNTIL ',   type: 'kw', hint: 'post-condition loop' },
  { label: 'UNTIL',          insert: 'UNTIL ',                type: 'kw' },
  { label: 'PROCEDURE',      insert: 'PROCEDURE ()\n  \nENDPROCEDURE', type: 'kw' },
  { label: 'ENDPROCEDURE',   insert: 'ENDPROCEDURE',          type: 'kw' },
  { label: 'CALL',           insert: 'CALL ',                 type: 'kw' },
  { label: 'FUNCTION',       insert: 'FUNCTION () RETURNS INTEGER\n  RETURN \nENDFUNCTION', type: 'kw' },
  { label: 'ENDFUNCTION',    insert: 'ENDFUNCTION',           type: 'kw' },
  { label: 'RETURN',         insert: 'RETURN ',               type: 'kw' },
  { label: 'RETURNS',        insert: 'RETURNS ',              type: 'kw' },
  { label: 'OPENFILE',       insert: 'OPENFILE "" FOR WRITE', type: 'kw', hint: 'file open' },
  { label: 'CLOSEFILE',      insert: 'CLOSEFILE ""',          type: 'kw' },
  { label: 'READFILE',       insert: 'READFILE "", ',         type: 'kw' },
  { label: 'WRITEFILE',      insert: 'WRITEFILE "", ',        type: 'kw' },
  { label: 'AND',            insert: 'AND ',                  type: 'kw' },
  { label: 'OR',             insert: 'OR ',                   type: 'kw' },
  { label: 'NOT',            insert: 'NOT ',                  type: 'kw' },
  { label: 'TRUE',           insert: 'TRUE',                  type: 'kw' },
  { label: 'FALSE',          insert: 'FALSE',                 type: 'kw' },
  { label: 'THEN',           insert: 'THEN',                  type: 'kw' },
  { label: 'DO',             insert: 'DO',                    type: 'kw' },
  { label: 'OF',             insert: 'OF',                    type: 'kw' },
  { label: 'OTHERWISE',      insert: 'OTHERWISE ',            type: 'kw' },
  // Types
  { label: 'INTEGER',        insert: 'INTEGER',               type: 'type' },
  { label: 'REAL',           insert: 'REAL',                  type: 'type' },
  { label: 'STRING',         insert: 'STRING',                type: 'type' },
  { label: 'CHAR',           insert: 'CHAR',                  type: 'type' },
  { label: 'BOOLEAN',        insert: 'BOOLEAN',               type: 'type' },
  // Array
  { label: 'ARRAY[1:10] OF INTEGER', insert: 'ARRAY[1:10] OF INTEGER', type: 'type' },
  // Built-in functions
  { label: 'LENGTH()',       insert: 'LENGTH()',               type: 'fn', hint: 'string length' },
  { label: 'UCASE()',        insert: 'UCASE()',                type: 'fn', hint: 'upper case' },
  { label: 'LCASE()',        insert: 'LCASE()',                type: 'fn', hint: 'lower case' },
  { label: 'SUBSTRING()',    insert: 'SUBSTRING(, 1, 1)',      type: 'fn', hint: 'extract substring' },
  { label: 'ROUND()',        insert: 'ROUND(, 2)',             type: 'fn', hint: 'round to decimal' },
  { label: 'RANDOM()',       insert: 'RANDOM()',               type: 'fn', hint: 'random 0..1' },
  { label: 'MOD()',          insert: 'MOD(, )',                type: 'fn', hint: 'modulo remainder' },
  { label: 'DIV()',          insert: 'DIV(, )',                type: 'fn', hint: 'integer division' },
];

function getCurrentWord() {
  const text = editor.value;
  const cursor = editor.selectionStart;
  let start = cursor;
  while (start > 0 && /\w/.test(text[start - 1])) start--;
  return { word: text.substring(start, cursor), start, end: cursor };
}

function triggerAutocomplete() {
  const { word } = getCurrentWord();
  if (!word || word.length < 1) { hideAutocomplete(); return; }
  const matches = AC_KEYWORDS.filter(k => k.label.toUpperCase().startsWith(word.toUpperCase()));
  if (!matches.length) { hideAutocomplete(); return; }

  acPanel.innerHTML = '';
  matches.slice(0, 10).forEach((m, i) => {
    const div = document.createElement('div');
    div.className = 'ac-item' + (i === 0 ? ' selected' : '');
    div.dataset.insert = m.insert;
    div.innerHTML = `<span class="ac-${m.type}">${m.label}</span><span class="ac-type">${m.type}</span>`;
    div.addEventListener('mousedown', (e) => { e.preventDefault(); applyAutocomplete(m.insert); });
    acPanel.appendChild(div);
  });

  // Position near cursor
  const lineHeight = fontSize * 1.6;
  const lines = editor.value.substring(0, editor.selectionStart).split('\n');
  const top = (lines.length) * lineHeight + 20;
  const col = lines[lines.length - 1].length;
  acPanel.style.top = top + 'px';
  acPanel.style.left = Math.min(col * (fontSize * 0.6), 300) + 'px';
  acPanel.classList.add('visible');
}

function applyAutocomplete(insert) {
  const { start, end } = getCurrentWord();
  // Replace current word
  const before = editor.value.substring(0, start);
  const after  = editor.value.substring(end);
  editor.value = before + insert + after;
  editor.selectionStart = editor.selectionEnd = start + insert.length;
  hideAutocomplete();
  updateLineNumbers();
  editor.focus();
}

function hideAutocomplete() {
  acPanel.classList.remove('visible');
}

editor.addEventListener('blur', () => setTimeout(hideAutocomplete, 150));

// ===================================================================
// LIVE ERROR CHECK (syntax hints before run)
// ===================================================================
const LIVE_ERRORS = [];

function liveCheck() {
  LIVE_ERRORS.length = 0;
  _errorLineSet = new Set();
  try { if (editor.value.trim()) compile(editor.value); }
  catch (e) { addErr(e.line || 1, e.message); }
  renderErrors();
  updateLineNumbers();
}

function addErr(line, msg, suggest = '') {
  LIVE_ERRORS.push({ line, msg, suggest });
  _errorLineSet.add(line);
}

function renderErrors() {
  const count = LIVE_ERRORS.length;
  errBadge.textContent = count;
  errBadge.classList.toggle('hidden', count === 0);

  if (count === 0) {
    errorsBody.innerHTML = '<div class="no-errors">✔ No errors detected</div>';
    statusErrors.className = 'status-ok';
    statusErrors.textContent = '✔ No errors';
  } else {
    statusErrors.className = 'status-error';
    statusErrors.textContent = `✕ ${count} error${count > 1 ? 's' : ''}`;
    errorsBody.innerHTML = LIVE_ERRORS.map(e =>
      `<div class="error-item">
        <div class="err-loc">Line ${e.line}</div>
        <div class="err-msg">✕ ${e.msg}</div>
        ${e.suggest ? `<div class="err-suggest">💡 ${e.suggest}</div>` : ''}
      </div>`
    ).join('');
  }
}

// ===================================================================
// OUTPUT TABS
// ===================================================================
document.querySelectorAll('.out-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.out-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.out-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
  });
});

// ===================================================================
// MODALS
// ===================================================================
document.getElementById('btn-reference').addEventListener('click', () => {
  document.getElementById('modal-reference').classList.add('open');
});
document.getElementById('close-reference').addEventListener('click', () => {
  document.getElementById('modal-reference').classList.remove('open');
});
document.getElementById('btn-tests').addEventListener('click', () => {
  buildTestCards();
  document.getElementById('modal-tests').classList.add('open');
});
document.getElementById('close-tests').addEventListener('click', () => {
  document.getElementById('modal-tests').classList.remove('open');
});
document.querySelectorAll('.modal-overlay').forEach(o => {
  o.addEventListener('click', (e) => { if (e.target === o) o.classList.remove('open'); });
});

// ===================================================================
// CLEAR BUTTON
// ===================================================================
document.getElementById('btn-clear').addEventListener('click', () => {
  editor.value = '';
  consoleOutput.innerHTML = '<div class="console-welcome"><div class="welcome-art">&gt; Cleared. Ready.</div></div>';
  traceBody.innerHTML = '<div class="no-errors">Run code to see variable trace</div>';
  updateLineNumbers();
  liveCheck();
});

// ===================================================================
// DIVIDER RESIZE
// ===================================================================
const divider     = document.getElementById('divider');
const editorPanel = document.getElementById('editor-panel');
let dragging = false;

divider.addEventListener('mousedown', () => { dragging = true; divider.classList.add('dragging'); });
document.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  const workspace = document.querySelector('.workspace');
  const wRect = workspace.getBoundingClientRect();
  let pct = ((e.clientX - wRect.left) / wRect.width) * 100;
  pct = Math.max(25, Math.min(75, pct));
  editorPanel.style.width = pct + '%';
});
document.addEventListener('mouseup', () => { dragging = false; divider.classList.remove('dragging'); });

// ===================================================================
// EXAMPLE CODE SNIPPETS
// ===================================================================
const EXAMPLES = {
  hello: `// Hello World — your first program!
OUTPUT "Hello, World!"
OUTPUT "Welcome to PseudoIDE"`,

  variables: `// Variables, Constants & Data Types
DECLARE Age : INTEGER
DECLARE Price : REAL
DECLARE Grade : CHAR
DECLARE Name : STRING
DECLARE IsPass : BOOLEAN
CONSTANT Pi ← 3.14159
CONSTANT MaxStudents ← 30

Age ← 17
Price ← 9.99
Grade ← 'A'
Name ← "Abdullah"
IsPass ← TRUE

OUTPUT "Name: ", Name
OUTPUT "Age: ", Age
OUTPUT "Price: ", Price
OUTPUT "Grade: ", Grade
OUTPUT "Passed: ", IsPass
OUTPUT "Pi constant: ", Pi`,

  ifelse: `// IF / ELSE / ELSEIF Statements
DECLARE Score : INTEGER
Score ← 75

// Simple IF
IF Score >= 50 THEN
  OUTPUT "You passed!"
ENDIF

// IF-ELSE
IF Score >= 50 THEN
  OUTPUT "Result: PASS"
  ELSE
  OUTPUT "Result: FAIL"
ENDIF

// IF-ELSEIF-ELSE (Grade bands)
IF Score >= 90 THEN
  OUTPUT "Grade: A"
  ELSEIF Score >= 80 THEN
    OUTPUT "Grade: B"
  ELSEIF Score >= 70 THEN
    OUTPUT "Grade: C"
  ELSEIF Score >= 60 THEN
    OUTPUT "Grade: D"
  ELSE
    OUTPUT "Grade: F"
ENDIF`,

  casef: `// CASE Statement
DECLARE Day : INTEGER
Day ← 3

CASE OF Day
  1 : OUTPUT "Monday"
  2 : OUTPUT "Tuesday"
  3 : OUTPUT "Wednesday"
  4 : OUTPUT "Thursday"
  5 : OUTPUT "Friday"
  6 : OUTPUT "Saturday"
  7 : OUTPUT "Sunday"
  OTHERWISE OUTPUT "Invalid day number"
ENDCASE`,

  forloop: `// FOR Loop — Count Controlled
// Basic FOR loop
FOR i ← 1 TO 5
  OUTPUT "Count: ", i
NEXT i

// FOR with STEP
OUTPUT "Even numbers:"
FOR n ← 2 TO 10 STEP 2
  OUTPUT n
NEXT n

// Counting backwards
OUTPUT "Countdown:"
FOR k ← 5 TO 1 STEP -1
  OUTPUT k
NEXT k
OUTPUT "Blast off!"`,

  whileloop: `// WHILE Loop — Pre-Condition
DECLARE Number : INTEGER
Number ← 1

WHILE Number <= 5 DO
  OUTPUT "Number is: ", Number
  Number ← Number + 1
ENDWHILE

// Sum until threshold
DECLARE Total : INTEGER
DECLARE Count : INTEGER
Total ← 0
Count ← 1

WHILE Total < 20 DO
  Total ← Total + Count
  Count ← Count + 1
ENDWHILE
OUTPUT "Total reached: ", Total`,

  repeatloop: `// REPEAT UNTIL — Post-Condition Loop
// Always runs at least once!
DECLARE Guess : INTEGER
Guess ← 0

REPEAT
  OUTPUT "Guess a number between 1-10:"
  INPUT Guess
  IF Guess <> 7 THEN
    OUTPUT "Wrong! Try again."
  ENDIF
UNTIL Guess = 7

OUTPUT "Correct! The answer was 7."`,

  array1d: `// 1D Array Operations
DECLARE Scores : ARRAY[1:5] OF INTEGER

// Assign values
Scores[1] ← 85
Scores[2] ← 92
Scores[3] ← 78
Scores[4] ← 95
Scores[5] ← 88

// Output all elements
OUTPUT "All scores:"
FOR i ← 1 TO 5
  OUTPUT "Scores[", i, "] = ", Scores[i]
NEXT i

// Find total and average
DECLARE Total : INTEGER
DECLARE Average : REAL
Total ← 0

FOR i ← 1 TO 5
  Total ← Total + Scores[i]
NEXT i

Average ← Total / 5
OUTPUT "Total: ", Total
OUTPUT "Average: ", Average

// Find maximum value
DECLARE Max : INTEGER
Max ← Scores[1]
FOR i ← 2 TO 5
  IF Scores[i] > Max THEN
    Max ← Scores[i]
  ENDIF
NEXT i
OUTPUT "Highest score: ", Max`,

  array2d: `// 2D Array — Multiplication Table
DECLARE Table : ARRAY[1:3, 1:3] OF INTEGER

// Fill the 2D array
FOR Row ← 1 TO 3
  FOR Col ← 1 TO 3
    Table[Row, Col] ← Row * Col
  NEXT Col
NEXT Row

// Output the 2D array
OUTPUT "3x3 Multiplication Table:"
FOR Row ← 1 TO 3
  FOR Col ← 1 TO 3
    OUTPUT Row, " x ", Col, " = ", Table[Row, Col]
  NEXT Col
NEXT Row`,

  bubblesort: `// Bubble Sort Algorithm
DECLARE List : ARRAY[1:6] OF INTEGER
DECLARE Temp : INTEGER

// Initialise unsorted array
List[1] ← 64
List[2] ← 34
List[3] ← 25
List[4] ← 12
List[5] ← 22
List[6] ← 11

OUTPUT "Before sorting:"
FOR i ← 1 TO 6
  OUTPUT List[i]
NEXT i

// Bubble sort (nested loops)
FOR i ← 1 TO 5
  FOR j ← 1 TO 6 - i
    IF List[j] > List[j + 1] THEN
      // Swap
      Temp ← List[j]
      List[j] ← List[j + 1]
      List[j + 1] ← Temp
    ENDIF
  NEXT j
NEXT i

OUTPUT "After sorting (ascending):"
FOR i ← 1 TO 6
  OUTPUT List[i]
NEXT i`,

  linearsearch: `// Linear Search Algorithm
DECLARE Names : ARRAY[1:5] OF STRING
DECLARE Target : STRING
DECLARE Found : BOOLEAN
DECLARE Position : INTEGER

// Setup data
Names[1] ← "Ahmed"
Names[2] ← "Sara"
Names[3] ← "Ali"
Names[4] ← "Fatima"
Names[5] ← "Omar"

Target ← "Ali"
Found ← FALSE
Position ← 0

// Linear search
FOR i ← 1 TO 5
  IF Names[i] = Target THEN
    Found ← TRUE
    Position ← i
  ENDIF
NEXT i

// Report result
IF Found = TRUE THEN
  OUTPUT Target, " found at position ", Position
  ELSE
  OUTPUT Target, " was not found in the list"
ENDIF`,

  strings: `// String Operations
DECLARE Word : STRING
DECLARE Initial : STRING
Word ← "Hello World"

// Built-in string functions
OUTPUT "Original: ", Word
OUTPUT "Length: ", LENGTH(Word)
OUTPUT "Uppercase: ", UCASE(Word)
OUTPUT "Lowercase: ", LCASE(Word)
OUTPUT "First 5 chars: ", SUBSTRING(Word, 1, 5)
OUTPUT "Last 5 chars: ", SUBSTRING(Word, 7, 5)

// String comparison
DECLARE Pass : STRING
Pass ← "Secret123"

IF Pass = "Secret123" THEN
  OUTPUT "Password correct!"
  ELSE
  OUTPUT "Wrong password."
ENDIF

// Using LENGTH in a loop
DECLARE Msg : STRING
Msg ← "IGCSE"
OUTPUT "Characters in IGCSE:"
FOR k ← 1 TO LENGTH(Msg)
  OUTPUT SUBSTRING(Msg, k, 1)
NEXT k`,

  functions: `// Functions — return values to the caller
FUNCTION Square(N : INTEGER) RETURNS INTEGER
  RETURN N * N
ENDFUNCTION

FUNCTION Cube(N : INTEGER) RETURNS INTEGER
  RETURN N * N * N
ENDFUNCTION

FUNCTION Max(A : INTEGER, B : INTEGER) RETURNS INTEGER
  IF A > B THEN
    RETURN A
    ELSE
    RETURN B
  ENDIF
ENDFUNCTION

FUNCTION CircleArea(R : REAL) RETURNS REAL
  CONSTANT Pi ← 3.14159
  RETURN Pi * R * R
ENDFUNCTION

// Call the functions
OUTPUT "Square of 5: ", Square(5)
OUTPUT "Cube of 3: ", Cube(3)
OUTPUT "Max of 8,13: ", Max(8, 13)
OUTPUT "Circle area r=4: ", CircleArea(4.0)`,

  procedures: `// Procedures — execute a block of code
PROCEDURE PrintLine(Size : INTEGER)
  DECLARE i : INTEGER
  FOR i ← 1 TO Size
    OUTPUT "-"
  NEXT i
ENDPROCEDURE

PROCEDURE PrintHeader(Title : STRING)
  OUTPUT "=== ", Title, " ==="
ENDPROCEDURE

PROCEDURE Greet(Name : STRING, Times : INTEGER)
  DECLARE j : INTEGER
  FOR j ← 1 TO Times
    OUTPUT "Hello, ", Name, "!"
  NEXT j
ENDPROCEDURE

// Call the procedures
CALL PrintHeader("Student Report")
CALL PrintLine(20)
CALL Greet("Ahmed", 3)
CALL PrintLine(20)`,

  filehandling: `// File Handling (Simulated)
// NOTE: In this IDE, files are simulated in-memory.
// In real exams, this is the required syntax.

DECLARE StudentName : STRING
DECLARE StudentScore : INTEGER

// WRITE to a file
OPENFILE "students.txt" FOR WRITE
StudentName ← "Ahmed Ali"
StudentScore ← 95
WRITEFILE "students.txt", StudentName
WRITEFILE "students.txt", StudentScore
CLOSEFILE "students.txt"

OUTPUT "Data written to students.txt"

// READ from the same file
OPENFILE "students.txt" FOR READ
READFILE "students.txt", StudentName
READFILE "students.txt", StudentScore
CLOSEFILE "students.txt"

OUTPUT "Read back: ", StudentName, " scored ", StudentScore`,

  totalling: `// Totalling, Counting, Max, Min, Average
DECLARE Values : ARRAY[1:8] OF INTEGER
Values[1] ← 45
Values[2] ← 82
Values[3] ← 31
Values[4] ← 97
Values[5] ← 56
Values[6] ← 14
Values[7] ← 73
Values[8] ← 60

DECLARE Total   : INTEGER
DECLARE Count   : INTEGER
DECLARE Maximum : INTEGER
DECLARE Minimum : INTEGER
DECLARE Average : REAL

// Initialise
Total   ← 0
Count   ← 0
Maximum ← Values[1]
Minimum ← Values[1]

// Single pass for all stats
FOR i ← 1 TO 8
  Total ← Total + Values[i]
  Count ← Count + 1
  IF Values[i] > Maximum THEN
    Maximum ← Values[i]
  ENDIF
  IF Values[i] < Minimum THEN
    Minimum ← Values[i]
  ENDIF
NEXT i

Average ← Total / Count

OUTPUT "Count  : ", Count
OUTPUT "Total  : ", Total
OUTPUT "Average: ", Average
OUTPUT "Maximum: ", Maximum
OUTPUT "Minimum: ", Minimum`
};

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    const ex = EXAMPLES[chip.dataset.ex];
    if (ex) {
      editor.value = ex;
      updateLineNumbers();
      liveCheck();
      editor.focus();
    }
  });
});

// ===================================================================
// VIRTUAL FILE SYSTEM (for file handling simulation)
// ===================================================================
const VFS = {};

// ===================================================================
// VARIABLE TRACER
// ===================================================================
let traceVars = {};

function updateTrace() {
  if (Object.keys(traceVars).length === 0) {
    traceBody.innerHTML = '<div class="no-errors">No variables tracked yet</div>';
    return;
  }
  let html = `<table class="trace-table">
    <thead><tr><th>Variable</th><th>Value</th><th>Type</th></tr></thead><tbody>`;
  for (const [k, v] of Object.entries(traceVars)) {
    const type = typeof v === 'number' ? 'NUMBER' : typeof v === 'boolean' ? 'BOOLEAN' : 'STRING';
    const cls = type === 'NUMBER' ? 'trace-val-num' : type === 'BOOLEAN' ? 'trace-val-bool' : 'trace-val-str';
    html += `<tr><td>${escHtml(k)}</td><td class="${cls}">${escHtml(String(v))}</td><td>${type}</td></tr>`;
  }
  html += '</tbody></table>';
  traceBody.innerHTML = html;
}

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ===================================================================
// CONSOLE HELPERS
// ===================================================================
function printLine(text, cls = 'console-line') {
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = String(text);
  consoleOutput.appendChild(div);
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

function printError(msg) {
  printLine(msg, 'console-error');
}

function printSep() {
  const div = document.createElement('div');
  div.className = 'console-sep';
  consoleOutput.appendChild(div);
}

// ===================================================================
// CORE COMPILER / TRANSPILER
// ===================================================================
document.getElementById('btn-run').addEventListener('click', runCode);

// Pseudocode engine: tokens -> parser -> async JavaScript
class PErr extends Error { constructor(m, line) { super(m); this.line = line; } }
function lex(src) {
  const re = /(\/\/.*)|(\n)|([ \t\r]+)|(["“”][^"“”\n]*["“”])|(['‘’ꞌ][^'‘’ꞌ\n]?['‘’ꞌ])|(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|(<-|←|<>|<=|>=|[=<>+\-–*\/^&()\[\],:])|(.)/g;
  const out = []; let m, line = 1;
  while ((m = re.exec(src))) {
    if (m[2]) line++;
    else if (m[4] !== undefined) out.push({ t: 'str', v: m[4].slice(1, -1), line });
    else if (m[5] !== undefined) out.push({ t: 'str', v: m[5].slice(1, -1), line });
    else if (m[6]) out.push({ t: 'num', v: m[6], line });
    else if (m[7]) out.push({ t: 'id', v: m[7], line });
    else if (m[8]) out.push({ t: 'op', v: m[8] === '<-' ? '←' : m[8] === '–' ? '-' : m[8], line });
    else if (m[9]) throw new PErr(`Unexpected character ${m[9]}`, line);
  }
  out.push({ t: 'end', v: 'end of program', line });
  return out;
}
const RESERVED = new Set('DECLARE CONSTANT INPUT OUTPUT IF THEN ELSE ELSEIF ENDIF CASE OF OTHERWISE ENDCASE FOR TO STEP NEXT WHILE DO ENDWHILE REPEAT UNTIL PROCEDURE ENDPROCEDURE FUNCTION RETURNS RETURN ENDFUNCTION CALL OPENFILE READFILE WRITEFILE CLOSEFILE AND OR NOT TRUE FALSE'.split(' '));
const BUILTIN = { LENGTH: 1, UCASE: 1, LCASE: 1, SUBSTRING: 3, ROUND: 2, RANDOM: 0, MOD: 2, DIV: 2 };
const TYPES = ['INTEGER', 'REAL', 'STRING', 'CHAR', 'BOOLEAN'];

function compile(src) {
  const tk = lex(src); let p = 0;
  const globals = new Map(), routines = new Map(), calls = [];
  let locals = null, inFunc = false;
  const peek = (n = 0) => tk[p + n];
  const is = (v, n = 0) => peek(n).t !== 'str' && peek(n).v.toUpperCase() === v;
  const eat = v => is(v) && ++p;
  const need = (v, hint) => { if (!eat(v)) throw new PErr(`Expected ${v} but found ${peek().v}${hint ? '. ' + hint : ''}`, peek(-1 * (p > 0))?.line || 1); };
  const name = () => { const t = peek(); if (t.t !== 'id' || RESERVED.has(t.v.toUpperCase())) throw new PErr(`Expected a name but found ${t.v}`, t.line); p++; return t.v; };
  const use = n => { if (!(locals && locals.has(n)) && !globals.has(n)) globals.set(n, null); return 'v_' + n; };
  const typeOf = n => (locals && locals.has(n) ? locals.get(n) : globals.get(n)) || '';

  const LEVELS = [['OR'], ['AND'], ['=', '<>', '<', '>', '<=', '>='], ['+', '-', '&'], ['*', '/'], ['^']];
  const JS = { OR: '||', AND: '&&', '=': '===', '<>': '!==', '^': '**' };
  function expr(l = 0) {
    if (l === 2 && eat('NOT')) return `(!${expr(2)})`;
    if (l === LEVELS.length) return unary();
    let a = expr(l + 1);
    for (;;) {
      const op = LEVELS[l].find(o => is(o)); if (!op) return a;
      const line = peek().line; p++;
      const b = expr(l + 1);
      a = op === '/' ? `$.divide(${a},${b},${line})` : op === '&' ? `($.str(${a})+$.str(${b}))` : `(${a} ${JS[op] || op} ${b})`;
    }
  }
  function unary() {
    if (eat('-')) return `(-(${unary()}))`;
    const t = peek();
    if (t.t === 'num') { p++; return String(Number(t.v)); }
    if (t.t === 'str') { p++; return JSON.stringify(t.v); }
    if (eat('(')) { const e = expr(); need(')'); return `(${e})`; }
    if (eat('TRUE')) return 'true';
    if (eat('FALSE')) return 'false';
    const up = t.v.toUpperCase();
    if (t.t === 'id' && up in BUILTIN) {
      p++; const a = args();
      if (a.length !== BUILTIN[up]) throw new PErr(`${up} needs ${BUILTIN[up]} value(s)`, t.line);
      return `$.${up}(${[...a, t.line]})`;
    }
    const n = name();
    if (is('(')) { calls.push([n, t.line, 'FUNCTION']); return `(await f_${n}(${args()}))`; }
    if (eat('[')) return `$.get(${use(n)},${index()},"${n}",${t.line})`;
    return `$.val(${use(n)},"${n}",${t.line})`;
  }
  function args() { const a = []; if (eat('(')) { if (!eat(')')) { do a.push(expr()); while (eat(',')); need(')'); } } return a; }
  function index() { const i = [expr()]; if (eat(',')) i.push(expr()); need(']'); return `[${i}]`; }
  // where a value is stored
  function target() {
    const line = peek().line, n = name();
    if (eat('[')) { const i = index(); return { n, line, type: typeOf(n), set: v => `$.set(${use(n)},${i},${v},"${n}",${line});` }; }
    use(n);
    return { n, line, type: typeOf(n), set: v => `v_${n}=$.check("${typeOf(n)}",${v},"${n}",${line});$.trace("${n}",v_${n},${line});` };
  }
  function block(...stop) {
    let out = '';
    while (!stop.some(s => is(s))) {
      if (peek().t === 'end') throw new PErr(`Missing ${stop.join(' or ')}`, peek().line);
      out += statement() + '\n';
    }
    return out;
  }
  const literal = () => { const neg = eat('-') ? '-' : ''; const t = peek(); if (t.t === 'num') { p++; return neg + Number(t.v); } if (t.t === 'str') { p++; return JSON.stringify(t.v); } if (eat('TRUE')) return 'true'; if (eat('FALSE')) return 'false'; throw new PErr(`Expected a fixed value but found ${t.v}`, t.line); };
  function statement() {
    const line = peek().line, tick = `await $.tick(${line});`;
    if (eat('DECLARE')) {
      const names = [name()]; while (eat(',')) names.push(name());
      need(':', 'Write DECLARE Name : TYPE');
      let bounds = null;
      if (eat('ARRAY')) {
        need('['); bounds = [];
        do { const lo = expr(); need(':'); bounds.push(`[${lo},${expr()}]`); } while (eat(','));
        need(']'); need('OF');
      }
      const type = peek().v.toUpperCase();
      if (!TYPES.includes(type)) throw new PErr(`Unknown data type ${peek().v}`, line);
      p++;
      return names.map(n => { (locals || globals).set(n, bounds ? '' : type); return bounds ? `v_${n}=$.array("${type}",[${bounds}],${line});` : ''; }).join('');
    }
    if (eat('CONSTANT')) { const n = name(); if (!eat('←') && !eat('=')) need('←'); const v = literal(); (locals || globals).set(n, 'CONSTANT'); return `v_${n}=${v};`; }
    if (eat('OUTPUT')) { const a = []; do a.push(expr()); while (eat(',')); return `$.output([${a}],${line});`; }
    if (eat('INPUT')) { const x = target(); return x.set(`await $.input("${x.type}","${x.n}")`); }
    if (eat('IF')) {
      const branch = () => { const c = expr(); need('THEN', 'Every IF needs THEN'); let s = `if(${c}){${block('ELSE', 'ELSEIF', 'ENDIF')}}`;
        if (eat('ELSEIF')) return s + `else{${branch()}}`;
        if (eat('ELSE')) s += `else{${block('ENDIF')}}`;
        need('ENDIF'); return s; };
      return branch();
    }
    if (eat('CASE')) {
      need('OF'); const subject = expr(); let out = `{const c=${subject};`, first = true;
      while (!eat('ENDCASE')) {
        if (eat('OTHERWISE')) { eat(':'); const s = statement(); out += first ? s : `else{${s}}`; need('ENDCASE', 'OTHERWISE must be the last case'); break; }
        const a = literal(); const test = eat('TO') ? `c>=${a}&&c<=${literal()}` : `c===${a}`;
        need(':');
        out += `${first ? '' : 'else '}if(${test}){${statement()}}`; first = false;
      }
      return out + '}';
    }
    if (eat('FOR')) {
      const x = target(); if (!eat('←') && !eat('=')) need('←');
      const from = expr(); need('TO'); const to = expr(); const step = eat('STEP') ? expr() : '1';
      const body = block('NEXT'); need('NEXT');
      if (peek().t === 'id' && !RESERVED.has(peek().v.toUpperCase()) && peek().line === peek(-1).line) { const n = name(); if (n !== x.n) throw new PErr(`NEXT ${n} does not match FOR ${x.n}`, peek(-1).line); }
      return `for(let i=$.int(${from},${line}),e=$.int(${to},${line}),s=$.step(${step},${line});s>0?i<=e:i>=e;i+=s){${tick}${x.set('i')}\n${body}}`;
    }
    if (eat('WHILE')) { const c = expr(); need('DO', 'Every WHILE needs DO'); const b = block('ENDWHILE'); p++; return `while(${c}){${tick}${b}}`; }
    if (eat('REPEAT')) { const b = block('UNTIL'); p++; return `do{${tick}${b}}while(!(${expr()}));`; }
    const isFunc = is('FUNCTION');
    if (eat('PROCEDURE') || eat('FUNCTION')) {
      if (locals) throw new PErr('A procedure or function cannot be inside another one', line);
      const n = name(); routines.set(n, isFunc ? 'FUNCTION' : 'PROCEDURE'); locals = new Map(); inFunc = isFunc;
      const params = [];
      if (eat('(') && !eat(')')) { do { const a = name(); need(':'); locals.set(a, peek().v.toUpperCase()); p++; params.push('v_' + a); } while (eat(',')); need(')'); }
      if (isFunc) { need('RETURNS'); p++; }
      const end = isFunc ? 'ENDFUNCTION' : 'ENDPROCEDURE';
      const body = block(end); p++;
      const own = [...locals.keys()].map(k => 'v_' + k).filter(k => !params.includes(k));
      locals = null;
      return `async function f_${n}(${params}){$.enter(${line});${own.length ? `let ${own};` : ''}try{${body}${isFunc ? `$.fail("${n} did not RETURN a value",${line});` : ''}}finally{$.leave()}}`;
    }
    if (eat('RETURN')) { if (!inFunc || !locals) throw new PErr('RETURN can only be used inside a FUNCTION', line); return `return ${expr()};`; }
    if (eat('CALL')) { const n = name(); calls.push([n, line, 'PROCEDURE']); return `await f_${n}(${args()});`; }
    if (eat('OPENFILE')) { const f = expr(); need('FOR'); const mode = peek().v.toUpperCase(); if (!['READ', 'WRITE'].includes(mode)) throw new PErr('Use FOR READ or FOR WRITE', line); p++; return `$.open(${f},"${mode}",${line});`; }
    if (eat('CLOSEFILE')) return `$.close(${expr()},${line});`;
    if (eat('WRITEFILE')) { const f = expr(); need(','); return `$.write(${f},${expr()},${line});`; }
    if (eat('READFILE')) { const f = expr(); need(','); const x = target(); return x.set(`$.read(${f},${line})`); }
    const x = target();
    if (x.type === 'CONSTANT') throw new PErr(`${x.n} is a CONSTANT and cannot be changed`, line);
    need('←', 'Use ← or <- to assign a value');
    return x.set(expr());
  }
  let main = '';
  while (peek().t !== 'end') main += statement() + '\n';
  for (const [n, line, kind] of calls) if (routines.get(n) !== kind) throw new PErr(`There is no ${kind} called ${n}`, line);
  return (globals.size ? `let ${[...globals.keys()].map(k => 'v_' + k)};\n` : '') + main;
}

function makeRuntime(io) {
  let steps = 0, depth = 0; const files = {};
  const fail = (m, line) => { throw new PErr(m, line); };
  const num = (x, line) => typeof x === 'number' ? x : fail(`Expected a number but got ${JSON.stringify(x)}`, line);
  const int = (x, line) => Number.isInteger(x) ? x : fail(`Expected a whole number but got ${x}`, line);
  const str = x => typeof x === 'boolean' ? (x ? 'TRUE' : 'FALSE') : typeof x === 'number' ? String(+x.toPrecision(12)) : String(x);
  const check = (type, v, n, line) => {
    const ok = { INTEGER: Number.isInteger(v), REAL: typeof v === 'number', STRING: typeof v === 'string', CHAR: typeof v === 'string' && v.length <= 1, BOOLEAN: typeof v === 'boolean' }[type];
    if (ok === false) fail(`${n} is ${type}, so it cannot store ${JSON.stringify(v)}`, line);
    return v;
  };
  const key = (a, i, n, line) => {
    if (!a || !a.bounds) fail(`${n} is not an array. DECLARE it first`, line);
    if (i.length !== a.bounds.length) fail(`${n} needs ${a.bounds.length} index value(s)`, line);
    i.forEach((x, d) => { const [lo, hi] = a.bounds[d]; if (!Number.isInteger(x) || x < lo || x > hi) fail(`Index ${x} is outside ${n}[${lo}:${hi}]`, line); });
    return i.join(',');
  };
  const file = (f, mode, line) => { const x = files[f]; if (!x || x.mode !== mode) fail(`Open "${f}" FOR ${mode} first`, line); return x; };
  return {
    fail, str, check, int,
    async tick(line) { if (++steps > 100000) fail('Stopped: the loop ran over 100,000 times. Check its condition', line); if (steps % 500 === 0) await io.pause(); },
    enter(line) { if (++depth > 500) fail('Too many calls inside calls. Check your recursion', line); },
    leave() { depth--; },
    val: (v, n, line) => v === undefined ? fail(`${n} has no value yet`, line) : v,
    step: (s, line) => int(s, line) || fail('STEP cannot be 0', line),
    array: (type, bounds) => ({ type, bounds, data: new Map() }),
    get(a, i, n, line) { const k = key(a, i, n, line); return a.data.has(k) ? a.data.get(k) : fail(`${n}[${k}] has no value yet`, line); },
    set(a, i, v, n, line) { const k = key(a, i, n, line); a.data.set(k, check(a.type, v, n, line)); io.trace(`${n}[${k}]`, v, line); },
    trace: (n, v, line) => io.trace(n, v, line),
    output: (parts, line) => io.print(parts.map(str).join(''), line),
    async input(type, n) {
      for (;;) {
        const s = await io.read(n), up = s.trim().toUpperCase(), isNum = up !== '' && !isNaN(up);
        if (type === 'STRING') return s;
        if (type === 'CHAR') { if (s.length === 1) return s; }
        else if (type === 'BOOLEAN') { if (up === 'TRUE' || up === 'FALSE') return up === 'TRUE'; }
        else if (type === 'INTEGER') { if (isNum && Number.isInteger(+up)) return +up; }
        else if (type === 'REAL') { if (isNum) return +up; }
        else return isNum ? +up : s;
        io.print(`Please enter a value of type ${type}`);
      }
    },
    divide: (a, b, line) => num(b, line) === 0 ? fail('Cannot divide by zero', line) : num(a, line) / b,
    DIV: (a, b, line) => int(b, line) === 0 ? fail('Cannot divide by zero', line) : Math.trunc(int(a, line) / b),
    MOD: (a, b, line) => int(b, line) === 0 ? fail('Cannot divide by zero', line) : int(a, line) % b,
    ROUND: (x, d, line) => Number(Math.round(Number(num(x, line) + 'e' + int(d, line))) + 'e-' + d),
    RANDOM: () => Math.random(),
    LENGTH: s => String(s).length,
    UCASE: s => String(s).toUpperCase(),
    LCASE: s => String(s).toLowerCase(),
    SUBSTRING: (s, a, n, line) => (a >= 1 && n >= 0 && a - 1 + n <= String(s).length) ? String(s).substr(a - 1, n) : fail(`SUBSTRING is outside the text "${s}"`, line),
    open(f, mode) { const old = files[f]; files[f] = { mode, lines: mode === 'WRITE' ? [] : old?.lines || [], pos: 0 }; },
    close(f, line) { if (!files[f]?.mode) fail(`"${f}" is not open`, line); files[f].mode = null; },
    write(f, v, line) { file(f, 'WRITE', line).lines.push(v); },
    read(f, line) { const x = file(f, 'READ', line); return x.pos < x.lines.length ? x.lines[x.pos++] : fail(`No more lines in "${f}"`, line); },
  };
}
const AsyncFn = Object.getPrototypeOf(async function () {}).constructor;
const runPseudo = (src, io) => new AsyncFn('$', compile(src))(makeRuntime(io));
let runId = 0;
function readFromConsole(label, id) {
  return new Promise(resolve => {
    const row = document.createElement('div'), box = document.createElement('input');
    row.className = 'console-input-line';
    box.setAttribute('aria-label', `Input ${label}`);
    box.placeholder = `Type ${label}, then press Enter`;
    box.style.cssText = 'font:inherit;color:inherit;background:transparent;border:0;border-bottom:2px solid;width:70%';
    box.onkeydown = e => { if (e.key !== 'Enter' || id !== runId) return; const v = box.value; row.textContent = v; resolve(v); };
    row.appendChild(box); consoleOutput.appendChild(row); box.focus();
  });
}
async function runCode() {
  const id = ++runId; // a new run or Clear abandons the old one
  const stopIfOld = () => { if (id !== runId) throw new PErr('stopped'); };
  consoleOutput.innerHTML = ''; traceVars = {};
  document.querySelector('[data-tab="console"]').click();
  if (!editor.value.trim()) return printLine('No code to run.', 'console-warn');
  try {
    await runPseudo(editor.value, {
      print: s => { stopIfOld(); printLine(s, 'console-line'); },
      trace: (n, v) => { traceVars[n] = v; },
      read: async n => { updateTrace(); const v = await readFromConsole(n, id); stopIfOld(); return v; },
      pause: () => new Promise(r => setTimeout(() => { if (id === runId) r(); })),
    });
    if (id === runId) printLine('✔ Execution complete', 'console-warn');
  } catch (e) {
    if (id !== runId) return;
    printError(e.line ? `Line ${e.line}: ${e.message}` : e.message);
  }
  updateTrace();
}
document.getElementById('btn-clear').addEventListener('click', () => { runId++; });

const TEST_QUESTIONS = [
  {
    tag: 'Variables',
    title: 'Temperature Converter',
    desc: 'Declare a REAL variable Celsius. Ask user to input a temperature. Convert it to Fahrenheit using: F = C × 9/5 + 32. Output the result.',
    starter: `// Temperature Converter
DECLARE Celsius : REAL
DECLARE Fahrenheit : REAL

// Your code here:
INPUT Celsius
Fahrenheit ← Celsius * 9 / 5 + 32
OUTPUT "Fahrenheit: ", Fahrenheit`
  },
  {
    tag: 'IF / ELSE',
    title: 'Grade Calculator',
    desc: 'Ask the user for a score (0–100). Use IF/ELSEIF/ELSE to output the grade: A (90+), B (80+), C (70+), D (60+), F (below 60).',
    starter: `// Grade Calculator
DECLARE Score : INTEGER

INPUT Score

// Add your grade logic here:
IF Score >= 90 THEN
  OUTPUT "Grade: A"
  ELSEIF Score >= 80 THEN
    OUTPUT "Grade: B"
  ELSEIF Score >= 70 THEN
    OUTPUT "Grade: C"
  ELSEIF Score >= 60 THEN
    OUTPUT "Grade: D"
  ELSE
    OUTPUT "Grade: F"
ENDIF`
  },
  {
    tag: 'Loops',
    title: 'Multiplication Table',
    desc: 'Ask user to input a number N. Use a FOR loop to print the full multiplication table from N×1 to N×12.',
    starter: `// Multiplication Table
DECLARE N : INTEGER

INPUT N

FOR i ← 1 TO 12
  OUTPUT N, " x ", i, " = ", N * i
NEXT i`
  },
  {
    tag: 'Loops',
    title: 'Sum of Digits',
    desc: 'Ask user to input a positive integer. Use a WHILE loop to sum all digits. Output the digit sum.',
    starter: `// Sum of Digits
DECLARE Num : INTEGER
DECLARE Sum : INTEGER
Sum ← 0

INPUT Num

WHILE Num > 0 DO
  Sum ← Sum + MOD(Num, 10)
  Num ← DIV(Num, 10)
ENDWHILE

OUTPUT "Sum of digits: ", Sum`
  },
  {
    tag: 'Arrays',
    title: 'Find Min and Max',
    desc: 'Declare an integer array of 6 elements. Ask the user to input all 6 values. Find and output the minimum and maximum values.',
    starter: `// Find Min and Max
DECLARE Data : ARRAY[1:6] OF INTEGER
DECLARE Min : INTEGER
DECLARE Max : INTEGER

FOR i ← 1 TO 6
  INPUT Data[i]
NEXT i

Min ← Data[1]
Max ← Data[1]

FOR i ← 2 TO 6
  IF Data[i] < Min THEN
    Min ← Data[i]
  ENDIF
  IF Data[i] > Max THEN
    Max ← Data[i]
  ENDIF
NEXT i

OUTPUT "Minimum: ", Min
OUTPUT "Maximum: ", Max`
  },
  {
    tag: 'Sorting',
    title: 'Bubble Sort (Descending)',
    desc: 'Create an array with 5 values. Sort them in DESCENDING order using bubble sort. Output the sorted array.',
    starter: `// Bubble Sort - Descending
DECLARE Arr : ARRAY[1:5] OF INTEGER
DECLARE Temp : INTEGER
Arr[1] ← 30
Arr[2] ← 10
Arr[3] ← 50
Arr[4] ← 20
Arr[5] ← 40

FOR i ← 1 TO 4
  FOR j ← 1 TO 5 - i
    IF Arr[j] < Arr[j+1] THEN
      Temp ← Arr[j]
      Arr[j] ← Arr[j+1]
      Arr[j+1] ← Temp
    ENDIF
  NEXT j
NEXT i

OUTPUT "Sorted (descending):"
FOR i ← 1 TO 5
  OUTPUT Arr[i]
NEXT i`
  },
  {
    tag: 'Search',
    title: 'Linear Search with Count',
    desc: 'Create an array of 8 integers. Ask user for a target. Count how many times the target appears in the array and output the count.',
    starter: `// Linear Search with Count
DECLARE List : ARRAY[1:8] OF INTEGER
DECLARE Target : INTEGER
DECLARE Count : INTEGER
Count ← 0

List[1] ← 5
List[2] ← 3
List[3] ← 5
List[4] ← 7
List[5] ← 5
List[6] ← 2
List[7] ← 9
List[8] ← 5

INPUT Target

FOR i ← 1 TO 8
  IF List[i] = Target THEN
    Count ← Count + 1
  ENDIF
NEXT i

OUTPUT Target, " appears ", Count, " time(s)"`
  },
  {
    tag: 'Functions',
    title: 'Factorial Function',
    desc: 'Write a FUNCTION Factorial that takes an integer N and returns N! (N factorial). Call it and output the result for N=5.',
    starter: `// Factorial Function
FUNCTION Factorial(N : INTEGER) RETURNS INTEGER
  DECLARE Result : INTEGER
  Result ← 1
  FOR i ← 1 TO N
    Result ← Result * i
  NEXT i
  RETURN Result
ENDFUNCTION

OUTPUT "5! = ", Factorial(5)
OUTPUT "6! = ", Factorial(6)`
  },
  {
    tag: 'Strings',
    title: 'Palindrome Checker',
    desc: 'Ask user for a word. Use SUBSTRING and LENGTH to check if it is a palindrome (reads same forwards and backwards). Output YES or NO.',
    starter: `// Palindrome Checker
DECLARE Word : STRING
DECLARE Reversed : STRING
DECLARE IsPalin : BOOLEAN
Reversed ← ""

INPUT Word
Word ← LCASE(Word)

FOR i ← LENGTH(Word) TO 1 STEP -1
  Reversed ← Reversed & SUBSTRING(Word, i, 1)
NEXT i

IF Word = Reversed THEN
  OUTPUT Word, " is a PALINDROME"
  ELSE
  OUTPUT Word, " is NOT a palindrome"
ENDIF`
  },
  {
    tag: 'File Handling',
    title: 'Write & Read File',
    desc: 'Write three student names to a file "class.txt". Then read them back and output them to screen.',
    starter: `// Write & Read File
DECLARE Name : STRING

OPENFILE "class.txt" FOR WRITE
WRITEFILE "class.txt", "Ahmed"
WRITEFILE "class.txt", "Sara"
WRITEFILE "class.txt", "Zainab"
CLOSEFILE "class.txt"

OUTPUT "Reading from file:"
OPENFILE "class.txt" FOR READ
READFILE "class.txt", Name
OUTPUT Name
READFILE "class.txt", Name
OUTPUT Name
READFILE "class.txt", Name
OUTPUT Name
CLOSEFILE "class.txt"`
  },
  {
    tag: 'Mixed',
    title: 'Number Guessing Game',
    desc: 'Use RANDOM to pick a number 1–10. Let the user guess using REPEAT UNTIL. Count their attempts and output how many tries it took.',
    starter: `// Number Guessing Game
DECLARE Secret : INTEGER
DECLARE Guess : INTEGER
DECLARE Tries : INTEGER
Tries ← 0
Secret ← ROUND(RANDOM() * 9 + 1, 0)

OUTPUT "Guess a number between 1 and 10!"

REPEAT
  INPUT Guess
  Tries ← Tries + 1
  IF Guess < Secret THEN
    OUTPUT "Too low!"
  ELSEIF Guess > Secret THEN
    OUTPUT "Too high!"
  ELSE
    OUTPUT "Correct! It was ", Secret
  ENDIF
UNTIL Guess = Secret

OUTPUT "You got it in ", Tries, " tries!"`
  },
  {
    tag: '2D Arrays',
    title: 'Matrix Addition',
    desc: 'Declare two 2×2 integer arrays A and B. Fill them with values. Add them element-by-element into array C. Output C.',
    starter: `// Matrix Addition (2x2)
DECLARE A : ARRAY[1:2, 1:2] OF INTEGER
DECLARE B : ARRAY[1:2, 1:2] OF INTEGER
DECLARE C : ARRAY[1:2, 1:2] OF INTEGER

A[1,1] ← 1
A[1,2] ← 2
A[2,1] ← 3
A[2,2] ← 4

B[1,1] ← 5
B[1,2] ← 6
B[2,1] ← 7
B[2,2] ← 8

FOR r ← 1 TO 2
  FOR c ← 1 TO 2
    C[r,c] ← A[r,c] + B[r,c]
  NEXT c
NEXT r

OUTPUT "Result matrix C:"
FOR r ← 1 TO 2
  FOR c ← 1 TO 2
    OUTPUT "C[", r, ",", c, "] = ", C[r,c]
  NEXT c
NEXT r`
  }
];

function buildTestCards() {
  const grid = document.getElementById('tests-grid');
  grid.innerHTML = '';
  TEST_QUESTIONS.forEach((q, i) => {
    const card = document.createElement('div');
    card.className = 'test-card';
    card.innerHTML = `
      <div class="test-card-tag">${q.tag}</div>
      <h4>${q.title}</h4>
      <p>${q.desc}</p>
      <button class="load-btn" data-idx="${i}">📋 Load Template</button>
    `;
    card.querySelector('.load-btn').addEventListener('click', () => {
      editor.value = q.starter;
      updateLineNumbers();
      liveCheck();
      document.getElementById('modal-tests').classList.remove('open');
      editor.focus();
    });
    grid.appendChild(card);
  });
}

// ===================================================================
// INIT
// ===================================================================
(function init() {
  // Load a starter example
  editor.value = EXAMPLES.hello;
  updateLineNumbers();
  liveCheck();
})();
