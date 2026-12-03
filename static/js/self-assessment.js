// Self-assessment: private scores and notes per control, kept in this browser's
// localStorage. Nothing is sent anywhere. A practice's score is the average of
// its scored controls; unscored controls are left out of the average.
(function () {
  var root = document.getElementById("sa");
  if (!root) return;

  var STORAGE_KEY = "p-sscrm:self-assessment";
  var VERSION = 1;
  var SCALE = [0, 0.25, 0.5, 0.75, 1];
  var MAX_NOTE = 5000;
  var MAX_IMPORT = 1024 * 1024;

  var storageOk = true;

  var tiles = [].slice.call(root.querySelectorAll(".sa-tile"));
  var panels = {};
  [].forEach.call(root.querySelectorAll(".sa-panel[data-practice]"), function (p) {
    panels[p.getAttribute("data-practice")] = p;
  });
  var radarPanel = document.getElementById("sa-radar");
  var radarBtn = document.getElementById("sa-radar-btn");
  var radarSvg = document.getElementById("sa-radar-svg");
  var radarTip = document.getElementById("sa-radar-tip");
  var openPractice = null;

  function hasPanel(slug) {
    return Object.prototype.hasOwnProperty.call(panels, slug);
  }

  // { controls: { slug: { s: number|null, n: string } }, practices: { slug: { n: string } } }
  var state = load();

  // ---- storage ----------------------------------------------------------

  function emptyState() {
    return { controls: {}, practices: {} };
  }

  function load() {
    var raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      storageOk = false;
      return emptyState();
    }
    if (!raw) return emptyState();
    try {
      return sanitize(JSON.parse(raw)) || emptyState();
    } catch (e) {
      // Unreadable data: start fresh. Storage itself is fine.
      return emptyState();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, controls: state.controls, practices: state.practices }));
    } catch (e) {
      storageOk = false;
    }
    document.getElementById("sa-storage-warning").hidden = storageOk;
  }

  // Keeps only known controls/practices, valid scores and string notes.
  function sanitize(data) {
    if (!data || typeof data !== "object" || typeof data.controls !== "object" || !data.controls) return null;
    var out = emptyState();
    Object.keys(data.controls).forEach(function (slug) {
      if (!root.querySelector('[data-control="' + cssEscape(slug) + '"]')) return;
      var c = data.controls[slug] || {};
      var s = typeof c.s === "number" && SCALE.indexOf(c.s) !== -1 ? c.s : null;
      var n = typeof c.n === "string" ? c.n.slice(0, MAX_NOTE) : "";
      if (s !== null || n) out.controls[slug] = { s: s, n: n };
    });
    var practices = data.practices && typeof data.practices === "object" ? data.practices : {};
    Object.keys(practices).forEach(function (slug) {
      if (!hasPanel(slug)) return;
      var n = practices[slug] && typeof practices[slug].n === "string" ? practices[slug].n.slice(0, MAX_NOTE) : "";
      if (n.trim()) out.practices[slug] = { n: n };
    });
    return out;
  }

  function cssEscape(s) {
    return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/[^\w-]/g, "\\$&");
  }

  // ---- numbers ----------------------------------------------------------

  // Averages always show two decimals (0.50, 0.46, 1.00) so they line up and read as one kind of number.
  function fmt(v) {
    return v.toFixed(2);
  }

  // Which controls map to each standard, read from each row's data-fw
  // ("eo ssdf slsa"), which the page build fills from the control's mappings.
  var fwControls = {};
  [].forEach.call(root.querySelectorAll("[data-control]"), function (li) {
    (li.getAttribute("data-fw") || "").split(/\s+/).forEach(function (key) {
      if (!key) return;
      if (!fwControls[key]) fwControls[key] = {};
      fwControls[key][li.getAttribute("data-control")] = true;
    });
  });

  // Controls in a practice, or only those that map to standard fw ("all" or
  // no fw means every control).
  function practiceControls(slug, fw) {
    var items = [].slice.call(panels[slug].querySelectorAll("[data-control]"));
    if (!fw || fw === "all") return items;
    var set = fwControls[fw] || {};
    return items.filter(function (li) { return set[li.getAttribute("data-control")]; });
  }

  // { avg: number|null, scored: n, total: n, flags: [bool] } for one practice;
  // flags says which controls (in page order) are scored. With fw, only the
  // controls that map to that standard count, and total is how many map.
  function practiceStats(slug, fw) {
    var items = practiceControls(slug, fw);
    var sum = 0;
    var scored = 0;
    var flags = [].map.call(items, function (li) {
      var c = state.controls[li.getAttribute("data-control")];
      var on = !!c && c.s !== null;
      if (on) {
        sum += c.s;
        scored += 1;
      }
      return on;
    });
    return { avg: scored ? sum / scored : null, scored: scored, total: items.length, flags: flags };
  }

  // ---- rendering --------------------------------------------------------

  function renderControl(li) {
    var c = state.controls[li.getAttribute("data-control")] || { s: null, n: "" };
    [].forEach.call(li.querySelectorAll('input[type="radio"]'), function (r) {
      r.checked = c.s !== null && parseFloat(r.value) === c.s;
    });
    li.setAttribute("data-scored", c.s !== null ? "true" : "false");
    var noteBtn = li.querySelector('[data-toggle-note="control"]');
    noteBtn.classList.toggle("has-note", !!c.n);
    var ta = li.querySelector("textarea");
    if (ta.value !== c.n) ta.value = c.n;
  }

  function renderTile(tile) {
    var slug = tile.getAttribute("data-practice");
    var st = practiceStats(slug);
    tile.querySelector("[data-score]").textContent = st.avg === null ? "–" : fmt(st.avg);
    tile.classList.toggle("is-scored", st.avg !== null);
    // Complete = every control scored; the number is then a final average, not a partial one.
    tile.classList.toggle("is-complete", st.total > 0 && st.scored === st.total);
    [].forEach.call(tile.querySelectorAll(".sa-pips i"), function (pip, i) {
      pip.classList.toggle("on", !!st.flags[i]);
    });
    tile.setAttribute("aria-label", tile.getAttribute("data-title") + ": " +
      (st.avg === null ? "not scored" : (st.scored === st.total ? "complete, average " : "partial average ") + fmt(st.avg)) + ", " + st.scored + " of " + st.total + " controls scored");
  }

  function renderPanelSummary(slug) {
    var panel = panels[slug];
    var st = practiceStats(slug);
    panel.querySelector("[data-avg]").textContent = st.avg === null ? "not scored" : "avg " + fmt(st.avg) + " · " + st.scored + " of " + st.total + " scored";
    var pn = state.practices[slug] || { n: "" };
    panel.querySelector('[data-toggle-note="practice"]').classList.toggle("has-note", !!pn.n);
    var ta = panel.querySelector('[data-note-for="practice"]');
    if (ta.value !== pn.n) ta.value = pn.n;
  }

  function renderPanel(slug) {
    renderPanelSummary(slug);
    [].forEach.call(panels[slug].querySelectorAll("[data-control]"), renderControl);
  }

  function renderProgress() {
    var total = root.querySelectorAll("[data-control]").length;
    var scored = 0;
    Object.keys(state.controls).forEach(function (k) {
      if (state.controls[k].s !== null) scored += 1;
    });
    var practicesScored = tiles.filter(function (t) { return t.classList.contains("is-scored"); }).length;
    document.getElementById("sa-progress").innerHTML = "<strong>" + scored + " of " + total + "</strong> controls scored" +
      " &middot; " + practicesScored + " of " + tiles.length + " practices";
  }

  function renderAll() {
    Object.keys(panels).forEach(renderPanel);
    tiles.forEach(renderTile);
    renderProgress();
    if (!radarPanel.hidden) renderRadar();
  }

  // Cheaper update after one control changes.
  function renderPractice(slug, li) {
    renderPanelSummary(slug);
    renderControl(li);
    renderTile(root.querySelector('.sa-tile[data-practice="' + cssEscape(slug) + '"]'));
    renderProgress();
    if (!radarPanel.hidden) renderRadar();
  }

  // ---- radar ------------------------------------------------------------

  // The radar shows up to MAX_SLOTS lines. Each line is "all" (every control)
  // or a standard's key, and then averages only the controls that map to it.
  var MAX_SLOTS = 3;
  var slots = ["all"];
  var slotTpl = document.getElementById("sa-radar-slot");
  var slotList = document.getElementById("sa-radar-slots");
  var addBtn = document.getElementById("sa-radar-add");
  var fwNames = {};
  var fwOrder = [];
  [].forEach.call(slotTpl.content.querySelectorAll("option"), function (o) {
    fwNames[o.value] = o.textContent.trim();
    fwOrder.push(o.value);
  });

  function cleanSlots(list) {
    var out = [];
    list.forEach(function (k) {
      if (out.length < MAX_SLOTS && Object.prototype.hasOwnProperty.call(fwNames, k) && out.indexOf(k) === -1) out.push(k);
    });
    return out.length ? out : ["all"];
  }

  // Averages over every scored control the line covers, across all practices.
  function lineStats(fw) {
    var sum = 0;
    var scored = 0;
    var total = 0;
    Object.keys(panels).forEach(function (slug) {
      practiceControls(slug, fw).forEach(function (li) {
        total += 1;
        var c = state.controls[li.getAttribute("data-control")];
        if (c && c.s !== null) {
          sum += c.s;
          scored += 1;
        }
      });
    });
    return { avg: scored ? sum / scored : null, scored: scored, total: total };
  }

  function lineSummary(fw) {
    var st = lineStats(fw);
    var score = st.avg === null ? "not scored" : "avg " + fmt(st.avg);
    if (fw === "all") return score + " · " + st.scored + " of " + st.total + " controls scored";
    return score + " on the " + st.total + " P-SSCRM controls that map to it · " + st.scored + " scored";
  }

  function renderSums() {
    [].forEach.call(slotList.children, function (li, k) {
      li.querySelector("[data-sum]").textContent = lineSummary(slots[k]);
    });
  }

  // Rebuilt only when the lines change; score changes just update the sums.
  function renderPicker() {
    slotList.textContent = "";
    slots.forEach(function (fw, k) {
      var li = slotTpl.content.firstElementChild.cloneNode(true);
      li.className += " is-s" + k;
      var sel = li.querySelector("select");
      sel.value = fw;
      sel.setAttribute("data-slot", k);
      sel.setAttribute("aria-label", "Line " + (k + 1) + ": show scores for");
      // A standard can only be on the chart once.
      [].forEach.call(sel.options, function (o) {
        o.disabled = o.value !== fw && slots.indexOf(o.value) !== -1;
      });
      var rm = li.querySelector("[data-remove-slot]");
      rm.setAttribute("data-slot", k);
      rm.hidden = slots.length === 1;
      rm.setAttribute("aria-label", "Remove " + fwNames[fw] + " from the chart");
      slotList.appendChild(li);
    });
    addBtn.hidden = slots.length >= MAX_SLOTS;
    document.getElementById("sa-radar-fw-note").hidden = slots.every(function (s) { return s === "all"; });
    radarPanel.classList.toggle("is-compare", slots.length > 1);
    renderSums();
  }

  function setSlots(list) {
    slots = cleanSlots(list);
    renderPicker();
    renderRadar();
    writeHash();
  }

  // The address keeps whichever panel was used last, so a view can be bookmarked:
  // #e-1 for a practice, #radar=all,ssdf for the chart.
  function radarHash() {
    return "#radar=" + slots.map(encodeURIComponent).join(",");
  }

  function writeHash() {
    var h = !radarPanel.hidden ? radarHash() : openPractice ? "#" + openPractice : "";
    try { history.replaceState(null, "", h || location.pathname + location.search); } catch (e) {}
  }

  slotList.addEventListener("change", function (e) {
    var sel = e.target.closest("select[data-slot]");
    if (!sel) return;
    var next = slots.slice();
    next[+sel.getAttribute("data-slot")] = sel.value;
    setSlots(next);
  });

  slotList.addEventListener("click", function (e) {
    var rm = e.target.closest("[data-remove-slot]");
    if (!rm) return;
    var next = slots.slice();
    next.splice(+rm.getAttribute("data-slot"), 1);
    setSlots(next);
    var first = slotList.querySelector("select");
    if (first) first.focus();
  });

  addBtn.addEventListener("click", function () {
    var free = fwOrder.filter(function (k) { return slots.indexOf(k) === -1; });
    // Prefer a standard over "all" for a new line; "all" is usually already shown.
    var pick = free.filter(function (k) { return k !== "all"; })[0] || free[0];
    if (!pick) return;
    setSlots(slots.concat(pick));
    var sels = slotList.querySelectorAll("select");
    if (sels.length) sels[sels.length - 1].focus();
  });

  var SVG_NS = "http://www.w3.org/2000/svg";
  function svgEl(name, attrs) {
    var el = document.createElementNS(SVG_NS, name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }

  function radarPoint(i, v, r) {
    var a = (-Math.PI / 2) + (2 * Math.PI * i) / tiles.length;
    return [Math.cos(a) * 100 * v * (r || 1), Math.sin(a) * 100 * v * (r || 1)];
  }

  // stats[k][i] = practiceStats for line k, practice i (total 0 = not in that standard).
  function radarStats() {
    return slots.map(function (fw) {
      return tiles.map(function (t) { return practiceStats(t.getAttribute("data-practice"), fw); });
    });
  }

  function cellText(st) {
    return st.total === 0 ? "n/a" : st.avg === null ? "–" : fmt(st.avg);
  }

  function renderRadar() {
    var svg = radarSvg;
    var list = document.getElementById("sa-radar-list");
    var table = document.getElementById("sa-radar-table");
    var compare = slots.length > 1;
    var stats = radarStats();
    svg.textContent = "";
    list.textContent = "";
    table.textContent = "";
    list.hidden = compare;
    table.hidden = !compare;
    hideTip();
    renderSums();

    [0.25, 0.5, 0.75, 1].forEach(function (ring) {
      var pts = tiles.map(function (_, i) { return radarPoint(i, ring).join(","); }).join(" ");
      svg.appendChild(svgEl("polygon", { points: pts, "class": "sa-radar-grid" }));
    });
    tiles.forEach(function (_, i) {
      var p = radarPoint(i, 1);
      svg.appendChild(svgEl("line", { x1: 0, y1: 0, x2: p[0], y2: p[1], "class": "sa-radar-grid" }));
    });

    // A line only passes through the practices its standard maps to, so a
    // practice outside the standard is skipped rather than drawn as 0.
    stats.forEach(function (row, k) {
      var pts = [];
      row.forEach(function (st, i) {
        if (st.total) pts.push(radarPoint(i, st.avg === null ? 0 : st.avg).join(","));
      });
      svg.appendChild(svgEl("polygon", { points: pts.join(" "), "class": "sa-radar-area is-s" + k }));
    });

    tiles.forEach(function (tile, i) {
      var group = tile.getAttribute("data-group");
      var inAny = stats.some(function (row) { return row[i].total > 0; });
      var lp = radarPoint(i, 1, 1.13);

      // One group per practice so the tooltip works over its label, axis end and dots.
      var g = svgEl("g", { "data-i": i });
      var a = radarPoint(i, 0.9);
      var b = radarPoint(i, 1.2);
      g.appendChild(svgEl("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], "class": "sa-radar-hit" }));
      var label = svgEl("text", {
        x: lp[0], y: lp[1], "class": "sa-radar-label sa-radar-label-" + group + (inAny ? "" : " is-off"),
        "text-anchor": Math.abs(lp[0]) < 6 ? "middle" : lp[0] > 0 ? "start" : "end",
        "dominant-baseline": "middle"
      });
      label.textContent = tile.getAttribute("data-code");
      g.appendChild(label);
      stats.forEach(function (row, k) {
        var st = row[i];
        if (!st.total || st.avg === null) return;
        var dp = radarPoint(i, st.avg);
        // Dots near the centre crowd each other, so only the rest get their own hit area.
        if (st.avg >= 0.25) g.appendChild(svgEl("circle", { cx: dp[0], cy: dp[1], r: 5, "class": "sa-radar-hit" }));
        // One line keeps the Group colours; several lines each get their own colour.
        var cls = compare ? "is-s" + k : "sa-radar-dot-" + group;
        g.appendChild(svgEl("circle", { cx: dp[0], cy: dp[1], r: 3, "class": "sa-radar-dot " + cls + (st.scored < st.total ? " is-partial" : "") }));
      });
      svg.appendChild(g);
    });

    if (compare) renderTable(stats);
    else renderList(stats[0], slots[0]);
  }

  // A practice's code badge, linking to it on the Framework page (same link as its panel's badge).
  function practiceLink(tile) {
    var a = document.createElement("a");
    var src = panels[tile.getAttribute("data-practice")].querySelector(".sa-code-link");
    a.className = "code-badge sa-code-link";
    a.href = src.getAttribute("href");
    a.title = src.title;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = tile.getAttribute("data-code");
    return a;
  }

  function renderList(row, fw) {
    var list = document.getElementById("sa-radar-list");
    tiles.forEach(function (tile, i) {
      var st = row[i];
      var group = tile.getAttribute("data-group");
      var partial = st.avg !== null && st.scored < st.total;
      var li = document.createElement("li");
      li.className = "fw-group-" + group;
      var badge = practiceLink(tile);
      var name = document.createElement("span");
      name.className = "sa-radar-name";
      name.textContent = tile.getAttribute("data-title");
      if (partial) {
        var part = document.createElement("small");
        part.textContent = st.scored + " of " + st.total + (fw === "all" ? "" : " mapped") + " controls scored";
        name.appendChild(part);
      }
      var score = document.createElement("span");
      score.className = "sa-radar-val" + (st.avg === null ? " is-empty" : "");
      score.textContent = st.total === 0 ? "not in this standard" : st.avg === null ? "not scored" : fmt(st.avg);
      li.appendChild(badge);
      li.appendChild(name);
      if (st.avg !== null) {
        var bar = document.createElement("span");
        bar.className = "sa-radar-bar";
        bar.setAttribute("aria-hidden", "true");
        var fill = document.createElement("i");
        fill.style.width = Math.round(st.avg * 100) + "%";
        bar.appendChild(fill);
        li.appendChild(bar);
      }
      li.appendChild(score);
      list.appendChild(li);
    });
  }

  // Several lines: one column per line, so the practices compare across a row.
  function renderTable(stats) {
    var wrap = document.getElementById("sa-radar-table");
    var tbl = document.createElement("table");
    tbl.className = "sa-radar-cmp";
    var cap = document.createElement("caption");
    cap.className = "visually-hidden";
    cap.textContent = "Average score per practice for each line on the chart";
    tbl.appendChild(cap);
    var head = tbl.createTHead().insertRow();
    var th0 = document.createElement("th");
    th0.scope = "col";
    th0.textContent = "Practice";
    head.appendChild(th0);
    slots.forEach(function (fw, k) {
      var th = document.createElement("th");
      th.scope = "col";
      th.className = "is-s" + k;
      var sw = document.createElement("i");
      sw.className = "sa-radar-swatch";
      sw.setAttribute("aria-hidden", "true");
      th.appendChild(sw);
      th.appendChild(document.createTextNode(fw === "all" ? "All" : fwNames[fw]));
      head.appendChild(th);
    });
    var body = tbl.createTBody();
    tiles.forEach(function (tile, i) {
      var tr = body.insertRow();
      tr.className = "fw-group-" + tile.getAttribute("data-group");
      var th = document.createElement("th");
      th.scope = "row";
      var badge = practiceLink(tile);
      th.appendChild(badge);
      th.appendChild(document.createTextNode(" " + tile.getAttribute("data-title")));
      tr.appendChild(th);
      stats.forEach(function (row) {
        var st = row[i];
        var td = tr.insertCell();
        td.textContent = cellText(st);
        if (st.total === 0) {
          td.className = "is-empty";
          td.title = "Not in this standard";
        } else if (st.avg === null) {
          td.className = "is-empty";
          td.title = "Not scored yet";
        } else if (st.scored < st.total) {
          td.title = st.scored + " of " + st.total + " controls scored";
        }
      });
    });
    wrap.appendChild(tbl);
    var key = document.createElement("p");
    key.className = "sa-radar-note";
    key.textContent = "n/a = not in this standard · – = not scored yet";
    wrap.appendChild(key);
  }

  // Small tooltip over a practice's label, axis end or dot.
  function hideTip() {
    if (radarTip) radarTip.hidden = true;
  }

  function showTip(g) {
    var i = g.getAttribute("data-i");
    if (!radarTip.hidden && radarTip.getAttribute("data-i") === i) return;
    radarTip.setAttribute("data-i", i);
    var tile = tiles[+i];
    var slug = tile.getAttribute("data-practice");
    var parts = slots.map(function (fw) {
      var st = practiceStats(slug, fw);
      var val = st.total === 0 ? "not in this standard" : (st.avg === null ? "not scored" : fmt(st.avg)) + " · " + st.scored + "/" + st.total + " scored";
      return slots.length > 1 || fw !== "all" ? (fw === "all" ? "All" : fwNames[fw]) + " " + val : val;
    });
    radarTip.textContent = tile.getAttribute("data-code") + " " + tile.getAttribute("data-title") + " · " + parts.join(" · ");
    radarTip.hidden = false;

    // Above the practice's axis end, kept inside the chart box.
    var box = radarSvg.getBoundingClientRect();
    var vb = radarSvg.viewBox.baseVal;
    var scale = box.width / vb.width;
    var ang = (-Math.PI / 2) + (2 * Math.PI * +i) / tiles.length;
    var half = radarTip.offsetWidth / 2;
    radarTip.style.left = Math.max(half, Math.min(box.width - half, (Math.cos(ang) * 100 - vb.x) * scale)) + "px";
    radarTip.style.top = Math.max(radarTip.offsetHeight + 8, (Math.sin(ang) * 100 - vb.y) * scale) + "px";
  }

  radarSvg.addEventListener("pointerover", function (e) {
    var g = e.target.closest("[data-i]");
    if (g) showTip(g);
    else hideTip();
  });
  radarSvg.addEventListener("pointerleave", function (e) {
    if (e.pointerType !== "touch") hideTip();
  });
  // Touch has no hover: a tap anywhere else closes it.
  document.addEventListener("pointerdown", function (e) {
    if (!e.target.closest("[data-i]")) hideTip();
  });

  // ---- panels -----------------------------------------------------------

  function showPractice(slug) {
    openPractice = slug;
    Object.keys(panels).forEach(function (k) { panels[k].hidden = k !== slug; });
    tiles.forEach(function (t) {
      t.setAttribute("aria-pressed", t.getAttribute("data-practice") === slug ? "true" : "false");
    });
    if (slug) {
      var panel = panels[slug];
      var smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      panel.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
      try { history.replaceState(null, "", "#" + slug); } catch (e) {}
    } else {
      writeHash();
    }
  }

  function setRadar(open) {
    radarPanel.hidden = !open;
    radarBtn.setAttribute("aria-expanded", open ? "true" : "false");
    radarBtn.textContent = open ? "Hide radar chart" : "View radar chart";
    writeHash();
    if (open) {
      renderPicker();
      renderRadar();
      var smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      radarPanel.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
    }
  }

  // ---- events -----------------------------------------------------------

  tiles.forEach(function (tile) {
    tile.addEventListener("click", function () {
      var slug = tile.getAttribute("data-practice");
      showPractice(openPractice === slug ? null : slug);
    });
  });

  radarBtn.addEventListener("click", function () {
    setRadar(radarPanel.hidden);
  });

  // Clicking the score that is already chosen clears it.
  function onScore(input) {
    var li = input.closest("[data-control]");
    var slug = li.getAttribute("data-control");
    var value = parseFloat(input.value);
    var current = state.controls[slug] || { s: null, n: "" };
    var next = current.s === value ? null : value;
    setControl(slug, { s: next, n: current.n });
    save();
    renderPractice(li.closest("[data-practice]").getAttribute("data-practice"), li);
  }

  root.addEventListener("click", function (e) {
    var t = e.target;

    // With "Hide scored" on, a row you just scored stays put until you
    // move on to another row, so you can still correct it.
    var row = t.closest(".sa-control");
    var rowPanel = t.closest(".sa-panel");
    if (rowPanel) {
      [].forEach.call(rowPanel.querySelectorAll(".sa-control.is-active"), function (li) {
        if (li !== row) li.classList.remove("is-active");
      });
      if (row) row.classList.add("is-active");
    }

    var scoreInput = t.closest('.sa-scale input[type="radio"]');
    if (scoreInput) {
      onScore(scoreInput);
      return;
    }

    if (t.closest("[data-close]")) {
      var section = t.closest(".sa-panel");
      if (section === radarPanel) setRadar(false);
      else showPractice(null);
      return;
    }

    var noteBtn = t.closest("[data-toggle-note]");
    if (noteBtn) {
      var scope = noteBtn.getAttribute("data-toggle-note") === "practice"
        ? noteBtn.closest(".sa-panel").querySelector("[data-practice-note]")
        : noteBtn.closest(".sa-control").querySelector("[data-control-note]");
      scope.hidden = !scope.hidden;
      noteBtn.setAttribute("aria-expanded", scope.hidden ? "false" : "true");
      if (!scope.hidden) scope.querySelector("textarea").focus();
      return;
    }

    var moreBtn = t.closest("[data-toggle-more]");
    if (moreBtn) {
      var more = moreBtn.closest(".sa-control").querySelector("[data-more]");
      more.hidden = !more.hidden;
      moreBtn.setAttribute("aria-expanded", more.hidden ? "false" : "true");
      return;
    }

    var hideBtn = t.closest("[data-hide-scored]");
    if (hideBtn) {
      var panel = hideBtn.closest(".sa-panel");
      var on = hideBtn.getAttribute("aria-pressed") !== "true";
      hideBtn.setAttribute("aria-pressed", on ? "true" : "false");
      panel.classList.toggle("hide-scored", on);
      [].forEach.call(panel.querySelectorAll(".sa-control.is-active"), function (li) {
        li.classList.remove("is-active");
      });
    }
  });

  var noteTimer = null;
  root.addEventListener("input", function (e) {
    var ta = e.target;
    if (ta.tagName !== "TEXTAREA") return;
    var panel = ta.closest("[data-practice]");
    var slug = panel.getAttribute("data-practice");
    if (ta.getAttribute("data-note-for") === "practice") {
      var pn = ta.value.trim() ? { n: ta.value } : null;
      if (pn) state.practices[slug] = pn;
      else delete state.practices[slug];
    } else {
      var cslug = ta.closest("[data-control]").getAttribute("data-control");
      var cur = state.controls[cslug] || { s: null, n: "" };
      setControl(cslug, { s: cur.s, n: ta.value });
    }
    // Update just the note indicator now; the rest is unaffected by typing.
    var btn = ta.getAttribute("data-note-for") === "practice"
      ? panel.querySelector('[data-toggle-note="practice"]')
      : ta.closest(".sa-control").querySelector('[data-toggle-note="control"]');
    btn.classList.toggle("has-note", !!ta.value.trim());
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () {
      noteTimer = null;
      save();
    }, 300);
  });

  // Don't lose a note typed in the last moments before leaving the page.
  // pagehide and visibilitychange are the reliable signals on mobile browsers.
  function flushPending() {
    if (!noteTimer) return;
    clearTimeout(noteTimer);
    noteTimer = null;
    save();
  }
  window.addEventListener("pagehide", flushPending);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flushPending();
  });

  // Updates memory only; callers decide when to write to storage.
  function setControl(slug, c) {
    if (c.s === null && !c.n.trim()) delete state.controls[slug];
    else state.controls[slug] = { s: c.s, n: c.n };
  }

  // Another tab changed the data.
  window.addEventListener("storage", function (e) {
    if (e.key !== STORAGE_KEY) return;
    // A note of ours is waiting to be saved; it wins, so don't replace it.
    if (noteTimer) return;
    state = load();
    renderAll();
  });

  // ---- your data --------------------------------------------------------

  var dataMenu = document.getElementById("sa-data");
  document.addEventListener("click", function (e) {
    if (!e.target.closest("#sa-data")) dataMenu.open = false;
  });

  // The export is laid out by practice with codes and titles, so it reads
  // like a report. Only practices and controls you scored or wrote about are
  // listed; anything left out is simply not scored.
  function buildExport() {
    var practices = [];
    var scoredTotal = 0;
    tiles.forEach(function (tile) {
      var slug = tile.getAttribute("data-practice");
      var controls = [];
      [].forEach.call(panels[slug].querySelectorAll("[data-control]"), function (li) {
        var c = state.controls[li.getAttribute("data-control")];
        if (!c) return;
        var entry = { code: li.getAttribute("data-code"), title: li.querySelector(".sa-control-title").textContent, score: c.s };
        if (c.n) entry.note = c.n;
        if (c.s !== null) scoredTotal += 1;
        controls.push(entry);
      });
      var pn = state.practices[slug];
      if (!controls.length && !pn) return;
      var st = practiceStats(slug);
      var entry = {
        code: tile.getAttribute("data-code"),
        title: tile.getAttribute("data-title"),
        average: st.avg === null ? null : Math.round(st.avg * 100) / 100,
        controlsScored: st.scored + " of " + st.total
      };
      if (pn) entry.note = pn.n;
      entry.controls = controls;
      practices.push(entry);
    });
    return {
      about: "P-SSCRM self-assessment. Scores run from 0 to 1. Average = mean of the scored controls in a practice.",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      controlsScored: scoredTotal + " of " + root.querySelectorAll("[data-control]").length,
      practices: practices
    };
  }

  // Turns an export file (or the older raw format) back into saved state.
  function parseImport(data) {
    if (!data || !Array.isArray(data.practices)) return sanitize(data);
    var practiceByCode = {};
    tiles.forEach(function (t) { practiceByCode[t.getAttribute("data-code")] = t.getAttribute("data-practice"); });
    var controlByCode = {};
    [].forEach.call(root.querySelectorAll("[data-control]"), function (li) {
      controlByCode[li.getAttribute("data-code")] = li.getAttribute("data-control");
    });
    var raw = { controls: {}, practices: {} };
    data.practices.forEach(function (p) {
      if (!p || typeof p !== "object") return;
      var pslug = Object.prototype.hasOwnProperty.call(practiceByCode, p.code) ? practiceByCode[p.code] : null;
      if (pslug && typeof p.note === "string") raw.practices[pslug] = { n: p.note };
      (Array.isArray(p.controls) ? p.controls : []).forEach(function (c) {
        if (!c || typeof c !== "object" || !Object.prototype.hasOwnProperty.call(controlByCode, c.code)) return;
        raw.controls[controlByCode[c.code]] = { s: c.score, n: typeof c.note === "string" ? c.note : "" };
      });
    });
    return sanitize(raw);
  }

  document.getElementById("sa-export").addEventListener("click", function () {
    var payload = JSON.stringify(buildExport(), null, 2);
    var url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    var a = document.createElement("a");
    a.href = url;
    a.download = "p-sscrm-self-assessment-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  var fileInput = document.getElementById("sa-import-file");
  document.getElementById("sa-import").addEventListener("click", function () {
    fileInput.click();
  });
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    if (file.size > MAX_IMPORT) {
      window.alert("That file is too large to be a P-SSCRM self-assessment export.");
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var imported = null;
      try { imported = parseImport(JSON.parse(reader.result)); } catch (e) {}
      if (!imported) {
        window.alert("That file doesn't look like a P-SSCRM self-assessment export.");
        return;
      }
      if (!window.confirm("Replace your current scores and notes with the ones in this file?")) return;
      state = imported;
      save();
      renderAll();
    };
    reader.readAsText(file);
  });

  document.getElementById("sa-clear").addEventListener("click", function () {
    if (!window.confirm("Delete all your scores and notes from this browser? Export first if you want a copy.")) return;
    state = emptyState();
    save();
    renderAll();
  });

  // ---- start ------------------------------------------------------------

  renderAll();
  if (!storageOk) document.getElementById("sa-storage-warning").hidden = false;

  var hash = "";
  try { hash = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  if (hash && hasPanel(hash)) showPractice(hash);
  else if (hash === "radar" || hash.indexOf("radar=") === 0) {
    slots = cleanSlots(hash.slice(6).split(","));
    setRadar(true);
  }
})();
