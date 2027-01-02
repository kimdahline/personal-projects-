/* Home step card and history. */
(function (root) {
  "use strict";
  function create({
    getData,
    today,
    dateKey,
    parseDate,
    save,
    el,
    toast,
    render,
    celebrate,
  }) {
    const $ = (id) => document.getElementById(id);
    const target = () => PlannerSteps.goal(getData().stepGoal);
    const fmt = (n) => n.toLocaleString();
    function updateMessage(d, initial = false) {
      const z = PlannerSteps.zone(d.steps, target());
      if (
        !d.stepUiMessage ||
        d.stepUiZone !== z ||
        d.steps >= (d.stepUiMessageAt || 0) + 500
      ) {
        d.stepUiMessage = PlannerSteps.message(
          d.steps,
          target(),
          d.stepUiMessage,
          initial ? () => 0 : Math.random,
        );
        d.stepUiZone = z;
        d.stepUiMessageAt = d.steps;
      }
    }
    function set(value, source = "manual") {
      if (!Number.isSafeInteger(value) || value < 0 || value > 1000000) return;
      const d = today(),
        before = d.steps,
        data = getData();
      if (value === before) {
        $("pStepsInput").value = value;
        return;
      }
      const previousBest = PlannerMetrics.best(
        PlannerMetrics.history(data.days),
      );
      d.steps = value;
      d.stepsLogged = true;
      d.stepGoal = target();
      updateMessage(d);
      if (value > before && source !== "history") {
        d.stepPercentCelebrated ||= [];
        const crossed = PlannerSteps.milestones(
          before,
          value,
          target(),
          d.stepPercentCelebrated,
        );
        d.stepPercentCelebrated.push(...crossed);
        if (crossed.length) {
          const p = crossed[crossed.length - 1],
            count = Math.ceil((target() * p) / 100);
          const message =
            "🎉 " + p + "% of your goal, " + fmt(count) + " steps!";
          if (p === 100) {
            celebrate("🎆 Goal complete! " + fmt(value) + " steps!", false);
            toast(message);
          } else {
            celebrate("", true);
            toast(message);
          }
        }
        if (previousBest && value > previousBest.steps && !d.stepRecordNotice) {
          d.stepRecordNotice = true;
          toast("🏆 New highest record today! " + fmt(value) + " steps.");
        }
      }
      save();
      render();
      $("pStepsInput").value = value;
    }
    function renderChart() {
      const data = getData(),
        stats = PlannerSteps.stats(data.days, dateKey(), target());
      const chart = $("pStepChart"),
        max = Math.max(target(), ...stats.week.map((d) => d.steps));
      chart.replaceChildren();
      const plot = el("div", "p-step-plot");
      const line = el("div", "p-step-goal-line");
      line.style.bottom = (target() / max) * 100 + "%";
      line.setAttribute("aria-hidden", "true");
      plot.append(line);
      const labels = el("div", "p-step-chart-labels");
      for (const day of stats.week) {
        const col = el("div", "p-step-column");
        const bar = el("div", "p-step-bar");
        bar.style.height = (day.steps / max) * 100 + "%";
        bar.dataset.today = String(day.date === dateKey());
        const label = parseDate(day.date).toLocaleDateString(undefined, {
          weekday: "short",
        });
        bar.title = day.date + ": " + fmt(day.steps) + " steps";
        col.append(bar);
        plot.append(col);
        labels.append(
          el("span", day.date === dateKey() ? "is-today" : "", label),
        );
      }
      chart.append(plot, labels);
      chart.setAttribute(
        "aria-label",
        stats.week.map((d) => d.date + ": " + d.steps + " steps").join("; "),
      );
      $("pWeekAverage").textContent = fmt(stats.average);
      $("pWeekBest").textContent = fmt(stats.best.steps);
      $("pWeekBest").title = parseDate(stats.best.date).toLocaleDateString();
      $("pGoalStreak").textContent =
        stats.streak + (stats.streak === 1 ? " day" : " days");
      $("pChartGoal").textContent = "Goal line · " + fmt(target());
    }
    function draw() {
      const d = today(),
        goal = target(),
        rows = PlannerMetrics.history(getData().days);
      updateMessage(d, true);
      const highest = PlannerMetrics.best(rows),
        isHighest = d.steps > 0 && highest && d.steps >= highest.steps;
      const pct = (d.steps / goal) * 100;
      $("pStepsValue").textContent = fmt(d.steps);
      $("pStepsGoal").textContent = "of " + fmt(goal) + " steps";
      $("pStepsPercent").textContent = Math.floor(pct) + "% of goal";
      $("pStepsRing").style.setProperty("--p-pct", Math.min(100, pct) + "%");
      $("pStepsRing").setAttribute(
        "aria-label",
        fmt(d.steps) +
          " of " +
          fmt(goal) +
          " steps, " +
          Math.floor(pct) +
          " percent",
      );
      if (document.activeElement !== $("pStepsInput"))
        $("pStepsInput").value = d.steps;
      $("pStepsMessage").textContent = d.stepUiMessage;
      $("pBestRecord").textContent = highest
        ? "🏆 Highest record: " +
          fmt(highest.steps) +
          " · " +
          parseDate(highest.date).toLocaleDateString()
        : "🏆 Highest record: —";
      $("pRecordToday").textContent = "Today: " + fmt(d.steps) + " steps";
      $("pStepsLeft").textContent =
        "Steps left to goal: " + fmt(Math.max(0, goal - d.steps));
      $("pRecordProgress").hidden = !!isHighest || !highest;
      $("pRecordDetail").textContent = isHighest
        ? "🏆 New highest record today!"
        : highest
          ? "Steps left to beat record: " +
            fmt(Math.max(1, highest.steps - d.steps + 1))
          : "Your first recorded day will set a benchmark.";
      if (highest && !isHighest) {
        $("pRecordProgress").value = Math.min(
          100,
          (d.steps / highest.steps) * 100,
        );
        $("pRecordProgress").setAttribute(
          "aria-valuetext",
          fmt(d.steps) + " of " + fmt(highest.steps),
        );
      }
      renderChart();
    }
    function history() {
      const list = $("pRecordList"),
        rows = PlannerMetrics.history(getData().days);
      const highest = PlannerMetrics.best(rows);
      list.replaceChildren();
      if (!rows.length) {
        list.append(el("p", "", "No step records yet."));
        return;
      }
      for (const row of rows) {
        const item = el("div", "p-record-row");
        const title = el("div", "p-record-row-title");
        title.append(
          el("strong", "", parseDate(row.date).toLocaleDateString()),
          el(
            "span",
            "",
            (highest && row.steps === highest.steps ? "🏆 " : "") +
              fmt(row.steps) +
              " steps",
          ),
        );
        const controls = el("div", "p-record-controls");
        const edit = el("button", "p-button", "Edit"),
          del = el("button", "p-button p-danger", "Delete");
        edit.type = del.type = "button";
        edit.onclick = () => {
          const form = el("form", "p-record-edit"),
            label = el("label", "", "Steps for " + row.date);
          const input = document.createElement("input");
          input.type = "number";
          input.min = "0";
          input.max = "1000000";
          input.step = "1";
          input.required = true;
          input.value = row.steps;
          label.append(input);
          const submit = el("button", "p-button", "Save"),
            cancel = el("button", "p-button", "Cancel");
          cancel.type = "button";
          cancel.onclick = history;
          form.append(label, submit, cancel);
          form.onsubmit = (e) => {
            e.preventDefault();
            const n = input.valueAsNumber;
            if (
              !Number.isSafeInteger(n) ||
              n < 0 ||
              n > 1000000 ||
              !confirm("Save the updated step total for " + row.date + "?")
            )
              return;
            if (row.date === dateKey()) set(n, "history");
            else {
              getData().days[row.date].steps = n;
              getData().days[row.date].stepsLogged = true;
              save();
              render();
            }
            history();
          };
          controls.replaceChildren(form);
          input.focus();
        };
        del.onclick = () => {
          if (
            !confirm(
              "Delete the step record for " +
                row.date +
                "? Other entries for that day will be kept.",
            )
          )
            return;
          const d = getData().days[row.date];
          d.steps = 0;
          d.stepsLogged = false;
          delete d.stepUiMessage;
          delete d.stepUiZone;
          delete d.stepUiMessageAt;
          save();
          render();
          history();
        };
        controls.append(edit, del);
        item.append(title, controls);
        list.append(item);
      }
    }
    $("pStepsMinus").onclick = () => set(Math.max(0, today().steps - 100));
    for (const n of [100, 500, 1000])
      $("pStepsAdd" + n).onclick = () => set(today().steps + n);
    $("pStepsForm").onsubmit = (e) => {
      e.preventDefault();
      const n = $("pStepsInput").valueAsNumber;
      if (Number.isSafeInteger(n) && n >= 0 && n <= 1000000) set(n);
      else $("pStepsInput").value = today().steps;
    };
    $("pViewRecords").onclick = () => {
      history();
      $("pRecordPanel").showModal();
    };
    $("pCloseRecords").onclick = () => $("pRecordPanel").close();
    $("pGoalForm").onsubmit = (e) => {
      e.preventDefault();
      const n = $("pGoalInput").valueAsNumber;
      if (!Number.isSafeInteger(n) || n < 100 || n > 100000) return;
      getData().stepGoal = n;
      today().stepGoal = n;
      updateMessage(today());
      save();
      render();
      toast("Step goal saved.");
    };
    function settings() {
      $("pGoalInput").value = target();
    }
    return { set, draw, settings };
  }
  root.PlannerStepsUI = { create };
})(globalThis);
