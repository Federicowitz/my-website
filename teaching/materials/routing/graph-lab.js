// Simulatore della lezione 07. Ogni istanza conserva una cronologia indipendente.
const graphs = {
  chain: {
    pos: { A: [50, 60], B: [230, 60], C: [410, 60], D: [590, 60] },
    links: [
      ['A', 'B', 1],
      ['B', 'C', 1],
      ['C', 'D', 1],
    ],
  },
  seven: {
    pos: {
      A: [47, 150],
      B: [185, 47],
      C: [185, 253],
      D: [320, 150],
      E: [455, 47],
      F: [455, 253],
      G: [593, 150],
    },
    links: [
      ['A', 'B', 4],
      ['A', 'C', 2],
      ['C', 'B', 1],
      ['B', 'D', 2],
      ['C', 'D', 5],
      ['B', 'E', 7],
      ['C', 'F', 8],
      ['D', 'E', 1],
      ['D', 'F', 4],
      ['E', 'F', 2],
      ['E', 'G', 5],
      ['F', 'G', 1],
    ],
  },
  nine: {
    pos: {
      A: [37, 150],
      B: [165, 44],
      C: [165, 252],
      D: [295, 44],
      E: [295, 252],
      F: [425, 44],
      G: [425, 252],
      H: [510, 150],
      I: [605, 150],
    },
    links: [
      ['A', 'B', 6],
      ['A', 'C', 2],
      ['C', 'B', 1],
      ['B', 'D', 3],
      ['B', 'E', 6],
      ['C', 'E', 4],
      ['D', 'F', 2],
      ['D', 'E', 1],
      ['E', 'G', 2],
      ['E', 'F', 5],
      ['F', 'H', 2],
      ['G', 'H', 1],
      ['F', 'I', 6],
      ['H', 'I', 2],
    ],
  },
};
function graphLab(name, root) {
  const { pos, links } = graphs[name],
    nodes = Object.keys(pos),
    end = nodes.at(-1);
  const edges = links.map(([u, v, w], i) => ({ u, v, w, i }));
  const fmt = (v) => (v === Infinity ? '∞' : String(v));
  const fresh = () => Object.fromEntries(nodes.map((n) => [n, n === 'A' ? 0 : Infinity]));
  const preds = () => Object.fromEntries(nodes.map((n) => [n, null]));
  function build(kind, reverse = true) {
    let d = fresh(),
      p = preds(),
      S = [],
      events = [],
      checks = 0,
      updates = 0;
    function add(phase, title, description, extra = {}) {
      events.push({
        phase,
        title,
        description,
        d: { ...d },
        p: { ...p },
        S: [...S],
        checks,
        updates,
        ...extra,
      });
    }
    add(
      'Inizializzazione',
      'La memoria è appena stata creata',
      'Conosciamo il grafo, ma non abbiamo ancora esaminato alcun arco.',
      { formula: 'd[A] = 0; tutti gli altri = ∞', change: 'Nessun predecessore impostato.' },
    );
    function relax(e, phase, selected = null) {
      const { u, v, w } = e,
        old = d[v],
        source = d[u],
        candidate = source + w,
        oldP = p[v],
        improved = candidate < old;
      checks++;
      if (improved) {
        d[v] = candidate;
        p[v] = u;
        updates++;
      }
      const description =
        source === Infinity
          ? `Non abbiamo ancora un percorso da A a ${u}, quindi questo arco non può aiutarci ora.`
          : `Da A a ${u} spendiamo ${source}. Da ${u} a ${v} spendiamo altri ${w}.`;
      add(phase, `Esamino ${u} → ${v} (costo ${w})`, description, {
        active: e.i,
        selected,
        target: v,
        updated: improved,
        formula: `min(${fmt(old)}, ${fmt(source)} + ${w}) = ${fmt(d[v])}`,
        change: improved
          ? `Aggiorno d[${v}]: ${fmt(old)} → ${fmt(d[v])}; p[${v}]: ${oldP || '—'} → ${u}.`
          : `Nessun aggiornamento: d[${v}] resta ${fmt(old)}, p[${v}] resta ${oldP || '—'}.`,
      });
      return improved;
    }
    if (kind === 'dj') {
      while (true) {
        const available = nodes
          .filter((n) => !S.includes(n) && Number.isFinite(d[n]))
          .sort((a, b) => d[a] - d[b]);
        if (!available.length) break;
        const u = available[0];
        S.push(u);
        add(
          `Selezione ${S.length} di ${nodes.length}`,
          `Scelgo ${u} e lo rendo definitivo`,
          `È il nodo non definitivo con la distanza minore. Ora esamino solo gli archi in uscita da ${u}.`,
          {
            selected: u,
            formula: `d[${u}] = min(${available.map((n) => fmt(d[n])).join(', ')}) = ${d[u]}`,
            change: `S = { ${S.join(', ')} }`,
          },
        );
        for (const e of edges.filter((e) => e.u === u && !S.includes(e.v)))
          relax(e, `Archi in uscita da ${u}`, u);
      }
      add(
        'Fine',
        'Tutti i nodi raggiungibili sono definitivi',
        'Non resta alcun nodo raggiungibile da selezionare.',
        { formula: 'Algoritmo terminato.', final: true },
      );
    } else {
      const order = reverse ? [...edges].reverse() : [...edges];
      for (let round = 1; round < nodes.length; round++) {
        let changed = false;
        for (let i = 0; i < order.length; i++) {
          if (relax(order[i], `Giro ${round}/${nodes.length - 1} · arco ${i + 1}/${order.length}`))
            changed = true;
        }
        add(
          `Fine del giro ${round}`,
          changed ? 'Giro completato: ci sono stati aggiornamenti' : 'Giro completato: nessuna modifica',
          changed
            ? round === nodes.length - 1
              ? 'Abbiamo raggiunto N−1 giri: con questi costi, le distanze sono minime.'
              : 'Ripartiamo dal primo arco: i nuovi valori possono migliorare altri percorsi.'
            : 'Possiamo fermarci in anticipo: nessun arco migliora più le distanze.',
          {
            formula: `Aggiornamenti nel giro: ${changed ? 'sì' : 'no'}`,
            change: 'Nessun nodo viene dichiarato definitivo singolarmente.',
          },
        );
        if (!changed) break;
      }
      add(
        'Fine',
        'Le distanze minime sono state trovate',
        'Bellman-Ford termina dopo al massimo N−1 giri, oppure prima se un giro non produce modifiche.',
        { formula: 'Algoritmo terminato.', final: true },
      );
    }
    return events;
  }
  if (!root) return build;
  const $ = (id) => root.querySelector('#' + name + '-' + id);
  const scoped = (html) => html.replace(/(?<!-)(id|for)="/g, '$1="' + name + '-');
  root.innerHTML = scoped(
    `<div class="toolbar"><button class="primary" id="play">▶ Riproduci entrambi</button><button id="bothNext">Avanti entrambi →</button><button id="bothBack">← Indietro entrambi</button><button id="reset">↺ Ricomincia</button><div class="speed"><label for="speed">Tempo per evento</label><input id="speed" type="range" min="250" max="2000" step="250" value="1000"><output id="speedValue" for="speed">1,00 s</output></div><p class="note" style="width:100%;margin:0">Un clic = un evento (selezione di un nodo, controllo di un arco o fine di un giro). Non è un confronto dei tempi di esecuzione reali.</p></div><div class="columns" id="panels"></div>`,
  );
  const state = {
    dj: { events: build('dj'), i: 0, target: end },
    bf: { events: build('bf'), i: 0, target: end },
  };
  let timer = null;
  const panelTemplate = (id, title, sub) =>
    `<section class="panel ${id}" id="${id}"><div class="heading"><h2>${title}</h2><span class="tag">${id === 'dj' ? 'Per nodo' : 'Per arco'}</span></div><p class="subtitle">${sub}</p><div class="graph" id="${id}Graph"></div><div class="legend"><span><i style="background:#fff;border:1px solid #7890ac"></i>Provvisorio</span>${id === 'dj' ? '<span><i style="background:#dcecff;border:1px solid #245caa"></i>Definitivo</span>' : ''}<span><i class="edgekey" style="background:#087b52"></i>Predecessori</span><span><i class="edgekey" style="background:#d97706"></i>Arco in esame</span></div><div class="status" id="${id}Status" aria-live="polite"></div><div class="local"><button data-id="${id}" data-step="-1">← Indietro</button><button data-id="${id}" data-step="1">Avanti →</button><button data-id="${id}" data-jump="end">Risultato</button><span class="counter" id="${id}Counter"></span></div><progress id="${id}Progress" value="0" max="1" aria-label="Avanzamento"></progress><div class="mem"><h3>Memoria dalla sorgente A</h3><span id="${id}Stats" class="muted"></span></div><table class="memory"><thead><tr><th>Nodo</th><th>d (distanza)</th><th>p (predecessore)</th><th>Stato</th></tr></thead><tbody id="${id}Memory"></tbody></table><div class="pathbox"><label for="${id}Target">Ricostruisci il percorso verso </label><select id="${id}Target">${nodes.map((n) => `<option ${n === end ? 'selected' : ''}>${n}</option>`).join('')}</select><p id="${id}Path"></p></div><div class="result" id="${id}Result"></div>${id === 'bf' ? '<div class="order"><label for="bfOrder">Ordine degli archi (cambiarlo riavvia Bellman-Ford)</label><br><select id="bfOrder"><option value="reverse">Sfavorevole: verso la sorgente</option><option value="forward">Alternativo: dalla sorgente</option></select><p id="orderList"></p></div>' : '<div class="order"><strong>S</strong> = insieme dei nodi definitivi. I costi dei nodi fuori da S possono ancora migliorare.</div>'}<details class="history"><summary>Registro degli ultimi eventi</summary><ol id="${id}History"></ol></details></section>`;
  $('panels').innerHTML = scoped(
    panelTemplate(
      'dj',
      'Dijkstra',
      'Seleziona il nodo più vicino, lo rende definitivo e controlla i suoi archi.',
    ) +
      panelTemplate(
        'bf',
        'Bellman-Ford',
        'Controlla tutti gli archi nell’ordine della lista, poi ricomincia.',
      ),
  );
  function drawGraph(id, s) {
    id = name + '-' + id;
    let html = `<svg viewBox="0 0 640 ${name === 'chain' ? 125 : 310}" role="img" aria-label="Grafo orientato a ${nodes.length} nodi con distanze e predecessori"><defs>${[
      ['base', '#8797aa'],
      ['tree', '#087b52'],
      ['active', '#d97706'],
    ]
      .map(
        ([n, c]) =>
          `<marker id="${id}-${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`,
      )
      .join('')}</defs>`;
    for (const e of edges) {
      let [x1, y1] = pos[e.u],
        [x2, y2] = pos[e.v],
        dx = x2 - x1,
        dy = y2 - y1,
        l = Math.hypot(dx, dy),
        ux = dx / l,
        uy = dy / l;
      const active = s.active === e.i,
        tree = s.p[e.v] === e.u,
        color = active ? '#d97706' : tree ? '#087b52' : '#8797aa',
        marker = active ? 'active' : tree ? 'tree' : 'base';
      let mx = (x1 + x2) / 2,
        my = (y1 + y2) / 2;
      html += `<line class="edge" x1="${x1 + ux * 23}" y1="${y1 + uy * 23}" x2="${x2 - ux * 27}" y2="${y2 - uy * 27}" stroke="${color}" stroke-width="${active ? 4 : tree ? 3 : 1.7}" marker-end="url(#${id}-${marker})"/><rect x="${mx - 13}" y="${my - 12}" width="26" height="24" rx="6" fill="${active ? '#ffebc5' : '#fff'}" stroke="${color}" stroke-width=".8"/><text x="${mx}" y="${my + 5}" text-anchor="middle" font-size="16" font-weight="700" fill="#263a50">${e.w}</text>`;
    }
    for (const n of nodes) {
      let [x, y] = pos[n],
        fixed = s.S.includes(n),
        selected = s.selected === n,
        updated = s.updated && s.target === n,
        fill = updated ? '#d8f6e5' : fixed ? '#dcecff' : '#fff',
        stroke = updated ? '#087b52' : selected ? '#245caa' : fixed ? '#245caa' : '#8797aa';
      html += `<circle class="node" cx="${x}" cy="${y}" r="22" fill="${fill}" stroke="${stroke}" stroke-width="${selected || updated ? 3.5 : 1.8}"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="17" font-weight="800" fill="#17263a">${n}</text><rect x="${x - 30}" y="${y + 26}" width="60" height="20" rx="6" fill="#f8fafc"/><text x="${x}" y="${y + 40}" text-anchor="middle" font-size="16" font-weight="700" fill="${updated ? '#087b52' : '#344960'}">d=${fmt(s.d[n])}</text>`;
    }
    return html + '</svg>';
  }
  function pathTo(s, n) {
    if (!Number.isFinite(s.d[n])) return null;
    const arr = [],
      seen = new Set();
    while (n) {
      if (seen.has(n)) return null;
      seen.add(n);
      arr.unshift(n);
      if (n === 'A') return arr;
      n = s.p[n];
    }
    return null;
  }
  function render(id) {
    const st = state[id],
      s = st.events[st.i];
    $(id + 'Graph').innerHTML = drawGraph(id, s);
    $(id + 'Status').innerHTML =
      `<div class="phase">${s.phase}</div><div class="event">${s.title}</div><p>${s.description}</p><div class="formula">${s.formula || ''}</div><div class="change ${s.updated ? 'yes' : 'no'}">${s.change || ''}</div>`;
    $(id + 'Counter').textContent = `Evento ${st.i}/${st.events.length - 1}`;
    $(id + 'Progress').max = st.events.length - 1;
    $(id + 'Progress').value = st.i;
    $(id + 'Stats').textContent =
      `${id === 'bf' ? 'Scansioni avviate ' + Math.ceil(s.checks / edges.length) + ' · ' : ''}Controlli ${s.checks} · Modifiche ${s.updates}`;
    $(id + 'Memory').innerHTML = nodes
      .map(
        (n) =>
          `<tr class="${s.target === n ? (s.updated ? 'updated' : 'inspected') : ''} ${s.S.includes(n) ? 'done-node' : ''}"><td><b>${n}</b></td><td>${fmt(s.d[n])}</td><td>${s.p[n] || '—'}</td><td>${s.S.includes(n) ? 'Definitivo' : s.final && Number.isFinite(s.d[n]) ? 'Minimo' : Number.isFinite(s.d[n]) ? 'Provvisorio' : 'Sconosciuto'}</td></tr>`,
      )
      .join('');
    const path = pathTo(s, st.target);
    let pathCost = path
      ? path.slice(1).reduce((sum, n, i) => sum + edges.find((e) => e.u === path[i] && e.v === n).w, 0)
      : null;
    $(id + 'Path').textContent = path
      ? `${path.join(' → ')} · costo del percorso ricostruito: ${pathCost}${pathCost !== s.d[st.target] ? ' (la catena dei predecessori è già migliorata; la stima del nodo deve ancora aggiornarsi)' : ''}`
      : 'Nessun percorso scoperto finora.';
    $(id + 'Result').textContent = s.final
      ? `Risultato: A → ${end} = ${fmt(s.d[end])}. ${s.checks} archi esaminati, ${s.updates} aggiornamenti.`
      : '';
    $(id + 'History').innerHTML = st.events
      .slice(Math.max(0, st.i - 7), st.i + 1)
      .map((ev, i) => `<li>${ev.title}${ev.active !== undefined ? ' · ' + ev.formula : ''}</li>`)
      .join('');
    root
      .querySelectorAll(`[data-id="${id}"]`)
      .forEach((b) => (b.disabled = b.dataset.step === '-1' ? st.i === 0 : st.i === st.events.length - 1));
    if (id === 'bf')
      $('orderList').textContent = ($('bfOrder').value === 'reverse' ? [...edges].reverse() : edges)
        .map((e) => `${e.u}→${e.v}`)
        .join(' · ');
  }
  function syncButtons() {
    const atEnd = Object.values(state).every((s) => s.i === s.events.length - 1);
    $('bothNext').disabled = atEnd;
    $('play').disabled = atEnd;
    $('bothBack').disabled = Object.values(state).every((s) => s.i === 0);
    if (atEnd && timer) stop();
  }
  function step(id, n) {
    const st = state[id];
    st.i = Math.max(0, Math.min(st.events.length - 1, st.i + n));
    render(id);
  }
  const history = [];
  function both(n) {
    if (n > 0) history.push([state.dj.i, state.bf.i]);
    if (n < 0 && history.length) {
      [state.dj.i, state.bf.i] = history.pop();
      render('dj');
      render('bf');
    } else {
      step('dj', n);
      step('bf', n);
    }
    syncButtons();
  }
  function stop() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    $('play').textContent = '▶ Riproduci entrambi';
  }
  function start() {
    if (timer !== null) return;
    $('play').textContent = '⏸ Pausa';
    timer = setInterval(() => both(1), Number($('speed').value));
  }
  $('play').onclick = () => (timer === null ? start() : stop());
  $('bothNext').onclick = () => {
    stop();
    both(1);
  };
  $('bothBack').onclick = () => {
    stop();
    both(-1);
  };
  $('reset').onclick = () => {
    stop();
    history.length = 0;
    state.dj.i = state.bf.i = 0;
    render('dj');
    render('bf');
    syncButtons();
  };
  $('speed').oninput = () => {
    $('speedValue').textContent = (Number($('speed').value) / 1000).toFixed(2).replace('.', ',') + ' s';
    if (timer !== null) {
      stop();
      start();
    }
  };
  root.querySelectorAll('[data-id]').forEach(
    (b) =>
      (b.onclick = () => {
        stop();
        history.length = 0;
        const id = b.dataset.id;
        if (b.dataset.jump) {
          state[id].i = state[id].events.length - 1;
          render(id);
        } else step(id, Number(b.dataset.step));
        syncButtons();
      }),
  );
  for (const id of ['dj', 'bf'])
    $(id + 'Target').onchange = () => {
      state[id].target = $(id + 'Target').value;
      render(id);
    };
  $('bfOrder').onchange = () => {
    stop();
    history.length = 0;
    state.bf.events = build('bf', $('bfOrder').value === 'reverse');
    state.bf.i = 0;
    render('bf');
    syncButtons();
  };
  render('dj');
  render('bf');
  syncButtons();
  if (name === 'nine') {
    document.querySelector('.exercise-graph').innerHTML = drawGraph('exercise', state.dj.events[0]);
    root.closest('details').addEventListener('toggle', stop);
  }
}
if (typeof module !== 'undefined') module.exports = { graphs, graphLab };
else document.querySelectorAll('[data-graph]').forEach((root) => graphLab(root.dataset.graph, root));
