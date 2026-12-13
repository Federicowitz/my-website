// Lezioni 08 e 09. Ogni passo conserva una fotografia delle memorie.
(function (R, V) {
  'use strict';
  const routers = ['R1', 'R2', 'R3', 'R4'];
  const network = [
    ['R1', 'R3', 2],
    ['R3', 'R4', 2],
    ['R1', 'R2', 3],
    ['R2', 'R4', 3],
  ];
  const mapOf = (keys, fn) => Object.fromEntries(keys.map((k) => [k, fn(k)]));
  const neighbors = (edges, n) =>
    edges.filter(([a, b]) => a === n || b === n).map(([a, b, c]) => [a === n ? b : a, c]);
  const fmt = (n) => (Number.isFinite(n) ? n : '∞');
  const route = (path) => path.join(' → ') || 'Nessuna rotta valida';
  const table = (labels, rows) =>
    '<table><thead><tr>' +
    labels.map((l) => '<th>' + l + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.map((row) => '<tr>' + row.map((v) => '<td>' + v + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>';
  const list = (edges, n) =>
    neighbors(edges, n)
      .map(([v, c]) => v + ' (' + c + ')')
      .join(', ');

  // Un turno legge esclusivamente gli annunci del turno precedente.
  function vectors(edges, names, targets, initial, limit = Infinity) {
    let memory =
      initial || mapOf(names, (n) => mapOf(targets, (t) => ({ cost: n === t ? 0 : limit, via: '—' })));
    const frames = [{ memory }];
    for (let i = 1; i <= names.length * 2; i++) {
      const received = memory;
      const calculations = {};
      let changed = false;
      memory = mapOf(names, (n) => {
        calculations[n] = {};
        return mapOf(targets, (t) => {
          const old = received[n][t];
          if (n === t) return old;
          let cost = limit,
            via = '—';
          calculations[n][t] = neighbors(edges, n).map(([v, w]) => {
            const d = received[v][t].cost;
            const weight = limit === 16 ? 1 : w;
            const sum = Math.min(limit, weight + d);
            if (sum < cost || (sum === cost && v === old.via && sum < limit)) {
              cost = sum;
              via = v;
            }
            return (
              v + ' → ' + n + ' (annuncia ' + fmt(d) + ') · ' + weight + ' + ' + fmt(d) + ' = ' + fmt(sum)
            );
          });
          if (old.cost !== cost || old.via !== via) changed = true;
          return { cost, via };
        });
      });
      frames.push({ memory, received, calculations, stable: !changed });
      if (!changed) break;
    }
    return frames;
  }

  function vectorSteps(edges, change) {
    const initial = change && vectors(network, routers, routers).at(-1).memory;
    return vectors(edges, routers, routers, initial).map(
      ({ memory, received, calculations, stable }, i) =>
        (n) => {
          const rows = routers.map((v) => [
            v,
            ...routers.map((t) => {
              const { cost, via } = memory[v][t];
              return fmt(cost) + (via === '—' ? '' : ' via ' + via);
            }),
          ]);
          const message =
            i === 0
              ? change
                ? 'Prima della modifica. Le rotte sono stabili.'
                : 'Ogni router conosce solo la distanza da sé.'
              : 'Turno ' +
                i +
                ' · ' +
                (change === 1 && i === 1
                  ? 'R3 ha perso il collegamento. Usa ancora il vecchio annuncio di R1. Controlla i prossimi salti verso R4.'
                  : stable
                    ? 'Nessuna variazione. Le tabelle sono stabili.'
                    : 'Ogni vicino invia il proprio vettore precedente.');
          const detail = received
            ? table(
                ['Verso', 'Ricezione e calcolo', 'Prima → adesso'],
                routers
                  .filter((t) => t !== n)
                  .map((t) => {
                    const entry = (m) => fmt(m[n][t].cost) + ' via ' + m[n][t].via;
                    return [t, calculations[n][t].join('<br>'), entry(received) + ' → ' + entry(memory)];
                  }),
              )
            : '<p>Avanza per ricevere i primi messaggi.</p>';
          return [
            message,
            '<p>Collegamenti di ' +
              n +
              ' · ' +
              list(i ? edges : network, n) +
              '</p>' +
              detail +
              '<h3>Memorie e vettori da annunciare</h3><p>Ogni riga è una memoria. Il router comunica i numeri, tiene per sé le uscite.</p>' +
              table(['Da / verso', ...routers], rows),
          ];
        },
    );
  }

  function localMap(n, edges, known, change) {
    const pos = { R1: [36, 106], R2: [200, 181], R3: [200, 31], R4: [364, 106] };
    const lines = network.map(([a, b, w]) => {
      const current = known.includes(a) || known.includes(b);
      if (!current && !change) return '';
      const link = edges.find(([u, v]) => a === u && b === v);
      const cost = current ? link?.[2] : w;
      const [x, y] = pos[a],
        [u, v] = pos[b];
      return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${cost ? '#7890ac' : '#b3261e'}" stroke-width="2" stroke-dasharray="${cost ? 'none' : '6 5'}"/>
        <text x="${(x + u) / 2}" y="${(y + v) / 2 - 8}">${cost ?? '×'}</text>`;
    });
    return `<svg style="width:100%;max-width:540px;display:block;margin:auto" viewBox="0 0 400 212" text-anchor="middle" font-weight="700" role="img" aria-label="Mappa locale di ${n}. In blu le origini degli annunci ricevuti.">
      ${lines.join('')}
      ${routers
        .map((v) => {
          const [x, y] = pos[v];
          return `<circle cx="${x}" cy="${y}" r="23" stroke="#245caa" stroke-width="${v === n ? 4 : 1}" fill="${known.includes(v) ? '#dcecff' : 'white'}"/><text x="${x}" y="${y + 5}">${v}</text>`;
        })
        .join('')}</svg>`;
  }

  function linkSteps(edges, change) {
    const steps = [];
    const runs = mapOf(routers, (n) => R.dijkstra(edges, n));

    let known = mapOf(routers, (n) => [n]);
    if (change)
      steps.push((n) => ['Rete stabile prima della modifica', routingTable(R.dijkstra(network, n).at(-1))]);
    for (let wave = 0; ; wave++) {
      const snapshot = known;
      steps.push((n) => {
        const seen = snapshot[n];
        return [
          wave ? 'Diffusione · turno ' + wave : 'Ogni router prepara la descrizione dei propri collegamenti.',
          localMap(n, edges, seen, change) +
            '<h3>Archivio di ' +
            n +
            '</h3>' +
            table(
              ['Origine', 'Collegamenti e costi'],
              routers.map((v) => [
                v,
                seen.includes(v)
                  ? list(edges, v)
                  : change
                    ? list(network, v) + ' · copia precedente'
                    : 'In attesa',
              ]),
            ) +
            '<p>Descrizioni disponibili in questa diffusione</p>' +
            table(routers, [routers.map((v) => snapshot[v].join(', '))]),
        ];
      });
      if (routers.every((n) => known[n].length === routers.length)) break;
      known = mapOf(routers, (n) => [...new Set([n, ...neighbors(edges, n).flatMap(([v]) => snapshot[v])])]);
    }
    for (let i = 0; i <= routers.length; i++)
      steps.push((n) => {
        const s = runs[n][i];
        return [
          n + ' · ' + s.message,
          table(
            ['Nodo', 'Distanza', 'Predecessore', 'Definitivo'],
            routers.map((v) => [
              v,
              fmt(s.distances[v]),
              s.previous[v] || '—',
              s.visited.includes(v) ? 'Sì' : 'No',
            ]),
          ) +
            '<h3>Nodi definitivi nelle quattro memorie</h3>' +
            table(routers, [routers.map((v) => runs[v][i].visited.join(', ') || '—')]),
        ];
      });
    steps.push((n) => ['Calcolo concluso. ' + n + ' installa le rotte.', routingTable(runs[n].at(-1))]);
    return steps;
  }
  function routingTable(s) {
    return table(
      ['Verso', 'A ritroso', 'Percorso', 'Costo', 'Prossimo salto'],
      routers.map((t) => {
        const path = R.pathTo(s, t);
        return [t, [...path].reverse().join(' → '), route(path), s.distances[t], path[1] || '—'];
      }),
    );
  }

  function follow(memory, start, t) {
    const path = [start];
    while (path.at(-1) !== t) {
      const v = memory[path.at(-1)][t].via;
      if (v === '—' || path.includes(v)) return [];
      path.push(v);
    }
    return path;
  }

  function compare(start, t, failed) {
    const names = Object.keys(V.nodes);
    const fresh = V.graph(failed);
    const original = vectors(V.edges, names, [t], null, 16).at(-1).memory;
    const rip = vectors(fresh, names, [t], original, 16);
    const old = R.pathTo(R.dijkstra(V.edges, start).at(-1), t);
    const result = R.pathTo(R.dijkstra(fresh, start).at(-1), t);
    const summary = (memory, path, es) => {
      const hops = follow(memory, start, t);
      return [
        ['RIP', route(hops), hops.length ? hops.length - 1 : '—', hops.length ? fmt(V.cost(hops, es)) : '—'],
        ['OSPF', route(path), path.length - 1, fmt(V.cost(path, es))],
      ];
    };
    const before = summary(original, old, V.edges);
    const labels = ['Protocollo', 'Percorso', 'Salti', 'Costo'];
    const phases = [
      'Rete iniziale.',
      failed + ' si interrompe. Gli estremi rilevano il guasto.',
      'OSPF · gli estremi diffondono la variazione.',
      'OSPF · ' + start + ' aggiorna la mappa escludendo ' + failed + '.',
      'OSPF · Dijkstra propone ' + route(result) + '.',
      'OSPF · installazione della nuova rotta.',
    ];
    const steps = [];
    for (let i = 0; i < Math.max(phases.length, rip.length + 1); i++) {
      const frame = rip[Math.min(Math.max(0, i - 1), rip.length - 1)];
      const { memory, received } = frame;
      const changes = received
        ? names.filter(
            (n) => received[n][t].via !== memory[n][t].via || received[n][t].cost !== memory[n][t].cost,
          )
        : [];
      const status = !received
        ? 'RIP · tabella iniziale'
        : frame.stable
          ? 'RIP · distanze stabili'
          : 'RIP · turno ' +
            (i - 1) +
            '. ' +
            changes
              .map(
                (n) =>
                  n +
                  ' passa da ' +
                  received[n][t].cost +
                  ' a ' +
                  memory[n][t].cost +
                  ' via ' +
                  memory[n][t].via,
              )
              .join(', ');
      steps.push(() => [
        (phases[i] || 'OSPF · nuova rotta installata.') + ' ' + status,
        drawing(
          i ? follow(memory, start, t) : follow(original, start, t),
          i < 5 ? old : result,
          i ? failed : '',
        ) +
          '<h3>Prima del guasto</h3>' +
          table(labels, before) +
          (i
            ? '<h3>Rotte al passo corrente</h3>' +
              table(labels, summary(memory, i < 5 ? old : result, fresh)) +
              '<p>∞ indica una rotta ancora in memoria che attraversa il guasto.</p>'
            : '') +
          '<h3>Annunci RIP verso ' +
          t +
          '</h3>' +
          table(
            ['Router', 'Salti', 'Prossimo salto'],
            names.map((n) => [n, memory[n][t].cost, memory[n][t].via]),
          ),
      ]);
    }
    return steps;
  }

  function drawing(rip, ospf, failed) {
    const lines = V.edges.map(([a, b, c]) => {
      const [x, y] = V.nodes[a],
        [u, v] = V.nodes[b];
      const active = (path) =>
        path.some((n, i) => (n === a && path[i + 1] === b) || (n === b && path[i + 1] === a));
      const broken = a + '-' + b === failed,
        curve = a === 'C' && b === 'L';
      const d = 'M' + x + ' ' + y + (curve ? ' C240 475 740 475 ' : ' L') + u + ' ' + v;
      const stroke = (color, width, dash = '') =>
        '<path fill="none" stroke="' +
        color +
        '" stroke-width="' +
        width +
        '" stroke-dasharray="' +
        dash +
        '" d="' +
        d +
        '"/>';
      return (
        stroke('#b9c9dc', 2) +
        (active(ospf) ? stroke('#245caa', 9) : '') +
        (active(rip) ? stroke('#087b52', 5, active(ospf) ? '10 6' : '') : '') +
        (broken ? stroke('#b3261e', 7, '9 6') : '') +
        '<text class="link-label" x="' +
        (curve ? 495 : (x + u) / 2) +
        '" y="' +
        (curve ? 438 : (y + v) / 2 - 10) +
        '">' +
        (broken ? '×' : c) +
        '</text>'
      );
    });
    return (
      '<p>Verde · RIP　 Blu · OSPF　 Rosso · guasto</p><div class="network-scroll"><svg class="network-svg" viewBox="30 15 820 450" role="img" aria-label="Percorsi indicati nella tabella">' +
      lines.join('') +
      Object.entries(V.nodes)
        .map(
          ([n, [x, y]]) =>
            '<g class="node"><circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="23"/><text x="' +
            x +
            '" y="' +
            (y + 6) +
            '">' +
            n +
            '</text></g>',
        )
        .join('') +
      '</svg></div>'
    );
  }

  if (typeof module !== 'undefined') {
    module.exports = { network, vectors, linkSteps, vectorSteps, compare, follow };
    return;
  }
  const select = (title, key, values, selected) =>
    '<label>' +
    title +
    '<select data-' +
    key +
    '>' +
    values.map((v) => '<option ' + (v === selected ? 'selected' : '') + '>' + v + '</option>').join('') +
    '</select></label>';
  document.querySelectorAll('[data-distributed]').forEach((panel) => {
    const mode = panel.dataset.distributed,
      names = Object.keys(V.nodes);
    const options =
      mode === 'compare'
        ? select('Sorgente', 'from', names, 'A') +
          select('Destinazione', 'to', names, 'L') +
          select(
            'Guasto',
            'scenario',
            V.edges.map(([a, b]) => a + '-' + b),
            'E-H',
          )
        : select('Memoria di', 'from', routers, 'R1') +
          select('Scenario R3–R4', 'scenario', ['Avvio', 'Guasto', 'Costo da 2 a 5'], 'Avvio');
    panel.insertAdjacentHTML(
      'beforeend',
      '<div class="controls">' +
        options +
        '</div>' +
        '<div class="actions"><button data-prev>Indietro</button><button data-play>Avvia</button><button data-next>Avanti</button><button data-reset>Ricomincia</button><span class="step-count"></span></div>' +
        '<p class="lab-status" role="status"></p><div class="visual-table"></div>',
    );
    const get = (q) => panel.querySelector(q);
    let steps, index, timer;
    function stop() {
      clearInterval(timer);
      timer = null;
      get('[data-play]').textContent = 'Avvia';
    }
    function draw() {
      const [message, html] = steps[index](get('[data-from]').value);
      get('.lab-status').textContent = message;
      get('.visual-table').innerHTML = html;
      get('.step-count').textContent = 'Passo ' + (index + 1) + ' / ' + steps.length;
      get('[data-prev]').disabled = index === 0;
      const done = index === steps.length - 1;
      get('[data-next]').disabled = get('[data-play]').disabled = done;
      if (done) stop();
    }
    function reset() {
      stop();
      index = 0;
      const scenario = get('[data-scenario]');
      if (mode === 'compare') {
        steps = compare(get('[data-from]').value, get('[data-to]').value, scenario.value);
      } else {
        const change = scenario.selectedIndex;
        const edges = network
          .filter(([a]) => change !== 1 || a !== 'R3')
          .map(([a, b, w]) => [a, b, change === 2 && a === 'R3' ? 5 : w]);
        steps = mode === 'ls' ? linkSteps(edges, change) : vectorSteps(edges, change);
      }
      draw();
    }
    panel.onchange = (e) => (mode !== 'compare' && e.target === get('[data-from]') ? draw() : reset());
    get('[data-prev]').onclick = () => {
      stop();
      index--;
      draw();
    };
    get('[data-next]').onclick = () => {
      stop();
      index++;
      draw();
    };
    get('[data-reset]').onclick = reset;
    get('[data-play]').onclick = () => {
      if (timer) return stop();
      get('[data-play]').textContent = 'Pausa';
      timer = setInterval(() => {
        index++;
        draw();
      }, 2400);
    };
    reset();
  });
})(
  typeof window === 'undefined' ? require('./routing-core.js') : window.Routing,
  typeof window === 'undefined' ? require('./visual-core.js') : window.RoutingVisual,
);
