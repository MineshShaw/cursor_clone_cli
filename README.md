# Cursor Clone CLI — Scaler Website Cloner

Cursor Clone CLI is a small Node.js command-line AI agent that analyzes a target website and incrementally generates a working clone (HTML, CSS, JS) in the `output/` folder. The agent uses a language model via `groq-sdk` to produce a step-by-step plan and file modifications, while helper tools perform file and network operations.

This repository contains the agent, a lightweight website analyzer, and tools that let the agent create and update files in `output/`.

## Key Features

- Incremental website cloning: the agent plans and performs one step at a time.
- Programmatic website analysis to infer layout, structure, and theme.
- File-system utilities to create folders, write/append files, and open outputs in a browser.
- Designed for experimentation and learning about LLM-driven code generation.

## Tech Stack & Libraries

- Node.js (runs the CLI and helper modules)
- groq-sdk: used to call the language model API
- readline: simple CLI prompt for user instructions

See `package.json` for the exact dependencies and the `start` script.

## Repository Structure

- `src/`
    - `index.js` — CLI entrypoint and main loop. Reads user instruction, cycles through agent responses, runs tools, and orchestrates steps.
    - `agent.js` — LLM integration and message history management. Builds the chat payload and returns LLM responses.
    - `tools.js` — Exposes a set of synchronous helper functions the agent can call: `WRITE_FILE`, `CREATE_FOLDER`, `OPEN_BROWSER`, `APPEND_FILE`, and `FETCH_WEBSITE`.
    - `websiteAnalyzer.js` — Fetches HTML and extracts signals (nav, header, cards, images, headings), detects layout/theme, and summarizes content to guide the agent.
    - `prompts/system.js` — The system prompt that defines the agent workflow, strict JSON response format, step types (PLAN/TOOL/THINK/OUTPUT), and tool signatures.
- `output/` — Target directory where generated website clones are written. Example: `output/scaler-academy-clone/` contains HTML/CSS/JS produced by the agent.
- `package.json` — project metadata and `start` script.

## How It Works (high-level)

1. Start the CLI with `npm start` and enter a natural-language instruction (e.g., "Clone the Scaler landing page").
2. `index.js` wraps the interaction loop. It sends a structured prompt to the LLM via `agent.callLLM()` and expects exactly one JSON response containing a single step.
3. The agent follows a strict workflow defined in `prompts/system.js`: START → PLAN → TOOL (fetchWebsite) → OBSERVE → THINK → TOOL (createFolder/writeFile/appendFile/...) → OUTPUT.
4. When a step requires a tool, `index.js` maps the `tool_name` from the LLM response to the corresponding function in `tools.js` and runs it. Tool results are then fed back to the LLM as observations.
5. `websiteAnalyzer.js` is used by `tools.FETCH_WEBSITE` to fetch the target URL and produce an analysis object (structure, layout, theme, content hints) that the agent uses to recreate a similar design rather than copying HTML verbatim.

## Running Locally

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file in the project root with your Groq API key:

```bash
GROQ_API_KEY=your_api_key_here
```

3. Start the CLI:

```bash
npm start
```

4. Follow the prompt, for example: "Clone a simple landing page similar to https://example.com". The agent will fetch the page, analyze it, and begin creating files under `output/`.

Notes:
- The CLI expects the LLM to return exactly one JSON object per response (this is enforced by the system prompt). If the model's response is invalid JSON, `index.js` retries a limited number of times.
- `output/` is created automatically by `tools.js` if it doesn't exist.

## Files & Functions Explained

- `src/index.js`
	- Entrypoint. Handles stdin prompt via `readline`, orchestrates the LLM loop, validates JSON responses, runs tools, and prints progress.
	- `extractJSON()` attempts to parse the first JSON object the LLM returns.
	- `runTool()` maps LLM `tool_name` to implementations in `tools.js` and executes them.

- `src/agent.js`
	- Initializes `groq-sdk` with `GROQ_API_KEY`.
	- Maintains `messageHistory` (system prompt + conversation history) and performs chat completions with a specified model.
	- `callLLM(userInput)` sends a user message and returns the model's textual response.

- `src/tools.js`
	- All tools operate against the `output/` directory for safety and containment.
	- File creation helpers: `WRITE_FILE`, `APPEND_FILE`, `CREATE_FOLDER`.
	- `OPEN_BROWSER` launches the OS default browser to view generated HTML files.
	- `FETCH_WEBSITE` uses `websiteAnalyzer.analyzeWebsite()` to return a JSON summary of the target site.

- `src/websiteAnalyzer.js`
	- Downloads HTML (follows 3xx redirects), strips scripts/styles for analysis, and extracts signals like counts of nav/header/footer, image counts, headings, etc.
	- Infers a layout label (e.g., "card-based grid", "multi-section landing page") and a simple theme object (mode/style/colors).

## Example Output Location

If you instruct the agent to clone a site, it will create a folder like `output/scaler-academy-clone/` and populate it with `index.html`, `style.css`, and `script.js`. Use `tools.OPEN_BROWSER` or open the `index.html` file manually to preview the generated clone.

## Development Notes

- The system prompt enforces strict, single-JSON-object replies and a single tool call per step. This is intentional to make the agent orchestration deterministic and easier to debug.
- The agent trusts the model to follow the `prompts/system.js` rules. If the model returns invalid JSON often, consider lowering `temperature` or switching models.
- `groq-sdk` usage and model choice are in `src/agent.js`. Adjust model, temperature, or message handling there.

