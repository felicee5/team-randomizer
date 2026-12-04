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
  gender: $('gender'),
  kind: $('kind'),
  mate: $('mate'),
  mateGender: $('mateGender'),
  mateGenderWrap: $('mateGenderWrap'),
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

// Only explicit Male/Female values are used for balancing.
function normalizeGender(value) {
  const v = clean(value).toLowerCase();
  if (['male', 'man', 'm', '男'].includes(v)) return 'Male';
  if (['female', 'woman', 'f', '女'].includes(v)) return 'Female';
  return '';
}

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

function addParticipants(members, genders = []) {
  members = members.map(clean);
  genders = members.map((_, i) => normalizeGender(genders[i]));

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

  units.push({ id: makeId(), members, genders });
  return '';
}

el.kind.addEventListener('change', () => {
  const isDuo = el.kind.value === 'duo';
  el.mateWrap.hidden = !isDuo;
  el.mate.required = isDuo;
  if (el.mateGenderWrap) el.mateGenderWrap.hidden = !isDuo;

  if (!isDuo) {
    el.mate.value = '';
    if (el.mateGender) el.mateGender.value = '';
  }
});

el.form.addEventListener('submit', event => {
  event.preventDefault();

  const members = el.kind.value === 'duo'
    ? [el.name.value, el.mate.value]
    : [el.name.value];

  const genders = el.kind.value === 'duo'
    ? [el.gender.value, el.mateGender.value]
    : [el.gender.value];

  const error = addParticipants(members, genders);

  if (error) {
    msg(el.importMsg, error, 'error');
    return;
  }

  el.form.reset();
  el.mateWrap.hidden = true;
  el.mate.required = false;
  if (el.mateGenderWrap) el.mateGenderWrap.hidden = true;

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
  unit.genders = updated.map((_, i) => normalizeGender(unit.genders?.[i]));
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
      { id: makeId(), members: [duo.members[0]], genders: [duo.genders?.[0] || ''] },
      { id: makeId(), members: [duo.members[1]], genders: [duo.genders?.[1] || ''] }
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
    members: [chosen[0].members[0], chosen[1].members[0]],
    genders: [chosen[0].genders?.[0] || '', chosen[1].genders?.[0] || '']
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
   ATTENDANCE EXCEL IMPORT
   Imports ONLY participants marked Y/y.
========================================= */

function headerKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function findAttendanceColumns(matrix) {
  // First, detect columns by their header labels.
  for (let i = 0; i < Math.min(matrix.length, 10); i++) {
    const headers = matrix[i].map(headerKey);
    const find = predicate => headers.findIndex(predicate);

    const columns = {
      name: find(h => h === 'fullname' || h.includes('participantname')),
      gender: find(h => h === 'gender' || h === 'participantgender'),
      attendance: find(h => h.includes('attendance') && !h.includes('teammate')),
      registration: find(h =>
        h.includes('signingup') ||
        h.includes('soloorduo') ||
        h.includes('soloduo') ||
        h.includes('registrationtype')
      ),
      mateName: find(h => h.includes('teammate') && h.includes('name')),
      mateGender: find(h => h.includes('teammate') && h.includes('gender')),
      mateAttendance: find(h => h.includes('teammate') && h.includes('attendance'))
    };

    if (columns.name >= 0 && columns.gender >= 0 &&
        columns.attendance >= 0 && columns.registration >= 0 &&
        columns.mateName >= 0 && columns.mateGender >= 0 &&
        columns.mateAttendance >= 0) {
      return { rowIndex: i, ...columns };
    }
  }

  // Fallback for the official Lei Gale attendance template:
  // A = name, D = gender, E = attendance, F = solo/duo,
  // G = teammate name, J = teammate gender, K = teammate attendance.
  const firstRow = (matrix[0] || []).map(headerKey);
  const looksLikeLeiGaleTemplate =
    firstRow[0]?.includes('fullname') &&
    firstRow[3]?.includes('gender') &&
    firstRow[4]?.includes('attendance') &&
    firstRow[6]?.includes('teammate');

  if (looksLikeLeiGaleTemplate) {
    return {
      rowIndex: 0,
      name: 0,
      gender: 3,
      attendance: 4,
      registration: 5,
      mateName: 6,
      mateGender: 9,
      mateAttendance: 10
    };
  }

  return null;
}

function isPresent(value) {
  return clean(value).toLowerCase() === 'y';
}

function isDuoValue(value) {
  const v = String(value || '').toLowerCase();
  return v.includes('duo') || v.includes('双人') || v.includes('pair');
}

function importAttendanceRows(matrix, columns) {
  const imported = [];

  for (let i = columns.rowIndex + 1; i < matrix.length; i++) {
    const row = matrix[i];
    const mainName = clean(row[columns.name]);
    const mateName = clean(row[columns.mateName]);
    const mainPresent = isPresent(row[columns.attendance]);
    const isDuo = isDuoValue(row[columns.registration]);

    // Solo registration: only the main participant's attendance is checked.
    if (!isDuo) {
      if (mainName && mainPresent) {
        imported.push({
          id: makeId(),
          members: [mainName],
          genders: [normalizeGender(row[columns.gender])]
        });
      }
      continue;
    }

    // Duo registration: check each person's attendance separately.
    // If only one attends, import that person as a solo.
    const matePresent = isPresent(row[columns.mateAttendance]);
    const members = [];
    const genders = [];

    if (mainName && mainPresent) {
      members.push(mainName);
      genders.push(normalizeGender(row[columns.gender]));
    }

    if (mateName && matePresent) {
      members.push(mateName);
      genders.push(normalizeGender(row[columns.mateGender]));
    }

    if (members.length) {
      imported.push({ id: makeId(), members, genders });
    }
  }

  return imported;
}

function readFile(file) {
  if (!window.XLSX) {
    msg(
      el.importMsg,
      'Excel reader did not load. Check your internet connection and refresh.',
      'error'
    );
    return;
  }

  const extension = file.name.split('.').pop().toLowerCase();

  if (!['xlsx', 'xls', 'csv'].includes(extension)) {
    msg(el.importMsg, 'Please choose an Excel or CSV file.', 'error');
    return;
  }

  const reader = new FileReader();

  reader.onload = event => {
    try {
      const workbook = XLSX.read(
        new Uint8Array(event.target.result),
        { type: 'array' }
      );

      // Prefer the Attendance worksheet if the workbook contains one.
      const sheetName = workbook.SheetNames.find(name =>
        name.trim().toLowerCase() === 'attendance'
      ) || workbook.SheetNames[0];

      const sheet = workbook.Sheets[sheetName];

      const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: '',
        raw: false
      });

      const attendanceColumns = findAttendanceColumns(matrix);

      // Do not fall back to Microsoft Forms or import names without attendance.
      if (!attendanceColumns) {
        throw new Error(
          'This does not look like the Lei Gale attendance sheet. Please upload the attendance Excel template.'
        );
      }

      const imported = importAttendanceRows(matrix, attendanceColumns);

      if (!imported.length) {
        throw new Error(
          'No participants marked Y/y were found. Nothing was imported. Please enter Y for each participant who is present.'
        );
      }

      // Check for names already in the website.
      const existing = new Set(
        units.flatMap(unit => unit.members.map(key))
      );

      const duplicate = imported
        .flatMap(unit => unit.members)
        .find(name => existing.has(key(name)));

      if (duplicate) {
        throw new Error(
          `"${duplicate}" is already in the participant list. Clear the list before importing again.`
        );
      }

      units.push(...imported);

      fileName = file.name;
      el.fileStatus.textContent = 'Imported: ' + file.name;

      selectedForPair.clear();
      clearResults();
      render();

      const people = imported.reduce(
        (sum, unit) => sum + unit.members.length,
        0
      );

      const duos = imported.filter(
        unit => unit.members.length === 2
      ).length;

      const solos = imported.length - duos;

      msg(
        el.importMsg,
        `Imported ${people} present participants (Y/y only): ${solos} solo participants and ${duos} duos. Participants without Y/y were excluded.`,
        'success'
      );

    } catch (error) {
      msg(
        el.importMsg,
        error.message || 'Could not import this file.',
        'error'
      );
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
    { 'Full Name': 'Alex', Gender: 'Male', Registration: 'Duo', Teammate: 'Jamie', 'Teammate Gender': 'Female' },
    { 'Full Name': 'Taylor', Gender: 'Female', Registration: 'Solo', Teammate: '', 'Teammate Gender': '' }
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

// Handles both arrays of teams and rendered team objects.
function sizesOf(result) {
  return result.map(team => {
    const teamUnits = Array.isArray(team) ? team : team.units;
    return teamUnits.reduce(
      (sum, unit) => sum + unit.members.length,
      0
    );
  });
}

function allocationScore(result, source) {
  const sizes = sizesOf(result);
  const averageSize = sizes.reduce((a, b) => a + b, 0) / sizes.length;
  const sizeSpread = Math.max(...sizes) - Math.min(...sizes);
  const sizeVariance = sizes.reduce((sum, size) => sum + (size - averageSize) ** 2, 0);

  // Gender balance: compare each team's known-gender ratio with the overall ratio.
  const allGenders = source.flatMap(unit => unit.genders || []);
  const totalMale = allGenders.filter(g => normalizeGender(g) === 'Male').length;
  const totalFemale = allGenders.filter(g => normalizeGender(g) === 'Female').length;
  const knownTotal = totalMale + totalFemale;
  const targetMaleRatio = knownTotal ? totalMale / knownTotal : 0;

  let genderPenalty = 0;
  if (knownTotal) {
    for (const team of result) {
      const genders = team.flatMap(unit => unit.genders || []).map(normalizeGender);
      const male = genders.filter(g => g === 'Male').length;
      const female = genders.filter(g => g === 'Female').length;
      const known = male + female;
      if (known) genderPenalty += (male - known * targetMaleRatio) ** 2;
    }
  }

  // Registration balance: balance counts of solo and duo sign-ups across teams.
  const soloCounts = result.map(team => team.filter(unit => unit.members.length === 1).length);
  const duoCounts = result.map(team => team.filter(unit => unit.members.length === 2).length);
  const soloMean = soloCounts.reduce((a, b) => a + b, 0) / soloCounts.length;
  const duoMean = duoCounts.reduce((a, b) => a + b, 0) / duoCounts.length;
  const registrationPenalty =
    soloCounts.reduce((sum, n) => sum + (n - soloMean) ** 2, 0) +
    duoCounts.reduce((sum, n) => sum + (n - duoMean) ** 2, 0);

  // Priority: equal team sizes, then gender distribution, then solo/duo mix.
  return [sizeSpread, sizeVariance, genderPenalty, registrationPenalty];
}

function isBetter(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] < b[i] - 1e-9) return true;
    if (a[i] > b[i] + 1e-9) return false;
  }
  return false;
}

function allocate(source, teamCount, maxSize) {
  let best = null;
  let bestScore = [Infinity, Infinity, Infinity, Infinity];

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

    const currentScore = allocationScore(result, source);

    if (isBetter(currentScore, bestScore)) {
      best = result;
      bestScore = currentScore;

      if (currentScore[0] === 0 && currentScore[1] < 0.5 && currentScore[2] < 0.001 && currentScore[3] < 0.5) break;
    }
  }

  return best;
}

function generate() {
  hide(el.generateMsg);

  try {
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
      ? units.map(unit => ({
          id: unit.id,
          members: unit.members.slice(),
          genders: (unit.genders || []).map(normalizeGender)
        }))
      : units.flatMap(unit =>
          unit.members.map((name, index) => ({
            id: makeId(),
            members: [name],
            genders: [normalizeGender(unit.genders?.[index])]
          }))
        );

    const teamCount = el.mode.value === 'teams'
      ? value
      : Math.ceil(total / value);

    const maxSize = el.max.value.trim()
      ? Number(el.max.value)
      : null;

    if (teamCount < 1 || teamCount > total) {
      msg(
        el.generateMsg,
        'Choose a valid number of teams. It cannot exceed the number of participants.',
        'error'
      );
      return;
    }

    if (
      maxSize !== null &&
      (!Number.isInteger(maxSize) || maxSize < 1)
    ) {
      msg(
        el.generateMsg,
        'Maximum team size must be a positive whole number.',
        'error'
      );
      return;
    }

    if (
      maxSize !== null &&
      source.some(unit => unit.members.length > maxSize)
    ) {
      msg(
        el.generateMsg,
        'A duo is larger than the maximum team size. Increase the maximum or split the duo.',
        'error'
      );
      return;
    }

    if (maxSize !== null && teamCount * maxSize < total) {
      msg(
        el.generateMsg,
        'There are not enough available places. Increase the number of teams or maximum team size.',
        'error'
      );
      return;
    }

    const result = allocate(source, teamCount, maxSize);

    if (!result) {
      msg(
        el.generateMsg,
        'Unable to create teams with these settings. Please adjust your team settings.',
        'error'
      );
      return;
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

  } catch (error) {
    console.error('Team generation error:', error);

    msg(
      el.generateMsg,
      'Something went wrong while generating teams: ' + error.message,
      'error'
    );
  }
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
            unit.members.map((name, index) => {
              const gender = normalizeGender(unit.genders?.[index]);
              const genderLabel = gender === 'Male'
                ? 'M'
                : gender === 'Female'
                  ? 'F'
                  : '';

              return `
                <div class="team-member ${unit.members.length === 2 ? 'duo-member' : ''}">
                  <span class="team-member-name">${esc(name)}</span>

                  <span class="team-member-tags">
                    ${unit.members.length === 2 && index === 0
                      ? '<span class="duo-tag">DUO</span>'
                      : ''}
                  
                    ${genderLabel
                      ? `<span class="gender-tag gender-${gender.toLowerCase()}">${genderLabel}</span>`
                      : ''}
                  </span>
                </div>
              `;
            }).join('')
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
      unit.members.forEach((name, index) => {
        rows.push({
          Team: team.name,
          Name: name,
          Gender: normalizeGender(unit.genders?.[index]) || '',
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
    { wch: 12 },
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
    { 'Full Name': 'Alex', Gender: 'Male', Registration: 'Duo', Teammate: 'Jamie', 'Teammate Gender': 'Female' },
    { 'Full Name': 'Taylor', Gender: 'Female', Registration: 'Solo', Teammate: '', 'Teammate Gender': '' }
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
        members: unit.members.map(clean),
        genders: unit.members.map((_, i) => normalizeGender(unit.genders?.[i]))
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
