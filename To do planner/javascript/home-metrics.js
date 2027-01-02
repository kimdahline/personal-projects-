/* Daily metric messages and record calculations. */
(function (root) {
  "use strict";
  const advice = [
    "You've passed your goal. Pause and check how thirsty you feel.",
    "Sip slowly when you're thirsty and give yourself a break.",
    "Your needs vary with activity and heat. There's no need to chase a number.",
    "Drinking a lot in a short time can be harmful. Take a pause.",
    "You can put the cup aside for now and listen to your body.",
    "Water from food and other drinks counts toward hydration too.",
    "Your goal is a guide. Take a break if you aren't thirsty.",
    "Spread drinks through the day rather than drinking them all at once.",
    "Consider when you drank those cups. Avoid drinking large amounts quickly.",
    "More water isn't always better. Pause before adding another cup.",
    "If you feel unwell after drinking a lot, seek medical advice.",
    "Take a moment to rest and check your thirst.",
    "You don't need to finish extra cups just to keep a streak going.",
    "If a clinician gave you a fluid limit, follow that guidance.",
    "Hydration needs are individual. A fixed cup count is only a guide.",
    "Slow down for now. Drink according to thirst and any medical guidance.",
  ];
  const danger = [
    "🚨 16 cups recorded. Stop adding water for now and consider how quickly you drank it.",
    "🚨 17 cups recorded. Drinking too much water can be harmful. Pause your intake.",
    "🚨 18 cups recorded. Stop drinking for now. Seek urgent help if you feel confused, very unwell or have a severe headache.",
    "🚨 This is a high recorded amount. Stop and seek medical advice if you drank it quickly.",
    "🚨 Pause your water intake. Too much water too quickly can be dangerous.",
    "🚨 Check the amount and timing. If this is accurate, stop drinking for now.",
    "🚨 If you feel nauseated, confused or have a severe headache after drinking a lot, seek urgent medical help.",
    "🚨 Don't keep drinking to reach a number. Take this warning seriously.",
    "🚨 A high cup count deserves attention. Pause and check how you're feeling.",
    "🚨 Stop adding cups for now. Get medical advice promptly if you drank a large amount quickly.",
    "🚨 If you feel seriously unwell, seek emergency medical help.",
    "🚨 Pause here. Check your intake and follow any fluid guidance from your clinician.",
  ];
  const encouragement = [
    [
      "A gentle start counts. Take your time.",
      "Every journey starts with a few steps.",
      "A short walk is a lovely place to begin.",
      "You're getting started at your own pace.",
      "A little movement can brighten your day.",
      "Your first steps are worth noticing.",
      "Ease into the day with a comfortable pace.",
      "One step at a time is enough to begin.",
    ],
    [
      "You're building a steady rhythm.",
      "Your consistency is adding up.",
      "Nice work making time to move.",
      "Look how far your effort has taken you.",
      "You're finding your stride.",
      "Each comfortable walk adds to your progress.",
      "Your movement today is worth celebrating.",
      "Keep a pace that feels good to you.",
    ],
    [
      "You're approaching your goal. Stay comfortable.",
      "Your effort is showing as you near 8,000.",
      "The goal is close. Take your time getting there.",
      "You've made strong progress today.",
      "You're near your target; listen to your body.",
      "A steady finish matters more than speed.",
      "Your goal is in sight. Rest whenever needed.",
      "You've come a long way toward today's goal.",
    ],
  ];
  const recovery = [
    "✅ Goal reached. You've done enough for today. Rest and recover.",
    "✅ Your goal is complete. Give your legs time to recover.",
    "✅ Today's movement is complete. Recovery matters too.",
    "✅ You've reached your target. Take it easy for the rest of the day.",
    "✅ Enough exercise for today. Enjoy a restful break.",
    "✅ Your legs have earned some recovery time.",
    "✅ You've met your goal. Rest supports your wellbeing.",
    "✅ Today is complete. There's no need to push further.",
    "✅ Your target is behind you. Focus on recovery now.",
    "✅ You've done plenty today. Give yourself permission to rest.",
    "✅ Goal complete. A quiet recovery period is a good next step.",
    "✅ Take a break from exercise and listen to your body.",
  ];
  const congrats = [
    "A new personal best!",
    "You've set a new record!",
    "Your personal best has been updated!",
    "A milestone in your own history!",
    "A new high for your step log!",
    "Your new record is saved!",
    "You've surpassed your previous best!",
    "Another personal milestone recorded!",
    "Your step history has a new best!",
    "A personal achievement worth noting!",
    "Your new high is on the board!",
    "You've improved on your past record!",
    "A fresh personal best is saved!",
    "Your record has been updated today!",
    "You've logged your highest total yet!",
  ];
  const milestones = [
    "A great start!",
    "Your steps are adding up!",
    "You're building momentum!",
    "Halfway to your goal!",
    "You've made steady progress!",
    "Your goal is getting closer!",
    "You're close to your target!",
    "Goal reached! Time to recover.",
  ];
  function pick(list, previous, random = Math.random) {
    const options = list.filter((x) => x !== previous);
    return (
      options[
        Math.min(options.length - 1, Math.floor(random() * options.length))
      ] || list[0]
    );
  }
  function waterMessage(n, previous, random) {
    if (n < 6) return "";
    if (n === 6)
      return "🎉 Great job! You reached 6 cups today. Your body thanks you! 💧✨";
    if (n < 10)
      return "🌟 Amazing, over 6 cups! Stay hydrated and keep moving. Try a short walk or stretch! 🏃💧";
    if (n <= 15) return pick(advice, previous, random);
    if (n <= 18) return danger[n - 16];
    const dangerAdvice = pick(danger.slice(3), previous, random).replace(
      /^🚨\s*/,
      "",
    );
    return "🚨 " + n + " cups recorded. " + dangerAdvice;
  }
  function stepMessage(n, previous, random) {
    if (n >= 8000) {
      const level = Math.min(
        recovery.length - 1,
        Math.floor((n - 8000) / 1000),
      );
      return recovery[level] === previous
        ? pick(recovery, previous, random)
        : recovery[level];
    }
    return pick(
      encouragement[n < 2000 ? 0 : n < 6000 ? 1 : 2],
      previous,
      random,
    );
  }
  function history(days) {
    return Object.entries(days || {})
      .filter(
        ([date, d]) =>
          /^\d{4}-\d{2}-\d{2}$/.test(date) &&
          d &&
          typeof d === "object" &&
          (d.stepsLogged || Number(d.steps) > 0),
      )
      .map(([date, d]) => ({
        date,
        steps: Math.max(0, Math.floor(Number(d.steps) || 0)),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  function best(rows, exclude) {
    return rows
      .filter((r) => r.date !== exclude)
      .reduce((a, b) => (!a || b.steps > a.steps ? b : a), null);
  }
  function crossed(before, after, seen) {
    return milestones
      .map((message, i) => ({ value: (i + 1) * 1000, message }))
      .filter(
        (m) => m.value > before && m.value <= after && !seen.includes(m.value),
      );
  }
  const api = {
    localSounds: [
      "dexter-meme.mp3",
      "the-undertaker.mp3",
      "faaah.mp3",
      "jehovah.mp3",
    ],
    pick,
    waterMessage,
    stepMessage,
    history,
    best,
    crossed,
    congrats,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PlannerMetrics = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
