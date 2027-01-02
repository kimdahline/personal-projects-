/* Optional, locally generated completion sound. */
const PlannerChime = (() => {
  const KEY = "personal_planner_2027_chime_v1";
  let enabled = true,
    context = null,
    voices = [];
  function init() {
    try {
      enabled = localStorage.getItem(KEY) !== "off";
    } catch {}
    const toggle = document.getElementById("pSoundToggle");
    toggle.checked = enabled;
    toggle.addEventListener("change", () => {
      enabled = toggle.checked;
      try {
        localStorage.setItem(KEY, enabled ? "on" : "off");
      } catch {}
      if (!enabled) stop();
    });
  }
  function stop() {
    for (const voice of voices)
      try {
        voice.stop();
      } catch {}
    voices = [];
  }
  function play() {
    if (!enabled) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      context ||= new Audio();
      const sound = () => {
        if (!enabled || context.state !== "running") return;
        stop();
        const start = context.currentTime + 0.008;
        // Original bell-like voicing. Short attacks and tapered tails prevent clicks.
        [587.33, 739.99, 880].forEach((frequency, i) => {
          const t = start + i * 0.19;
          for (const partial of [
            { ratio: 1, level: 0.045, tail: 0.48 },
            { ratio: 2, level: 0.01, tail: 0.3 },
            { ratio: 3.97, level: 0.0035, tail: 0.19 },
          ]) {
            const osc = context.createOscillator(),
              gain = context.createGain();
            osc.type = "sine";
            osc.frequency.value = frequency * partial.ratio;
            gain.gain.setValueAtTime(0, t);
            gain.gain.linearRampToValueAtTime(partial.level, t + 0.018);
            gain.gain.exponentialRampToValueAtTime(
              partial.level * 0.06,
              t + partial.tail * 0.72,
            );
            gain.gain.linearRampToValueAtTime(0, t + partial.tail);
            osc.connect(gain);
            gain.connect(context.destination);
            osc.start(t);
            osc.stop(t + partial.tail + 0.005);
            voices.push(osc);
            osc.onended = () => {
              osc.disconnect();
              gain.disconnect();
              voices = voices.filter((v) => v !== osc);
            };
          }
        });
      };
      if (context.state === "running") sound();
      else
        context
          .resume()
          .then(sound)
          .catch(() => {});
    } catch {}
  }
  return { init, play };
})();

/* Progressive interaction feedback. All effects leave the planner's data model intact. */
const PlannerMotion = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const seen = new WeakSet(),
    revealed = new Set(),
    numbers = new WeakMap(),
    groups = new WeakMap(),
    errors = new WeakMap(),
    locks = new Map(),
    values = new Map();
  const cardSelector = ".p-card,.pt-week,.pt-note,.pt-history-entry";
  let observer,
    frame = 0,
    pending = null;
  const visible = (n) => !!n && !!n.getClientRects().length;
  function heart(record, refresh) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pm-heart";
    b.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.6c0 4.3-5.3 8.5-8.8 11.1C8.5 17.1 3.2 12.9 3.2 8.6a4.7 4.7 0 0 1 8.8-2.4 4.7 4.7 0 0 1 8.8 2.4Z"/></svg>';
    const update = () => {
      b.setAttribute("aria-pressed", String(!!record.favorite));
      b.title = record.favorite
        ? "Remove from favourites"
        : "Add to favourites";
      b.setAttribute("aria-label", b.title);
    };
    update();
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      record.favorite = !record.favorite;
      saveState();
      update();
      if (!reduced.matches) {
        b.classList.remove("pm-heart-pop");
        void b.offsetWidth;
        b.classList.add("pm-heart-pop");
      }
      if (refresh) refresh();
    });
    return b;
  }
  function fly() {
    if (reduced.matches) return;
    const origin = document.activeElement;
    const bar = document.getElementById("ptAchievementsBar");
    const target = visible(bar)
      ? bar
      : document.querySelector('#pNav button[aria-label="To-do"]');
    if (!visible(origin) || !visible(target)) return;
    const a = origin.getBoundingClientRect(),
      z = target.getBoundingClientRect();
    const x = a.left + a.width / 2,
      y = a.top + a.height / 2,
      dx = z.left + z.width / 2 - x,
      dy = z.top + z.height / 2 - y;
    const star = document.createElement("span");
    star.className = "pm-fly";
    star.textContent = "⭐";
    star.setAttribute("aria-hidden", "true");
    star.style.left = x + "px";
    star.style.top = y + "px";
    document.body.append(star);
    const animation = star.animate(
      [
        { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
        {
          transform:
            "translate(" +
            dx * 0.5 +
            "px," +
            (dy * 0.5 - 55) +
            "px) scale(1.1)",
          opacity: 1,
          offset: 0.5,
        },
        {
          transform: "translate(" + dx + "px," + dy + "px) scale(.55)",
          opacity: 0.25,
        },
      ],
      { duration: 380, easing: "cubic-bezier(.2,.7,.25,1)" },
    );
    animation.onfinish = () => {
      star.remove();
      target.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.035)" },
          { transform: "scale(1)" },
        ],
        { duration: 240, easing: "ease-out" },
      );
    };
    animation.oncancel = () => star.remove();
  }
  function badge(count) {
    const nav = document.querySelector('#pNav button[aria-label="To-do"]');
    if (!nav) return;
    let b = nav.querySelector(".pm-nav-badge");
    if (!count) {
      b?.remove();
      return;
    }
    if (!b) {
      b = document.createElement("span");
      b.className = "pm-nav-badge";
      nav.append(b);
    }
    const text = String(count);
    if (b.textContent !== text) b.textContent = text;
  }
  function changeView(n) {
    if (!n || reduced.matches || !n.animate) return;
    n.animate(
      [
        { opacity: 0.65, transform: "translateY(5px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 240, easing: "ease-out" },
    );
  }
  function loading(container) {
    if (!container || reduced.matches) return;
    // Only show a skeleton if the view has not become available promptly.
    const timer = setTimeout(() => {
      if (!visible(container)) return;
      const overlay = document.createElement("div");
      overlay.className = "pm-skeleton";
      overlay.setAttribute("aria-hidden", "true");
      overlay.innerHTML = "<i></i><i></i><i></i>";
      container.classList.add("pm-loading-host");
      container.append(overlay);
      container.addEventListener("planner:ready", () => overlay.remove(), {
        once: true,
      });
    }, 120);
    container.addEventListener("planner:ready", () => clearTimeout(timer), {
      once: true,
    });
  }
  function ready(container) {
    container?.dispatchEvent(new Event("planner:ready"));
  }
  function indicators() {
    document.querySelectorAll(".pt-tabs,#pNav").forEach((group) => {
      let info = groups.get(group);
      if (!info) {
        info = { pill: document.createElement("span"), last: null };
        info.pill.className = "pm-pill";
        info.pill.setAttribute("aria-hidden", "true");
        groups.set(group, info);
      }
      const active = group.querySelector(
        'button[aria-current="page"],button[aria-pressed="true"]',
      );
      if (!active || !visible(group)) {
        if (group.classList.contains("pm-indicated"))
          group.classList.remove("pm-indicated");
        return;
      }
      if (!group.contains(info.pill)) {
        info.wasAttached = false;
        group.prepend(info.pill);
      }
      const r = active.getBoundingClientRect(),
        g = group.getBoundingClientRect();
      const box = [
        r.left - g.left + group.scrollLeft,
        r.top - g.top + group.scrollTop,
        r.width,
        r.height,
      ];
      const place = (v) => {
        info.pill.style.transform = "translate(" + v[0] + "px," + v[1] + "px)";
        info.pill.style.width = v[2] + "px";
        info.pill.style.height = v[3] + "px";
      };
      if (!info.last || reduced.matches) {
        place(box);
      } else if (box.some((v, i) => Math.abs(v - info.last[i]) > 1)) {
        if (!info.wasAttached) {
          info.pill.style.transition = "none";
          place(info.last);
          void info.pill.offsetWidth;
          info.pill.style.transition = "";
        }
        place(box);
      }
      info.last = box;
      info.wasAttached = true;
      if (!group.classList.contains("pm-indicated"))
        group.classList.add("pm-indicated");
    });
  }
  function count(n) {
    if (reduced.matches) return;
    if (n.dataset.pmCounting) {
      const active = numbers.get(n);
      if (active?.rendered === n.textContent) return;
      delete n.dataset.pmCounting;
    }
    const text = n.textContent,
      match = /\d[\d,]*(?:\.\d+)?/.exec(text);
    if (!match) return;
    const old = numbers.get(n);
    if (old?.target === text) return;
    const key =
      n.id ||
      (n.closest(".p-page")?.id || "") +
        "|" +
        (n.closest(".p-card")?.querySelector("h2")?.textContent || "") +
        "|" +
        n.className;
    if (!old && values.get(key) === text) {
      numbers.set(n, { target: text, rendered: text });
      return;
    }
    values.set(key, text);
    const current = { target: text, rendered: text };
    numbers.set(n, current);
    const end = Number(match[0].replace(/,/g, ""));
    if (!Number.isFinite(end) || end > 1e8) return;
    const start = performance.now(),
      prefix = text.slice(0, match.index),
      suffix = text.slice(match.index + match[0].length);
    n.dataset.pmCounting = "1";
    function tick(now) {
      if (!n.isConnected || !n.dataset.pmCounting || numbers.get(n) !== current)
        return;
      const t = Math.min(1, (now - start) / 600),
        v = Math.round(end * (1 - Math.pow(1 - t, 3)));
      current.rendered =
        t === 1 ? text : prefix + v.toLocaleString("en-US") + suffix;
      n.textContent = current.rendered;
      if (t < 1) requestAnimationFrame(tick);
      else delete n.dataset.pmCounting;
    }
    requestAnimationFrame(tick);
  }
  function scan() {
    frame = 0;
    indicators();
    document.querySelectorAll(cardSelector).forEach((n, i) => {
      if (seen.has(n) || !observer || reduced.matches) return;
      seen.add(n);
      const label =
        n.querySelector("h2,h3,.pt-week-label")?.textContent ||
        n.querySelector("s")?.textContent ||
        n.textContent.slice(0, 90);
      const id =
        (n.closest(".p-page")?.id || "") + "|" + n.className + "|" + label;
      if (revealed.has(id)) return;
      n.dataset.pmRevealKey = id;
      n.classList.add("pm-reveal");
      n.style.setProperty("--pm-delay", Math.min(i % 3, 2) * 45 + "ms");
      observer.observe(n);
    });
    document
      .querySelectorAll(
        "#pWaterLabel,#pWaterPercent,#ptAchievementsBadge,.pm-number",
      )
      .forEach((n) => {
        if (visible(n) && !n.hidden) count(n);
      });
    document.querySelectorAll(".p-error,.p-error-message").forEach((n) => {
      if (!n.textContent.trim() || errors.get(n) === n.textContent) return;
      errors.set(n, n.textContent);
      const field =
        n
          .closest("form")
          ?.querySelector("input:focus,textarea:focus,select:focus") ||
        n.closest("form")?.querySelector("input,textarea,select");
      if (field) {
        field.classList.remove("pm-invalid");
        void field.offsetWidth;
        field.classList.add("pm-invalid");
      }
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(scan);
  }
  function feedback(form, submitter) {
    const b =
      submitter || form.querySelector("button[type=submit],button:not([type])");
    if (!b) return;
    pending = {
      b,
      form,
      html: b.innerHTML,
      disabled: b.disabled,
      started: performance.now(),
    };
    b.disabled = true;
    b.textContent = "Saving…";
    const current = pending;
    setTimeout(() => {
      if (pending === current) {
        b.disabled = current.disabled;
        b.innerHTML = current.html;
        pending = null;
      }
    }, 1000);
  }
  function saved() {
    if (!pending) return;
    const p = pending;
    pending = null;
    p.b.textContent = /^add\b/i.test(p.html.trim()) ? "✓ Added" : "✓ Saved";
    const tick = document.createElement("div");
    tick.className = "pm-save-tick";
    tick.setAttribute("aria-label", "Saved");
    tick.innerHTML =
      '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16"/><path d="m11 20 6 6 12-13"/></svg>';
    document.body.append(tick);
    setTimeout(() => tick.remove(), 650);
    setTimeout(() => {
      p.b.innerHTML = p.html;
      p.b.disabled = p.disabled;
    }, 650);
  }
  function init() {
    const nav = document.querySelector(".pt-navigation");
    const sizeNav = () => {
      if (visible(nav))
        document.documentElement.style.setProperty(
          "--pt-nav-height",
          Math.ceil(nav.getBoundingClientRect().height + 12) + "px",
        );
    };
    if (nav && "ResizeObserver" in window)
      new ResizeObserver(sizeNav).observe(nav);
    window.addEventListener("resize", sizeNav);
    sizeNav();
    if ("IntersectionObserver" in window)
      observer = new IntersectionObserver(
        (entries) => {
          for (const e of entries)
            if (e.isIntersecting) {
              e.target.classList.add("pm-visible");
              revealed.add(e.target.dataset.pmRevealKey);
              observer.unobserve(e.target);
            }
        },
        { threshold: 0 },
      );
    new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            r.type === "childList" ||
            r.type === "characterData" ||
            r.type === "attributes",
        )
      )
        schedule();
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-current", "aria-pressed", "hidden"],
    });
    document.addEventListener(
      "submit",
      (e) => {
        const form = e.target;
        if (!form.matches("form")) return;
        const key =
          form.id ||
          (form.closest(".p-page,dialog")?.id || "") + "|" + form.className;
        if (locks.has(key)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        locks.set(key, true);
        setTimeout(() => locks.delete(key), 650);
        feedback(form, e.submitter);
      },
      true,
    );
    document.addEventListener("planner:saved", saved);
    document.addEventListener(
      "invalid",
      (e) => {
        const n = e.target;
        n.classList.remove("pm-invalid");
        void n.offsetWidth;
        n.classList.add("pm-invalid");
      },
      true,
    );
    document.addEventListener("input", (e) =>
      e.target.classList?.remove("pm-invalid"),
    );
    window.addEventListener("resize", schedule);
    document.addEventListener("click", schedule, true);
    reduced.addEventListener?.("change", () => {
      document
        .querySelectorAll(".pm-reveal")
        .forEach((n) => n.classList.add("pm-visible"));
      schedule();
    });
    schedule();
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  return { heart, fly, badge, changeView, loading, ready, saved };
})();

/* A single celebration per top priority, retained until Achieved Goals is opened. */
const PlannerPriorityCelebration = (() => {
  const soundFiles = [
      "planner-assets/oh-my-god-wow.mp3",
      "planner-assets/voice1.mp3",
      "planner-assets/voice2.mp3",
      "planner-assets/voice3.mp3",
      "planner-assets/kiss-me-before.mp3",
    ],
    soundKey = "planner_priority_sound_v1",
    cycleKey = "planner_priority_sound_next_v1";
  let nextSound = 0;
  try {
    const stored = localStorage.getItem(cycleKey);
    if (stored !== null && /^[0-4]$/.test(stored)) nextSound = Number(stored);
  } catch {}
  const messages = {
    money: [
      "You said you would {name}, and you actually did it! Your discipline and patience paid off. 💰",
      "{name} is complete! Every careful decision helped you reach this milestone. 🌟",
      "You made {name} happen through consistency and determination. Celebrate that progress! 🏆",
      "What a win! {name} shows how far your patient effort can take you. 💪",
      "Your planning paid off with {name}. Take a proud moment to appreciate it. 🎉",
      "{name} took focus and discipline. You delivered on your promise! ✨",
      "You reached {name}! Your steady habits have created a real result. 🏅",
      "Look at you accomplishing {name}! Your patience has earned a celebration. 💛",
    ],
    career: [
      "You achieved {name}! The skills you built will keep opening doors. 🎓",
      "{name} is complete! Your learning and effort are shaping your future. 🌟",
      "You made {name} happen. Be proud of the skills and confidence you gained! 💪",
      "What a milestone: {name}! Your dedication to growth deserves recognition. 🏆",
      "You followed through on {name}. Every hour of practice mattered! 📚",
      "{name} is yours to celebrate! Your future benefits from the work you put in. ✨",
      "You completed {name}! Your persistence is building a strong foundation. 🌱",
      "Your hard work on {name} has paid off. Keep believing in your potential! 🎉",
    ],
    buying: [
      "You achieved {name}! You earned this moment. Enjoy it! 🎁",
      "Look at you! {name} is complete. Take a moment to enjoy what you worked for. 🌟",
      "You made {name} happen. Your effort earned this celebration! 🎉",
      "{name} is done! Enjoy the reward of seeing your plan through. 🏆",
      "You followed through on {name}. You deserve to enjoy this win! 💪",
      "What a great feeling: {name} is complete. Celebrate your achievement! ✨",
      "Your goal of {name} is achieved. Enjoy the result of your determination! 🎁",
      "You worked toward {name} and made it happen. This moment is yours! 🔥",
    ],
    general: [
      "You said you would {name}, and you actually did it! Keep believing in yourself. 🏆",
      "{name} is complete! Your determination turned a goal into reality. 🌟",
      "You made {name} happen. Celebrate how far you've come! 🎉",
      "What a victory! You achieved {name} through persistence and courage. 💪",
      "You followed through on {name}. That is progress worth celebrating! ✨",
      "{name} is yours to celebrate! Your effort has made a difference. 🏅",
      "You completed {name}. Remember this moment whenever you need motivation! 🔥",
      "Your hard work brought you to {name}. Be proud of this achievement! 🌈",
    ],
  };
  let plan,
    save,
    enabled = true,
    notice,
    timer,
    playing = false,
    audio;
  function init(p, persist) {
    plan = p;
    save = persist;
    plan.priorityCelebrations ||= {};
    const toggle = document.getElementById("pCelebrationSound");
    try {
      enabled = localStorage.getItem(soundKey) !== "off";
    } catch {}
    toggle.checked = enabled;
    toggle.addEventListener("change", () => {
      enabled = toggle.checked;
      try {
        localStorage.setItem(soundKey, enabled ? "on" : "off");
      } catch {}
      if (!enabled && audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
  }
  function queue(item) {
    if (plan.priorityCelebrations[item.id]) return;
    plan.priorityCelebrations[item.id] = { name: item.text, pending: true };
    save();
    notice?.remove();
    clearTimeout(timer);
    notice = document.createElement("button");
    notice.type = "button";
    notice.className = "pp-notice";
    notice.textContent =
      "🏆 Top Priority Achieved: " + item.text + "! Tap to celebrate 🎉";
    notice.addEventListener("click", () => {
      notice?.remove();
      clearTimeout(timer);
      document.dispatchEvent(new Event("planner:open-achievements"));
    });
    document.body.append(notice);
    timer = setTimeout(() => notice?.remove(), 8000);
  }
  function category(name) {
    if (
      /\b(save|saving|savings|million|money|budget|invest|finance)\b/i.test(
        name,
      )
    )
      return "money";
    if (/\b(buy|purchase|ps5|ps 5|phone|car|laptop|iphone)\b/i.test(name))
      return "buying";
    if (
      /\b(engineer|engineering|learn|learning|course|job|career|ai|study|degree)\b/i.test(
        name,
      )
    )
      return "career";
    return "general";
  }
  function message(name) {
    const group = category(name),
      list = messages[group];
    let index = Math.floor(Math.random() * list.length);
    if (plan.lastPriorityMessage === group + ":" + index)
      index =
        (index + 1 + Math.floor(Math.random() * (list.length - 1))) %
        list.length;
    plan.lastPriorityMessage = group + ":" + index;
    return list[index].replace("{name}", () => name);
  }
  function fireworks(done) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done();
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.className = "pp-fireworks";
    canvas.setAttribute("aria-hidden", "true");
    document.body.append(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      done();
      return;
    }
    let w, h;
    const resize = () => {
      w = innerWidth;
      h = innerHeight;
      const d = Math.min(devicePixelRatio || 1, 2);
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    resize();
    addEventListener("resize", resize);
    const particles = [],
      colors = ["#ffba55", "#ed6b8a", "#65c7ff", "#a78bfa", "#80dfae"];
    function burst() {
      const x = w * (0.12 + Math.random() * 0.76),
        y = h * (0.12 + Math.random() * 0.46),
        color = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 52; i++) {
        const a = Math.random() * Math.PI * 2,
          v = 1.5 + Math.random() * 4;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          life: 40 + Math.random() * 25,
          color,
        });
      }
    }
    const start = performance.now();
    let next = 0;
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);
      if (elapsed >= next && elapsed < 3850) {
        burst();
        next = elapsed + 260;
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.035;
        p.life--;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, p.life / 22);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (elapsed < 4500) requestAnimationFrame(frame);
      else {
        removeEventListener("resize", resize);
        canvas.remove();
        done();
      }
    }
    requestAnimationFrame(frame);
  }
  function card(name) {
    const dialog = document.createElement("dialog");
    dialog.className = "pp-congrats";
    const title = document.createElement("h2");
    title.textContent = "🏆 Congratulations!";
    const goal = document.createElement("h3");
    goal.textContent = name;
    const text = document.createElement("p");
    text.textContent = message(name);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "p-primary";
    close.textContent = "Keep Going 🔥";
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      dialog.remove();
      playing = false;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
    dialog.append(title, goal, text, close);
    document.body.append(dialog);
    dialog.showModal();
    save();
  }
  function open() {
    if (playing) return;
    const entry = Object.values(plan.priorityCelebrations).find(
      (e) => e.pending,
    );
    if (!entry) return;
    entry.pending = false;
    save();
    playing = true;
    notice?.remove();
    clearTimeout(timer);
    if (enabled) {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      try {
        const index = nextSound;
        audio = new Audio(soundFiles[index]);
        audio.volume = 0.8;
        audio
          .play()
          .then(() => {
            nextSound = (index + 1) % soundFiles.length;
            try {
              localStorage.setItem(cycleKey, String(nextSound));
            } catch {}
          })
          .catch(() => {});
      } catch {}
    }
    fireworks(() => card(entry.name));
  }
  return { init, queue, open };
})();

/* Shared completion messages and durable achievement history. */
const PlannerCelebrations = (() => {
  const messages = {
    general: [
      "🎉 Amazing! You completed '{name}'. That took effort and you did it! Keep going! 💪",
      "🌟 '{name}' is finished! Take a moment to enjoy your progress. ✨",
      "👏 Well done on '{name}'! Every completed task moves you forward. 🌱",
      "🏅 You checked off '{name}'! Be proud of that effort. 🎊",
      "💫 '{name}' is complete! Your consistency is paying off. 🙌",
      "🎈 Nice work finishing '{name}'! You made it happen. 🌟",
      "🚀 '{name}' is done! Keep building on this momentum. 💪",
      "🌻 You completed '{name}'! Celebrate this little win. 🎉",
      "✨ Great job with '{name}'! Your hard work deserves recognition. 👏",
      "🎯 Goal checked: '{name}'! You are making progress. 🌈",
    ],
    study: [
      "📚 You finished '{name}'! Every lesson makes you more confident. 🌟",
      "🎓 Great study win: '{name}' is complete. Keep learning! ✨",
      "🧠 You wrapped up '{name}'! Your practice is adding up. 💪",
      "📖 Well done completing '{name}'! Knowledge grows with every step. 🌱",
      "✏️ '{name}' is checked off! Your learning effort shines. 🎉",
      "💡 You completed '{name}'! Another skill is taking shape. 🙌",
      "📘 Amazing work on '{name}'! Keep that curiosity alive. 🌟",
      "📝 '{name}' is finished! Your focus is paying off. 🎊",
      "🔍 You made it through '{name}'! Celebrate your persistence. 👏",
      "🏆 Learning milestone: '{name}' complete! Keep going. 🎓",
    ],
    health: [
      "🏃 You completed '{name}'! Moving toward wellbeing deserves a cheer. 💪",
      "💚 Great work finishing '{name}'! Caring for yourself matters. 🌟",
      "🚶 '{name}' is done! Every healthy step counts. 🎉",
      "🏅 You checked off '{name}'! Your dedication is inspiring. 🙌",
      "🌿 Well done on '{name}'! Keep making time for your wellbeing. ✨",
      "💪 '{name}' complete! Be proud of the effort you put in. 🎊",
      "☀️ You finished '{name}'! That's a lovely act of self-care. 🌈",
      "👟 Nice work with '{name}'! Consistent movement adds up. 👏",
      "🧘 '{name}' is complete! Take a breath and enjoy this win. 🌸",
      "🎉 You showed up for '{name}'! Your health routine is progressing. 💚",
    ],
    money: [
      "💰 You completed '{name}'! Thoughtful money habits add up. 🌟",
      "🪙 Great work on '{name}'! Your financial planning is moving forward. 🎉",
      "📈 '{name}' is done! Celebrate this step toward stability. 🙌",
      "🏦 You finished '{name}'! That's a smart step for your future. 💪",
      "✨ Saving win: '{name}' is complete! Keep it up. 💰",
      "🎯 You checked off '{name}'! Your money goals are gaining momentum. 🌱",
      "👏 Well done finishing '{name}'! Careful planning deserves credit. 🪙",
      "🌟 '{name}' is complete! Your future self can appreciate this. 💛",
      "🎊 Nice work on '{name}'! Another financial task handled. 📊",
      "💵 You wrapped up '{name}'! Keep building those good habits. 🚀",
    ],
    work: [
      "💼 You finished '{name}'! Your work and focus paid off. 🌟",
      "👏 Great job completing '{name}'! That's real progress. 🎉",
      "📌 '{name}' is off your work list! Well done. 🙌",
      "🚀 You wrapped up '{name}'! Keep that productive momentum going. 💪",
      "🏅 '{name}' complete! Your effort deserves recognition. ✨",
      "📋 Nice work on '{name}'! One more responsibility handled. 🎊",
      "🌟 You delivered on '{name}'! Be proud of your follow-through. 👏",
      "🎯 '{name}' is finished! Your determination is showing. 💼",
      "💡 Great progress: '{name}' is done. Celebrate your focus! 🙌",
      "🎉 You completed '{name}'! Your persistence made the difference. 🚀",
    ],
    social: [
      "❤️ You completed '{name}'! Making time for people matters. 🌟",
      "🤗 Great job finishing '{name}'! Connections are worth celebrating. 🎉",
      "🌷 '{name}' is done! You made space for the people in your life. 💛",
      "👏 You wrapped up '{name}'! Your thoughtfulness shines. ✨",
      "💌 Well done on '{name}'! A little care goes a long way. 🌱",
      "🎊 '{name}' complete! Celebrate that meaningful connection. 🤝",
      "🌟 You finished '{name}'! Being present is a real win. ❤️",
      "🫶 Nice work with '{name}'! Your effort brings people closer. 🎈",
      "🎉 You checked off '{name}'! Enjoy this moment of connection. 🌸",
      "💐 '{name}' is finished! Your kindness deserves a cheer. 🙌",
    ],
    yearly: [
      "🏆 You achieved '{name}'! What a milestone for your year. 🌟",
      "🎉 Big goal complete: '{name}'! Look how far you've come. 💪",
      "🌠 '{name}' is achieved! Your long-term effort paid off. 🏅",
      "👏 You reached '{name}'! That deserves a moment of celebration. 🎊",
      "🚀 Big win: '{name}' is complete. Be proud of your persistence! 🌟",
      "🥇 You accomplished '{name}'! Your dedication made it possible. 🙌",
      "🌳 '{name}' is achieved! Long-term progress is worth celebrating. 🎉",
      "✨ What a year! You finished '{name}'. Keep believing in yourself. 💪",
      "🎯 You reached the goal '{name}'! Take a bow for your hard work. 🏆",
      "🎇 '{name}' complete! Your achievement is something to celebrate. 🌟",
    ],
  };
  const rules = [
    [
      "study",
      /\b(study|studying|learn|learning|read|reading|class|course|exam|homework|html|lesson|practice|practise|school|book)\b/i,
    ],
    [
      "health",
      /\b(walk|walking|run|running|gym|fitness|workout|exercise|health|sleep|water|swim|swimming|yoga|stretch)\b/i,
    ],
    [
      "money",
      /\b(save|saving|savings|money|budget|pay|payment|bank|finance|income|expense|invest|debt|bills?)\b/i,
    ],
    [
      "social",
      /\b(family|friend|friends|village|people|grandma|visit|call|social|dinner|birthday|mum|dad|sister|brother)\b/i,
    ],
    [
      "work",
      /\b(work|office|meeting|client|project|report|job|presentation|business|email)\b/i,
    ],
  ];
  let plan, save, timer;
  function init(p, persist) {
    plan = p;
    save = persist;
    PlannerChime.init();
    plan.achievementHistory ||= [];
    plan.achievementAwarded ||= {};
    plan.achievementUnread ||= 0;
    document
      .getElementById("ptAchievementClose")
      .addEventListener("click", hide);
    updateBadge();
  }
  function updateBadge() {
    const badge = document.getElementById("ptAchievementsBadge");
    if (badge) {
      badge.textContent = String(plan.achievementUnread || 0);
      badge.hidden = !plan.achievementUnread;
    }
    PlannerMotion.badge(plan.achievementUnread || 0);
  }
  function hide() {
    document.getElementById("ptAchievementToast").hidden = true;
    clearTimeout(timer);
  }
  function award(key, source, name, done, quiet = false) {
    if (!done || !String(name || "").trim() || plan.achievementAwarded[key])
      return;
    const category =
      source === "Yearly"
        ? "yearly"
        : rules.find(([, rx]) => rx.test(name))?.[0] || "general";
    const choices = messages[category];
    let index = Math.floor(Math.random() * choices.length),
      id = category + ":" + index;
    if (id === plan.lastAchievementMessage) {
      index =
        (index + 1 + Math.floor(Math.random() * (choices.length - 1))) %
        choices.length;
      id = category + ":" + index;
    }
    const message = choices[index].replace("{name}", () => String(name).trim());
    plan.achievementHistory.unshift({
      id: newId(),
      key,
      name: String(name).trim(),
      source,
      completedAt: new Date().toISOString(),
      message,
    });
    plan.achievementAwarded[key] = true;
    plan.lastAchievementMessage = id;
    plan.achievementUnread = (plan.achievementUnread || 0) + 1;
    save();
    updateBadge();
    if (quiet) return;
    const toast = document.getElementById("ptAchievementToast");
    document.getElementById("ptAchievementMessage").textContent = message;
    toast.hidden = false;
    PlannerMotion.fly();
    PlannerChime.play();
    clearTimeout(timer);
    timer = setTimeout(hide, 7000);
  }
  function markRead() {
    plan.achievementUnread = 0;
    save();
    updateBadge();
  }
  function remove(id) {
    plan.achievementHistory = plan.achievementHistory.filter(
      (h) => h.id !== id,
    );
    save();
  }
  function clear() {
    plan.achievementHistory = [];
    plan.achievementUnread = 0;
    save();
    updateBadge();
  }
  return { init, award, markRead, remove, clear, updateBadge };
})();

/* Date-based planner views. The original task and vault objects remain the source of truth. */
const PlannerTodo = (() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const views = ["daily", "weekly", "monthly", "yearly"];
  const months = Array.from({ length: 12 }, (_, i) =>
    new Date(2027, i, 1).toLocaleDateString("en-US", { month: "long" }),
  );
  const key = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  const parse = (s) => {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d, 12);
  };
  const monthKey = (d) => key(d).slice(0, 7);
  const hourLabel = (h) =>
    new Date(2027, 0, 1, h).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  const formatDate = (s) =>
    parse(s).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function btn(text, cls, fn) {
    const n = el("button", cls, text);
    n.type = "button";
    n.addEventListener("click", fn);
    return n;
  }
  function save() {
    saveState();
  }
  function appendText(old, text) {
    return old ? old + "\n" + text : text;
  }
  function migrate() {
    if (state.todoPlanning?.version >= 1) return state.todoPlanning;
    const now = new Date(),
      today = key(now),
      mk = monthKey(now),
      year = String(now.getFullYear());
    const p = {
      version: 1,
      daily: {},
      weekly: {},
      monthly: {},
      yearly: {},
      years: [2027],
      priorities: [],
      priorityArchive: [],
    };
    const put = (group, slot, entry) => {
      if (!group[slot]) group[slot] = { text: "", done: false };
      group[slot].text = appendText(group[slot].text, entry.text);
      group[slot].done = group[slot].done || !!entry.done;
    };
    const daily = (p.daily[today] = {});
    for (const [label, text] of Object.entries(state.daily.schedule || {})) {
      const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(label);
      if (!text || !String(text).trim() || !match) continue;
      let h =
        (Number(match[1]) % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
      if (Number(match[2]) === 0)
        put(daily, String(h), {
          text: String(text),
          done: state.daily.scheduleDone[label],
        });
      else
        put(daily, String(h), {
          text: label + " — " + text,
          done: state.daily.scheduleDone[label],
        });
    }
    const week = Math.floor((now.getDate() - 1) / 7),
      weekly = (p.weekly[mk] = {});
    for (const [label, text] of Object.entries(state.weekly.schedule || {})) {
      if (text)
        put(weekly, String(week), {
          text: label + " — " + text,
          done: state.weekly.scheduleDone[label],
        });
    }
    for (const [label, text] of Object.entries(state.monthly.schedule || {})) {
      if (!text) continue;
      const m = /^Week (\d+)$/.exec(label),
        i = m
          ? Number(m[1]) - 1
          : Math.floor(
              (new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() -
                1) /
                7,
            );
      put(weekly, String(i), {
        text: m ? String(text) : label + " — " + text,
        done: state.monthly.scheduleDone[label],
      });
    }
    const monthly = (p.monthly[year] = {});
    for (const [label, text] of Object.entries(state.yearly.schedule || {})) {
      const i = months.indexOf(label);
      if (text && i >= 0)
        put(monthly, String(i), {
          text: String(text),
          done: state.yearly.scheduleDone[label],
        });
    }
    for (const view of views) {
      state[view].priorities.forEach((text, i) => {
        if (!String(text || "").trim()) return;
        const existing = [...p.priorities, ...p.priorityArchive].find(
          (x) => x.text.trim() === text.trim(),
        );
        if (existing) {
          existing.done = existing.done || !!state[view].priorityDone[i];
          return;
        }
        const item = { id: newId(), text, done: !!state[view].priorityDone[i] };
        (p.priorities.length < 3 ? p.priorities : p.priorityArchive).push(item);
      });
      if (view !== "daily") {
        for (const task of state[view].todos) {
          if (state.daily.todos.some((x) => x.id === task.id))
            task.id = newId();
          state.daily.todos.push(task);
        }
        state[view].todos = [];
      }
      for (const note of state[view].quickNotes) {
        if (!note.text || state.vaultNotes.some((n) => n.content === note.text))
          continue;
        state.vaultNotes.push({
          id: newId(),
          title: view[0].toUpperCase() + view.slice(1) + " Note",
          content: note.text,
          source: "Previous planner",
          date: noteDate(),
          completed: !!note.completed,
        });
      }
    }
    state.todoPlanning = p;
    save();
    return p;
  }
  const plan = migrate();
  function upgrade() {
    if (plan.version >= 2) return;
    plan.weeklyTasks = [];
    for (const [month, group] of Object.entries(plan.weekly || {})) {
      for (const [week, item] of Object.entries(group)) {
        if (item?.text?.trim())
          plan.weeklyTasks.push({
            id: newId(),
            month,
            week: Number(week),
            date: "",
            text: item.text,
            done: !!item.done,
            special: false,
          });
      }
    }
    plan.yearlyGoals = {};
    for (const [year, item] of Object.entries(plan.yearly || {})) {
      if (!item?.text?.trim()) continue;
      plan.yearlyGoals[year] = item.text
        .split("\n")
        .filter((s) => s.trim())
        .map((text) => ({
          id: newId(),
          text,
          done: !!item.done,
        }));
    }
    plan.version = 2;
    save();
  }
  upgrade();
  PlannerCelebrations.init(plan, save);
  PlannerPriorityCelebration.init(plan, save);
  let tab = "daily",
    day = key(new Date()),
    month = day.slice(0, 7),
    year = Number(day.slice(0, 4));
  let editSave = null,
    lastRenderKey = "";
  function editor(title, fields, onSave) {
    $("ptEditorTitle").textContent = title;
    $("ptEditorError").textContent = "";
    const box = $("ptEditorFields");
    box.replaceChildren();
    fields.forEach((f) => {
      const label = el("label", "pt-field");
      label.dataset.field = f.key;
      const caption = el("span", "", f.label);
      const input = el(
        f.type === "textarea"
          ? "textarea"
          : f.type === "select"
            ? "select"
            : "input",
      );
      if (f.type === "select") {
        for (const opt of f.options || []) {
          const o = el("option", "", opt.label);
          o.value = opt.value;
          input.append(o);
        }
      } else if (f.type !== "textarea") input.type = f.type || "text";
      else input.rows = 4;
      input.name = f.key;
      if (f.type === "checkbox") {
        input.checked = !!f.value;
        input.value = "on";
      } else input.value = f.value ?? "";
      input.required = f.type === "checkbox" ? false : f.required !== false;
      if (f.maxLength) input.maxLength = f.maxLength;
      if (f.min !== undefined) input.min = f.min;
      if (f.max !== undefined) input.max = f.max;
      if (f.type === "checkbox") {
        label.classList.add("pt-checkbox-field");
        label.append(input, caption);
      } else label.append(caption, input);
      box.append(label);
    });
    editSave = onSave;
    $("ptEditor").showModal();
  }
  $("ptEditorCancel").addEventListener("click", () => $("ptEditor").close());
  $("ptEditorForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    const error = editSave(values);
    if (error) {
      $("ptEditorError").textContent = error;
      return;
    }
    $("ptEditor").close();
    editSave = null;
    save();
    render();
  });
  const field = (key, label, value, type = "text", extra = {}) => ({
    key,
    label,
    value,
    type,
    ...extra,
  });
  function confirmDelete(message, fn) {
    if (!confirm(message)) return;
    fn();
    save();
    render();
  }
  function card(title, cls = "") {
    const a = el("article", "p-card pt-card " + cls),
      head = el("div", "p-card-head");
    head.append(el("h2", "", title));
    a.append(head);
    return { a, head };
  }
  function setTab(next) {
    PlannerMotion.loading($("ptContent"));
    tab = next;
    if (next === "achievements") PlannerCelebrations.markRead();
    render();
    PlannerMotion.ready($("ptContent"));
    PlannerMotion.changeView($("ptContent"));
    if (next === "achievements") PlannerPriorityCelebration.open();
    const nav = document.querySelector(".pt-navigation");
    if (nav && !$("pTodo").hidden) {
      const top = $("pTodo").getBoundingClientRect().top + window.scrollY;
      if (window.scrollY > top + 1)
        window.scrollTo({ top, behavior: "instant" });
    }
  }
  document
    .querySelectorAll("[data-pt-tab]")
    .forEach((b) => b.addEventListener("click", () => setTab(b.dataset.ptTab)));
  $("ptAchievementsBar").addEventListener("click", () =>
    setTab("achievements"),
  );
  $("ptFavoritesBar").addEventListener("click", () => setTab("favorites"));
  function selector() {
    const wrap = el("div", "pt-selector");
    if (tab === "daily") {
      const input = el("input");
      input.type = "date";
      input.value = day;
      input.setAttribute("aria-label", "Daily date");
      input.addEventListener("change", () => {
        if (input.value) {
          day = input.value;
          render();
        }
      });
      const move = (n) => {
        const d = parse(day);
        d.setDate(d.getDate() + n);
        day = key(d);
        render();
      };
      wrap.append(
        btn("‹", "p-button", () => move(-1)),
        input,
        btn("›", "p-button", () => move(1)),
        btn("Today", "p-button", () => {
          day = key(new Date());
          render();
        }),
      );
      wrap.querySelector("button").setAttribute("aria-label", "Previous day");
      wrap.querySelectorAll("button")[1].setAttribute("aria-label", "Next day");
      wrap.append(
        el(
          "p",
          "pt-selected-date",
          parse(day).toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          }),
        ),
      );
    } else if (tab === "weekly") {
      const label = el("label", "pt-field", "Month"),
        input = el("input");
      input.type = "month";
      input.value = month;
      input.addEventListener("change", () => {
        if (input.value) {
          month = input.value;
          render();
        }
      });
      label.append(input);
      wrap.append(label);
    } else if (tab === "monthly") {
      const label = el("label", "pt-field", "Year"),
        input = el("input");
      input.type = "number";
      input.min = 1900;
      input.max = 9999;
      input.value = year;
      input.addEventListener("change", () => {
        if (input.validity.valid && input.value) {
          year = Number(input.value);
          render();
        }
      });
      label.append(input);
      wrap.append(label);
    } else if (tab === "yearly") {
      wrap.append(
        btn("Add year", "p-primary", () =>
          editor(
            "Add year",
            [
              field("year", "Year", Math.max(...plan.years) + 1, "number", {
                min: 1900,
                max: 9999,
              }),
            ],
            (v) => {
              const n = Number(v.year);
              if (!Number.isInteger(n) || n < 1900 || n > 9999)
                return "Enter a valid year.";
              if (plan.years.includes(n)) return "That year is already listed.";
              plan.years.push(n);
              plan.years.sort((a, b) => a - b);
            },
          ),
        ),
      );
    }
    return wrap;
  }
  function planRows() {
    if (tab === "daily") {
      const group = plan.daily[day] || (plan.daily[day] = {});
      return Array.from({ length: 24 }, (_, i) => ({
        group,
        id: String(i),
        label: hourLabel(i),
      }));
    }
    if (tab === "weekly") {
      const [y, m] = month.split("-").map(Number),
        last = new Date(y, m, 0).getDate();
      const group = plan.weekly[month] || (plan.weekly[month] = {});
      return Array.from({ length: Math.ceil(last / 7) }, (_, i) => {
        const a = new Date(y, m - 1, i * 7 + 1, 12),
          b = new Date(y, m - 1, Math.min(last, (i + 1) * 7), 12);
        const short = (d) =>
          d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        return {
          group,
          id: String(i),
          label: "Week " + (i + 1) + " · " + short(a) + " – " + short(b),
        };
      });
    }
    if (tab === "monthly") {
      const group = plan.monthly[year] || (plan.monthly[year] = {});
      return months.map((label, i) => ({ group, id: String(i), label }));
    }
    return plan.years.map((y) => ({
      group: plan.yearly,
      id: String(y),
      label: String(y),
    }));
  }
  function weekDates(m, index) {
    const [y, mo] = m.split("-").map(Number),
      last = new Date(y, mo, 0).getDate();
    return Array.from(
      { length: Math.max(0, Math.min(7, last - index * 7)) },
      (_, i) => key(new Date(y, mo - 1, index * 7 + i + 1, 12)),
    );
  }
  function ordinal(n) {
    return (
      n +
      (n >= 11 && n <= 13
        ? "th"
        : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th")
    );
  }
  function shortOrdinal(s) {
    const d = parse(s);
    return (
      d.toLocaleDateString("en-US", { month: "short" }) +
      " " +
      ordinal(d.getDate())
    );
  }
  function dateOptions(m, i) {
    return [
      { value: "", label: "Choose a day" },
      ...weekDates(m, i).map((d) => ({
        value: d,
        label: parse(d).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
      })),
    ];
  }
  function specialSwitch(checked, change) {
    const label = el("label", "pt-switch"),
      input = el("input");
    input.type = "checkbox";
    input.checked = checked;
    input.setAttribute("role", "switch");
    input.addEventListener("change", () => change(input.checked));
    label.append(input, el("span", "", "⭐ Special event"));
    return label;
  }
  function weeklyEditor(i, task = null) {
    editor(
      task ? "Edit weekly task" : "Add weekly task",
      [
        field("text", "Task / plan", task?.text || ""),
        field("date", "Day of this week", task?.date || "", "select", {
          options: dateOptions(month, i),
        }),
        field("time", "Time (optional)", task?.time || "", "time", {
          required: false,
        }),
        field(
          "special",
          "⭐ Special event",
          task?.special || false,
          "checkbox",
        ),
      ],
      (v) => {
        if (!v.text.trim()) return "Enter a task.";
        if (!weekDates(month, i).includes(v.date))
          return "Choose a day in this week.";
        if (!task) {
          task = { id: newId(), month, week: i, done: false };
          plan.weeklyTasks.push(task);
        }
        Object.assign(task, {
          text: v.text.trim(),
          date: v.date,
          time: v.time || "",
          special: v.special === "on",
        });
      },
    );
  }
  function renderWeekly() {
    const { a, head } = card("Weeks of the month");
    a.insertBefore(selector(), head.nextSibling);
    const [y, m] = month.split("-").map(Number),
      count = Math.ceil(new Date(y, m, 0).getDate() / 7);
    for (let i = 0; i < count; i++) {
      const dates = weekDates(month, i),
        section = el("section", "pt-week");
      const header = el("div", "pt-week-head"),
        label = el("div", "pt-week-label");
      label.append(
        el("strong", "", "Week " + (i + 1)),
        el(
          "span",
          "",
          shortOrdinal(dates[0]) + " - " + shortOrdinal(dates.at(-1)),
        ),
      );
      header.append(
        label,
        btn("Add task", "p-primary", () => weeklyEditor(i)),
      );
      section.append(header);
      const tasks = plan.weeklyTasks.filter(
        (t) => t.month === month && t.week === i,
      );
      if (!tasks.length)
        section.append(el("p", "p-empty", "No tasks for this week."));
      for (const task of tasks) {
        const row = el("div", "pt-week-task");
        row.classList.toggle("pt-done", task.done);
        const top = el("div", "pt-item"),
          check = el("input");
        check.type = "checkbox";
        check.checked = task.done;
        check.setAttribute("aria-label", "Complete " + task.text);
        check.addEventListener("change", () => {
          setWeeklyDone(task.id, check.checked);
          row.classList.toggle("pt-done", task.done);
        });
        top.append(
          check,
          el("span", "pt-item-text", task.text),
          PlannerMotion.heart(task),
          btn("Edit", "p-button", () => weeklyEditor(i, task)),
          btn("Delete", "p-button pt-delete", () =>
            confirmDelete("Delete this weekly task?", () => {
              plan.weeklyTasks = plan.weeklyTasks.filter(
                (t) => t.id !== task.id,
              );
            }),
          ),
        );
        const dayLabel = el("label", "pt-field", "Move within this week"),
          select = el("select");
        for (const opt of dateOptions(month, i)) {
          const o = el("option", "", opt.label);
          o.value = opt.value;
          select.append(o);
        }
        select.value = task.date || "";
        select.addEventListener("change", () => {
          if (weekDates(month, i).includes(select.value)) {
            task.date = select.value;
            save();
          }
        });
        dayLabel.append(select);
        row.append(
          top,
          dayLabel,
          specialSwitch(!!task.special, (v) => {
            task.special = v;
            save();
          }),
        );
        section.append(row);
      }
      a.append(section);
    }
    return a;
  }
  function weeklyDue(date) {
    return plan.weeklyTasks.filter((t) => t.date === date);
  }
  function weeklySpecials(m) {
    return plan.weeklyTasks.filter((t) => t.month === m && t.special && t.date);
  }
  function monthlySpecials(m) {
    const [y, mo] = m.split("-").map(Number),
      item = plan.monthly[String(y)]?.[String(mo - 1)];
    return item?.special && item.text?.trim()
      ? [{ month: m, text: item.text, time: item.time || "" }]
      : [];
  }
  function renderMonthlySpecials(box = $("ptMonthlySpecials")) {
    if (!box) return;
    box.replaceChildren(el("h3", "", "⭐ Special Events"));
    const items = months.flatMap((_, i) =>
      monthlySpecials(year + "-" + String(i + 1).padStart(2, "0")),
    );
    if (!items.length)
      box.append(el("p", "p-empty", "No special monthly events yet."));
    for (const item of items) {
      const d = parse(item.month + "-01");
      box.append(
        el(
          "p",
          "pt-special-line",
          "⭐ " +
            d.toLocaleDateString("en-US", { month: "long", year: "numeric" }) +
            " - " +
            item.text +
            (item.time ? " · " + timeLabel(item.time) : ""),
        ),
      );
    }
  }
  function goalEditor(y, goal = null) {
    editor(
      goal ? "Edit yearly goal" : "Add yearly goal",
      [field("text", "Goal", goal?.text || "")],
      (v) => {
        if (!v.text.trim()) return "Enter a goal.";
        if (!goal) {
          goal = { id: newId(), done: false };
          (plan.yearlyGoals[y] ||= []).push(goal);
        }
        goal.text = v.text.trim();
      },
    );
  }
  function renderYearly() {
    const { a, head } = card("Years");
    a.insertBefore(selector(), head.nextSibling);
    a.append(el("h3", "pt-subheading", "🏆 Achievements this year"));
    for (const y of plan.years) {
      const section = el("section", "pt-week"),
        header = el("div", "pt-week-head");
      header.append(
        el("strong", "", String(y)),
        btn("Add goal", "p-button", () => goalEditor(y)),
      );
      section.append(header);
      const goals = plan.yearlyGoals[y] || [];
      if (!goals.length)
        section.append(el("p", "p-empty", "No goals for this year."));
      goals.forEach((goal, i) => {
        const row = el("div", "pt-item");
        row.classList.toggle("pt-done", goal.done);
        const check = el("input");
        check.type = "checkbox";
        check.checked = goal.done;
        check.setAttribute("aria-label", "Complete " + goal.text);
        check.addEventListener("change", () => {
          const was = goal.done;
          goal.done = check.checked;
          if (!was && goal.done)
            PlannerCelebrations.award(
              "yearly:" + goal.id,
              "Yearly",
              goal.text,
              true,
            );
          save();
          render();
        });
        row.append(
          check,
          el("span", "pt-item-text", i + 1 + ". " + goal.text),
          PlannerMotion.heart(goal),
          btn("Edit", "p-button", () => goalEditor(y, goal)),
          btn("Delete", "p-button pt-delete", () =>
            confirmDelete("Delete this goal?", () => {
              plan.yearlyGoals[y] = goals.filter((g) => g.id !== goal.id);
            }),
          ),
        );
        section.append(row);
      });
      a.append(section);
    }
    return a;
  }
  function renderAchievements() {
    const { a, head } = card("🎉 Achieved Goals");
    if (plan.achievementUnread)
      head.append(el("span", "p-chip", String(plan.achievementUnread)));
    const goals = Object.entries(plan.yearlyGoals).flatMap(([year, list]) =>
      list.filter((g) => g.done).map((g) => ({ ...g, year })),
    );
    if (!goals.length)
      a.append(
        el(
          "p",
          "p-empty",
          "🌱 No achievements yet. Tick your first goal and celebrate here!",
        ),
      );
    else {
      a.append(
        el(
          "p",
          "pt-congrats",
          "🎉 Congratulations! Look how far you've come! Keep going, you're doing amazing! 💪🔥🌟",
        ),
      );
      for (const goal of goals)
        a.append(el("p", "pt-achieved", goal.year + " · " + goal.text));
    }
    const history = el("section", "pt-achievement-history");
    const headHistory = el("div", "p-card-head");
    headHistory.append(el("h3", "", "Achievement History"));
    const clear = btn("Clear history", "p-button pt-delete", () => {
      if (
        !confirm(
          "Clear all achievement history? Your original tasks will stay.",
        )
      )
        return;
      PlannerCelebrations.clear();
      render();
    });
    clear.disabled = !plan.achievementHistory.length;
    headHistory.append(clear);
    history.append(headHistory);
    if (!plan.achievementHistory.length)
      history.append(el("p", "p-empty", "No achievement history yet."));
    for (const entry of plan.achievementHistory) {
      const row = el("article", "pt-history-entry");
      row.append(
        el("s", "", entry.name),
        el(
          "small",
          "pt-meta",
          entry.source +
            " · " +
            new Date(entry.completedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
        ),
        el("p", "", entry.message),
        PlannerMotion.heart(entry),
        btn("Delete", "p-button pt-delete", () => {
          PlannerCelebrations.remove(entry.id);
          render();
        }),
      );
      history.append(row);
    }
    a.append(history);
    return a;
  }
  function renderPlans() {
    const { a, head } = card(
      tab === "daily"
        ? "Hourly schedule"
        : tab === "weekly"
          ? "Weeks of the month"
          : tab === "monthly"
            ? "Months of the year"
            : "Years",
    );
    a.insertBefore(selector(), head.nextSibling);
    const list = el("div", "pt-plan-list");
    for (const { group, id, label } of planRows()) {
      const item = group[id] || (group[id] = { text: "", done: false });
      const row = el("div", "pt-plan-row");
      row.classList.toggle("pt-done", item.done);
      const name = el("span", "pt-slot-label", label);
      const input = el("textarea", "pt-plan-input");
      input.rows = 1;
      input.placeholder = "Add plan…";
      input.value = item.text;
      input.setAttribute("aria-label", label + " plan");
      const check = el("input");
      check.type = "checkbox";
      check.checked = item.done;
      check.disabled = !item.text.trim();
      check.setAttribute("aria-label", "Complete " + label);
      const edit = btn("Edit", "p-button", () =>
        editor(
          "Edit " + label,
          [field("text", "Plan", item.text, "textarea")],
          (v) => {
            if (!v.text.trim()) return "Enter a plan.";
            item.text = v.text.trim();
          },
        ),
      );
      const del = btn("Delete", "p-button pt-delete", () =>
        confirmDelete("Delete this plan?", () => {
          item.text = "";
          item.done = false;
          item.achievementId = null;
        }),
      );
      del.disabled = !item.text;
      input.addEventListener("input", () => {
        item.text = input.value;
        if (!item.text.trim()) {
          item.done = false;
          item.achievementId = null;
          check.checked = false;
          row.classList.remove("pt-done");
        }
        check.disabled = !item.text.trim();
        del.disabled = !item.text.trim();
        save();
        if (tab === "monthly") renderMonthlySpecials();
      });
      check.addEventListener("change", () => {
        const was = item.done;
        item.done = check.checked;
        if (!was && item.done) {
          item.achievementId ||= newId();
          const key =
            (tab === "daily" ? "daily:plan:" : "monthly:plan:") +
            item.achievementId;
          PlannerCelebrations.award(
            key,
            tab === "daily" ? "Daily" : "Monthly",
            item.text,
            true,
          );
        }
        row.classList.toggle("pt-done", item.done);
        save();
      });
      const fav = PlannerMotion.heart(item);
      fav.disabled = !item.text.trim();
      input.addEventListener("input", () => {
        fav.disabled = !input.value.trim();
      });
      const actions = el("div", "pt-row-actions");
      actions.append(check, fav, edit, del);
      row.append(name, input, actions);
      if (tab === "monthly") {
        const timeLabel = el("label", "pt-field", "Time (optional)"),
          time = el("input");
        time.type = "time";
        time.value = item.time || "";
        time.addEventListener("change", () => {
          item.time = time.value;
          save();
          renderMonthlySpecials();
        });
        timeLabel.append(time);
        row.append(
          timeLabel,
          specialSwitch(!!item.special, (v) => {
            item.special = v;
            save();
            renderMonthlySpecials();
          }),
        );
      }
      list.append(row);
    }
    a.append(list);
    if (tab === "monthly") {
      a.append(el("section", "pt-month-specials"));
      a.lastChild.id = "ptMonthlySpecials";
      renderMonthlySpecialsAfterAttach(a);
    }
    return a;
  }
  function renderMonthlySpecialsAfterAttach(card) {
    // The card is assembled before it is inserted into the document.
    const box = card.querySelector("#ptMonthlySpecials");
    renderMonthlySpecials(box);
  }
  function renderPriorities() {
    const { a, head } = card("Top 3 Priorities");
    head.append(
      el(
        "span",
        "p-chip pm-number",
        plan.priorities.filter((x) => x.done).length +
          "/" +
          plan.priorities.length +
          " done",
      ),
    );
    const add = btn("Add priority", "p-primary", () =>
      editor("Add priority", [field("text", "Priority", "")], (v) => {
        if (!v.text.trim()) return "Enter a priority.";
        if (plan.priorities.length >= 3)
          return "Replace or delete a priority first.";
        plan.priorities.push({ id: newId(), text: v.text.trim(), done: false });
      }),
    );
    add.disabled = plan.priorities.length >= 3;
    a.append(add);
    if (!plan.priorities.length)
      a.append(el("p", "p-empty", "No priorities yet."));
    for (const item of plan.priorities) {
      const row = el("div", "pt-item");
      row.classList.toggle("pt-done", item.done);
      const check = el("input");
      check.type = "checkbox";
      check.checked = item.done;
      check.setAttribute("aria-label", "Complete " + item.text);
      check.addEventListener("change", () => {
        const was = item.done;
        item.done = check.checked;
        if (!was && item.done) {
          PlannerCelebrations.award(
            "priority:" + item.id,
            tab[0].toUpperCase() + tab.slice(1),
            item.text,
            true,
            true,
          );
          PlannerPriorityCelebration.queue(item);
        }
        save();
        render();
      });
      row.append(
        check,
        el("span", "pt-item-text", item.text),
        PlannerMotion.heart(item),
        btn("Edit", "p-button", () =>
          editor(
            "Edit priority",
            [field("text", "Priority", item.text)],
            (v) => {
              if (!v.text.trim()) return "Enter a priority.";
              item.text = v.text.trim();
            },
          ),
        ),
      );
      if (item.done)
        row.append(
          btn("Replace", "p-button", () =>
            editor(
              "Replace completed priority",
              [field("text", "New priority", "")],
              (v) => {
                if (!v.text.trim()) return "Enter a priority.";
                plan.priorityArchive.push({ ...item });
                item.id = newId();
                item.text = v.text.trim();
                item.done = false;
              },
            ),
          ),
        );
      row.append(
        btn("Delete", "p-button pt-delete", () =>
          confirmDelete("Delete this priority?", () => {
            plan.priorities = plan.priorities.filter((x) => x.id !== item.id);
          }),
        ),
      );
      a.append(row);
    }
    if (plan.priorityArchive.length) {
      const details = el("details", "pt-archive");
      details.append(el("summary", "", "Previous priorities"));
      for (const item of plan.priorityArchive) {
        const row = el("div", "pt-item");
        row.append(el("span", "pt-item-text", item.text));
        const restore = btn("Restore", "p-button", () => {
          if (plan.priorities.length >= 3) return;
          plan.priorityArchive = plan.priorityArchive.filter(
            (x) => x.id !== item.id,
          );
          plan.priorities.push(item);
          save();
          render();
        });
        restore.disabled = plan.priorities.length >= 3;
        row.append(
          restore,
          btn("Delete", "p-button pt-delete", () =>
            confirmDelete("Delete this previous priority?", () => {
              plan.priorityArchive = plan.priorityArchive.filter(
                (x) => x.id !== item.id,
              );
            }),
          ),
        );
        details.append(row);
      }
      a.append(details);
    }
    return a;
  }
  function taskEditor(task = null) {
    editor(
      task ? "Edit timed to-do" : "Add timed to-do",
      [
        field("text", "Task / event title", task?.text || ""),
        field("date", "Date", task?.dueDate || day, "date"),
        field("start", "Start time", task?.startTime || "", "time"),
        field("end", "End time", task?.endTime || "", "time"),
      ],
      (v) => {
        if (!v.text.trim()) return "Enter a title.";
        if (!validTimeRange(v.start, v.end))
          return "Enter valid, different start and end times.";
        if (!task) task = newTask();
        Object.assign(task, {
          text: v.text.trim(),
          dueDate: v.date,
          startTime: v.start,
          endTime: v.end,
        });
        updateHistory(task);
      },
    );
  }
  function newTask() {
    const task = { id: newId(), text: "", completed: false, completedAt: null };
    state.daily.todos.unshift(task);
    state.planHistory.unshift({
      id: task.id,
      completed: false,
      completedAt: null,
      timeframe: "daily",
      createdAt: new Date().toLocaleString(),
    });
    return task;
  }
  function removeTask(task) {
    state.daily.todos = state.daily.todos.filter((x) => x.id !== task.id);
    state.planHistory = state.planHistory.filter((x) => x.id !== task.id);
    save();
  }
  function renderTasks() {
    const { a, head } = card("To-Do List");
    const form = el("form", "pt-entry-form");
    const fields = [
      field("text", "Task / event title", ""),
      field("date", "Date", day, "date"),
      field("start", "Start time", "", "time"),
      field("end", "End time", "", "time"),
    ];
    for (const f of fields) {
      const label = el("label", "pt-field", f.label),
        input = el("input");
      input.type = f.type;
      input.name = f.key;
      input.value = f.value;
      input.required = true;
      label.append(input);
      form.append(label);
    }
    const error = el("p", "p-error");
    error.setAttribute("role", "alert");
    const submit = el("button", "p-primary", "Add");
    submit.type = "submit";
    form.append(error, submit);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form));
      if (!v.text.trim()) {
        error.textContent = "Enter a title.";
        return;
      }
      if (!validTimeRange(v.start, v.end)) {
        error.textContent = "Enter valid, different start and end times.";
        return;
      }
      const task = newTask();
      Object.assign(task, {
        text: v.text.trim(),
        dueDate: v.date,
        startTime: v.start,
        endTime: v.end,
      });
      updateHistory(task);
      save();
      render();
    });
    a.append(form);
    const visibleTasks = state.daily.todos.filter((t) => !t.missedAt);
    if (!visibleTasks.length) a.append(el("p", "p-empty", "No to-dos yet."));
    for (const task of visibleTasks) {
      const row = el("div", "pt-item");
      row.classList.toggle("pt-done", task.completed);
      const check = el("input");
      check.type = "checkbox";
      check.checked = task.completed;
      check.setAttribute("aria-label", "Complete " + task.text);
      check.addEventListener("change", () => {
        setDailyTaskDone(task, check.checked);
        render();
      });
      const text = el("div", "pt-item-text");
      text.append(el("span", "", task.text));
      row.append(
        check,
        text,
        PlannerMotion.heart(task),
        btn("Edit", "p-button", () => taskEditor(task)),
        btn("Delete", "p-button pt-delete", () =>
          confirmDelete("Delete this to-do?", () => removeTask(task)),
        ),
      );
      a.append(row);
    }
    return a;
  }
  function timeLabel(s) {
    if (!s) return "";
    const [h, m] = s.split(":").map(Number);
    return new Date(2027, 0, 1, h, m).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  function minutesOfDay(s) {
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(s))) return null;
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m;
  }
  function validTimeRange(start, end) {
    const a = minutesOfDay(start),
      b = minutesOfDay(end);
    return a !== null && b !== null && a !== b;
  }
  function timeRange(start, end) {
    const a = minutesOfDay(start),
      b = minutesOfDay(end);
    if (a === null) return "";
    if (b === null) return timeLabel(start);
    return (
      timeLabel(start) + " - " + timeLabel(end) + (b < a ? " (next day)" : "")
    );
  }
  function noteEditor(note = null) {
    editor(
      note ? "Edit note" : "Add note",
      [
        field("title", "Note title", note?.title || ""),
        field("content", "Description", note?.content || "", "textarea"),
      ],
      (v) => {
        if (!v.title.trim() || !v.content.trim())
          return "Enter a title and description.";
        if (!note) {
          note = {
            id: newId(),
            source: "Notes Page",
            date: noteDate(),
            completed: false,
          };
          state.vaultNotes.unshift(note);
        }
        note.title = v.title.trim();
        note.content = v.content.trim();
        note.editedAt = new Date().toISOString();
      },
    );
  }
  function renderNotes(full = false) {
    const { a, head } = card(full ? "Notes Page" : "Notes");
    if (full) {
      const form = el("form", "pt-entry-form");
      const title = el("label", "pt-field", "Note title"),
        input = el("input");
      input.required = true;
      title.append(input);
      const content = el("label", "pt-field", "Description"),
        area = el("textarea");
      area.required = true;
      area.rows = 4;
      content.append(area);
      const submit = el("button", "p-primary", "Save Note");
      submit.type = "submit";
      form.append(title, content, submit);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!input.value.trim() || !area.value.trim()) return;
        state.vaultNotes.unshift({
          id: newId(),
          title: input.value.trim(),
          content: area.value.trim(),
          source: "Notes Page",
          date: noteDate(),
          editedAt: new Date().toISOString(),
          completed: false,
        });
        save();
        render();
      });
      a.append(form, el("h3", "pt-subheading", "Saved notes"));
    } else
      head.append(btn("Open Notes Page", "p-button", () => setTab("notes")));
    if (!state.vaultNotes.length)
      a.append(
        el(
          "p",
          "p-empty",
          full
            ? "No saved notes yet."
            : "Notes saved on the Notes Page appear here.",
        ),
      );
    for (const note of state.vaultNotes) {
      const row = el("div", "pt-note");
      row.append(el("h3", "", note.title), el("p", "", note.content));
      row.append(
        PlannerMotion.heart(note),
        btn("Edit", "p-button", () => noteEditor(note)),
        btn("Delete", "p-button pt-delete", () =>
          confirmDelete("Delete this note everywhere?", () => {
            state.vaultNotes = state.vaultNotes.filter((x) => x.id !== note.id);
          }),
        ),
      );
      a.append(row);
    }
    return a;
  }
  function renderFavorites() {
    const { a } = card("♡ Favourites");
    const add = (name, source, record) => {
      if (record.favorite) {
        const row = el("div", "pt-item");
        row.append(
          el("span", "pt-item-text", name),
          el("small", "pt-meta", source),
          PlannerMotion.heart(record, render),
        );
        a.append(row);
      }
    };
    for (const t of state.daily.todos) add(t.text, "Daily", t);
    for (const group of Object.values(plan.daily))
      for (const t of Object.values(group))
        if (t.text) add(t.text, "Daily plan", t);
    for (const t of plan.weeklyTasks) add(t.text, "Weekly", t);
    for (const group of Object.values(plan.monthly))
      for (const t of Object.values(group))
        if (t.text) add(t.text, "Monthly", t);
    for (const group of Object.values(plan.yearlyGoals))
      for (const t of group) add(t.text, "Yearly", t);
    for (const t of [...plan.priorities, ...plan.priorityArchive])
      add(t.text, "Priority", t);
    for (const n of state.vaultNotes) add(n.title, "Note", n);
    for (const h of plan.achievementHistory) add(h.name, "Achievement", h);
    if (!a.querySelector(".pt-item"))
      a.append(
        el(
          "p",
          "p-empty",
          "Use the heart on a task, note, or achievement to save it here.",
        ),
      );
    return a;
  }
  function stickyAction() {
    if (tab === "weekly") {
      weeklyEditor(0);
      return;
    }
    if (tab === "yearly") {
      goalEditor(plan.years[0]);
      return;
    }
    if (tab === "notes") {
      $("ptContent").querySelector(".pt-entry-form")?.requestSubmit();
      return;
    }
    if (tab === "daily") {
      const input = $("ptContent").querySelector(
        ".pt-entry-form input[name=text]",
      );
      input?.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      input?.focus({ preventScroll: true });
      return;
    }
    if (tab === "monthly") {
      const inputs = [...$("ptContent").querySelectorAll(".pt-plan-input")],
        input = inputs.find((n) => !n.value.trim()) || inputs[0];
      input?.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      input?.focus({ preventScroll: true });
    }
  }
  $("ptStickyAction").addEventListener("click", stickyAction);
  function render() {
    const renderKey = [tab, day, month, year].join("|");
    lastRenderKey = renderKey;
    document
      .querySelectorAll("[data-pt-tab]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.ptTab === tab)),
      );
    const actions = {
      daily: ["Daily", "Add task"],
      weekly: ["Weekly", "Add task"],
      monthly: ["Monthly", "Add plan"],
      yearly: ["Yearly", "Add goal"],
      notes: ["Notes", "Save"],
    };
    $("ptStickyBar").hidden = !actions[tab];
    if (actions[tab]) {
      $("ptStickyTitle").textContent = actions[tab][0];
      $("ptStickyAction").textContent = actions[tab][1];
    }
    $("ptFavoritesBar").setAttribute(
      "aria-pressed",
      String(tab === "favorites"),
    );
    const content = $("ptContent");
    content.replaceChildren();
    if (tab === "favorites") {
      content.append(renderFavorites());
      return;
    }
    if (tab === "notes") {
      content.append(renderNotes(true));
      return;
    }
    if (tab === "achievements") {
      content.append(renderAchievements());
      return;
    }
    const grid = el("div", "pt-grid"),
      side = el("div", "pt-side");
    grid.append(
      tab === "weekly"
        ? renderWeekly()
        : tab === "yearly"
          ? renderYearly()
          : renderPlans(),
    );
    side.append(renderPriorities());
    if (tab === "daily") side.append(renderTasks(), renderNotes());
    if (tab === "yearly") side.prepend(renderAchievements());
    grid.append(side);
    content.append(grid);
  }
  function openWeekly(id) {
    const task = plan.weeklyTasks.find((t) => t.id === id);
    if (!task) return;
    tab = "weekly";
    month = task.month;
    render();
    weeklyEditor(task.week, task);
  }
  function setWeeklyDone(id, done) {
    const task = plan.weeklyTasks.find((t) => t.id === id);
    if (task) {
      const was = task.done;
      task.done = done;
      if (!was && done)
        PlannerCelebrations.award("weekly:" + id, "Weekly", task.text, true);
      save();
    }
  }
  function setDailyTaskDone(task, done) {
    const was = task.completed;
    task.completed = done;
    task.completedAt = done ? completionTime() : null;
    if (!was && done)
      PlannerCelebrations.award(
        "daily:task:" + task.id,
        "Daily",
        task.text,
        true,
      );
    updateHistory(task);
    save();
  }
  function homePlanned() {
    const weekly = plan.weeklyTasks
      .filter((t) => t.date && t.text.trim() && !t.special && !t.done)
      .map((t) => ({
        source: "Weekly",
        id: t.id,
        text: t.text,
        date: t.date,
        time: t.time || "",
      }));
    const monthly = [];
    for (const [y, group] of Object.entries(plan.monthly))
      for (const [index, item] of Object.entries(group)) {
        if (!item.text?.trim() || item.special || item.done) continue;
        const m = y + "-" + String(Number(index) + 1).padStart(2, "0");
        monthly.push({
          source: "Monthly",
          id: m,
          text: item.text,
          month: m,
          time: item.time || "",
        });
      }
    return [...weekly, ...monthly];
  }
  function setPlannedDone(item, done) {
    if (item.source === "Weekly") {
      setWeeklyDone(item.id, done);
      return;
    }
    if (item.source === "Monthly") {
      const [y, m] = item.id.split("-").map(Number),
        record = plan.monthly[String(y)]?.[String(m - 1)];
      if (!record) return;
      const was = record.done;
      record.done = done;
      if (!was && done) {
        record.achievementId ||= newId();
        PlannerCelebrations.award(
          "monthly:plan:" + record.achievementId,
          "Monthly",
          record.text,
          true,
        );
      }
      save();
    }
  }
  function openMonth(m) {
    tab = "monthly";
    year = Number(m.slice(0, 4));
    render();
  }
  return {
    show: render,
    openAchievements: () => setTab("achievements"),
    unread: () => plan.achievementUnread || 0,
    removeTask,
    timeLabel,
    timeRange,
    validTimeRange,
    weeklyDue,
    weeklySpecials,
    monthlySpecials,
    openWeekly,
    setWeeklyDone,
    openMonth,
    setDailyTaskDone,
    homePlanned,
    setPlannedDone,
  };
})();
