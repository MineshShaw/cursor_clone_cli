const readline = require('readline');
const { callLLM, provideToolResult } = require('./agent');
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

function safeParseJSON(text) {
    try {
        return JSON.parse(text);
    } catch (e) {
        return null;
    }
}

async function runTool(action) {
    const { tool_name, tool_args } = action;

    if (!tool_name) return "Error: Missing tool_name";

    try {
        if (tool_name === "writeFile") {
            return tools.WRITE_FILE(tool_args.filePath, tool_args.content);
        }

        if (tool_name === "createFolder") {
            return tools.CREATE_FOLDER(tool_args.folderName);
        }

        if (tool_name === "openBrowser") {
            return tools.OPEN_BROWSER(tool_args.filePath);
        }

        return `Error: Unknown tool ${tool_name}`;
    } catch (err) {
        return `Error executing tool: ${err.message}`;
    }
}

async function startCLI() {
    const userInput = await askUser();

    let currentInput = userInput;
    let steps = 0;
    const MAX_STEPS = 50;

    while (true) {
        steps++;
        if (steps > MAX_STEPS) {
            console.log("❌ Max steps reached. Stopping.");
            break;
        }

        console.log("\nAgent is thinking...\n");

        const responseText = await callLLM(currentInput);
        console.log("Raw Response:\n", responseText);

        const response = safeParseJSON(responseText);

        if (!response) {
            console.log("❌ Invalid JSON response from agent.");
            break;
        }

        const { step, content, tool_name, tool_args } = response;

        console.log(`\n🤖 Step: ${step}`);
        if (content) console.log(content);

        if (step === "OUTPUT") {
            console.log("\n✅ Task completed.");
            break;
        }

        if (step === "TOOL") {
            console.log(`\n⚙️ Running tool: ${tool_name}`);

            const result = await runTool({ tool_name, tool_args });

            console.log("Tool Result:", result);

            // Send OBSERVE back to agent
            currentInput = JSON.stringify({
                step: "OBSERVE",
                content: result
            });

            await provideToolResult(result);
            continue;
        }

        // THINK / START → just continue
        currentInput = "continue";
    }

    rl.close();
}

startCLI();