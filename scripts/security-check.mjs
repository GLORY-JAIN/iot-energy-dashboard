import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const DIST_DIR = path.join(ROOT, 'dist');
const INDEX_HTML = path.join(ROOT, 'index.html');

const SECRET_PATTERNS = [
  { name: 'Private key block', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Hardcoded AWS key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Hardcoded GitHub token', regex: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/ },
  { name: 'Embedded URI credentials', regex: /\b(?:mqtts?|https?):\/\/[^/\s:@]+:[^/\s@]+@/i },
  { name: 'Vite secret env leakage', regex: /\bVITE_[A-Z0-9_]*(SECRET|TOKEN|PASSWORD|PRIVATE_KEY)\b/ },
];

const SINK_PATTERNS = [
  { name: 'dangerouslySetInnerHTML', regex: /\bdangerouslySetInnerHTML\b/ },
  { name: 'eval()', regex: /\beval\s*\(/ },
  { name: 'new Function()', regex: /\bnew\s+Function\s*\(/ },
  { name: 'innerHTML assignment', regex: /\.innerHTML\s*=/ },
];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (/\.(js|jsx|mjs|ts|tsx|css|html)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

const findings = [];

if (!fs.existsSync(INDEX_HTML)) {
  findings.push('Missing index.html');
} else {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  if (!html.includes('http-equiv="Content-Security-Policy"')) {
    findings.push('index.html is missing a Content-Security-Policy meta tag');
  }
}

for (const file of walkFiles(SRC_DIR)) {
  const content = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file);
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      findings.push(`${rel}: matched secret pattern "${pattern.name}"`);
    }
  }
  for (const pattern of SINK_PATTERNS) {
    if (pattern.regex.test(content)) {
      findings.push(`${rel}: matched unsafe sink "${pattern.name}"`);
    }
  }
}

if (fs.existsSync(DIST_DIR)) {
  for (const file of walkFiles(DIST_DIR)) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(content)) {
        findings.push(`${rel}: matched secret pattern in build output "${pattern.name}"`);
      }
    }
  }
}

if (findings.length > 0) {
  console.error('Security check failed:\n' + findings.map((f) => ` - ${f}`).join('\n'));
  process.exit(1);
}

console.log('Security check passed: CSP present, 0 unsafe DOM sinks, 0 leaked secrets in src/ and dist/.');
