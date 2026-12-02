/* =========================================
   TEAMSHUFFLE
   Participant management and randomization
========================================= */

const STORAGE_KEY = 'teamshuffle_session_v2';

let units = [];
let teams = [];
let fileName = '';
let selectedForPair = new Set();
let participantSearchQuery = '';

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

function makeId() {
  return 'p-' + Date.now() + '-' + Math.random().toString(36).slice(2);
}

function clean(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function key(value) {
  return clean(value).toLocaleLowerCase();
}

function count() {
  return units.reduce((total, unit) => total + unit.members.length, 0);
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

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
    console.warn('Could not save session data:', error);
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

function render() {
  const total = count();

  el.count.textContent =
    total + (total === 1 ? ' person' : ' people');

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
      unit.members.some(name =>
        key(name).includes(key(participantSearchQuery))
      )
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
              ? `<button type="button" data-split="${index}">
                   Split duo
                 </button>`
              : `<button
                   type="button"
                   data-select="${index}"
                   class="${selected ? 'selected-person' : ''}"
                   aria-pressed="${selected}"
                 >
                   ${selected ? 'Selected ✓' : 'Select'}
                 </button>`
          }

          <button type="button" data-edit="${index}">
            Edit
          </button>

          <button type="button" data-remove="${index}">
            Remove
          </button>
        </div>
      </div>
    `;
  }).join('');

  updatePairButton();
  save();
}

function updatePairButton() {
  const button = $('pairSelected');
  if (!button) return;

  const selected = selectedForPair.size;

  button.textContent = `Make duo (${selected} selected)`;
  button.disabled = selected !== 2;
}

/* =========================================
   ADD PARTICIPANTS
========================================= */

function add(members) {
  members = members.map(clean).filter(Boolean);

  if (!members.length || members.length > 2) {
    return 'Enter one participant or two duo members.';
  }

  if (members.some(name => !name)) {
    return 'Please enter all participant names.';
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

  units.push({
    id: makeId(),
    members
  });

  return '';
}

el.kind.onchange = () => {
  const isDuo = el.kind.value === 'duo';

  el.mateWrap.hidden = !isDuo;
  el.mate.required = isDuo;

  if (!isDuo) {
    el.mate.value = '';
  }
};

el.form.onsubmit = event => {
  event.preventDefault();

  const members = el.kind.value === 'duo'
    ? [el.name.value, el.mate.value]
    : [el.name.value];

  const error = add(members);

  if (error) {
    return msg(el.importMsg, error, 'error');
  }

  el.form.reset();
  el.mateWrap.hidden = true;
  el.mate.required = false;

  hide(el.importMsg);
  clearResults();
  render();
};

/* =========================================
   EDIT PARTICIPANTS
========================================= */

function edit(index) {
  const unit = units[index];
  if (!unit) return;

  const first = prompt('Participant name:', unit.members[0]);
  if (first === null) return;

  const next = [clean(first)];

  if (unit.members.length === 2) {
    const second = prompt('Teammate name:', unit.members[1]);
    if (second === null) return;

    next.push(clean(second));
  }

  if (next.some(name => !name)) {
    return alert('Participant names cannot be empty.');
  }

  if (new Set(next.map(key)).size !== next.length) {
    return alert('A participant cannot be paired with themselves.');
  }

  const otherNames = units
    .filter((_, i) => i !== index)
    .flatMap(other => other.members.map(key));

  const duplicate = next.find(name => otherNames.includes(key(name)));

  if (duplicate) {
    return alert(`"${duplicate}" already exists in another registration.`);
  }

  unit.members = next;

  selectedForPair.delete(unit.id);

  clearResults();
  render();
}

/* =========================================
   SELECT AND MANAGE DUOS
========================================= */

el.list.onclick = event => {
  const select = event.target.closest('[data-select]');
  const split = event.target.closest('[data-split]');
  const editButton = event.target.closest('[data-edit]');
  const remove = event.target.closest('[data-remove]');

  if (select) {
    const index = Number(select.dataset.select);
    const unit = units[index];

    if (!unit || unit.members.length !== 1) return;

    if (selectedForPair.has(unit.id)) {
      selectedForPair.delete(unit.id);
    } else {
      if (selectedForPair.size >= 2) {
        return msg(
          el.importMsg,
          'You can select only two solo participants at a time.',
          'info'
        );
      }

      selectedForPair.add(unit.id);
    }

    hide(el.importMsg);
    render();
    return;
  }

  if (split) {
    const index = Number(split.dataset.split);
    const duo = units[index];

    if (!duo || duo.members.length !== 2) return;

    const solos = duo.members.map(name => ({
      id: makeId(),
      members: [name]
    }));

    units.splice(index, 1, ...solos);

    clearResults();
    render();
    return;
  }

  if (editButton) {
    edit(Number(editButton.dataset.edit));
    return;
  }

  if (remove) {
    const index = Number(remove.dataset.remove);
    const unit = units[index];

    if (!unit) return;

    const label = unit.members.join(' + ');

    if (!confirm(`Remove ${label} from the participant list?`)) {
      return;
    }

    selectedForPair.delete(unit.id);
    units.splice(index, 1);

    clearResults();
    render();
  }
};

/* Make duo from two selected solo participants */

$('pairSelected').onclick = () => {
  if (selectedForPair.size !== 2) return;

  const selectedUnits = units.filter(unit =>
    selectedForPair.has(unit.id)
  );

  if (
    selectedUnits.length !== 2 ||
    selectedUnits.some(unit => unit.members.length !== 1)
  ) {
    selectedForPair.clear();
    render();
    return;
  }

  const first = selectedUnits[0];
  const second = selectedUnits[1];

  const duo = {
    id: makeId(),
    members: [
      first.members[0],
      second.members[0]
    ]
  };

  const firstIndex = units.indexOf(first);
  const secondIndex = units.indexOf(second);

  const removeIndexes = [firstIndex, secondIndex]
    .sort((a, b) => b - a);

  removeIndexes.forEach(index => units.splice(index, 1));

  units.splice(Math.min(firstIndex, secondIndex), 0, duo);

  selectedForPair.clear();
  clearResults();
  render();
};

/* =========================================
   SEARCH PARTICIPANTS
========================================= */

$('searchParticipants').onclick = () => {
  participantSearchQuery = $('participantSearch').value.trim();
  render();
};

$('participantSearch').onkeydown = event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    $('searchParticipants').click();
  }
};

$('clearParticipantSearch').onclick = () => {
  $('participantSearch').value = '';
  participantSearchQuery = '';

  render();
};

/* =========================================
   REMOVE ALL PARTICIPANTS
========================================= */

$('clear').onclick = () => {
  if (!units.length) return;

  if (!confirm('Remove all participants? This cannot be undone.')) {
    return;
  }

  units = [];
  teams = [];
  fileName = '';
  selectedForPair.clear();
  participantSearchQuery = '';

  $('participantSearch').value = '';
  el.fileStatus.textContent = 'No file imported';

  hide(el.importMsg);
  clearResults();
  render();
};

/* =========================================
   EXCEL IMPORT
========================================= */

$('choose').onclick = () => el.file.click();

el.file.onchange = event => {
  const file = event.target.files[0];

  if (file) readFile(file);

  event.target.value = '';
};

el.drop.ondragover = event => {
  event.preventDefault();
  el.drop.classList.add('drag');
};

el.drop.ondragleave = () => {
  el.drop.classList.remove('drag');
};

el.drop.ondrop = event => {
  event.preventDefault();
  el.drop.classList.remove('drag');

  const file = event.dataTransfer.files[0];

  if (file) readFile(file);
};

/* Normalize Excel headings */

function headerKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/* Identify the correct columns */

function identifyColumns(headers, rows) {
  const normalized = headers.map(headerKey);

  function findBest(type) {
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
        else if (header.includes('solooraduo')) score = 120;
        else if (header === 'soloduo') score = 100;
      }

      if (type === 'mate') {
        if (header === 'teammatefullname') score = 120;
        else if (header === 'teammate') score = 100;
        else if (header === 'partnername') score = 95;
        else if (header === 'duopartner') score = 100;
        else if (header === 'partner') score = 80;
      }

      if (score > 0) {
        const populated = rows.filter(row =>
          clean(row[index])
        ).length;

        candidates.push({ index, score, populated });
      }
    });

    candidates.sort((a, b) =>
      b.score - a.score || b.populated - a.populated
    );

    return candidates[0] || null;
  }

  return {
    name: findBest('name'),
    type: findBest('type'),
    mate: findBest('mate')
  };
}

/* Find a header row, even if it isn't the first row */

function findHeaderRow(matrix) {
  let best = null;

  const limit = Math.min(matrix.length, 30);

  for (let rowIndex = 0; rowIndex < limit; rowIndex++) {
    const headers = matrix[rowIndex].map(clean);
    const columns = identifyColumns(headers, matrix.slice(rowIndex + 1));

    if (!columns.name) continue;

    let score = columns.name.score;

    if (columns.type) score += 35;
    if (columns.mate) score += 35;

    if (!best || score > best.score) {
      best = {
        rowIndex,
        headers,
        columns,
        score
      };
    }
  }

  return best;
}

function isDuoValue(value) {
  const v = String(value || '').trim().toLowerCase();

  return (
    v === 'duo' ||
    v === 'pair' ||
    v === 'paired' ||
    v === 'double' ||
    v === '2' ||
    v.includes('双人') ||
    v.includes('两人')
  );
}

function readFile(file) {
  if (!window.XLSX) {
    return msg(
      el.importMsg,
      'The Excel reader did not load. Check your internet connection and refresh the page.',
      'error'
    );
  }

  const reader = new FileReader();

  reader.onload = event => {
    try {
      const workbook = XLSX.read(
        new Uint8Array(event.target.result),
        { type: 'array' }
      );

      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        raw: false
      });

      if (!matrix.length) {
        throw new Error('The first worksheet is empty.');
      }

      const header = findHeaderRow(matrix);

      if (!header) {
        throw new Error(
          'Could not identify the participant name column. Please check the Excel headings.'
        );
      }

      const { rowIndex, headers, columns } = header;

      const imported = [];
      const seenPeople = new Map();
      const seenPairs = new Set();

      const nameIndex = columns.name.index;
      const typeIndex = columns.type?.index ?? -1;
      const mateIndex = columns.mate?.index ?? -1;

      for (let i = rowIndex + 1; i < matrix.length; i++) {
        const row = matrix[i];

        const name = clean(row[nameIndex]);

        if (!name) continue;

        const mate = mateIndex >= 0
          ? clean(row[mateIndex])
          : '';

        const type = typeIndex >= 0
          ? row[typeIndex]
          : '';

        const duoRequested = isDuoValue(type);

        if (duoRequested && !mate) {
          throw new Error(
            `The duo registration for "${name}" has no teammate name. Check the row below the heading "${headers[mateIndex] || 'Teammate'}".`
          );
        }

        const members = duoRequested && mate
          ? [name, mate]
          : [name];

        if (members.length === 2 && key(name) === key(mate)) {
          throw new Error(
            `"${name}" cannot be registered as their own teammate.`
          );
        }

        const signature = members
          .map(key)
          .sort()
          .join('::');

        // Ignore the same duo registered in reversed order.
        if (seenPairs.has(signature)) continue;

        // Detect people appearing in different registrations.
        for (const member of members) {
          const normalizedName = key(member);

          if (seenPeople.has(normalizedName)) {
            const previous = seenPeople.get(normalizedName);

            if (members.length === 2 && previous === signature) {
              continue;
            }

            throw new Error(
              `"${member}" appears in more than one registration. Please check the Excel file for duplicate entries.`
            );
          }
        }

        seenPairs.add(signature);

        members.forEach(member => {
          seenPeople.set(key(member), signature);
        });

        imported.push({
          id: makeId(),
          members
        });
      }

      if (!imported.length) {
        throw new Error(
          'No participant names were found below the detected header row.'
        );
      }

      // Check against participants already in the website.
      const existing = new Set(
        units.flatMap(unit => unit.members.map(key))
      );

      const duplicate = imported
        .flatMap(unit => unit.members)
        .find(name => existing.has(key(name)));

      if (duplicate) {
        throw new Error(
          `"${duplicate}" is already in the participant list. Clear the list before importing this file.`
        );
      }

      // Only update the participant list after the whole file passes validation.
      units.push(...imported);

      fileName = file.name;
      el.fileStatus.textContent = 'Imported: ' + file.name;

      selectedForPair.clear();
      clearResults();
      render();

      const peopleImported = imported.reduce(
        (total, unit) => total + unit.members.length,
        0
      );

      msg(
        el.importMsg,
        `Successfully imported ${peopleImported} participants from ${imported.length} registrations.`,
        'success'
      );

    } catch (error) {
      msg(el.importMsg, error.message, 'error');
    }
  };

  reader.onerror = () => {
    msg(el.importMsg, 'Could not read this file.', 'error');
  };

  reader.readAsArrayBuffer(file);
}

/* =========================================
   DOWNLOAD EXCEL TEMPLATE
========================================= */

$('template').onclick = () => {
  if (!window.XLSX) {
    return msg(
      el.importMsg,
      'The Excel library did not load. Please refresh and try again.',
      'error'
    );
  }

  const rows = [
    {
      'Full Name': 'Alex',
      Registration: 'Duo',
      Teammate: 'Jamie'
    },
    {
      'Full Name': 'Taylor',
      Registration: 'Solo',
      Teammate: ''
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    'Participants'
  );

  XLSX.writeFile(workbook, 'TeamShuffle-Template.xlsx');
};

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

el.mode.onchange = updateSettings;
el.value.oninput = updateSettings;

/* =========================================
   RANDOMIZATION
========================================= */

function shuffle(array) {
  const result = array.slice();

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function teamSizes(result) {
  return result.map(team =>
    team.reduce((total, unit) => total + unit.members.length, 0)
  );
}

function allocationScore(result) {
  const sizes = teamSizes(result);
  const average = sizes.reduce((a, b) => a + b, 0) / sizes.length;

  return [
    Math.max(...sizes) - Math.min(...sizes),
    sizes.reduce((total, size) => total + (size - average) ** 2, 0)
  ];
}

function isBetter(a, b) {
  return a[0] < b[0] ||
    (a[0] === b[0] && a[1] < b[1]);
}

function allocate(source, teamCount, maxSize) {
  let best = null;
  let bestScore = [Infinity, Infinity];

  const trials = Math.min(
    1500,
    Math.max(300, source.length * 25)
  );

  for (let attempt = 0; attempt < trials; attempt++) {
    const order = shuffle(source).sort(
      (a, b) => b.members.length - a.members.length
    );

    const result = Array.from(
      { length: teamCount },
      () => []
    );

    const sizes = Array(teamCount).fill(0);

    let valid = true;

    for (const unit of order) {
      const possible = sizes
        .map((size, index) => ({ size, index }))
        .filter(item =>
          maxSize === null ||
          item.size + unit.members.length <= maxSize
        );

      if (!possible.length) {
        valid = false;
        break;
      }

      const smallest = Math.min(
        ...possible.map(item => item.size)
      );

      const tied = possible.filter(
        item => item.size === smallest
      );

      const chosen = tied[
        Math.floor(Math.random() * tied.length)
      ].index;

      result[chosen].push(unit);
      sizes[chosen] += unit.members.length;
    }

    if (!valid) continue;

    const currentScore = allocationScore(result);

    if (isBetter(currentScore, bestScore)) {
      best = result;
      bestScore = currentScore;

      if (
        currentScore[0] <= 1 &&
        currentScore[1] < 0.5
      ) {
        break;
      }
    }
  }

  return best;
}

function generate() {
  hide(el.generateMsg);

  const total = count();
  const value = Number(el.value.value);

  if (!total) {
    return msg(
      el.generateMsg,
      'Add or import participants first.',
      'error'
    );
  }

  if (!Number.isInteger(value) || value < 1) {
    return msg(
      el.generateMsg,
      'Please enter a valid whole number.',
      'error'
    );
  }

  let source = el.keep.checked
    ? units.map(unit => ({
        id: unit.id,
        members: unit.members.slice()
      }))
    : units.flatMap(unit =>
        unit.members.map(name => ({
          id: makeId(),
          members: [name]
        }))
      );

  const teamCount = el.mode.value === 'teams'
    ? value
    : Math.ceil(total / value);

  const maxSize = el.max.value.trim()
    ? Number(el.max.value)
    : null;

  if (teamCount > total) {
    return msg(
      el.generateMsg,
      'The number of teams cannot be greater than the number of participants.',
      'error'
    );
  }

  if (maxSize !== null && (!Number.isInteger(maxSize) || maxSize < 1)) {
    return msg(
      el.generateMsg,
      'Maximum team size must be a positive whole number.',
      'error'
    );
  }

  if (
    maxSize !== null &&
    source.some(unit => unit.members.length > maxSize)
  ) {
    return msg(
      el.generateMsg,
      'A duo is larger than the maximum team size. Increase the maximum or split the duo.',
      'error'
    );
  }

  if (maxSize !== null && teamCount * maxSize < total) {
    return msg(
      el.generateMsg,
      `Your settings allow only ${teamCount * maxSize} places for ${total} participants. Increase the number of teams or maximum team size.`,
      'error'
    );
  }

  const result = allocate(source, teamCount, maxSize);

  if (!result) {
    return msg(
      el.generateMsg,
      'These settings cannot accommodate everyone. Try more teams or a higher maximum team size.',
      'error'
    );
  }

  teams = result.map((team, index) => ({
    name: 'Team ' + (index + 1),
    units: shuffle(team)
  }));

  renderTeams();

  el.results.hidden = false;

  el.results.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

$('generate').onclick = generate;
$('again').onclick = generate;

/* =========================================
   DISPLAY RESULTS
========================================= */

function renderTeams() {
  const sizes = teamSizes(teams);

  const difference = Math.max(...sizes) - Math.min(...sizes);

  el.summary.textContent =
    `${teams.length} teams · ${count()} participants · size difference: ${difference}`;

  el.grid.innerHTML = teams.map(team => {
    const total = team.units.reduce(
      (sum, unit) => sum + unit.members.length,
      0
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

                ${
                  unit.members.length === 2 && index === 0
                    ? '<span class="duo-tag">DUO</span>'
                    : ''
                }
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

$('reset').onclick = () => {
  clearResults();
};

/* =========================================
   COPY RESULTS
========================================= */

function resultsText() {
  return teams.map(team => {
    const total = team.units.reduce(
      (sum, unit) => sum + unit.members.length,
      0
    );

    const people = team.units.flatMap(unit =>
      unit.members.map(name => {
        return unit.members.length === 2
          ? `${name} (DUO: ${unit.members.join(' + ')})`
          : name;
      })
    );

    return `${team.name} (${total} participants)\n` +
      people.map(name => '- ' + name).join('\n');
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

  const successful = document.execCommand('copy');

  textarea.remove();

  if (!successful) {
    throw new Error('Copying was not successful.');
  }
}

$('copy').onclick = async () => {
  try {
    await copyText(resultsText());

    $('copy').textContent = 'Copied!';

    setTimeout(() => {
      $('copy').textContent = 'Copy';
    }, 1500);

  } catch (error) {
    alert('Could not copy automatically. Please select and copy the results manually.');
  }
};

/* =========================================
   EXPORT EXCEL
========================================= */

$('export').onclick = () => {
  if (!window.XLSX) {
    return alert('Excel export library did not load. Please refresh the page.');
  }

  if (!teams.length) {
    return alert('Generate teams before exporting.');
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
  const workbook = XLSX.utils.book_new();

  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 30 },
    { wch: 15 },
    { wch: 35 }
  ];

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    'Teams'
  );

  XLSX.writeFile(workbook, 'TeamShuffle-Results.xlsx');
};

/* =========================================
   RESTORE SESSION
========================================= */

try {
  const saved = JSON.parse(
    sessionStorage.getItem(STORAGE_KEY) || 'null'
  );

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

$('participantDropdown').open = false;
