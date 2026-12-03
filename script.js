(() => {
  const expressionView = document.querySelector(".expression");
  const resultView = document.querySelector(".result");
  const errorView = document.querySelector(".error-message");
  const historyList = document.querySelector(".history-list");
  const clearHistoryButton = document.querySelector(".clear-history");
  const themeToggle = document.querySelector(".theme-toggle");
  const copyButton = document.querySelector(".copy-result");
  const toast = document.querySelector(".toast");

  let expression = "";
  let justEvaluated = false;
  let completedExpression = "";
  let currentResult = 0;
  let toastTimer;

  const displayOperators = { "/": "÷", "*": "×", "-": "−", "+": "+" };

  function tokenize(input) {
    const tokens = [];
    let index = 0;

    while (index < input.length) {
      const character = input[index];
      if (/\s/.test(character)) {
        index += 1;
        continue;
      }

      if (/[0-9.]/.test(character)) {
        const match = input.slice(index).match(/^(?:\d+\.?\d*|\.\d+)/);
        if (!match) throw new Error("Enter a valid number.");
        tokens.push({ type: "number", value: Number(match[0]) });
        index += match[0].length;
        continue;
      }

      if ("+-*/%".includes(character)) {
        tokens.push({ type: "operator", value: character });
        index += 1;
        continue;
      }

      throw new Error("That expression contains an invalid character.");
    }

    return tokens;
  }

  function evaluate(input) {
    const tokens = tokenize(input);
    let position = 0;

    function peek(value) {
      return tokens[position] && tokens[position].value === value;
    }

    function parsePrimary() {
      if (position >= tokens.length || tokens[position].type !== "number") {
        throw new Error("Complete the expression first.");
      }
      return tokens[position++].value;
    }

    function parseUnary() {
      if (peek("+")) {
        position += 1;
        return parseUnary();
      }
      if (peek("-")) {
        position += 1;
        return -parseUnary();
      }

      let value = parsePrimary();
      while (peek("%")) {
        position += 1;
        value /= 100;
      }
      return value;
    }

    function parseMultiplication() {
      let value = parseUnary();
      while (peek("*") || peek("/")) {
        const operator = tokens[position++].value;
        const right = parseUnary();
        if (operator === "/" && right === 0) {
          throw new Error("You can’t divide by zero.");
        }
        value = operator === "*" ? value * right : value / right;
      }
      return value;
    }

    function parseAddition() {
      let value = parseMultiplication();
      while (peek("+") || peek("-")) {
        const operator = tokens[position++].value;
        const right = parseMultiplication();
        value = operator === "+" ? value + right : value - right;
      }
      return value;
    }

    if (tokens.length === 0) throw new Error("Enter a calculation first.");
    const value = parseAddition();
    if (position !== tokens.length) throw new Error("Complete the expression first.");
    if (!Number.isFinite(value)) throw new Error("The result is too large to display.");

    return Number(value.toPrecision(12));
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) return "Error";
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 10,
      useGrouping: true
    }).format(value);
  }

  function formatExpression(input) {
    return input
      .replace(/\d+(?:\.\d*)?|\.\d+/g, (number) => {
        const [integer, decimal] = number.split(".");
        const grouped = Number(integer || 0).toLocaleString("en-US");
        return decimal === undefined ? grouped : `${grouped}.${decimal}`;
      })
      .replace(/[+\-*/]/g, (operator) => ` ${displayOperators[operator]} `)
      .replace(/%/g, "%")
      .trim();
  }

  function getCurrentOperand() {
    const match = expression.match(/(-?(?:\d+\.?\d*|\.\d+))%?$/);
    return match ? match[1] : "";
  }

  function updateDisplay() {
    const activeExpression = justEvaluated && completedExpression ? completedExpression : expression;
    expressionView.textContent = activeExpression ? formatExpression(activeExpression) : "";

    if (!expression) {
      resultView.textContent = "0";
      resultView.classList.remove("is-error");
      errorView.textContent = "";
      return;
    }

    if (justEvaluated) {
      resultView.textContent = formatNumber(currentResult);
      resultView.classList.remove("is-error");
      errorView.textContent = "";
      return;
    }

    try {
      resultView.textContent = formatNumber(evaluate(expression));
      resultView.classList.remove("is-error");
      errorView.textContent = "";
    } catch (error) {
      const operand = getCurrentOperand();
      resultView.textContent = operand ? formatNumber(Number(operand)) : "0";
      resultView.classList.remove("is-error");
      errorView.textContent = error.message.includes("divide by zero") ? error.message : "";
    }
  }

  function clearError() {
    errorView.textContent = "";
    resultView.classList.remove("is-error");
  }

  function enterDigit(digit) {
    clearError();
    if (justEvaluated) {
      expression = "";
      completedExpression = "";
      justEvaluated = false;
    }
    if (expression.endsWith("%")) expression += "*";

    const operand = getCurrentOperand();
    if (operand === "0" || operand === "-0") {
      expression = expression.slice(0, -operand.length) + (operand.startsWith("-") ? `-${digit}` : digit);
    } else {
      expression += digit;
    }
    updateDisplay();
  }

  function enterDecimal() {
    clearError();
    if (justEvaluated) {
      expression = "";
      completedExpression = "";
      justEvaluated = false;
    }
    if (expression.endsWith("%")) expression += "*";
    const operand = getCurrentOperand();
    if (operand.includes(".")) return;
    if (!operand) expression += "0";
    expression += ".";
    updateDisplay();
  }

  function enterOperator(operator) {
    clearError();
    if (justEvaluated) {
      expression = String(currentResult);
      completedExpression = "";
      justEvaluated = false;
    }
    if (!expression) {
      if (operator === "-") expression = "-";
      updateDisplay();
      return;
    }

    const last = expression[expression.length - 1];
    if ("+-*/".includes(last)) {
      if (last === "-" && expression.length === 1 && operator !== "-") return;
      expression = expression.slice(0, -1) + operator;
    } else if (last !== ".") {
      expression += operator;
    }
    updateDisplay();
  }

  function toggleSign() {
    clearError();
    if (justEvaluated) {
      expression = String(-currentResult);
      currentResult = -currentResult;
      completedExpression = "";
      justEvaluated = true;
      updateDisplay();
      return;
    }

    const match = expression.match(/(-?(?:\d+\.?\d*|\.\d+))(%?)$/);
    if (!match) {
      if (!expression) {
        expression = "-";
      } else if ("+*/".includes(expression[expression.length - 1])) {
        expression += "-";
      } else if (expression === "-") {
        expression = "";
      }
      updateDisplay();
      return;
    }

    const start = expression.length - match[0].length;
    const signedNumber = match[1].startsWith("-") ? match[1].slice(1) : `-${match[1]}`;
    expression = expression.slice(0, start) + signedNumber + match[2];
    updateDisplay();
  }

  function enterPercent() {
    clearError();
    if (justEvaluated) {
      expression = `${currentResult}%`;
      justEvaluated = false;
      completedExpression = "";
    }
    if (getCurrentOperand() && !expression.endsWith("%")) expression += "%";
    updateDisplay();
  }

  function backspace() {
    clearError();
    if (justEvaluated) {
      expression = String(currentResult);
      justEvaluated = false;
      completedExpression = "";
    }
    expression = expression.slice(0, -1);
    updateDisplay();
  }

  function clearCalculator() {
    expression = "";
    completedExpression = "";
    currentResult = 0;
    justEvaluated = false;
    clearError();
    updateDisplay();
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 1800);
  }

  function addHistory(source, result) {
    const emptyState = historyList.querySelector(".history-empty");
    if (emptyState) emptyState.remove();

    const item = document.createElement("li");
    item.className = "history-item";
    const sourceLabel = document.createElement("div");
    sourceLabel.className = "history-expression";
    sourceLabel.textContent = formatExpression(source);

    const resultRow = document.createElement("div");
    resultRow.className = "history-result-row";
    const resultLabel = document.createElement("span");
    resultLabel.className = "history-result";
    resultLabel.textContent = formatNumber(result);
    const copy = document.createElement("button");
    copy.className = "history-copy";
    copy.type = "button";
    copy.dataset.copy = String(result);
    copy.setAttribute("aria-label", `Copy result ${formatNumber(result)}`);
    copy.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"></rect><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"></path></svg>';

    resultRow.append(resultLabel, copy);
    item.append(sourceLabel, resultRow);
    historyList.prepend(item);
    while (historyList.children.length > 8) historyList.lastElementChild.remove();
    clearHistoryButton.disabled = false;
  }

  function calculate() {
    if (!expression) return;
    try {
      const source = expression;
      currentResult = evaluate(source);
      completedExpression = source;
      expression = String(currentResult);
      justEvaluated = true;
      clearError();
      addHistory(source, currentResult);
      updateDisplay();
    } catch (error) {
      resultView.textContent = "Error";
      resultView.classList.add("is-error");
      errorView.textContent = error.message;
    }
  }

  async function copyValue(value) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const temporaryInput = document.createElement("textarea");
        temporaryInput.value = value;
        temporaryInput.setAttribute("readonly", "");
        temporaryInput.style.position = "fixed";
        temporaryInput.style.opacity = "0";
        document.body.append(temporaryInput);
        let copied;
        try {
          temporaryInput.select();
          copied = document.execCommand("copy");
        } finally {
          temporaryInput.remove();
        }
        if (!copied) throw new Error("Copy command was rejected.");
      }
      showToast("Copied to clipboard");
    } catch (error) {
      showToast("Clipboard access isn’t available here");
    }
  }

  document.querySelector(".keypad").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const { action, value } = button.dataset;
    if (action === "digit") enterDigit(value);
    if (action === "decimal") enterDecimal();
    if (action === "operator") enterOperator(value);
    if (action === "percent") enterPercent();
    if (action === "sign") toggleSign();
    if (action === "backspace") backspace();
    if (action === "clear") clearCalculator();
    if (action === "equals") calculate();
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^\d$/.test(event.key)) {
      enterDigit(event.key);
    } else if (event.key === ".") {
      enterDecimal();
    } else if ("+-*/".includes(event.key)) {
      enterOperator(event.key);
    } else if (event.key === "%") {
      enterPercent();
    } else if (event.key === "Enter" || event.key === "=") {
      event.preventDefault();
      calculate();
    } else if (event.key === "Backspace") {
      event.preventDefault();
      backspace();
    } else if (event.key === "Escape") {
      clearCalculator();
    }
  });

  historyList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-copy]");
    if (button) copyValue(button.dataset.copy);
  });

  copyButton.addEventListener("click", () => {
    if (resultView.classList.contains("is-error")) {
      showToast("There’s no result to copy");
      return;
    }
    copyValue(resultView.textContent.replace(/,/g, ""));
  });
  clearHistoryButton.addEventListener("click", () => {
    historyList.replaceChildren();
    const emptyState = document.createElement("li");
    emptyState.className = "history-empty";
    emptyState.innerHTML = '<span class="history-empty-icon" aria-hidden="true">↗</span><p>Your calculations will<br>show up here.</p>';
    historyList.append(emptyState);
    clearHistoryButton.disabled = true;
  });

  themeToggle.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("light-mode");
    themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
  });

  updateDisplay();
})();
