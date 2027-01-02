/* Step goals, messages, milestones and dated statistics. */
(function (root) {
  "use strict";
  const zones = {
    start: [
      "A comfortable start is a great place to begin.",
      "You're getting moving at your own pace.",
      "A short walk can start your day well.",
      "Every bit of movement counts.",
      "Take the first few steps at a comfortable pace.",
      "You're making time to move.",
      "A gentle walk is a good start.",
      "Your first steps are worth noticing.",
    ],
    building: [
      "Your movement is adding up.",
      "You're building a steady rhythm.",
      "Nice progress toward your goal.",
      "Your consistency is showing.",
      "You're finding your stride.",
      "Keep a pace that feels good.",
      "You've built a solid start.",
      "Your effort is taking you forward.",
    ],
    halfway: [
      "Halfway or more. Take pride in your effort.",
      "You've made strong progress today.",
      "Your steady work is paying off.",
      "Look how far you've come.",
      "You're well on your way to your goal.",
      "That's a meaningful amount of movement.",
      "Your consistency deserves recognition.",
      "You're past the halfway point.",
    ],
    close: [
      "Your goal is in sight. Finish at a comfortable pace.",
      "You're close to your target.",
      "A little more movement can bring you to your goal.",
      "You're nearing your finish line.",
      "Your steady effort has brought you close.",
      "The goal is within reach.",
      "You're almost there. Listen to your body.",
      "Your final stretch is looking strong.",
    ],
    goal: [
      "🎉 Goal complete! Well done today.",
      "🎉 You've reached your step goal.",
      "🎉 Your daily target is complete.",
      "🎉 You did it! Goal achieved.",
      "🎉 A great day of consistent movement.",
      "🎉 Your goal is in the books.",
      "🎉 You reached your target. Enjoy the moment.",
      "🎉 Daily goal accomplished!",
    ],
    bonus: [
      "✨ Bonus steps! That's extra credit today.",
      "✨ You're beyond your goal. Nice work.",
      "✨ Your extra movement is adding up.",
      "✨ A little bonus beyond your target.",
      "✨ You've earned extra credit for today's steps.",
      "✨ Your movement today is impressive.",
      "✨ You've gone beyond your daily target.",
      "✨ Bonus progress is worth celebrating.",
    ],
    recovery: [
      "Great effort. Take time to rest, drink to thirst and stretch gently.",
      "You've moved a lot today. Give your legs a recovery break.",
      "Consider a comfortable stretch and some rest.",
      "Your effort is impressive. Make room for recovery.",
      "Take a breather and check how your body feels.",
      "Rest and gentle stretching can support recovery.",
      "You've put in plenty of movement. Take a comfortable break.",
      "Focus on recovery now and hydrate according to thirst.",
    ],
  };
  function goal(value) {
    return Number.isSafeInteger(value) && value >= 100 && value <= 100000
      ? value
      : 8000;
  }
  function zone(steps, target) {
    if (steps === 0) return "zero";
    const percent = Math.floor((steps / goal(target)) * 100);
    return percent < 25
      ? "start"
      : percent < 50
        ? "building"
        : percent < 75
          ? "halfway"
          : percent < 100
            ? "close"
            : percent === 100
              ? "goal"
              : percent < 150
                ? "bonus"
                : "recovery";
  }
  function message(steps, target, previous, random = Math.random) {
    const z = zone(steps, target);
    if (z === "zero") return "No steps yet. A short walk is a perfect start.";
    const options = zones[z].filter((s) => s !== previous);
    return options[
      Math.min(options.length - 1, Math.floor(random() * options.length))
    ];
  }
  function milestones(before, after, target, seen) {
    return [25, 50, 75, 100].filter(
      (p) =>
        (before / goal(target)) * 100 < p &&
        (after / goal(target)) * 100 >= p &&
        !seen.includes(p),
    );
  }
  function daysBack(key, count) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d - count, 12);
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }
  function stats(days, today, target) {
    const week = Array.from({ length: 7 }, (_, i) => {
      const date = daysBack(today, 6 - i),
        d = days[date] || {};
      return {
        date,
        steps: Math.max(0, Math.floor(Number(d.steps) || 0)),
        goal: goal(d.stepGoal || target),
      };
    });
    const average = Math.round(week.reduce((sum, d) => sum + d.steps, 0) / 7);
    const [y, m, d] = today.split("-").map(Number);
    const monday = daysBack(
      today,
      (new Date(y, m - 1, d, 12).getDay() + 6) % 7,
    );
    const best = week
      .filter((r) => r.date >= monday)
      .reduce((a, b) => (b.steps > a.steps ? b : a));
    let streak = 0,
      date = today;
    if (week[6].steps < week[6].goal) date = daysBack(today, 1);
    while (streak < 36600) {
      const d = days[date];
      if (!d || (Number(d.steps) || 0) < goal(d.stepGoal || target)) break;
      streak++;
      date = daysBack(date, 1);
    }
    return { week, average, best, streak };
  }
  const api = { goal, zone, message, milestones, daysBack, stats };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PlannerSteps = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
