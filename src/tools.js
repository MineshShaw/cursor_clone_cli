const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const https = require('https');
const http = require('http');
const { URL } = require('url');
const { analyzeWebsite } = require('./websiteAnalyzer');

const outputDir = path.join(__dirname, '../output');

if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

function fetchHTML(url) {
    return new Promise((resolve, reject) => {
        const lib = url.startsWith('https') ? https : http;

        lib.get(url, (res) => {
            let data = '';

            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve(data));
        }).on('error', (err) => reject(err));
    });
}

function analyzeWebsite(html) {
    const cleaned = html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '');

    const titleMatch = cleaned.match(/<title>(.*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : "Unknown";

    const headings = [...cleaned.matchAll(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi)]
        .map(h => h[1].replace(/<[^>]+>/g, '').trim())
        .slice(0, 10);

    const hasNavbar = /<nav|navbar/i.test(cleaned);
    const hasFooter = /<footer/i.test(cleaned);
    const hasHero = /hero|banner|<header/i.test(cleaned);

    const buttons = [...cleaned.matchAll(/<button[^>]*>(.*?)<\/button>/gi)]
        .map(b => b[1].replace(/<[^>]+>/g, '').trim())
        .slice(0, 5);

    const links = [...cleaned.matchAll(/<a[^>]*>(.*?)<\/a>/gi)]
        .map(a => a[1].replace(/<[^>]+>/g, '').trim())
        .filter(text => text.length > 0)
        .slice(0, 10);

    const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    let bodySnippet = bodyMatch ? bodyMatch[1] : "";
    bodySnippet = bodySnippet
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1500);

    let style = "modern clean";
    if (/dark|#000|black/i.test(cleaned)) style = "dark theme";
    if (/gradient/i.test(cleaned)) style = "gradient modern";
    if (/font-family/i.test(cleaned)) style = "custom typography";

    return {
        title,
        sections: {
            navbar: hasNavbar,
            hero: hasHero,
            footer: hasFooter
        },
        headings,
        buttons,
        navLinks: links,
        style,
        bodySnippet
    };
}

module.exports = {
    WRITE_FILE: (filename, content) => {
        const filePath = path.join(outputDir, filename);
        fs.writeFileSync(filePath, content.trim(), 'utf8');
        return `Successfully wrote to ${filename}`;
    },

    CREATE_FOLDER: (foldername) => {
        const folderPath = path.join(outputDir, foldername);
        if (!fs.existsSync(folderPath)) { 
            fs.mkdirSync(folderPath, { recursive: true }); 
        }
        return `Successfully created folder ${foldername}`;
    },
    
    OPEN_BROWSER: (filename) => {
        const filePath = path.join(outputDir, filename);
        const command = process.platform === 'darwin' ? `open "${filePath}"` :
                        process.platform === 'win32' ? `start "" "${filePath}"` :
                        `xdg-open "${filePath}"`;
        
        exec(command);
        return `Successfully opened ${filename} in the browser.`;
    },

    APPEND_FILE: (filename, content) => {
        const filePath = path.join(outputDir, filename);
        fs.appendFileSync(filePath, content.trim(), 'utf8');
        return `Successfully appended to ${filename}`;
    },

    READ_FILE: (filename) => {
        const filePath = path.join(outputDir, filename);

        if (!fs.existsSync(filePath)) {
            return `Error: File ${filename} does not exist`;
        }

        const content = fs.readFileSync(filePath, 'utf8');
        return content;
    },

    LIST_FILES: (foldername = "") => {
        const dirPath = path.join(outputDir, foldername);

        if (!fs.existsSync(dirPath)) {
            return `Error: Folder ${foldername || "root"} does not exist`;
        }

        function walk(dir, base = "") {
            let results = [];
            const list = fs.readdirSync(dir);

            list.forEach(file => {
                const fullPath = path.join(dir, file);
                const relativePath = path.join(base, file);

                if (fs.statSync(fullPath).isDirectory()) {
                    results.push(relativePath + "/");
                    results = results.concat(walk(fullPath, relativePath));
                } else {
                    results.push(relativePath);
                }
            });

            return results;
        }

        return walk(dirPath).join("\n");
    },

    UPDATE_FILE: (filename, searchValue, newValue) => {
        const filePath = path.join(outputDir, filename);

        if (!fs.existsSync(filePath)) {
            return `Error: File ${filename} does not exist`;
        }

        let content = fs.readFileSync(filePath, 'utf8');

        if (!content.includes(searchValue)) {
            return `Error: Pattern not found in ${filename}`;
        }

        content = content.replace(searchValue, newValue);

        fs.writeFileSync(filePath, content, 'utf8');

        return `Successfully updated ${filename}`;
    },

    FETCH_WEBSITE: async (url) => {
        try {
            new URL(url);

            const result = await analyzeWebsite(url);

            return JSON.stringify(result, null, 2);
        } catch (err) {
            return `Error fetching website: ${err.message}`;
        }
    }
};