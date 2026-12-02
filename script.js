const KEY = 'teamshuffle_session_v1';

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

const clean = s => String(s ?? '').trim().replace(/\s+/g, ' ');
const key = s => clean(s).toLocaleLowerCase();
const count = () => units.reduce((n, u) => n + u.members.length, 0);

const esc = s => String(s).replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

function save() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ units, fileName }));
  } catch (e) {}
}

function msg(node, text, type = 'info') {
  node.textContent = text;
  node.className = 'message show ' + type;
}

function hide(node) {
  node.textContent = '';
  node.className = 'message';
}

function clearResults() {
  teams = [];
  el.results.hidden = true;
}

/* Render participant list */

function render() {
  el.count.textContent =
    count() + (count() === 1 ? ' person' : ' people');

  const button = $('pairSelected');

  if (!units.length) {
    el.list.className = 'participant-list empty';
    el.list.innerHTML = `
      <span class="empty-icon">☷</span>
      <b>No participants yet</b>
      <small>Upload a file or add participants above.</small>
    `;

    selectedForPair.clear();
    updatePairButton();
    save();
    return;
  }

  // Remove selections that no longer exist.
  const validIds = new Set(
    units.map((u, i) => String(u.id ?? i))
  );

  selectedForPair = new Set(
    [...selectedForPair].filter(id => validIds.has(id))
  );

  const filtered = units
    .map((u, i) => ({ unit: u, index: i }))
    .filter(({ unit }) =>
      unit.members.some(name =>
        key(name).includes(key(participantSearchQuery))
      )
    );

  if (!filtered.length) {
    el.list.className = 'participant-list empty';
    el.list.innerHTML = `
      <b>No matching participants found.</b>
      <small>Try another name.</small>
    `;

    updatePairButton();
    save();
    return;
  }

  el.list.className = 'participant-list';

  el.list.innerHTML = filtered.map(({ unit: u, index: i }) => {
    const id = String(u.id ?? i);
    const selected = selectedForPair.has(id);

    return `
      <div class="person-row">
        <div class="names">
          <span>${esc(u.members.join(' + '))}</span>

          <span class="tag ${u.members.length === 2 ? '' : 'solo'}">
            ${u.members.length === 2 ? 'DUO' : 'SOLO'}
          </span>
        </div>

        <div class="row-actions">
          ${u.members.length === 1
            ? `<button
                type="button"
                data-select="${i}"
                class="${selected ? 'selected-person' : ''}"
              >
                ${selected ? 'Selected ✓' : 'Select'}
              </button>`
            : `<button type="button" data-split="${i}">
                Split duo
              </button>`
          }

          <button type="button" data-edit="${i}">Edit</button>
          <button type="button" data-remove="${i}">Remove</button>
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

  el.list.className = 'participant-list';

  el.list.innerHTML = units.map((u, i) => `
    <div class="person-row">
      <div class="names">
        <span>${esc(u.members.join(' + '))}</span>
        <span class="tag ${u.members.length === 2 ? '' : 'solo'}">
          ${u.members.length === 2 ? 'DUO' : 'SOLO'}
        </span>
      </div>

      <div class="row-actions">
        <button data-edit="${i}" type="button">Edit</button>
        <button data-remove="${i}" type="button">Remove</button>
      </div>
    </div>
  `).join('');

  save();
}

/* Add participants */

function add(members) {
  members = members.map(clean).filter(Boolean);

  if (!members.length || members.length > 2) {
    return 'Enter one participant or a duo.';
  }

  if (new Set(members.map(key)).size !== members.length) {
    return 'A participant cannot be paired with themselves.';
  }

  const existing = new Set(
    units.flatMap(u => u.members.map(key))
  );

  const duplicate = members.find(n => existing.has(key(n)));

  if (duplicate) {
    return `"${duplicate}" is already in the list.`;
  }

  units.push({
    id: Date.now() + '-' + Math.random(),
    members
  });

  return '';
}

/* Edit participants */

function edit(i) {
  const old = units[i];

  const first = prompt('Participant name:', old.members[0]);
  if (first === null) return;

  let next = [clean(first)];

  if (old.members.length === 2) {
    const second = prompt('Teammate name:', old.members[1]);
    if (second === null) return;

    next.push(clean(second));
  }

  const others = units
    .filter((_, j) => j !== i)
    .flatMap(u => u.members.map(key));

  if (
    next.some(n => !n) ||
    new Set(next.map(key)).size !== next.length ||
    next.some(n => others.includes(key(n)))
  ) {
    return alert('Names must be unique and cannot be empty.');
  }

  units[i].members = next;

  clearResults();
  render();
}

/* Excel upload */

$('choose').onclick = () => el.file.click();

el.file.onchange = e => {
  if (e.target.files[0]) {
    readFile(e.target.files[0]);
  }

  e.target.value = '';
};

el.drop.ondragover = e => {
  e.preventDefault();
  el.drop.classList.add('drag');
};

el.drop.ondragleave = () => {
  el.drop.classList.remove('drag');
};

el.drop.ondrop = e => {
  e.preventDefault();
  el.drop.classList.remove('drag');

  if (e.dataTransfer.files[0]) {
    readFile(e.dataTransfer.files[0]);
  }
};

/* Manual participant entry */

$('kind').onchange = () => {
  el.mateWrap.hidden = el.kind.value !== 'duo';
  el.mate.required = el.kind.value === 'duo';
};

el.form.onsubmit = e => {
  e.preventDefault();

  const error = add(
    el.kind.value === 'duo'
      ? [el.name.value, el.mate.value]
      : [el.name.value]
  );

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

/* Remove or clear participants */

$('clear').onclick = () => {
  if (!units.length || confirm('Remove all participants?')) {
    units = [];
    fileName = '';

    clearResults();

    el.fileStatus.textContent = 'No file imported';

    hide(el.importMsg);
    render();
  }
};


/* Participant list actions */

el.list.onclick = e => {
  const remove = e.target.closest('[data-remove]');
  const editButton = e.target.closest('[data-edit]');
  const split = e.target.closest('[data-split]');
  const select = e.target.closest('[data-select]');

  if (remove) {
    const index = Number(remove.dataset.remove);
    const id = String(units[index]?.id ?? index);

    selectedForPair.delete(id);
    units.splice(index, 1);

    clearResults();
    render();
  }

  if (editButton) {
    edit(Number(editButton.dataset.edit));
  }

  if (split) {
    const index = Number(split.dataset.split);
    const duo = units[index];

    if (duo && duo.members.length === 2) {
      units.splice(index, 1,
        { id: Date.now() + '-a', members: [duo.members[0]] },
        { id: Date.now() + '-b', members: [duo.members[1]] }
      );

      clearResults();
      render();
    }
  }

  if (select) {
    const index = Number(select.dataset.select);
    const unit = units[index];

    if (!unit || unit.members.length !== 1) return;

    const id = String(unit.id ?? index);

    if (selectedForPair.has(id)) {
      selectedForPair.delete(id);
    } else if (selectedForPair.size < 2) {
      selectedForPair.add(id);
    }

    render();
  }
};

/* Pair two selected solo participants */

$('pairSelected').onclick = () => {
  if (selectedForPair.size !== 2) return;

  const selectedIndexes = units
    .map((unit, index) => ({
      index,
      id: String(unit.id ?? index)
    }))
    .filter(item => selectedForPair.has(item.id))
    .map(item => item.index)
    .sort((a, b) => a - b);

  if (selectedIndexes.length !== 2) return;

  const [first, second] = selectedIndexes;

  const person1 = units[first];
  const person2 = units[second];

  if (
    !person1 ||
    !person2 ||
    person1.members.length !== 1 ||
    person2.members.length !== 1
  ) return;

  const duo = {
    id: Date.now() + '-duo',
    members: [
      person1.members[0],
      person2.members[0]
    ]
  };

  units.splice(second, 1);
  units.splice(first, 1, duo);

  selectedForPair.clear();
  clearResults();
  render();
};

/* Search participants */

$('searchParticipants').onclick = () => {
  participantSearchQuery = $('participantSearch').value.trim();
  render();
};

$('participantSearch').onkeydown = e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('searchParticipants').click();
  }
};

$('clearParticipantSearch').onclick = () => {
  $('participantSearch').value = '';
  participantSearchQuery = '';
  render();
};

/* Pair two selected solo participants */

$('pairSelected').onclick = () => {
  const selected = [
    ...document.querySelectorAll('.pair-select:checked')
  ].map(input => Number(input.value));

  if (selected.length !== 2) return;

  const [first, second] = selected.sort((a, b) => a - b);

  const person1 = units[first];
  const person2 = units[second];

  if (
    !person1 || !person2 ||
    person1.members.length !== 1 ||
    person2.members.length !== 1
  ) {
    return;
  }

  const duo = {
    id: Date.now() + '-duo',
    members: [
      person1.members[0],
      person2.members[0]
    ]
  };

  // Replace the two solo registrations with one duo.
  units.splice(second, 1);
  units.splice(first, 1, duo);

  clearResults();
  render();
};

/* Excel column detection */

function headerKey(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function findColumn(headers, rows, type) {
  const candidates = headers.map((header, index) => {
    const h = headerKey(header);
    let score = 0;

    if (type === 'name') {
      // Only recognise genuine participant-name headings.
      if (h === 'fullname') score = 100;
      else if (h === 'participantname') score = 95;
      else if (h === 'nameofparticipant') score = 90;
      else if (h === 'fullparticipantname') score = 90;
      else if (h === 'name') score = 70;
    }

    if (type === 'type') {
      if (h === 'registrationtype') score = 100;
      else if (h === 'registration') score = 90;
      else if (h === 'entrytype') score = 90;
      else if (h === 'soloduo') score = 85;
      else if (h.includes('solooraduo')) score = 100;
    }

    if (type === 'mate') {
      if (h === 'teammatefullname') score = 100;
      else if (
        h.startsWith('teammate') &&
        h.endsWith('fullname')
      ) score = 95;
      else if (h === 'teammate') score = 85;
      else if (h === 'duopartner') score = 90;
      else if (h === 'partnername') score = 85;
      else if (h === 'partner') score = 75;
    }

    if (!score) return null;

    const populated = rows.filter(row =>
      clean(row[header])
    ).length;

    return { index, score, populated };
  }).filter(Boolean);

  if (!candidates.length) return -1;

  // Heading accuracy comes first.
  // Populated cells only break ties between equally good headings.
  candidates.sort((a, b) =>
    b.score - a.score || b.populated - a.populated
  );

  return candidates[0].index;
}

function readFile(file) {
  if (!window.XLSX) {
    return msg(
      el.importMsg,
      'Excel reader did not load. Check your internet connection and refresh.',
      'error'
    );
  }

  const reader = new FileReader();

  reader.onload = e => {
    try {
      const workbook = XLSX.read(
        new Uint8Array(e.target.result),
        { type: 'array' }
      );

      const sheet = workbook.Sheets[workbook.SheetNames[0]];

      const rows = XLSX.utils.sheet_to_json(sheet, {
        defval: '',
        raw: false
      });

      if (!rows.length) {
        throw Error('The first worksheet is empty.');
      }

      const headers = Object.keys(rows[0]);

      const nameColumn = findColumn(headers, rows, 'name');
      const typeColumn = findColumn(headers, rows, 'type');
      const mateColumn = findColumn(headers, rows, 'mate');

      if (nameColumn < 0) {
        throw Error(
          'Could not find a participant name column. Please check your Excel headings.'
        );
      }

      const imported = [];
      const seenPairs = new Set();
      const seenPeople = new Set();

      for (const row of rows) {
        const name = clean(row[headers[nameColumn]]);

        const mate = mateColumn >= 0
          ? clean(row[headers[mateColumn]])
          : '';

        const type = typeColumn >= 0
          ? String(row[headers[typeColumn]]).toLowerCase().trim()
          : '';

        if (!name) continue;

        // Detect duo registrations without treating a generic
        // "Yes" answer as a duo.
        const isDuo =
          /\bduo\b|\bpair\b|\bpaired\b|\bdouble\b/.test(type) ||
          type.includes('双人') ||
          type === '2' ||
          !!mate;

        const members =
          isDuo && mate && key(name) !== key(mate)
            ? [name, mate]
            : [name];

        const signature = members
          .map(key)
          .sort()
          .join('::');

        // Ignore repeated duo registrations, including reversed pairs.
        if (seenPairs.has(signature)) continue;

        if (members.some(n => seenPeople.has(key(n)))) {
          if (
            members.length === 2 &&
            members.every(n => seenPeople.has(key(n)))
          ) {
            continue;
          }

          throw Error(
            'A participant appears in more than one registration: ' +
            members.join(', ')
          );
        }

        seenPairs.add(signature);
        members.forEach(n => seenPeople.add(key(n)));

        imported.push({
          id: 'file-' + Math.random(),
          members
        });
      }

      if (!imported.length) {
        throw Error(
          'No participant names found. Check that the name column contains data.'
        );
      }

      const existing = new Set(
        units.flatMap(u => u.members.map(key))
      );

      const duplicate = imported
        .flatMap(u => u.members)
        .find(n => existing.has(key(n)));

      if (duplicate) {
        throw Error(
          `"${duplicate}" is already in the list. Clear the list before importing, or remove the duplicate.`
        );
      }

      units.push(...imported);
      fileName = file.name;

      el.fileStatus.textContent = 'Imported: ' + file.name;

      clearResults();
      render();

      msg(
        el.importMsg,
        `Imported ${imported.reduce((n, u) => n + u.members.length, 0)} participants from ${imported.length} registrations.`,
        'success'
      );

    } catch (err) {
      msg(el.importMsg, err.message, 'error');
    }
  };

  reader.onerror = () => {
    msg(el.importMsg, 'Could not read this file.', 'error');
  };

  reader.readAsArrayBuffer(file);
}

/* Download Excel template */

$('template').onclick = () => {
  if (!window.XLSX) {
    return alert('Excel library not loaded.');
  }

  const worksheet = XLSX.utils.json_to_sheet([
    { Name: 'Alex', Registration: 'Duo', Teammate: 'Jamie' },
    { Name: 'Jamie', Registration: 'Duo', Teammate: 'Alex' },
    { Name: 'Taylor', Registration: 'Solo', Teammate: '' }
  ]);

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    'Participants'
  );

  XLSX.writeFile(workbook, 'TeamShuffle-Template.xlsx');
};

/* Team settings */

function updateSettings() {
  const teamMode = el.mode.value === 'teams';

  el.valueLabel.textContent = teamMode
    ? 'Number of teams'
    : 'Target team size';

  el.explain.textContent = teamMode
    ? `Participants will be distributed across ${el.value.value || 'your chosen'} teams, as evenly as possible.`
    : `The number of teams will be calculated from your target of ${el.value.value || 'your chosen'} participants per team.`;
}

el.mode.onchange = updateSettings;
el.value.oninput = updateSettings;

/* Randomization and balancing */

function shuffle(array) {
  array = array.slice();

  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [array[i], array[j]] = [array[j], array[i]];
  }

  return array;
}

function score(teams) {
  const sizes = teams.map(team =>
    team.reduce((n, unit) => n + unit.members.length, 0)
  );

  const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length;

  return [
    Math.max(...sizes) - Math.min(...sizes),
    sizes.reduce((n, x) => n + (x - mean) ** 2, 0)
  ];
}

function better(a, b) {
  return a[0] < b[0] ||
    (a[0] === b[0] && a[1] < b[1]);
}

function allocate(source, teamCount, maxSize) {
  let best = null;
  let bestScore = [Infinity, Infinity];

  const trials = Math.min(
    1200,
    Math.max(250, source.length * 20)
  );

  for (let k = 0; k < trials; k++) {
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
        .map((size, i) => ({ size, i }))
        .filter(x =>
          maxSize === null ||
          x.size + unit.members.length <= maxSize
        );

      if (!possible.length) {
        valid = false;
        break;
      }

      const smallest = Math.min(
        ...possible.map(x => x.size)
      );

      const tied = possible.filter(
        x => x.size === smallest
      );

      const chosen = tied[
        Math.floor(Math.random() * tied.length)
      ].i;

      result[chosen].push(unit);
      sizes[chosen] += unit.members.length;
    }

    if (!valid) continue;

    const currentScore = score(result);

    if (better(currentScore, bestScore)) {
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
      'Enter a valid team setting.',
      'error'
    );
  }

  let source = el.keep.checked
    ? units.map(u => ({
        ...u,
        members: u.members.slice()
      }))
    : units.flatMap(u =>
        u.members.map(name => ({
          id: Math.random(),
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
      'You cannot create more teams than participants.',
      'error'
    );
  }

  if (
    maxSize !== null &&
    (!Number.isInteger(maxSize) || maxSize < 1)
  ) {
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
      'A duo is larger than the maximum team size. Increase the maximum or allow larger teams.',
      'error'
    );
  }

  if (
    maxSize !== null &&
    teamCount * maxSize < total
  ) {
    return msg(
      el.generateMsg,
      `These settings provide only ${teamCount * maxSize} places for ${total} participants. Increase the number of teams or maximum team size.`,
      'error'
    );
  }

  const result = allocate(source, teamCount, maxSize);

  if (!result) {
    return msg(
      el.generateMsg,
      'These settings cannot fit everyone. Try more teams or a higher maximum team size.',
      'error'
    );
  }

  teams = result.map((units, i) => ({
    name: 'Team ' + (i + 1),
    units
  }));

  renderTeams();

  el.results.hidden = false;

  el.results.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

/* Display generated teams */

function renderTeams() {
  const sizes = teams.map(team =>
    team.units.reduce(
      (n, unit) => n + unit.members.length,
      0
    )
  );

  el.summary.textContent =
    `${teams.length} teams · ${count()} participants · size difference: ${Math.max(...sizes) - Math.min(...sizes)}`;

  el.grid.innerHTML = teams.map(team => {
    const total = team.units.reduce(
      (n, unit) => n + unit.members.length,
      0
    );

    return `
      <article class="team-card">
        <header>
          <b>${team.name}</b>
          <span>${total} ${total === 1 ? 'person' : 'people'}</span>
        </header>

        <div class="team-members">
          ${team.units.map(unit =>
            unit.members.map((name, i) => `
              <div class="team-member ${unit.members.length === 2 ? 'duo-member' : ''}">
                <span>${esc(name)}</span>
                ${unit.members.length === 2 && i === 0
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

/* Copy results */

function textResults() {
  return teams.map(team =>
    `${team.name} (${team.units.reduce((n, u) => n + u.members.length, 0)} participants)\n` +
    team.units.flatMap(u => u.members)
      .map(name => '- ' + name)
      .join('\n')
  ).join('\n\n');
}

$('again').onclick = generate;

$('reset').onclick = () => {
  clearResults();
};

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(textResults());
  } catch (e) {
    const textarea = document.createElement('textarea');

    textarea.value = textResults();
    document.body.append(textarea);

    textarea.select();
    document.execCommand('copy');

    textarea.remove();
  }

  $('copy').textContent = 'Copied!';

  setTimeout(() => {
    $('copy').textContent = 'Copy';
  }, 1400);
};

/* Export teams to Excel */

$('export').onclick = () => {
  if (!window.XLSX) {
    return alert('Excel export library did not load.');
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
    { wch: 14 },
    { wch: 25 },
    { wch: 14 },
    { wch: 30 }
  ];

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    'Teams'
  );

  XLSX.writeFile(workbook, 'TeamShuffle-Results.xlsx');
};

/* Restore session data */

try {
  const saved = JSON.parse(
    sessionStorage.getItem(KEY) || 'null'
  );

  if (saved && Array.isArray(saved.units)) {
    units = saved.units;
    fileName = saved.fileName || '';
  }
} catch (e) {}

if (fileName) {
  el.fileStatus.textContent = 'Imported: ' + fileName;
}

render();
updateSettings();

$('generate').onclick = generate;
