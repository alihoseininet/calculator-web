const symbols = { "+": "+", "-": "−", "*": "×", "/": "÷" };
const operations = {
  "+": (left, right) => left + right,
  "-": (left, right) => left - right,
  "*": (left, right) => left * right,
  "/": (left, right) => left / right,
};

function createCalculator() {
  let value = "0";
  let left = null;
  let operator = null;
  let awaitingNumber = false;
  let replaceEntry = false;
  let finished = false;
  let repeated = null;
  let expression = "";
  const history = [];

  function clear() {
    value = "0";
    left = null;
    operator = null;
    awaitingNumber = false;
    replaceEntry = false;
    finished = false;
    repeated = null;
    expression = "";
  }

  function startEntry() {
    if (finished || value === null) clear();
    if (awaitingNumber || replaceEntry) value = "0";
    awaitingNumber = false;
    replaceEntry = false;
  }

  function calculate(right) {
    const equation = `${formatNumber(left)} ${symbols[operator]} ${formatNumber(right)}`;
    const answer = operations[operator](left, right);
    expression = `${equation} =`;
    repeated = { operator, right };
    value = Number.isFinite(answer) ? String(Number(answer.toPrecision(14))) : null;
    left = null;
    operator = null;
    awaitingNumber = false;
    replaceEntry = false;
    finished = true;

    if (value !== null) {
      history.unshift({ equation, result: formatNumber(value) });
      if (history.length > 30) history.pop();
    }
  }

  function input(key) {
    if (key === "clear") {
      clear();
    } else if (key === "." || /^[0-9]$/.test(key)) {
      startEntry();
      if (key === ".") {
        if (!value.includes(".")) value += ".";
      } else if (value.replace(/\D/g, "").length < 12) {
        value = value === "0" || value === "-0" ? value.slice(0, -1) + key : value + key;
      }
    } else if (value === null) {
      if (key === "backspace") clear();
    } else if (Object.hasOwn(operations, key)) {
      if (operator && !awaitingNumber) calculate(Number(value));
      if (value === null) return;
      left = Number(value);
      operator = key;
      awaitingNumber = true;
      replaceEntry = false;
      finished = false;
      repeated = null;
      expression = `${formatNumber(left)} ${symbols[key]}`;
    } else if (key === "=") {
      if (operator) {
        calculate(Number(value));
      } else if (repeated) {
        left = Number(value);
        operator = repeated.operator;
        calculate(repeated.right);
      }
    } else if (key === "backspace") {
      if (finished) clear();
      else if (replaceEntry) startEntry();
      else if (!awaitingNumber) {
        const shortened = value.slice(0, -1);
        value = shortened === "" || shortened === "-" ? "0" : shortened;
      }
    } else if (key === "sign" || key === "%") {
      if (awaitingNumber) startEntry();
      if (finished) {
        replaceEntry = true;
        finished = false;
        repeated = null;
        expression = "";
      }
      if (key === "sign") {
        value = value.startsWith("-") ? value.slice(1) : "-" + value;
      } else {
        const rate = Number(value) / 100;
        const amount = operator === "+" || operator === "-" ? left * rate : rate;
        value = Number.isFinite(amount) ? String(Number(amount.toPrecision(14))) : null;
        replaceEntry = true;
      }
    }
  }

  return {
    input,
    get state() {
      return { value, expression, activeOperator: awaitingNumber ? operator : null, history };
    },
  };
}

function formatNumber(value) {
  const number = String(value);
  if (number.includes("e")) return number.replace("-", "−");
  if (Math.abs(Number(number)) >= 1e12 || (number.length > 15 && Math.abs(Number(number)) < 1)) {
    return Number(number).toExponential(9).replace(/\.?0+e/, "e").replace("-", "−");
  }
  const [whole, fraction] = number.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",").replace("-", "−");
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

const calculator = createCalculator();
const panel = document.querySelector(".calculator");
const result = document.querySelector("#result");
const expression = document.querySelector("#expression");
const keyButtons = new Map(
  Array.from(panel.querySelectorAll("[data-key]"), button => [button.dataset.key, button]),
);
const historyPanel = document.querySelector("#history");
const historyToggle = document.querySelector("#history-toggle");
const historyClose = document.querySelector("#history-close");
const historyEmpty = document.querySelector("#history-empty");
const historyItems = document.querySelector("#history-items");
const keypad = document.querySelector(".keypad");

function render() {
  const state = calculator.state;
  const display = state.value === null ? "خطا در محاسبه" : formatNumber(state.value);
  if (result.textContent !== display) result.textContent = display;
  result.dataset.size = state.value === null ? "error" : display.length > 11 ? "small" : display.length > 5 ? "medium" : "";
  expression.textContent = state.expression;

  for (const key of Object.keys(operations)) {
    keyButtons.get(key).setAttribute("aria-pressed", String(key === state.activeOperator));
  }
}

function setHistory(open) {
  historyPanel.hidden = !open;
  historyToggle.setAttribute("aria-expanded", String(open));
  keypad.inert = open;
  keyButtons.get("backspace").disabled = open;
  if (!open) {
    historyToggle.focus();
    return;
  }

  const { history } = calculator.state;
  historyEmpty.hidden = history.length > 0;
  historyItems.replaceChildren(...history.map(entry => {
    const item = document.createElement("li");
    const equation = document.createElement("span");
    const answer = document.createElement("strong");
    item.dir = "ltr";
    equation.textContent = entry.equation;
    answer.textContent = entry.result;
    item.append(equation, answer);
    return item;
  }));
  historyClose.focus();
}

panel.addEventListener("click", event => {
  const button = event.target.closest("[data-key]");
  if (!button || !historyPanel.hidden) return;
  calculator.input(button.dataset.key);
  render();
});

historyToggle.addEventListener("click", () => setHistory(historyPanel.hidden));
historyClose.addEventListener("click", () => setHistory(false));

const keyboardAliases = {
  Enter: "=", Escape: "clear", Delete: "clear", Backspace: "backspace",
  c: "clear", C: "clear", ",": ".", "٫": ".", "×": "*", "÷": "/", "−": "-",
};

document.addEventListener("keydown", event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  if (!historyPanel.hidden) {
    if (event.key === "Escape") setHistory(false);
    return;
  }

  if (event.key === "Enter" && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible")) return;
  const normalized = event.key
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660));
  const key = Object.hasOwn(keyboardAliases, normalized) ? keyboardAliases[normalized] : normalized;
  if (!keyButtons.has(key)) return;
  event.preventDefault();
  calculator.input(key);
  render();

  const button = keyButtons.get(key);
  button.classList.add("key-pressed");
  window.setTimeout(() => button.classList.remove("key-pressed"), 120);
});

render();
