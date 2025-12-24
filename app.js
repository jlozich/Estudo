/* Tracker de estudos (GitHub Pages) — salva em localStorage */

const DATA_URL = './edital_auditor.json';
const STORAGE_KEY = 'sefa_seplad_tracker_v1';

const $ = (sel) => document.querySelector(sel);

function stableId(...parts){
  // ID estável (sem depender de índice); suficiente para localStorage.
  return parts.join('|').toLowerCase()
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadState(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
  catch { return {}; }
}

function saveState(state){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function flattenTopics(disc){
  const items = [];
  if (disc.topicos?.length){
    disc.topicos.forEach(t => items.push({ section: null, text: t }));
  }
  if (disc.subsecoes?.length){
    disc.subsecoes.forEach(sec => {
      (sec.topicos || []).forEach(t => items.push({ section: sec.nome, text: t }));
    });
  }
  return items;
}

function calcProgress(disc, state){
  const items = flattenTopics(disc);
  if (items.length === 0) return { done: 0, total: 0, pct: 0 };

  let done = 0;
  items.forEach(it => {
    const id = stableId(disc.id, disc.nome, it.section || '', it.text);
    if (state[id] === true) done += 1;
  });

  const total = items.length;
  const pct = Math.round((done / total) * 100);
  return { done, total, pct };
}

function calcOverall(discs, state){
  let done = 0, total = 0;
  discs.forEach(d => {
    const p = calcProgress(d, state);
    done += p.done;
    total += p.total;
  });
  const pct = total ? Math.round((done / total) * 100) : 0;
  return { done, total, pct };
}

function renderProgress(fillEl, labelEl, pct){
  fillEl.style.width = `${pct}%`;
  labelEl.textContent = `${pct}%`;
}

function makeTopicRow(disc, sectionName, text, state, onChange){
  const row = document.createElement('div');
  row.className = 'topic';

  const id = stableId(disc.id, disc.nome, sectionName || '', text);

  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = state[id] === true;
  cb.id = `cb_${btoa(unescape(encodeURIComponent(id))).replace(/=+/g,'')}`;

  const label = document.createElement('label');
  label.setAttribute('for', cb.id);
  label.textContent = text;

  const wrap = document.createElement('div');
  wrap.style.width = '100%';

  wrap.appendChild(label);

  row.appendChild(cb);
  row.appendChild(wrap);

  const applyDone = () => {
    if (cb.checked) row.classList.add('done');
    else row.classList.remove('done');
  };
  applyDone();

  cb.addEventListener('change', () => {
    state[id] = cb.checked;
    saveState(state);
    applyDone();
    onChange();
  });

  return row;
}

function disciplineMatches(disc, query){
  if (!query) return true;

  const q = query.toLowerCase();
  if (`${disc.id} ${disc.nome}`.toLowerCase().includes(q)) return true;

  const items = flattenTopics(disc);
  return items.some(it => (it.text || '').toLowerCase().includes(q) || (it.section || '').toLowerCase().includes(q));
}

function renderDiscipline(disc, state, opts, onAnyChange){
  const container = document.createElement('div');
  container.className = 'discipline';
  container.dataset.open = 'false';

  const head = document.createElement('div');
  head.className = 'discipline__head';

  const title = document.createElement('div');
  title.className = 'discipline__title';

  const strong = document.createElement('strong');
  strong.textContent = `${disc.id} — ${disc.nome}`;
  title.appendChild(strong);

  const chips = document.createElement('div');
  chips.className = 'chips';

  const chipQ = document.createElement('div');
  chipQ.className = 'chip';
  chipQ.textContent = `${disc.questoes} questões`;
  chips.appendChild(chipQ);

  const chipPct = document.createElement('div');
  chipPct.className = 'chip';
  chips.appendChild(chipPct);

  head.appendChild(title);
  head.appendChild(chips);

  const body = document.createElement('div');
  body.className = 'discipline__body';

  // meta + progress bar
  const meta = document.createElement('div');
  meta.className = 'discipline__meta';

  const metaLeft = document.createElement('div');
  metaLeft.className = 'muted';

  const prog = document.createElement('div');
  prog.className = 'progress';

  const bar = document.createElement('div');
  bar.className = 'progress__bar';
  const fill = document.createElement('div');
  fill.className = 'progress__fill';
  bar.appendChild(fill);

  const pctLabel = document.createElement('div');
  pctLabel.className = 'progress__label';

  prog.appendChild(bar);
  prog.appendChild(pctLabel);

  meta.appendChild(metaLeft);
  meta.appendChild(prog);

  body.appendChild(meta);

  const renderBodyTopics = () => {
    // limpa tópicos (mantendo meta)
    [...body.querySelectorAll('.sectionTitle, .topic')].forEach(n => n.remove());

    const items = flattenTopics(disc);

    // organiza por seção
    const bySection = new Map();
    items.forEach(it => {
      const key = it.section || '__SINGLE__';
      if (!bySection.has(key)) bySection.set(key, []);
      bySection.get(key).push(it.text);
    });

    const updateThisDisciplineMeta = () => {
      const p = calcProgress(disc, state);
      chipPct.textContent = `${p.pct}%`;
      metaLeft.textContent = `${p.done}/${p.total} tópicos concluídos`;
      fill.style.width = `${p.pct}%`;
      pctLabel.textContent = `${p.pct}%`;
    };

    const shouldHideDone = opts.onlyPending === true;

    // render seções
    for (const [sec, topics] of bySection.entries()){
      if (sec !== '__SINGLE__'){
        const st = document.createElement('div');
        st.className = 'sectionTitle';
        st.textContent = sec;
        body.appendChild(st);
      }

      topics.forEach(t => {
        const id = stableId(disc.id, disc.nome, sec === '__SINGLE__' ? '' : sec, t);
        const isDone = state[id] === true;

        if (shouldHideDone && isDone) return;

        const row = makeTopicRow(
          disc,
          (sec === '__SINGLE__') ? null : sec,
          t,
          state,
          () => { updateThisDisciplineMeta(); onAnyChange(); if (opts.onlyPending) renderBodyTopics(); }
        );

        body.appendChild(row);
      });
    }

    updateThisDisciplineMeta();
  };

  // open/close
  head.addEventListener('click', () => {
    const open = container.dataset.open === 'true';
    container.dataset.open = open ? 'false' : 'true';
  });

  container.appendChild(head);
  container.appendChild(body);

  renderBodyTopics();

  // filtro: se não bate, some
  if (!disciplineMatches(disc, opts.query)) return null;

  // se tiver "só pendentes" e a disciplina está 100%, pode ocultar completamente (opcional)
  if (opts.onlyPending){
    const p = calcProgress(disc, state);
    if (p.total > 0 && p.done === p.total) return null;
  }

  return container;
}

async function main(){
  const state = loadState();

  const res = await fetch(DATA_URL, { cache: 'no-store' });
  const data = await res.json();

  $('#cargoSubtitle').textContent = data.cargo;

  const discs = data.disciplinas;

  const renderAll = () => {
    const query = ($('#search').value || '').trim();
    const onlyPending = $('#toggleOnlyPending').checked;

    const root = $('#disciplines');
    root.innerHTML = '';

    const opts = { query, onlyPending };

    const onAnyChange = () => updateOverall();

    discs.forEach(d => {
      const el = renderDiscipline(d, state, opts, onAnyChange);
      if (el) root.appendChild(el);
    });

    updateOverall();
  };

  const updateOverall = () => {
    const overall = calcOverall(discs, state);
    $('#overallMeta').textContent = `${overall.done}/${overall.total} tópicos concluídos`;
    renderProgress($('#overallFill'), $('#overallLabel'), overall.pct);
  };

  $('#search').addEventListener('input', renderAll);
  $('#toggleOnlyPending').addEventListener('change', renderAll);

  $('#btnExpandAll').addEventListener('click', () => {
    document.querySelectorAll('.discipline').forEach(d => d.dataset.open = 'true');
  });
  $('#btnCollapseAll').addEventListener('click', () => {
    document.querySelectorAll('.discipline').forEach(d => d.dataset.open = 'false');
  });

  $('#btnReset').addEventListener('click', () => {
    if (!confirm('Tem certeza que deseja apagar o progresso salvo neste navegador?')) return;
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });

  renderAll();
}

main().catch(err => {
  console.error(err);
  alert('Falha ao carregar o edital. Verifique se os arquivos estão no mesmo diretório do site (GitHub Pages).');
});
