import { stripDiacritics, toTelex } from "@romanization/engine-vi";
import { currentLocale } from "./i18n.js";

const locale = currentLocale();

const input = document.querySelector<HTMLTextAreaElement>("#rz-input")!;
const output = document.querySelector<HTMLDivElement>("#rz-output")!;
const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-mode]"));
const interlinearToggle = document.querySelector<HTMLInputElement>("#opt-interlinear")!;
const copyBtn = document.querySelector<HTMLButtonElement>("#copy")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear")!;
const copyLabel = copyBtn.textContent ?? locale.copy;

// telex：轉成 Telex 按鍵；plain：去掉聲調和符號
let mode: "telex" | "plain" = "telex";

function convertLine(line: string): string {
  return mode === "telex" ? toTelex(line) : stripDiacritics(line);
}

// 逐行對照：越南文一行、轉出來的一行，空行照留
function outputText(): string {
  const lines = input.value.split("\n");
  if (!interlinearToggle.checked) return lines.map(convertLine).join("\n");
  return lines.map((line) => (line.trim() === "" ? line : `${line}\n${convertLine(line)}`)).join("\n");
}

function render() {
  const empty = input.value.trim() === "";
  output.classList.toggle("empty", empty);
  output.dataset.placeholder = convertLine(input.placeholder);
  if (empty) {
    output.textContent = "";
    return;
  }
  if (!interlinearToggle.checked) {
    output.textContent = outputText();
    return;
  }
  output.replaceChildren(
    ...input.value.split("\n").flatMap((line) => {
      if (line.trim() === "") return [document.createTextNode("\n")];
      const vi = document.createElement("span");
      vi.className = "rz-src";
      vi.lang = "vi";
      vi.textContent = line + "\n";
      return [vi, document.createTextNode(convertLine(line) + "\n")];
    }),
  );
}

function setMode(next: "telex" | "plain") {
  mode = next;
  for (const btn of modeButtons) {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
  render();
}

input.addEventListener("input", render);

// 跟其他頁一樣：輸入框是空的時候按 Tab 或 Enter，直接填入範例
input.addEventListener("keydown", (e) => {
  if ((e.key === "Tab" || e.key === "Enter") && input.value === "" && !e.isComposing) {
    e.preventDefault();
    input.value = input.placeholder;
    render();
  }
});
interlinearToggle.addEventListener("change", render);
for (const btn of modeButtons) btn.addEventListener("click", () => setMode(btn.dataset.mode === "plain" ? "plain" : "telex"));

copyBtn.addEventListener("click", async () => {
  if (input.value.trim() === "") return;
  await navigator.clipboard.writeText(outputText());
  copyBtn.textContent = locale.copied;
  setTimeout(() => (copyBtn.textContent = copyLabel), 1000);
});

clearBtn.addEventListener("click", () => {
  input.value = "";
  render();
  input.focus();
});

document.querySelectorAll<HTMLButtonElement>("[data-example]").forEach((btn) => {
  btn.addEventListener("click", () => {
    input.value = btn.dataset.example!;
    render();
  });
});

render();
