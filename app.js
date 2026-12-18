/* MUSHRA-style listening test. Results are posted to a Google Form at the end (submit.js); download is the fallback.
   Progress is kept in localStorage, so a reload continues where the listener left off. */
(function () {
  "use strict";
  var T = window.TEST;
  var KEY = "fxlt-" + T.version;
  var app = document.getElementById("app");

  function rid() {
    var a = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === "html") e.innerHTML = attrs[k];
      else if (k === "text") e.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  // ---------------------------------------------------------------- state
  var S = null;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || S.version !== T.version) {
    var train = T.pages.filter(function (p) { return p.training; });
    var rest = shuffle(T.pages.filter(function (p) { return !p.training; }));
    var order = train.concat(rest).map(function (p) { return p.id; });
    var stim = {};
    T.pages.forEach(function (p) { stim[p.id] = shuffle(p.stimuli); });
    S = { version: T.version, session: rid(), started: new Date().toISOString(), step: 0, order: order,
          stimOrder: stim, ratings: {}, played: {}, seconds: {}, answers: {} };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var byId = {};
  T.pages.forEach(function (p) { byId[p.id] = p; });
  var STEPS = ["consent", "volume", "instructions"].concat(S.order).concat(["questions", "done"]);

  // ---------------------------------------------------------------- audio
  var players = [], current = null;
  function stopAll() {
    players.forEach(function (a) { a.pause(); });
    current = null;
    document.querySelectorAll(".play.on").forEach(function (b) { b.classList.remove("on"); b.textContent = b.dataset.label || "Play"; });
  }
  function makePlayer(src) {
    var a = new Audio(src);
    a.preload = "auto";
    a.loop = false;  // play once; the button goes back to "Play" at the end
    a.addEventListener("ended", function () { if (current === a) stopAll(); try { a.currentTime = 0; } catch (e) {} });
    players.push(a);
    return a;
  }
  function toggle(a, btn, onFirst) {
    if (current === a) { stopAll(); return; }
    var t = current ? current.currentTime : 0;
    stopAll();
    try { a.currentTime = t; } catch (e) {}
    a.play();
    current = a;
    btn.classList.add("on");
    btn.textContent = "Stop";
    if (onFirst) onFirst();
  }

  // ---------------------------------------------------------------- pages
  function header() {
    var n = STEPS.length - 1;
    document.getElementById("bar").style.width = Math.round(100 * S.step / n) + "%";
    var id = STEPS[S.step];
    var k = S.order.indexOf(id);
    document.getElementById("step").textContent = k > 0 ? "Page " + k + " of " + (S.order.length - 1)
      : (id === byId[S.order[0]].id ? "Practice" : "");
  }
  function next() { stopAll(); players = []; S.step++; save(); render(); window.scrollTo(0, 0); }

  function consent() {
    var box = el("input", { type: "checkbox", id: "agree" });
    var go = el("button", { class: "primary", text: "Start", disabled: "disabled", onclick: next });
    box.addEventListener("change", function () { go.disabled = !box.checked; });
    return el("div", { class: "card" }, [
      el("h1", { text: "Before you start" }),
      el("p", { html: "This is a listening test for a research project on audio effects (EQ, compression, distortion, " +
        "echo and reverb). You will hear short instrument notes and rate how similar different versions sound to a " +
        "target. It takes about <b>15&ndash;20 minutes</b>." }),
      el("ul", {}, [
        el("li", { text: "Taking part is voluntary. You can stop at any time by closing this page; nothing is sent until you reach the last page, where your results are sent to us automatically." }),
        el("li", { text: "We do not collect your name, e-mail or any other information that identifies you. The results hold only your ratings, a random session code, your browser type and your answers to three short questions." }),
        el("li", { text: "The anonymous results will be used for academic publication." }),
        el("li", { text: "Please use headphones in a quiet room. Keep the volume moderate." })
      ]),
      el("label", { class: "choice", for: "agree" }, [box, el("span", { text: "I have read the above and agree to take part." })]),
      el("div", { class: "actions" }, [go])
    ]);
  }

  function volume() {
    var a = makePlayer("audio/" + S.order[0] + "/target.flac");
    var b = el("button", { class: "play" , text: "Play" });
    b.addEventListener("click", function () { toggle(a, b); });
    return el("div", { class: "card" }, [
      el("h1", { text: "Set your volume" }),
      el("p", { text: "Play the example and set a comfortable listening level. Please do not change it during the test." }),
      el("div", { class: "target" }, [b, el("span", { text: "Example sound" })]),
      el("div", { class: "actions" }, [el("button", { class: "primary", text: "Next", onclick: next })])
    ]);
  }

  function instructions() {
    return el("div", { class: "card" }, [
      el("h1", { text: "How it works" }),
      el("p", { html: "Each page has a <b>Target</b>: a note of one instrument played through some audio effects. " +
        "Below it are several versions of the same note, each processed by a different system that tried to reproduce " +
        "those effects." }),
      el("ul", {}, [
        el("li", { html: "Listen to the Target and to <b>every</b> version. You can switch at any time; playback continues from the same point." }),
        el("li", { html: "Rate how similar each version is to the Target, from 0 (completely different) to 100 (identical)." }),
        el("li", { html: "One of the versions <b>is the Target itself</b>: please give it 100. Another is a deliberately muffled version." }),
        el("li", { text: "The loudness of all sounds has been equalised. Judge the effects, not the volume." }),
        el("li", { html: "Keys: <kbd>T</kbd> Target, <kbd>1</kbd>&ndash;<kbd>8</kbd> versions, <kbd>Space</kbd> stop." })
      ]),
      el("p", { text: "The first page is a practice page." }),
      el("div", { class: "actions" }, [el("button", { class: "primary", text: "Start practice", onclick: next })])
    ]);
  }

  var keyHandler = null;
  function trial(id) {
    var p = byId[id];
    var t0 = Date.now();
    S.ratings[id] = S.ratings[id] || {};
    S.played[id] = S.played[id] || {};
    var codes = S.stimOrder[id];
    var tgt = makePlayer("audio/" + id + "/target.flac");
    var tb = el("button", { class: "play", text: "Play" });
    tb.dataset.label = "Play T";
    tb.textContent = "Play T";
    tb.addEventListener("click", function () { toggle(tgt, tb); });
    var nextBtn = el("button", { class: "primary", text: "Next" });
    var hint = el("span", { class: "hint" });
    var rows = [], btns = [tb], auds = [tgt];
    function check() {
      var unplayed = codes.filter(function (c) { return !S.played[id][c]; }).length;
      var unset = codes.filter(function (c) { return S.ratings[id][c] === undefined; }).length;
      nextBtn.disabled = unplayed + unset > 0;
      hint.textContent = unplayed ? "Play every version (" + unplayed + " left)." :
        unset ? "Rate every version (" + unset + " left)." : "";
    }
    codes.forEach(function (c, i) {
      var a = makePlayer("audio/" + id + "/" + c + ".flac");
      var b = el("button", { class: "play", text: "Play " + (i + 1) });
      b.dataset.label = "Play " + (i + 1);
      var v = S.ratings[id][c];
      var val = el("div", { class: "val" + (v === undefined ? " unset" : ""), text: v === undefined ? "–" : v });
      var r = el("input", { type: "range", class: v === undefined ? "unset" : "", min: "0", max: "100", step: "1", value: v === undefined ? "50" : v,
        "aria-label": "Rating for version " + (i + 1) });
      var row = el("div", { class: "row" + (S.played[id][c] ? "" : " unplayed") }, [b, r, val]);
      b.addEventListener("click", function () {
        toggle(a, b, function () { S.played[id][c] = (S.played[id][c] || 0) + 1; row.classList.remove("unplayed"); save(); check(); });
      });
      r.addEventListener("input", function () {
        S.ratings[id][c] = +r.value; val.textContent = r.value; val.classList.remove("unset"); r.classList.remove("unset"); save(); check();
      });
      rows.push(row); btns.push(b); auds.push(a);
    });
    nextBtn.addEventListener("click", function () {
      var vals = codes.map(function (c) { return S.ratings[id][c]; });
      if (Math.max.apply(null, vals) < 90 &&
          !window.confirm("No version is rated near 100, but one of them is the Target itself. Continue anyway?")) return;
      S.seconds[id] = (S.seconds[id] || 0) + (Date.now() - t0) / 1000;
      next();
    });
    if (keyHandler) document.removeEventListener("keydown", keyHandler);
    keyHandler = function (e) {
      if (e.target && e.target.tagName === "INPUT" && e.target.type !== "range") return;
      if (e.key === " ") { e.preventDefault(); stopAll(); }
      else if (e.key === "t" || e.key === "T") btns[0].click();
      else if (/^[1-9]$/.test(e.key) && +e.key <= codes.length) btns[+e.key].click();
    };
    document.addEventListener("keydown", keyHandler);
    check();
    return el("div", { class: "card" }, [
      el("h1", { text: p.training ? "Practice page" : "How similar is each version to the Target?" }),
      p.training ? el("p", { class: "muted", text: "This page is for getting used to the controls; it is not analysed." }) : null,
      el("div", { class: "target" }, [tb, el("span", { class: "name", text: "Target" })]),
      el("div", { class: "scale" }, [el("span"), el("div", { class: "ticks" }, ["0 different", "20", "40", "60", "80", "100 identical"].map(function (s) { return el("span", { text: s }); })), el("span")]),
      el("div", { class: "rows" }, rows),
      el("div", { class: "actions" }, [hint, nextBtn])
    ]);
  }

  var QS = [
    { name: "hearing", label: "Do you have any known hearing problems?", opts: [["no", "No"], ["yes", "Yes"], ["unsure", "Not sure"]] },
    { name: "experience", label: "Your experience with audio", opts: [["none", "None"], ["musician", "I play an instrument or sing"],
      ["producer", "Music production, mixing or audio engineering"]] },
    { name: "device", label: "What did you listen on?", opts: [["studio", "Studio headphones"], ["headphones", "Other headphones or earbuds"],
      ["speakers", "Speakers"]] }
  ];
  function questions() {
    var go = el("button", { class: "primary", text: "Finish" });
    function check() { go.disabled = QS.some(function (q) { return !S.answers[q.name]; }); }
    var qs = QS.map(function (q) {
      return el("div", { class: "q" }, [el("div", { text: q.label })].concat(q.opts.map(function (o) {
        var inp = el("input", { type: "radio", name: q.name, value: o[0] });
        if (S.answers[q.name] === o[0]) inp.checked = true;
        inp.addEventListener("change", function () { S.answers[q.name] = o[0]; save(); check(); });
        return el("label", { class: "choice" }, [inp, el("span", { text: o[1] })]);
      })));
    });
    go.addEventListener("click", function () { S.finished = new Date().toISOString(); next(); });
    check();
    return el("div", { class: "card" }, [el("h1", { text: "Three short questions" })].concat(qs)
      .concat([el("div", { class: "actions" }, [go])]));
  }

  function results() {
    return JSON.stringify({ version: S.version, session: S.session, started: S.started, finished: S.finished,
      answers: S.answers, order: S.order, stimOrder: S.stimOrder, ratings: S.ratings, played: S.played,
      seconds: S.seconds, userAgent: navigator.userAgent }, null, 1);
  }
  function download() {
    var blob = new Blob([results()], { type: "application/json" });
    var a = el("a", { href: URL.createObjectURL(blob), download: "fx-listening-" + S.session.slice(0, 8) + ".json" });
    document.body.appendChild(a); a.click(); a.remove();
  }
  // Automatic upload to a Google Form (submit.js sets window.SUBMIT = {url, field}).
  // With mode "no-cors" the browser cannot read the reply, so a network error is the only failure we see.
  function upload(cb) {
    var U = window.SUBMIT;
    if (!U || !U.url) { cb(false); return; }
    var body = new URLSearchParams();
    body.append(U.field, JSON.stringify(JSON.parse(results())));
    fetch(U.url, { method: "POST", mode: "no-cors", body: body })
      .then(function () { S.sent = true; save(); cb(true); }, function () { cb(false); });
  }
  function done() {
    var ta = el("textarea", { readonly: "readonly" });
    ta.value = results();
    var status = el("p", { text: "Sending your results..." });
    var backup = el("div", { style: "display:none" }, [
      el("p", { html: "Automatic sending did not work. Please click <b>Download</b> and send the file " +
        "(fx-listening-" + S.session.slice(0, 8) + ".json) to the person who gave you this test." }),
      el("div", { class: "actions", style: "justify-content:center" }, [el("button", { text: "Download", onclick: download })]),
      el("p", { class: "muted", text: "If the download does not work either, copy the text below and send it instead." }),
      ta
    ]);
    function show(ok) {
      if (ok) { status.innerHTML = "<b>Your results were sent automatically.</b> You can close this page."; }
      else { status.textContent = ""; backup.style.display = ""; }
    }
    if (S.sent) show(true); else setTimeout(function () { upload(show); }, 200);
    return el("div", { class: "card done" }, [
      el("h1", { text: "Thank you!" }),
      status,
      backup,
      el("div", { class: "actions", style: "justify-content:center" }, [el("button", { text: "Start over (new listener)", onclick: function () {
        if (window.confirm("Clear this session from this browser?")) { localStorage.removeItem(KEY); location.reload(); }
      } })])
    ]);
  }

  function render() {
    header();
    app.innerHTML = "";
    var s = STEPS[S.step];
    var page = s === "consent" ? consent() : s === "volume" ? volume() : s === "instructions" ? instructions()
      : s === "questions" ? questions() : s === "done" ? done() : trial(s);
    app.appendChild(page);
  }
  render();
})();
