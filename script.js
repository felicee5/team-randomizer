
/* =========================================
   TEAMSHUFFLE
========================================= */

const STORAGE_KEY = 'teamshuffle_session_v3';

let units = [];
let teams = [];
let fileName = '';
let selectedForPair = new Set();
let searchQuery = '';

const $ = id => document.getElementById(id);

const el = {
  file: $('file'),
  drop: $('drop'),
  count: $('count'),
  list: $('list'),
  name: $('name'),
  kind: $('kind'),
  mate: $('mate'),
  mateWrap: $('mateWrap'),
  form: $('addForm'),
  importMsg: $('importMsg'),
  fileStatus: $('fileStatus'),
  mode: $('mode'),
  value: $('value'),
  valueLabel: $('valueLabel'),
  explain: $('explain'),
  keep: $('keep'),
  max: $('max'),
  generateMsg: $('generateMsg'),
  results: $('results'),
  summary: $('summary'),
  grid: $('teamGrid')
};

const clean = value =>
  String(value ?? '').trim().replace(/\s+/g, ' ');

const key = value => clean(value).toLocaleLowerCase();

const makeId = () =>
  'p-' + Date.now() + '-' + Math.random().toString(36).slice(2);

const count = () =>
  units.reduce((total, unit) => total + unit.members.length, 0);

const esc = value =>
  String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));

/* =========================================
   MESSAGES AND STORAGE
========================================= */

function msg(node, text, type = 'info') {
  node.textContent = text;
  node.className = 'message show ' + type;
}

function hide(node) {
  node.textContent = '';
  node.className = 'message';
}

function save() {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ units, fileName })
    );
  } catch (error) {
    console.warn('Session save failed:', error);
  }
}

function clearResults() {
  teams = [];
  el.results.hidden = true;
  el.grid.innerHTML = '';
}

/* =========================================
   PARTICIPANT LIST
========================================= */

function updatePairButton() {
  const button = $('pairSelected');
  button.textContent = `Make duo (${selectedForPair.size} selected)`;
  button.disabled = selectedForPair.size !== 2;
}

function render() {
  el.count.textContent =
    count() + (count() === 1 ? ' person' : ' people');

  const validIds = new Set(units.map(unit => unit.id));

  selectedForPair = new Set(
    [...selectedForPair].filter(id => validIds.has(id))
  );

  if (!units.length) {
    el.list.className = 'participant-list empty';
    el.list.innerHTML = `
      <span class="empty-icon">☷</span>
      <b>No participants yet</b>
      <small>Upload a file or add participants above.</small>
    `;
    updatePairButton();
    save();
    return;
  }

  const filtered = units
    .map((unit, index) => ({ unit, index }))
    .filter(({ unit }) =>
      unit.members.some(name => key(name).includes(key(searchQuery)))
    );

  if (!filtered.length) {
    el.list.className = 'participant-list empty';
    el.list.innerHTML = `
      <b>No matching participants found.</b>
      <small>Try another name or clear your search.</small>
    `;
    updatePairButton();
    save();
    return;
  }

  el.list.className = 'participant-list';

  el.list.innerHTML = filtered.map(({ unit, index }) => {
    const isDuo = unit.members.length === 2;
    const selected = selectedForPair.has(unit.id);

    return `
      <div class="person-row">
        <div class="names">
          <span>${esc(unit.members.join(' + '))}</span>
          <span class="tag ${isDuo ? '' : 'solo'}">
            ${isDuo ? 'DUO' : 'SOLO'}
          </span>
        </div>

        <div class="row-actions">
          ${
            isDuo
              ? `<button type="button" data-split="${index}">Split duo</button>`
              : `<button type="button" data-select="${index}"
                   class="${selected ? 'selected-person' : ''}"
                   aria-pressed="${selected}">
                   ${selected ? 'Selected ✓' : 'Select'}
                 </button>`
          }
          <button type="button" data-edit="${index}">Edit</button>
          <button type="button" data-remove="${index}">Remove</button>
        </div>
      </div>
    `;
  }).join('');

  updatePairButton();
  save();
}

/* =========================================
   ADD PARTICIPANTS MANUALLY
========================================= */

function addParticipants(members) {
  members = members.map(clean);

  if (members.some(name => !name)) {
    return 'Please enter all participant names.';
  }

  if (members.length < 1 || members.length > 2) {
    return 'Enter one participant or two duo members.';
  }

  if (new Set(members.map(key)).size !== members.length) {
    return 'A participant cannot be paired with themselves.';
  }

  const existing = new Set(
    units.flatMap(unit => unit.members.map(key))
  );

  const duplicate = members.find(name => existing.has(key(name)));

  if (duplicate) {
    return `"${duplicate}" is already in the participant list.`;
  }

  units.push({ id: makeId(), members });
  return '';
}

el.kind.addEventListener('change', () => {
  const isDuo = el.kind.value === 'duo';
  el.mateWrap.hidden = !isDuo;
  el.mate.required = isDuo;

  if (!isDuo) el.mate.value = '';
});

el.form.addEventListener('submit', event => {
  event.preventDefault();

  const members = el.kind.value === 'duo'
    ? [el.name.value, el.mate.value]
    : [el.name.value];

  const error = addParticipants(members);

  if (error) {
    msg(el.importMsg, error, 'error');
    return;
  }

  el.form.reset();
  el.mateWrap.hidden = true;
  el.mate.required = false;

  hide(el.importMsg);
  clearResults();
  render();
});

/* =========================================
   EDIT, REMOVE, PAIR AND SPLIT
========================================= */

function editParticipant(index) {
  const unit = units[index];
  if (!unit) return;

  const first = prompt('Participant name:', unit.members[0]);
  if (first === null) return;

  const updated = [clean(first)];

  if (unit.members.length === 2) {
    const second = prompt('Teammate name:', unit.members[1]);
    if (second === null) return;
    updated.push(clean(second));
  }

  if (updated.some(name => !name)) {
    alert('Names cannot be empty.');
    return;
  }

  if (new Set(updated.map(key)).size !== updated.length) {
    alert('A participant cannot be paired with themselves.');
    return;
  }

  const otherNames = units
    .filter((_, i) => i !== index)
    .flatMap(other => other.members.map(key));

  if (updated.some(name => otherNames.includes(key(name)))) {
    alert('One of these names already exists in another registration.');
    return;
  }

  unit.members = updated;
  clearResults();
  render();
}

el.list.addEventListener('click', event => {
  const select = event.target.closest('[data-select]');
  const split = event.target.closest('[data-split]');
  const edit = event.target.closest('[data-edit]');
  const remove = event.target.closest('[data-remove]');

  if (select) {
    const unit = units[Number(select.dataset.select)];
    if (!unit || unit.members.length !== 1) return;

    if (selectedForPair.has(unit.id)) {
      selectedForPair.delete(unit.id);
    } else if (selectedForPair.size < 2) {
      selectedForPair.add(unit.id);
    } else {
      msg(el.importMsg, 'Select only two solo participants at a time.', 'info');
      return;
    }

    hide(el.importMsg);
    render();
    return;
  }

  if (split) {
    const index = Number(split.dataset.split);
    const duo = units[index];
    if (!duo || duo.members.length !== 2) return;

    units.splice(index, 1,
      { id: makeId(), members: [duo.members[0]] },
      { id: makeId(), members: [duo.members[1]] }
    );

    clearResults();
    render();
    return;
  }

  if (edit) {
    editParticipant(Number(edit.dataset.edit));
    return;
  }

  if (remove) {
    const index = Number(remove.dataset.remove);
    const unit = units[index];
    if (!unit) return;

    if (!confirm(`Remove ${unit.members.join(' + ')}?`)) return;

    selectedForPair.delete(unit.id);
    units.splice(index, 1);
    clearResults();
    render();
  }
});

$('pairSelected').addEventListener('click', () => {
  if (selectedForPair.size !== 2) return;

  const chosen = units.filter(unit => selectedForPair.has(unit.id));

  if (chosen.length !== 2 || chosen.some(unit => unit.members.length !== 1)) {
    selectedForPair.clear();
    render();
    return;
  }

  const indexes = chosen.map(unit => units.indexOf(unit)).sort((a, b) => a - b);
  const duo = {
    id: makeId(),
    members: [chosen[0].members[0], chosen[1].members[0]]
  };

  units.splice(indexes[1], 1);
  units.splice(indexes[0], 1, duo);

  selectedForPair.clear();
  clearResults();
  render();
});

/* =========================================
   SEARCH
========================================= */

$('participantSearch').addEventListener('input', event => {
  searchQuery = event.target.value.trim();
  render();
});

$('clearParticipantSearch').addEventListener('click', () => {
  $('participantSearch').value = '';
  searchQuery = '';
  render();
});

/* =========================================
   CLEAR ALL
========================================= */

$('clear').addEventListener('click', () => {
  if (!units.length) return;
  if (!confirm('Remove all participants?')) return;

  units = [];
  fileName = '';
  selectedForPair.clear();
  searchQuery = '';

  $('participantSearch').value = '';
  el.fileStatus.textContent = 'No file imported';

  hide(el.importMsg);
  clearResults();
  render();
});

/* =========================================
   EXCEL FILE UPLOAD
========================================= */

$('choose').addEventListener('click', () => {
  el.file.click();
});

el.file.addEventListener('change', event => {
  const file = event.target.files[0];
  if (file) readFile(file);
  event.target.value = '';
});

el.drop.addEventListener('dragover', event => {
  event.preventDefault();
  el.drop.classList.add('drag');
});

el.drop.addEventListener('dragleave', () => {
  el.drop.classList.remove('drag');
});

el.drop.addEventListener('drop', event => {
  event.preventDefault();
  el.drop.classList.remove('drag');

  const file = event.dataTransfer.files[0];
  if (file) readFile(file);
});

/* =========================================
   EXCEL COLUMN DETECTION
========================================= */

function headerKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function identifyColumns(headers, rows) {
  const normalized = headers.map(headerKey);

  function find(type) {
    const candidates = [];

    normalized.forEach((header, index) => {
      let score = 0;

      if (type === 'name') {
        if (header === 'fullname') score = 120;
        else if (header === 'participantname') score = 110;
        else if (header === 'nameofparticipant') score = 105;
        else if (header === 'fullparticipantname') score = 105;
        else if (header === 'name') score = 70;
      }

      if (type === 'type') {
        if (header === 'registrationtype') score = 120;
        else if (header === 'registration') score = 100;
        else if (header === 'entrytype') score = 100;
        else if (header === 'soloduo') score = 100;
      }

      if (type === 'mate') {
        if (header === 'teammatefullname') score = 120;
        else if (header === 'teammate') score = 100;
        else if (header === 'duopartner') score = 100;
        else if (header === 'partnername') score = 95;
        else if (header === 'partner') score = 80;
      }

      if (score) {
        const populated = rows.filter(row => clean(row[index])).length;
        candidates.push({ index, score, populated });
      }
    });

    candidates.sort((a, b) =>
      b.score - a.score || b.populated - a.populated
    );

    return candidates[0] || null;
  }

  return {
    name: find('name'),
    type: find('type'),
    mate: find('mate')
  };
}

function findHeaderRow(matrix) {
  let best = null;

  for (let i = 0; i < Math.min(matrix.length, 30); i++) {
    const headers = matrix[i].map(clean);
    const columns = identifyColumns(headers, matrix.slice(i + 1));

    if (!columns.name) continue;

    let score = columns.name.score;
    if (columns.type) score += 35;
    if (columns.mate) score += 35;

    if (!best || score > best.score) {
      best = { rowIndex: i, headers, columns, score };
    }
  }

  return best;
}

function isDuoValue(value) {
  const v = String(value || '').trim().toLowerCase();

  return [
    'duo', 'pair', 'paired', 'double', '2', '双人', '两人'
  ].some(term => v === term || (term.length > 2 && v.includes(term)));
}

function readFile(file) {
  if (!window.XLSX) {
    msg(el.importMsg, 'Excel reader did not load. Check your internet connection and refresh.', 'error');
    return;
  }

  const extension = file.name.split('.').pop().toLowerCase();

  if (!['xlsx', 'xls', 'csv'].includes(extension)) {
    msg(el.importMsg, 'Please choose an .xlsx, .xls or .csv file.', 'error');
    return;
  }

  const reader = new FileReader();

  reader.onload = event => {
    try {
      const workbook = XLSX.read(new Uint8Array(event.target.result), {
        type: 'array'
      });

      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        raw: false
      });

      const header = findHeaderRow(matrix);

      if (!header) {
        throw new Error('Could not identify a participant name column. Please check the Excel headings.');
      }

      const { rowIndex, headers, columns } = header;
      const nameIndex = columns.name.index;
      const typeIndex = columns.type?.index ?? -1;
      const mateIndex = columns.mate?.index ?? -1;

      const imported = [];
      const seenPeople = new Map();
      const seenPairs = new Set();

      for (let i = rowIndex + 1; i < matrix.length; i++) {
        const row = matrix[i];
        const name = clean(row[nameIndex]);

        if (!name) continue;

        const mate = mateIndex >= 0 ? clean(row[mateIndex]) : '';
        const type = typeIndex >= 0 ? row[typeIndex] : '';
        const duo = isDuoValue(type);

        if (duo && !mate) {
          throw new Error(`The duo registration for "${name}" has no teammate name.`);
        }

        const members = duo && mate ? [name, mate] : [name];

        if (members.length === 2 && key(name) === key(mate)) {
          throw new Error(`"${name}" cannot be paired with themselves.`);
        }

        const signature = members.map(key).sort().join('::');

        if (seenPairs.has(signature)) continue;

        for (const member of members) {
          if (seenPeople.has(key(member))) {
            throw new Error(`"${member}" appears in more than one registration. Please check for duplicate entries.`);
          }
        }

        seenPairs.add(signature);
        members.forEach(member => seenPeople.set(key(member), signature));

        imported.push({ id: makeId(), members });
      }

      if (!imported.length) {
        throw new Error('No participant names were found below the detected header row.');
      }

      const existing = new Set(units.flatMap(unit => unit.members.map(key)));
      const duplicate = imported.flatMap(unit => unit.members)
        .find(name => existing.has(key(name)));

      if (duplicate) {
        throw new Error(`"${duplicate}" is already in the participant list. Clear the list before importing this file.`);
      }

      units.push(...imported);
      fileName = file.name;
      el.fileStatus.textContent = 'Imported: ' + file.name;

      selectedForPair.clear();
      clearResults();
      render();

      const people = imported.reduce((sum, unit) => sum + unit.members.length, 0);

      msg(el.importMsg,
        `Successfully imported ${people} participants from ${imported.length} registrations.`,
        'success'
      );

    } catch (error) {
      msg(el.importMsg, error.message || 'Could not import this file.', 'error');
    }
  };

  reader.onerror = () => {
    msg(el.importMsg, 'Could not read this file.', 'error');
  };

  reader.readAsArrayBuffer(file);
}

/* =========================================
   EXCEL TEMPLATE
========================================= */

$('template').addEventListener('click', () => {
  if (!window.XLSX) {
    msg(el.importMsg, 'Excel library did not load. Refresh and try again.', 'error');
    return;
  }

  const worksheet = XLSX.utils.json_to_sheet([
    { 'Full Name': 'Alex', Registration: 'Duo', Teammate: 'Jamie' },
    { 'Full Name': 'Taylor', Registration: 'Solo', Teammate: '' }
  ]);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Participants');

  XLSX.writeFile(workbook, 'TeamShuffle-Template.xlsx');
});

/* =========================================
   TEAM SETTINGS
========================================= */

function updateSettings() {
  const teamMode = el.mode.value === 'teams';

  el.valueLabel.textContent = teamMode
    ? 'Number of teams'
    : 'Target team size';

  el.explain.textContent = teamMode
    ? `Participants will be distributed across ${el.value.value || 'your chosen'} teams, as evenly as possible.`
    : `The number of teams will be calculated using your target of ${el.value.value || 'your chosen'} participants per team.`;
}

el.mode.addEventListener('change', updateSettings);
el.value.addEventListener('input', updateSettings);

/* =========================================
   TEAM RANDOMIZATION
========================================= */

function shuffle(array) {
  const result = array.slice();

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function sizesOf(result) {
  return result.map(team =>
    team.reduce((sum, unit) => sum + unit.members.length, 0)
  );
}

function allocationScore(result) {
  const sizes = sizesOf(result);
  const average = sizes.reduce((a, b) => a + b, 0) / sizes.length;

  return [
    Math.max(...sizes) - Math.min(...sizes),
    sizes.reduce((sum, size) => sum + (size - average) ** 2, 0)
  ];
}

function isBetter(a, b) {
  return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
}

function allocate(source, teamCount, maxSize) {
  let best = null;
  let bestScore = [Infinity, Infinity];

  const trials = Math.min(1500, Math.max(300, source.length * 25));

  for (let attempt = 0; attempt < trials; attempt++) {
    const order = shuffle(source).sort(
      (a, b) => b.members.length - a.members.length
    );

    const result = Array.from({ length: teamCount }, () => []);
    const sizes = Array(teamCount).fill(0);
    let valid = true;

    for (const unit of order) {
      const possible = sizes
        .map((size, index) => ({ size, index }))
        .filter(item =>
          maxSize === null || item.size + unit.members.length <= maxSize
        );

      if (!possible.length) {
        valid = false;
        break;
      }

      const smallest = Math.min(...possible.map(item => item.size));
      const tied = possible.filter(item => item.size === smallest);
      const chosen = tied[Math.floor(Math.random() * tied.length)].index;

      result[chosen].push(unit);
      sizes[chosen] += unit.members.length;
    }

    if (!valid) continue;

    const currentScore = allocationScore(result);

    if (isBetter(currentScore, bestScore)) {
      best = result;
      bestScore = currentScore;

      if (currentScore[0] <= 1 && currentScore[1] < 0.5) break;
    }
  }

  return best;
}

function generate() {
  hide(el.generateMsg);

  const total = count();
  const value = Number(el.value.value);

  if (!total) {
    msg(el.generateMsg, 'Add or import participants first.', 'error');
    return;
  }

  if (!Number.isInteger(value) || value < 1) {
    msg(el.generateMsg, 'Enter a valid whole number.', 'error');
    return;
  }

  const source = el.keep.checked
    ? units.map(unit => ({ id: unit.id, members: unit.members.slice() }))
    : units.flatMap(unit =>
        unit.members.map(name => ({ id: makeId(), members: [name] }))
      );

  const teamCount = el.mode.value === 'teams'
    ? value
    : Math.ceil(total / value);

  const maxSize = el.max.value.trim() ? Number(el.max.value) : null;

  if (teamCount > total) {
    msg(el.generateMsg, 'You cannot create more teams than participants.', 'error');
    return;
  }

  if (maxSize !== null && (!Number.isInteger(maxSize) || maxSize < 1)) {
    msg(el.generateMsg, 'Maximum team size must be a positive whole number.', 'error');
    return;
  }

  if (maxSize !== null && source.some(unit => unit.members.length > maxSize)) {
    msg(el.generateMsg, 'A duo is larger than the maximum team size. Increase the maximum or split the duo.', 'error');
    return;
  }

  if (maxSize !== null && teamCount * maxSize < total) {
    msg(el.generateMsg, 'Your settings do not provide enough places for everyone. Increase the number of teams or maximum team size.', 'error');
    return;
  }

  const result = allocate(source, teamCount, maxSize);

  if (!result) {
    msg(el.generateMsg, 'These settings cannot accommodate everyone. Try changing the team settings.', 'error');
    return;
  }

  teams = result.map((team, index) => ({
    name: 'Team ' + (index + 1),
    units: shuffle(team)
  }));

  renderTeams();
  el.results.hidden = false;
  el.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('generate').addEventListener('click', generate);
$('again').addEventListener('click', generate);

/* =========================================
   DISPLAY TEAMS
========================================= */

function renderTeams() {
  const sizes = sizesOf(teams);
  const difference = Math.max(...sizes) - Math.min(...sizes);

  el.summary.textContent =
    `${teams.length} teams · ${count()} participants · size difference: ${difference}`;

  el.grid.innerHTML = teams.map(team => {
    const total = team.units.reduce(
      (sum, unit) => sum + unit.members.length, 0
    );

    return `
      <article class="team-card">
        <header>
          <b>${esc(team.name)}</b>
          <span>${total} ${total === 1 ? 'person' : 'people'}</span>
        </header>

        <div class="team-members">
          ${team.units.map(unit =>
            unit.members.map((name, index) => `
              <div class="team-member ${unit.members.length === 2 ? 'duo-member' : ''}">
                <span>${esc(name)}</span>
                ${unit.members.length === 2 && index === 0
                  ? '<span class="duo-tag">DUO</span>'
                  : ''}
              </div>
            `).join('')
          ).join('')}
        </div>
      </article>
    `;
  }).join('');
}

/* =========================================
   RESET RESULTS
========================================= */

$('reset').addEventListener('click', clearResults);

/* =========================================
   COPY RESULTS
========================================= */

function resultsText() {
  return teams.map(team => {
    const people = team.units.flatMap(unit =>
      unit.members.map(name => unit.members.length === 2
        ? `${name} (DUO: ${unit.members.join(' + ')})`
        : name
      )
    );

    return `${team.name}\n${people.map(name => '- ' + name).join('\n')}`;
  }).join('\n\n');
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  const copied = document.execCommand('copy');
  textarea.remove();

  if (!copied) throw new Error('Copy failed');
}

$('copy').addEventListener('click', async () => {
  try {
    await copyText(resultsText());
    $('copy').textContent = 'Copied!';

    setTimeout(() => {
      $('copy').textContent = 'Copy';
    }, 1500);
  } catch {
    alert('Could not copy automatically. Please copy the results manually.');
  }
});

/* =========================================
   EXPORT EXCEL
========================================= */

$('export').addEventListener('click', () => {
  if (!window.XLSX) {
    alert('Excel export library did not load. Refresh the page and try again.');
    return;
  }

  if (!teams.length) {
    alert('Generate teams before exporting.');
    return;
  }

  const rows = [];

  teams.forEach(team => {
    team.units.forEach(unit => {
      unit.members.forEach(name => {
        rows.push({
          Team: team.name,
          Name: name,
          Registration: unit.members.length === 2 ? 'Duo' : 'Solo',
          'Duo Group': unit.members.length === 2
            ? unit.members.join(' + ')
            : ''
        });
      });
    });
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 30 },
    { wch: 15 },
    { wch: 35 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Teams');
  XLSX.writeFile(workbook, 'TeamShuffle-Results.xlsx');
});

/* =========================================
   DOWNLOAD TEMPLATE
========================================= */

$('template').addEventListener('click', () => {
  if (!window.XLSX) {
    msg(el.importMsg, 'Excel library did not load. Refresh and try again.', 'error');
    return;
  }

  const worksheet = XLSX.utils.json_to_sheet([
    { 'Full Name': 'Alex', Registration: 'Duo', Teammate: 'Jamie' },
    { 'Full Name': 'Taylor', Registration: 'Solo', Teammate: '' }
  ]);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Participants');
  XLSX.writeFile(workbook, 'TeamShuffle-Template.xlsx');
});

/* =========================================
   RESTORE SESSION
========================================= */

try {
  const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');

  if (saved && Array.isArray(saved.units)) {
    units = saved.units
      .filter(unit =>
        unit &&
        Array.isArray(unit.members) &&
        unit.members.length >= 1 &&
        unit.members.length <= 2
      )
      .map(unit => ({
        id: unit.id || makeId(),
        members: unit.members.map(clean)
      }));

    fileName = saved.fileName || '';
  }
} catch (error) {
  units = [];
  fileName = '';
}

if (fileName) {
  el.fileStatus.textContent = 'Imported: ' + fileName;
}

/* =========================================
   INITIALIZE
========================================= */

render();
updateSettings();
