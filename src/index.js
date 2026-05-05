const readline = require('readline');
const { callLLM } = require('./agent');
const tools = require('./tools');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function askUser() {
    return new Promise((resolve) => {
        rl.question("Enter your instruction: ", resolve);
    });
}

function extractJSON(text) {
    if (!text) return null;

    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;

    try {
        return JSON.parse(match[0]);
    } catch (e) {
        return null;
    }
}

const toolMap = {
    writeFile: tools.WRITE_FILE,
    createFolder: tools.CREATE_FOLDER,
    openBrowser: tools.OPEN_BROWSER,
    appendFile: tools.APPEND_FILE,
    fetchWebsite: tools.FETCH_WEBSITE
};

async function runTool(action) {
    const { tool_name, tool_args } = action;

    if (!tool_name) return "Error: Missing tool_name";

    const tool = toolMap[tool_name];

    if (!tool) return `Error: Unknown tool ${tool_name}`;

    try {
        return await tool(...Object.values(tool_args || {}));
    } catch (err) {
        return `Error executing tool: ${err.message}`;
    }
}

async function getValidResponse(input, retries = 2) {
    while (retries-- >= 0) {
        const raw = await callLLM(input);

        const parsed = extractJSON(raw);

        if (parsed) return parsed;

        console.log("⚠️ Invalid JSON, retrying...");
    }

    return null;
}

async function startCLI() {
    const userInput = await askUser();

    let currentInput = JSON.stringify({
        step: "START",
        content: userInput
    });

    let steps = 0;
    const MAX_STEPS = 50;

    while (steps++ < MAX_STEPS) {
        console.log("\nAgent is thinking...\n");

        const response = await getValidResponse(currentInput);

        if (!response) {
            console.log("❌ Failed to get valid response after retries.");
            break;
        }

        const { step, content, tool_name, tool_args } = response;

        const validSteps = ["START", "THINK", "TOOL", "OUTPUT", "PLAN"];

        if (!validSteps.includes(step)) {
            console.log("❌ Invalid step:", step);
            break;
        }

        console.log(`🤖 Step: ${step}`);
        if (content) console.log(content);

        if (step === "OUTPUT") {
            console.log("\n✅ Task completed.");
            break;
        }

        if (step === "TOOL") {
            console.log(`\n⚙️ Running tool: ${tool_name}`);

            const result = await runTool({ tool_name, tool_args });

            console.log("Tool Result:", result);

            currentInput = JSON.stringify({
                step: "OBSERVE",
                tool_name,
                result
            });

            continue;
        }

        currentInput = JSON.stringify({
            step: "CONTINUE"
        });
    }

    if (steps >= MAX_STEPS) {
        console.log("❌ Max steps reached. Stopping.");
    }

    rl.close();
}

startCLI();