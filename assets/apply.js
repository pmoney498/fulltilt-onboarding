/* Full Tilt application funnel. One question per screen; answers persist in sessionStorage so
   Back and an accidental refresh never lose them. Qualification is decided by the server. */
(function () {
  const SRC = (new URLSearchParams(location.search).get("s") || "direct").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 20) || "direct";
  const KEY = "ft_apply";
  let st = {};
  try { st = JSON.parse(sessionStorage.getItem(KEY) || "{}"); } catch (e) {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  const QS = [
    { key: "role", title: "What do you do right now?", opts: [
      ["d2d", "Door-to-door sales", "Solar, pest, alarm, roofing, fiber"],
      ["phone", "Phone sales or closing", ""],
      ["other_sales", "Another kind of sales", "Retail, auto, tech, B2B"],
      ["agent", "Licensed insurance agent", "Captive or independent"],
      ["none", "I'm not in sales right now", ""]] },
    { key: "years", title: "How long have you been selling?", opts: [
      ["lt1", "Less than a year", ""], ["1to3", "1 to 3 years", ""], ["3plus", "3 years or more", ""], ["never", "I haven't sold yet", "", "noneOnly"]] },
    { key: "rank", title: "Where did you rank on your last sales team?", opts: [
      ["top10", "Top 10%", ""], ["top_half", "Top half", ""], ["middle", "Middle of the pack", ""], ["not_tracked", "We didn't track it", ""], ["no_team", "I haven't been on a sales team", ""]] },
    { key: "why", title: "Why now?", opts: [
      ["own", "I want something I own", ""], ["seasonal", "I'm done with seasonal work", ""],
      ["phones", "I want phones, not doors", ""], ["exploring", "Just exploring", ""]], text: "Anything you want me to know? (optional)" },
    { key: "license", skipIf: (a) => a.role === "agent", title: "Are you licensed to sell life insurance?", opts: [
      ["licensed", "Yes, I'm licensed", ""], ["willing", "Not yet, but I'm ready to get licensed", ""], ["unsure", "I'm not sure I want to get licensed", ""]] },
    { key: "commit", title: "When could you start full time?", hint: "In season right now? That's fine. Plenty of people start when their season ends.", opts: [
      ["now", "Now", ""], ["30d", "Within 30 days", ""], ["season", "When my season ends", ""], ["part", "I only want part time", ""]] },
    { key: "state", title: "Where are you based?", hint: "Utah folks can work from our office. Anywhere else works by phone.", type: "state" },
    { key: "contact", title: "Where should I reach you?", hint: "I'll text you personally about your application.", type: "contact" },
  ];
  const PROG = [0.14, 0.27, 0.38, 0.48, 0.57, 0.65, 0.72, 0.8, 0.86];   // fast, then slow (feels short)
  const live = () => QS.filter((q) => !(q.skipIf && q.skipIf(st)));   // licensed agents skip the license question
  let i = Math.min(st.i || 0, QS.length - 1);

  // ---------- landing ----------
  document.querySelectorAll(".start").forEach((b) => b.addEventListener("click", startFlow));
  const sticky = $("#sticky"), hero = $(".ap-hero .start");
  const io = new IntersectionObserver((en) => sticky.classList.toggle("show", !en[0].isIntersecting && en[0].boundingClientRect.top < 0));
  io.observe(hero);
  if (st.result) { startFlow(); }

  function startFlow() {
    $("#landing").hidden = true; $("#flow").hidden = false; window.scrollTo(0, 0);
    if (!st.result) { history.pushState({ s: i }, ""); render(); } else renderResult();
  }
  window.addEventListener("popstate", () => {
    if (st.result) return;
    if (i > 0) { i--; st.i = i; save(); render(); history.pushState({ s: i }, ""); }
    else { $("#flow").hidden = true; $("#landing").hidden = false; }
  });
  $("#back").onclick = () => {
    if (st.result) { return; }
    if (i > 0) { i--; st.i = i; save(); render(); } else { $("#flow").hidden = true; $("#landing").hidden = false; }
  };

  function next() { i++; st.i = i; save(); render(); window.scrollTo(0, 0); }

  function render() {
    const L = live(); if (i > L.length - 1) i = L.length - 1;
    const q = L[i];
    $("#rail").style.width = Math.round(PROG[i] * 100) + "%";
    $("#stepN").textContent = i < L.length - 1 ? "Step " + (i + 1) + " of " + (L.length - 1) : "Last step";
    $("#back").style.visibility = "visible";
    let h = '<div class="q"><h2>' + esc(q.title) + "</h2>" + (q.hint ? '<p class="hint">' + esc(q.hint) + "</p>" : "");
    if (q.opts) {
      const shown = q.opts.filter((o) => o[3] !== "noneOnly" || st.role === "none");
      if (st[q.key] && !shown.some((o) => o[0] === st[q.key])) { delete st[q.key]; save(); }
      h += '<div class="opts">' + shown.map((o) => '<button class="opt" type="button" data-v="' + o[0] + '" aria-pressed="' + (st[q.key] === o[0]) + '"><b>' + esc(o[1]) + "</b>" + (o[2] ? "<small>" + esc(o[2]) + "</small>" : "") + "</button>").join("") + "</div>";
      if (q.text) h += '<div class="field cont" id="why_wrap"' + (st[q.key] ? "" : " hidden") + '><label class="lbl" for="why_text">' + esc(q.text) + '</label><textarea class="input" id="why_text" maxlength="240" rows="3" style="min-height:84px">' + esc(st.why_text || "") + '</textarea></div><button class="btn block cont" id="go"' + (st[q.key] ? "" : " hidden") + ">Continue</button>";
    } else if (q.type === "state") {
      h += '<div class="field"><label class="lbl" for="state">State</label><select class="input" id="state"><option value="">Select your state</option>' +
        ["UT"].concat(US_STATES.filter((s) => s !== "UT")).map((s) => '<option value="' + s + '"' + (st.state === s ? " selected" : "") + ">" + s + "</option>").join("") +
        '</select></div><button class="btn block cont" id="go">Continue</button><p class="err" id="err"></p>';
    } else if (q.type === "contact") {
      const v = (k) => esc(st[k] || "");
      h += '<div class="row2"><div class="field"><label class="lbl" for="first">First name</label><input class="input" id="first" autocomplete="given-name" placeholder="First" value="' + v("first") + '"></div>' +
        '<div class="field"><label class="lbl" for="last">Last name</label><input class="input" id="last" autocomplete="family-name" placeholder="Last" value="' + v("last") + '"></div></div>' +
        '<div class="field"><label class="lbl" for="phone">Mobile</label><input class="input" id="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(801) 555-0123" value="' + v("phone") + '"></div>' +
        '<div class="field"><label class="lbl" for="email">Email</label><input class="input" id="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" placeholder="you@email.com" value="' + v("email") + '"></div>' +
        '<label class="checkrow"><button type="button" class="check" role="checkbox" id="adult" aria-checked="' + !!st.adult + '"></button><span>I\'m 18 or older.</span></label>' +
        '<label class="checkrow"><button type="button" class="check" role="checkbox" id="sms" aria-checked="' + !!st.sms_ok + '"></button><span>Parker Marquis can call and text me at this number about my application. Consent isn\'t required to apply. Message and data rates may apply. Reply STOP to opt out. <a href="../privacy.html" target="_blank" rel="noopener">Privacy</a></span></label>' +
        '<button class="btn block cont" id="go">Submit application</button><p class="err" id="err" role="alert"></p>';
    }
    $("#screen").innerHTML = h + "</div>";
    wire(q);
  }

  function wire(q) {
    document.querySelectorAll(".opt").forEach((b) => b.onclick = () => {
      st[q.key] = b.dataset.v; save();
      document.querySelectorAll(".opt").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      if (q.text) { $("#why_wrap").hidden = false; $("#go").hidden = false; return; }
      setTimeout(next, 180);
    });
    const go = $("#go");
    if (!go) return;
    if (q.text) go.onclick = () => { st.why_text = $("#why_text").value.trim(); save(); next(); };
    if (q.type === "state") go.onclick = () => {
      const v = $("#state").value; if (!v) { $("#err").textContent = "Select your state."; return; }
      st.state = v; save(); next();
    };
    if (q.type === "contact") {
      ["adult", "sms"].forEach((id) => { $("#" + id).onclick = (e) => { e.preventDefault(); const on = $("#" + id).getAttribute("aria-checked") !== "true"; $("#" + id).setAttribute("aria-checked", String(on)); st[id === "sms" ? "sms_ok" : "adult"] = on; save(); }; });
      ["first", "last", "phone", "email"].forEach((k) => $("#" + k).oninput = (e) => { st[k] = e.target.value; save(); });
      go.onclick = submit;
    }
  }

  async function submit() {
    const err = $("#err"); err.textContent = "";
    const v = (k) => (st[k] || "").trim();
    if (!v("first") || !v("last")) return (err.textContent = "Enter your first and last name.");
    if (v("phone").replace(/\D/g, "").length < 10) return (err.textContent = "Enter a valid mobile number.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) return (err.textContent = "Enter a valid email.");
    if (!st.adult) return (err.textContent = "You need to be 18 or older to apply.");
    const go = $("#go"); go.disabled = true; go.textContent = "Sending";
    const r = await api("ap_submit", { answers: { role: st.role, years: st.years, rank: st.rank, why: st.why, license: st.role === "agent" ? "licensed" : st.license, commit: st.commit },
      why_text: st.why_text || "", state: st.state, first: v("first"), last: v("last"), phone: v("phone"), email: v("email"),
      adult: !!st.adult, sms_ok: !!st.sms_ok, source: SRC });
    go.disabled = false; go.textContent = "Submit application";
    if (!r.ok) { err.textContent = r.error || "Something went wrong. Try again."; return; }
    st.result = { id: r.id, status: r.status, booked: r.booked, slots: r.slots || [] }; save();
    renderResult();
  }

  // ---------- results ----------
  const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  const fmtDay = (d) => d.toLocaleDateString("en-US", { weekday: "short" });
  const fmtMD = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const fmtT = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const fmtMT = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Denver" });

  function renderResult() {
    const r = st.result;
    $("#rail").style.width = "100%"; $("#stepN").textContent = ""; $("#back").style.visibility = "hidden";
    if (r.booked) return renderBooked(new Date(r.booked));
    if (r.status === "qualified") return renderSlots();
    const first = esc(st.first || "");
    $("#screen").innerHTML = '<div class="q"><h2>Thanks, ' + first + ".</h2>" +
      '<p class="hint">Based on your answers, a call isn\'t the next step yet. I\'ll still read this' + (st.sms_ok ? ", and I may text you." : ".") + "</p>" +
      '<ul class="lines" style="margin-top:20px"><li>This works best for people who sell for a living, get licensed, and can work it full time.</li><li>If your situation changes, update your answers anytime. Nothing starts over.</li></ul>' +
      '<div class="btn-row"><button class="btn ghost block" id="redo" type="button">Change my answers</button><a class="btn ghost block" href="https://instagram.com/fulltiltparker" target="_blank" rel="noopener">Follow along on Instagram</a></div>' +
      '<p class="small muted" style="margin-top:26px">Independent agent opportunity. Commission-based, not a salaried position.</p></div>';
    $("#redo").onclick = () => { delete st.result; i = 0; st.i = 0; save(); render(); };
  }

  function renderSlots(pickedDay) {
    const slots = (st.result.slots || []).map((s) => new Date(s));
    const first = esc(st.first || "");
    if (!slots.length) {
      $("#screen").innerHTML = '<div class="q"><h2>You\'re a fit, ' + first + ".</h2><p class=\"hint\">My calendar is full for the next few days. I'll text you personally to find a time.</p></div>";
      return;
    }
    const days = [...new Map(slots.map((d) => [d.toDateString(), d])).values()];
    const day = pickedDay || st.pickDay || days[0].toDateString();
    const sameTz = new Date().toLocaleTimeString("en-US", { timeZone: "America/Denver", hour: "numeric" }) === new Date().toLocaleTimeString("en-US", { hour: "numeric" });
    let h = '<div class="q"><h2>You\'re a fit, ' + first + '.</h2><p class="hint">Pick a time for a 20-minute call. I\'ll call you.</p>';
    h += '<div class="slot-days">' + days.map((d) => '<button class="day" type="button" data-day="' + d.toDateString() + '" aria-pressed="' + (d.toDateString() === day) + '"><b>' + fmtDay(d) + "</b><small>" + fmtMD(d) + "</small></button>").join("") + "</div>";
    h += '<div class="times">' + slots.filter((d) => d.toDateString() === day).map((d) => '<button class="time" type="button" data-t="' + d.toISOString() + '" aria-pressed="' + (st.pickT === d.toISOString()) + '">' + fmtT(d) + "</button>").join("") + "</div>";
    h += '<p class="tznote">' + (sameTz ? "Times in Mountain Time." : "Times in your time zone (" + esc(tzName.replace(/_/g, " ")) + ").") + "</p>";
    h += '<button class="btn block cont" id="book"' + (st.pickT ? "" : " disabled") + '>Book my call</button><p class="err" id="err" role="alert"></p></div>';
    $("#screen").innerHTML = h;
    document.querySelectorAll(".day").forEach((b) => b.onclick = () => { st.pickDay = b.dataset.day; st.pickT = ""; save(); renderSlots(b.dataset.day); });
    document.querySelectorAll(".time").forEach((b) => b.onclick = () => { st.pickT = b.dataset.t; save(); renderSlots(day); });
    $("#book").onclick = async () => {
      const btn = $("#book"); btn.disabled = true; btn.textContent = "Booking";
      const r = await api("ap_book", { id: st.result.id, start: st.pickT });
      if (!r.ok) {
        if (r.slots) { st.result.slots = r.slots; st.pickT = ""; save(); renderSlots(); }
        $("#err").textContent = r.error || "Couldn't book that time. Try another."; btn.textContent = "Book my call"; return;
      }
      st.result.booked = r.booked; save(); renderBooked(new Date(r.booked));
    };
  }

  function renderBooked(d) {
    const end = new Date(d.getTime() + 20 * 60000);
    const z = (x) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const title = "Call with Parker Marquis (Full Tilt)", det = "Parker calls you from (801) 557-7501.";
    const gcal = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(title) + "&dates=" + z(d) + "/" + z(end) + "&details=" + encodeURIComponent(det);
    const ics = "data:text/calendar;charset=utf-8," + encodeURIComponent(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Full Tilt//Apply//EN", "BEGIN:VEVENT",
      "UID:" + z(d) + "-ft@fulltilt", "DTSTAMP:" + z(new Date()), "DTSTART:" + z(d), "DTEND:" + z(end), "SUMMARY:" + title, "DESCRIPTION:" + det, "END:VEVENT", "END:VCALENDAR"].join("\r\n"));
    const vcf = "data:text/vcard;charset=utf-8," + encodeURIComponent(["BEGIN:VCARD", "VERSION:3.0", "N:Marquis;Parker;;;", "FN:Parker Marquis", "ORG:Full Tilt Financial", "TEL;TYPE=CELL:+18015577501", "END:VCARD"].join("\r\n"));
    const phone = (st.phone || "").replace(/\D/g, "").slice(-10).replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3");
    $("#screen").innerHTML = '<div class="q"><h2>You\'re booked, ' + esc(st.first || "") + ".</h2>" +
      '<div class="booked-card"><b>' + d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + " · " + fmtT(d) + "</b><span>" +
      (fmtT(d) !== fmtMT(d) ? fmtMT(d) + " Mountain · " : "") + "I'll call you at " + esc(phone) + " from (801) 557-7501.</span></div>" +
      '<p class="plain">What to expect</p><ul class="lines"><li>20 minutes. I learn about you, you learn how this works.</li><li>No pressure and no cost. If it isn\'t a fit, I\'ll tell you.</li><li>Have one question ready that you want answered.</li></ul>' +
      '<div class="btn-row"><a class="btn block" href="' + vcf + '" download="Parker-Marquis.vcf">Save my number</a>' +
      '<a class="btn ghost block" href="' + ics + '" download="call-with-parker.ics">Add to Apple Calendar</a>' +
      '<a class="btn ghost block" href="' + gcal + '" target="_blank" rel="noopener">Add to Google Calendar</a></div>' +
      '<p class="small muted" style="margin-top:14px">' + (st.sms_ok ? "Watch for my text and reply YES to confirm. Need a different time? Just reply to it." : "A calendar invite is in your email. Need a different time? Call or text (801) 557-7501.") + "</p></div>";
  }
})();
